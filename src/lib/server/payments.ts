/**
 * Payment bookkeeping shared by the checkout route and the Stripe webhook.
 *
 * The logic talks to two small interfaces (PaymentStore, CheckoutSessions)
 * instead of the Supabase and Stripe clients directly, so it can be unit
 * tested with in-memory fakes. The real implementations are at the bottom.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import type Stripe from 'stripe'

/** How long a parent has to finish paying. Stripe's minimum is 30 minutes. */
export const CHECKOUT_TTL_MINUTES = 30

/** An order with no Stripe session after this long is a failed half-start. */
export const ORPHAN_ORDER_MINUTES = 10

export type OrderStatus =
  'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded'

export interface OrderRecord {
  id: string
  status: OrderStatus
  amount_cents: number
  currency: string
  created_at: string
  stripe_checkout_session_id: string | null
}

export interface PaymentStore {
  /** Order IDs of `pending` registrations for these children in this class. */
  pendingOrderIdsFor: (classId: string, childIds: string[]) => Promise<string[]>
  getOrders: (orderIds: string[]) => Promise<OrderRecord[]>
  getOrder: (orderId: string) => Promise<OrderRecord | null>
  /**
   * Cancel the order's still-pending registrations and move the order from
   * `pending` to `status`. Rows that are already paid/confirmed are untouched.
   */
  releaseOrder: (
    orderId: string,
    status: 'failed' | 'cancelled',
  ) => Promise<void>
  confirmPaidOrder: (input: {
    orderId: string
    checkoutSessionId: string
    paymentIntentId: string | null
  }) => Promise<void>
}

export interface CheckoutSessions {
  status: (sessionId: string) => Promise<'open' | 'complete' | 'expired' | null>
  expire: (sessionId: string) => Promise<void>
}

/* -------------------------------------------------------------------------- */
/* Checkout: free children held by abandoned checkouts                        */
/* -------------------------------------------------------------------------- */

export type ClearResult = {
  /** Orders that were cancelled so the children can be registered again. */
  released: string[]
  /** Orders that must be left alone (payment done or still being created). */
  blocking: string[]
}

/**
 * Before a new checkout, look at any `pending` registrations for the same
 * children and class. They come from an earlier checkout that was abandoned
 * (parent closed Stripe, pressed Back, or double-clicked). Release them so the
 * parent isn't locked out, unless that earlier payment actually went through.
 */
export async function clearAbandonedCheckouts(
  store: PaymentStore,
  sessions: CheckoutSessions,
  input: { classId: string; childIds: string[]; now?: Date },
): Promise<ClearResult> {
  const now = input.now ?? new Date()
  const orderIds = await store.pendingOrderIdsFor(input.classId, input.childIds)
  const result: ClearResult = { released: [], blocking: [] }
  if (orderIds.length === 0) return result

  const orders = await store.getOrders([...new Set(orderIds)])

  for (const order of orders) {
    if (order.status !== 'pending') {
      // Paid (webhook may not have flipped the registration yet) or already
      // closed: never release, but only block if the payment went through.
      if (order.status === 'paid') result.blocking.push(order.id)
      else {
        await store.releaseOrder(
          order.id,
          order.status === 'failed' ? 'failed' : 'cancelled',
        )
        result.released.push(order.id)
      }
      continue
    }

    if (!order.stripe_checkout_session_id) {
      const ageMinutes =
        (now.getTime() - new Date(order.created_at).getTime()) / 60_000
      if (ageMinutes >= ORPHAN_ORDER_MINUTES) {
        await store.releaseOrder(order.id, 'failed')
        result.released.push(order.id)
      } else {
        // Another request is probably creating this checkout right now.
        result.blocking.push(order.id)
      }
      continue
    }

    const status = await sessions.status(order.stripe_checkout_session_id)

    if (status === 'complete') {
      result.blocking.push(order.id)
      continue
    }

    if (status === 'open') {
      try {
        // Close the old payment page so it can't be paid after we release it.
        await sessions.expire(order.stripe_checkout_session_id)
      } catch {
        // Expiring fails if the parent finished paying a moment ago.
        result.blocking.push(order.id)
        continue
      }
    }

    // 'expired', just expired by us, or unknown to Stripe.
    await store.releaseOrder(order.id, 'cancelled')
    result.released.push(order.id)
  }

  return result
}

/* -------------------------------------------------------------------------- */
/* Webhook                                                                    */
/* -------------------------------------------------------------------------- */

export type WebhookOutcome =
  | { kind: 'confirmed'; orderId: string }
  | { kind: 'released'; orderId: string }
  | { kind: 'ignored'; reason: string }
  | { kind: 'needs_review'; orderId: string; reason: string }

