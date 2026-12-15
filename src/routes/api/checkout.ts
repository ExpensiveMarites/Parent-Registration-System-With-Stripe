import { createFileRoute } from '@tanstack/react-router'
import { stripe } from '@/lib/server/stripe'
import { supabaseServer } from '@/lib/server/supabase'
import {
  CHECKOUT_TTL_MINUTES,
  clearAbandonedCheckouts,
  stripeCheckoutSessions,
  supabasePaymentStore,
} from '@/lib/server/payments'

const payments = supabasePaymentStore(supabaseServer)
const checkoutSessions = stripeCheckoutSessions(stripe)

/** Postgres unique_violation, raised by the one-active-registration index. */
const UNIQUE_VIOLATION = '23505'

interface AvailabilityRow {
  capacity?: number
  registered_count?: number
  available_count?: number
}

async function getAvailability(classId: string) {
  const { data, error } = await supabaseServer.rpc('get_class_availability', {
    p_class_id: classId,
  })
  if (error) throw error
  return (data as AvailabilityRow[] | null)?.[0] ?? null
}

async function getAvailableCount(classId: string) {
  const row = await getAvailability(classId)
  // Fail closed: no availability row means we can't prove there is room.
  return typeof row?.available_count === 'number' ? row.available_count : null
}

/**
 * Seats taken beyond capacity (0 when within capacity, null if unknown).
 * get_class_availability clamps available_count at 0, so overbooking has to
 * be detected from registered_count vs capacity.
 */
async function getSeatOverflow(classId: string) {
  const row = await getAvailability(classId)
  if (
    typeof row?.capacity !== 'number' ||
    typeof row.registered_count !== 'number'
  ) {
    return null
  }
  return Math.max(row.registered_count - row.capacity, 0)
}

interface CheckoutRequest {
  classId: string
  childIds: string[]
  sessionId: string
}

