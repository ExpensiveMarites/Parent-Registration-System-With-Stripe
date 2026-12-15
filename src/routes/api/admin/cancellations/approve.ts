import { createFileRoute } from '@tanstack/react-router'

import { requireAdmin, supabaseAsUser } from '@/lib/server/adminAuth'
import { registrationRefundCents } from '@/lib/server/payments'
import { stripe } from '@/lib/server/stripe'
import { supabaseServer } from '@/lib/server/supabase'
import { formatCurrency } from '@/lib/format'

/**
 * Approve a cancellation request, then refund that child's share of the
 * order through Stripe.
 *
 * Response (200 once the approval succeeded):
 *   { approved: true, refunded: true, amountCents, currency, refundId }
 *   { approved: true, refunded: false, reason }   nothing to refund
 *   { approved: true, refunded: false, error }    Stripe/DB failed: refund manually
 *
 * Calling it again for an already-approved request retries the refund; the
 * Stripe idempotency key and the stripe_refund_id check stop double refunds.
 */

type RegistrationRow = {
  id: string
  order_id: string | null
  refund_cents: number | null
  stripe_refund_id: string | null
  children: {
    first_name: string | null
    last_name: string | null
    parent_id: string
  } | null
  classes: { name: string | null } | null
}

type OrderRow = {
  id: string
  status: string
  amount_cents: number
  amount_paid_cents: number | null
  currency: string
  stripe_payment_intent_id: string | null
}

const one = <T>(value: T | T[] | null): T | null =>
  Array.isArray(value) ? (value[0] ?? null) : value

const noRefund = (reason: string) =>
  Response.json({ approved: true, refunded: false, reason })

const refundFailed = (error: string) =>
  Response.json({ approved: true, refunded: false, error })

async function refundRegistration(registrationId: string) {
  const { data: rawRegistration, error: registrationError } =
    await supabaseServer
      .from('registrations')
      .select(
        `id, order_id, refund_cents, stripe_refund_id,
         children ( first_name, last_name, parent_id ),
         classes ( name )`,
      )
      .eq('id', registrationId)
      .maybeSingle()

  if (registrationError || !rawRegistration) {
    console.error(
      `[refunds] Could not load registration ${registrationId}:`,
      registrationError,
    )
    return refundFailed(
      'Approved, but the registration could not be loaded to refund it.',
    )
  }

  const registration: RegistrationRow = {
    ...rawRegistration,
    children: one(rawRegistration.children),
    classes: one(rawRegistration.classes),
  }

  if (registration.stripe_refund_id) {
    return noRefund('this registration was already refunded')
  }
  if (!registration.order_id) return noRefund('there is no order on file')

  const { data: order, error: orderError } = await supabaseServer
    .from('orders')
    .select(
      'id, status, amount_cents, amount_paid_cents, currency, stripe_payment_intent_id',
    )
    .eq('id', registration.order_id)
    .maybeSingle<OrderRow>()

  if (orderError || !order) {
    console.error(
      `[refunds] Could not load order ${registration.order_id}:`,
      orderError,
    )
    return refundFailed('Approved, but the order could not be loaded.')
  }

  if (order.status !== 'paid') {
    return noRefund(`the order is ${order.status}, not paid`)
  }
  if (!order.stripe_payment_intent_id) {
    return noRefund('no card payment is on file for this order')
  }

  const { data: siblings, error: siblingsError } = await supabaseServer
    .from('registrations')
    .select('id, refund_cents, stripe_refund_id')
    .eq('order_id', order.id)

  if (siblingsError) {
    console.error(
      `[refunds] Could not load registrations for order ${order.id}:`,
      siblingsError,
    )
    return refundFailed('Approved, but the order could not be loaded.')
  }

  const paidCents = order.amount_paid_cents ?? order.amount_cents
  const amount = registrationRefundCents({
    paidCents,
    registrationId,
    registrations: siblings,
  })

  if (amount <= 0) return noRefund('nothing is left to refund on this order')

  let refundId: string
  try {
    const refund = await stripe.refunds.create(
      {
        payment_intent: order.stripe_payment_intent_id,
        amount,
        metadata: { registration_id: registrationId, order_id: order.id },
      },
      { idempotencyKey: `refund-registration-${registrationId}` },
    )
    refundId = refund.id
  } catch (error) {
    console.error(
      `[refunds] REFUND FAILED for registration ${registrationId} (order ${order.id}, ${amount} ${order.currency}):`,
      error,
    )
    const message = (error as { message?: string }).message
    return refundFailed(
      `Approved, but the Stripe refund failed${message ? `: ${message}` : ''}. Please refund ${formatCurrency(amount, order.currency)} in Stripe.`,
    )
  }

  const money = formatCurrency(amount, order.currency)
  const warnings: string[] = []

  const { error: saveError } = await supabaseServer
    .from('registrations')
    .update({
      refund_cents: amount,
      stripe_refund_id: refundId,
      refunded_at: new Date().toISOString(),
    })
    .eq('id', registrationId)

  if (saveError) {
    // The money is on its way; only our record is missing.
    console.error(
      `[refunds] Refund ${refundId} succeeded but saving it on registration ${registrationId} failed:`,
      saveError,
    )
    warnings.push('The refund went through but could not be saved here.')
  } else {
    const unrefunded = siblings.filter(
      (r) => r.id !== registrationId && !r.stripe_refund_id,
    )
    if (unrefunded.length === 0) {
      const { error: orderUpdateError } = await supabaseServer
        .from('orders')
        .update({ status: 'refunded', updated_at: new Date().toISOString() })
        .eq('id', order.id)
        .eq('status', 'paid')
      if (orderUpdateError) {
        console.error(
          `[refunds] Could not mark order ${order.id} refunded:`,
          orderUpdateError,
        )
      }
    }
  }

  const parentId = registration.children?.parent_id
  if (parentId) {
    const child = registration.children?.first_name?.trim() || 'your child'
    const className = registration.classes?.name?.trim() || 'the class'
    const { error: notifyError } = await supabaseServer
      .from('notifications')
      .insert({
        user_id: parentId,
        kind: 'refund_issued',
        title: 'Refund issued',
        body: `${money} is on its way back to your card for ${child} – ${className}. It can take 5–10 business days.`,
        link: '/children',
      })
    if (notifyError) {
      console.error('[refunds] Could not notify parent:', notifyError)
    }
  }

  return Response.json({
    approved: true,
    refunded: true,
    amountCents: amount,
    currency: order.currency,
    refundId,
    ...(warnings.length ? { warning: warnings.join(' ') } : {}),
  })
}