type SessionLike = Pick<
  Stripe.Checkout.Session,
  'id' | 'metadata' | 'payment_status' | 'amount_total' | 'currency'
> & { payment_intent: string | { id: string } | null }

/**
 * Apply a Stripe Checkout event to our orders. Safe to call more than once
 * for the same event (Stripe retries webhooks).
 */
export async function applyCheckoutEvent(
  store: PaymentStore,
  type: string,
  session: SessionLike,
): Promise<WebhookOutcome> {
  const orderId = session.metadata?.order_id
  if (!orderId) return { kind: 'ignored', reason: 'no order_id metadata' }

  const order = await store.getOrder(orderId)
  if (!order) return { kind: 'ignored', reason: `order ${orderId} not found` }

  switch (type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded': {
      // Bank debits etc. complete later via async_payment_succeeded.
      if (session.payment_status !== 'paid') {
        return { kind: 'ignored', reason: 'payment not settled yet' }
      }

      if (order.status === 'paid') {
        return { kind: 'confirmed', orderId } // already handled (retry)
      }

      if (
        session.amount_total !== order.amount_cents ||
        session.currency?.toLowerCase() !== order.currency.toLowerCase()
      ) {
        return {
          kind: 'needs_review',
          orderId,
          reason: `paid ${session.amount_total} ${session.currency}, expected ${order.amount_cents} ${order.currency}`,
        }
      }

      if (order.status !== 'pending') {
        return {
          kind: 'needs_review',
          orderId,
          reason: `payment received for an order that is ${order.status}`,
        }
      }

      const paymentIntentId =
        typeof session.payment_intent === 'string'
          ? session.payment_intent
          : (session.payment_intent?.id ?? null)

      await store.confirmPaidOrder({
        orderId,
        checkoutSessionId: session.id,
        paymentIntentId,
      })
      return { kind: 'confirmed', orderId }
    }

    case 'checkout.session.expired':
    case 'checkout.session.async_payment_failed': {
      if (order.status !== 'pending') {
        return { kind: 'ignored', reason: `order already ${order.status}` }
      }
      await store.releaseOrder(
        orderId,
        type === 'checkout.session.expired' ? 'cancelled' : 'failed',
      )
      return { kind: 'released', orderId }
    }

    default:
      return { kind: 'ignored', reason: `unhandled event ${type}` }
  }
}

/* -------------------------------------------------------------------------- */
/* Real implementations                                                       */
/* -------------------------------------------------------------------------- */

const ORDER_COLUMNS =
  'id, status, amount_cents, currency, created_at, stripe_checkout_session_id'

export function supabasePaymentStore(db: SupabaseClient): PaymentStore {
  return {
    async pendingOrderIdsFor(classId, childIds) {
      const { data, error } = await db
        .from('registrations')
        .select('order_id')
        .eq('class_id', classId)
        .in('child_id', childIds)
        .eq('status', 'pending')
      if (error) throw error
      return (data as { order_id: string | null }[])
        .map((r) => r.order_id)
        .filter((id): id is string => Boolean(id))
    },

    async getOrders(orderIds) {
      const { data, error } = await db
        .from('orders')
        .select(ORDER_COLUMNS)
        .in('id', orderIds)
      if (error) throw error
      return data
    },

    async getOrder(orderId) {
      const { data, error } = await db
        .from('orders')
        .select(ORDER_COLUMNS)
        .eq('id', orderId)
        .maybeSingle()
      if (error) throw error
      return data
    },

    async releaseOrder(orderId, status) {
      const { error: regError } = await db
        .from('registrations')
        .update({ status: 'cancelled' })
        .eq('order_id', orderId)
        .eq('status', 'pending')
      if (regError) throw regError

      const { error: orderError } = await db
        .from('orders')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', orderId)
        .eq('status', 'pending')
      if (orderError) throw orderError
    },

    async confirmPaidOrder({ orderId, checkoutSessionId, paymentIntentId }) {
      const { error } = await db.rpc('confirm_paid_order', {
        p_order_id: orderId,
        p_checkout_session_id: checkoutSessionId,
        p_payment_intent_id: paymentIntentId,
      })
      if (error) throw error
    },
  }
}

export function stripeCheckoutSessions(stripe: Stripe): CheckoutSessions {
  return {
    async status(sessionId) {
      try {
        const { status } = await stripe.checkout.sessions.retrieve(sessionId)
        switch (status) {
          case 'open':
            return 'open'
          case 'complete':
            return 'complete'
          case 'expired':
            return 'expired'
          default:
            return null
        }
      } catch (error) {
        if ((error as { code?: string }).code === 'resource_missing')
          return null
        throw error
      }
    },
    async expire(sessionId) {
      await stripe.checkout.sessions.expire(sessionId)
    },
  }
}