export const Route = createFileRoute('/api/checkout')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = (await request.json()) as CheckoutRequest

          const { classId, childIds, sessionId } = body

          /*
           * Basic request validation
           */
          if (
            !classId ||
            !sessionId ||
            !Array.isArray(childIds) ||
            childIds.length === 0
          ) {
            return Response.json(
              {
                error: 'Class, session, and at least one child are required.',
              },
              { status: 400 },
            )
          }

          /*
           * Prevent duplicate child IDs in the same submission.
           */
          const uniqueChildIds = [...new Set(childIds)]

          if (uniqueChildIds.length !== childIds.length) {
            return Response.json(
              {
                error: 'Duplicate children were selected.',
              },
              { status: 400 },
            )
          }

          const authorization = request.headers.get('Authorization')

          if (!authorization?.startsWith('Bearer ')) {
            return Response.json(
              {
                error: 'You must be logged in to register.',
              },
              { status: 401 },
            )
          }

          const accessToken = authorization.slice('Bearer '.length).trim()

          if (!accessToken) {
            return Response.json(
              {
                error: 'You must be logged in to register.',
              },
              { status: 401 },
            )
          }

          const {
            data: { user },
            error: userError,
          } = await supabaseServer.auth.getUser(accessToken)

          if (userError) {
            console.error('Failed to verify authenticated user:', userError)

            return Response.json(
              {
                error: 'Unable to verify your account.',
              },
              { status: 401 },
            )
          }

          if (!user) {
            return Response.json(
              {
                error: 'You must be logged in to register.',
              },
              { status: 401 },
            )
          }

          /*
           * Make sure the authenticated user has a profile.
           */
          const { data: parent, error: parentError } = await supabaseServer
            .from('profiles')
            .select('id, email, full_name, role')
            .eq('id', user.id)
            .maybeSingle()

          if (parentError) {
            console.error('Failed to load parent profile:', parentError)

            return Response.json(
              {
                error: 'Unable to load your parent account.',
              },
              { status: 500 },
            )
          }

          if (!parent) {
            return Response.json(
              {
                error: 'Parent profile not found.',
              },
              { status: 400 },
            )
          }

          if (parent.role !== 'parent') {
            return Response.json(
              {
                error: 'Only parent accounts can register children.',
              },
              { status: 403 },
            )
          }

          /*
           * Load the class.
           */
          const { data: classData, error: classError } = await supabaseServer
            .from('classes')
            .select(
              `
                id,
                name,
                price_cents,
                currency,
                capacity,
                status
              `,
            )
            .eq('id', classId)
            .maybeSingle()

          if (classError) {
            console.error('Failed to load class:', classError)

            return Response.json(
              {
                error: 'Unable to load the class.',
              },
              { status: 500 },
            )
          }

          if (!classData) {
            return Response.json(
              {
                error: 'Class not found.',
              },
              { status: 404 },
            )
          }

          if (classData.status !== 'open') {
            return Response.json(
              {
                error: 'Registration for this class is closed.',
              },
              { status: 400 },
            )
          }

          /*
           * Verify that every selected child belongs
           * to the authenticated parent.
           */
          const { data: children, error: childrenError } = await supabaseServer
            .from('children')
            .select('id, first_name, last_name')
            .eq('parent_id', parent.id)
            .in('id', uniqueChildIds)

          if (childrenError) {
            console.error('Failed to validate children:', childrenError)

            return Response.json(
              {
                error: 'Unable to validate the selected children.',
              },
              { status: 500 },
            )
          }

          if (!children || children.length !== uniqueChildIds.length) {
            return Response.json(
              {
                error: 'One or more selected children are invalid.',
              },
              { status: 400 },
            )
          }

          /*
           * Release earlier checkouts for these children that were never
           * paid (closed Stripe tab, Back button, double-click). Without this
           * their pending registrations would block them forever.
           */
          const cleared = await clearAbandonedCheckouts(
            payments,
            checkoutSessions,
            { classId, childIds: uniqueChildIds },
          )

          if (cleared.blocking.length > 0) {
            return Response.json(
              {
                error:
                  'A payment for one of these children is already in progress. Please wait a minute and check your dashboard.',
              },
              { status: 409 },
            )
          }

          /*
           * Make sure none of the selected children
           * is already registered for this class.
           */
          const { data: existingRegistrations, error: registrationError } =
            await supabaseServer
              .from('registrations')
              .select('child_id, status')
              .eq('class_id', classId)
              .in('child_id', uniqueChildIds)
              .neq('status', 'cancelled')

          if (registrationError) {
            console.error(
              'Failed to check existing registrations:',
              registrationError,
            )

            return Response.json(
              {
                error: 'Unable to check existing registrations.',
              },
              { status: 500 },
            )
          }

          if (existingRegistrations && existingRegistrations.length > 0) {
            return Response.json(
              {
                error:
                  'One or more selected children are already registered for this class.',
              },
              { status: 409 },
            )
          }

          /*
           * Verify the selected session belongs to this class.
           */
          const { data: session, error: sessionError } = await supabaseServer
            .from('sessions')
            .select(
              `
                  id,
                  class_id,
                  session_date,
                  start_time,
                  end_time,
                  status
                `,
            )
            .eq('id', sessionId)
            .eq('class_id', classId)
            .maybeSingle()

          if (sessionError) {
            console.error('Failed to load session:', sessionError)

            return Response.json(
              {
                error: 'Unable to validate the selected session.',
              },
              { status: 500 },
            )
          }

          if (!session) {
            return Response.json(
              {
                error: 'Selected session was not found.',
              },
              { status: 400 },
            )
          }

          if (
            session.status !== 'scheduled' &&
            session.status !== 'rescheduled'
          ) {
            return Response.json(
              {
                error: 'The selected session is not available.',
              },
              { status: 400 },
            )
          }

          /*
           * Check current class availability.
           */
          let availableCount: number | null
          try {
            availableCount = await getAvailableCount(classId)
          } catch (availabilityError) {
            console.error(
              'Failed to check class availability:',
              availabilityError,
            )
            return Response.json(
              { error: 'Unable to check class availability.' },
              { status: 500 },
            )
          }

          if (availableCount === null) {
            console.error(`No availability row for class ${classId}`)
            return Response.json(
              { error: 'Unable to check class availability.' },
              { status: 500 },
            )
          }

          if (availableCount < uniqueChildIds.length) {
            return Response.json(
              {
                error: `Only ${availableCount} spot${
                  availableCount === 1 ? '' : 's'
                } remaining.`,
              },
              { status: 409 },
            )
          }

          /*
           * Calculate the total server-side.
           * Never trust the amount sent by the browser.
           */
          const amountCents = classData.price_cents * uniqueChildIds.length

          /*
           * Unique per order. The Stripe call below uses the order ID as its
           * idempotency key so a retried request can't create two sessions.
           * Duplicate submissions are stopped by the pending-registration
           * check above and the unique index on registrations.
           */
          const idempotencyKey = crypto.randomUUID()

          /*
           * Create the order.
           */
          const { data: order, error: orderError } = await supabaseServer
            .from('orders')
            .insert({
              parent_id: user.id,
              amount_cents: amountCents,
              currency: classData.currency,
              status: 'pending',
              idempotency_key: idempotencyKey,
            })
            .select('id')
            .single()

          if (orderError || !order) {
            console.error('Failed to create order:', orderError)

            return Response.json(
              {
                error: 'Unable to create your registration order.',
              },
              { status: 500 },
            )
          }

          /*
           * Create one registration for every selected child.
           */
          const registrationRows = uniqueChildIds.map((childId) => ({
            child_id: childId,
            class_id: classId,
            session_id: sessionId,
            order_id: order.id,
            status: 'pending' as const,
          }))

          const { error: registrationsInsertError } = await supabaseServer
            .from('registrations')
            .insert(registrationRows)

          if (registrationsInsertError) {
            console.error(
              'Failed to create registrations:',
              registrationsInsertError,
            )

            await payments.releaseOrder(order.id, 'failed')

            if (registrationsInsertError.code === UNIQUE_VIOLATION) {
              // Another checkout for the same child landed first.
              return Response.json(
                {
                  error:
                    'One or more selected children are already registered for this class.',
                },
                { status: 409 },
              )
            }

            return Response.json(
              {
                error: 'Unable to create the registrations.',
              },
              { status: 500 },
            )
          }

          /*
           * Re-check seats now that our rows exist. If two parents took the
           * last spots at the same moment, the later one backs out here.
           * get_class_availability counts pending rows as taken seats.
           */
          try {
            const overflow = await getSeatOverflow(classId)
            if (overflow !== null && overflow > 0) {
              await payments.releaseOrder(order.id, 'cancelled')
              return Response.json(
                { error: 'Sorry, the last spots were just taken.' },
                { status: 409 },
              )
            }
          } catch (recheckError) {
            console.error('Failed to re-check availability:', recheckError)
            await payments.releaseOrder(order.id, 'failed')
            return Response.json(
              { error: 'Unable to check class availability.' },
              { status: 500 },
            )
          }

          // Use the configured public URL; fall back to the request origin
          // only in development.
          const appUrl = (
            process.env.APP_URL ?? new URL(request.url).origin
          ).replace(/\/$/, '')

          /*
           * Create the Stripe Checkout Session.
           */
          let checkoutSession

          try {
            checkoutSession = await stripe.checkout.sessions.create(
              {
                mode: 'payment',

                line_items: [
                  {
                    price_data: {
                      currency: classData.currency,
                      product_data: {
                        name: classData.name,
                        description: `Registration for ${uniqueChildIds.length} ${
                          uniqueChildIds.length === 1 ? 'child' : 'children'
                        }`,
                      },
                      unit_amount: classData.price_cents,
                    },
                    quantity: uniqueChildIds.length,
                  },
                ],

                customer_email: parent.email,

                // Parents can enter a discount code created in /admin/discounts.
                allow_promotion_codes: true,

                metadata: {
                  order_id: order.id,
                  class_id: classId,
                  session_id: sessionId,
                  child_count: String(uniqueChildIds.length),
                },

                // Abandoned sessions expire and fire checkout.session.expired,
                // which releases the held registrations.
                expires_at:
                  Math.floor(Date.now() / 1000) + CHECKOUT_TTL_MINUTES * 60,

                success_url: `${appUrl}/classes/${classId}/register/success?session_id={CHECKOUT_SESSION_ID}`,

                cancel_url: `${appUrl}/classes/${classId}/register`,
              },
              {
                idempotencyKey: `checkout-order-${order.id}`,
              },
            )
          } catch (stripeError) {
            console.error(
              'Failed to create Stripe Checkout Session:',
              stripeError,
            )

            await payments.releaseOrder(order.id, 'failed')

            return Response.json(
              {
                error: 'Unable to start payment.',
              },
              { status: 500 },
            )
          }

          /*
           * Store the Stripe Checkout Session ID.
           */
          const { error: checkoutUpdateError } = await supabaseServer
            .from('orders')
            .update({
              stripe_checkout_session_id: checkoutSession.id,
              updated_at: new Date().toISOString(),
            })
            .eq('id', order.id)

          if (checkoutUpdateError) {
            console.error(
              'Failed to store Stripe Checkout Session ID:',
              checkoutUpdateError,
            )

            // Without the session ID we can't match the payment later, so
            // close the payment page and free the children.
            try {
              await stripe.checkout.sessions.expire(checkoutSession.id)
              await payments.releaseOrder(order.id, 'failed')
            } catch (cleanupError) {
              console.error('Failed to clean up checkout:', cleanupError)
            }

            return Response.json(
              {
                error:
                  'We could not finish preparing your payment. Please try again.',
              },
              { status: 500 },
            )
          }

          return Response.json({
            checkoutUrl: checkoutSession.url,
          })
        } catch (error) {
          console.error('Checkout request failed:', error)

          return Response.json(
            {
              error: 'Unable to start checkout.',
            },
            { status: 500 },
          )
        }
      },
    },
  },
})