export const Route = createFileRoute('/api/admin/cancellations/approve')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = await requireAdmin(request)
        if (!auth.ok) return auth.response

        let requestId: unknown
        try {
          ;({ requestId } = (await request.json()) as { requestId?: unknown })
        } catch {
          return Response.json({ error: 'Invalid request.' }, { status: 400 })
        }
        if (typeof requestId !== 'string' || !requestId) {
          return Response.json(
            { error: 'A cancellation request ID is required.' },
            { status: 400 },
          )
        }

        try {
          const { data: cancellation, error: loadError } = await supabaseServer
            .from('cancellation_requests')
            .select('id, status, registration_id')
            .eq('id', requestId)
            .maybeSingle<{
              id: string
              status: 'pending' | 'approved' | 'rejected'
              registration_id: string
            }>()

          if (loadError) throw loadError
          if (!cancellation) {
            return Response.json(
              { error: 'Cancellation request not found.' },
              { status: 404 },
            )
          }
          if (cancellation.status === 'rejected') {
            return Response.json(
              { error: 'This request was already rejected.' },
              { status: 409 },
            )
          }

          if (cancellation.status === 'pending') {
            // Run as the admin so the RPC's is_admin() check sees auth.uid().
            const { error: approveError } = await supabaseAsUser(
              auth.accessToken,
            ).rpc('approve_cancellation_request', { p_request_id: requestId })

            if (approveError) {
              console.error(
                'Failed to approve cancellation request:',
                approveError,
              )
              return Response.json(
                { error: approveError.message },
                { status: 400 },
              )
            }
          }

          try {
            return await refundRegistration(cancellation.registration_id)
          } catch (refundError) {
            console.error(
              `[refunds] Unexpected error refunding request ${requestId}:`,
              refundError,
            )
            return refundFailed(
              'Approved, but the automatic refund failed. Please check Stripe and refund manually if needed.',
            )
          }
        } catch (error) {
          console.error('Cancellation approval failed:', error)
          return Response.json(
            { error: 'Unable to approve the cancellation request.' },
            { status: 500 },
          )
        }
      },
    },
  },
})
