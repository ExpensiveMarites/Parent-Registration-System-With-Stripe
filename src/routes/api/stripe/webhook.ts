import { createFileRoute } from '@tanstack/react-router'
import type Stripe from 'stripe'

import { stripe } from '@/lib/server/stripe'
import { supabaseServer } from '@/lib/server/supabase'
import { applyCheckoutEvent, supabasePaymentStore } from '@/lib/server/payments'

const payments = supabasePaymentStore(supabaseServer)

/**
 * Stripe events this endpoint acts on. Enable all of them for the webhook
 * in the Stripe dashboard.
 */
const CHECKOUT_EVENTS = new Set([
  'checkout.session.completed',
  'checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed',
  'checkout.session.expired',
])

export const Route = createFileRoute('/api/stripe/webhook')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const signature = request.headers.get('stripe-signature')

        if (!signature) {
          return new Response('Missing Stripe signature', { status: 400 })
        }

        const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET

        if (!webhookSecret) {
          console.error('STRIPE_WEBHOOK_SECRET is not configured.')
          return new Response('Webhook configuration error', { status: 500 })
        }

        const body = await request.text()

        let event: Stripe.Event

        try {
          event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
        } catch (error) {
          console.error('Stripe webhook signature verification failed:', error)
          return new Response('Invalid Stripe signature', { status: 400 })
        }

        if (!CHECKOUT_EVENTS.has(event.type)) {
          return Response.json({ received: true })
        }

        try {
          const session = event.data.object as Stripe.Checkout.Session
          const outcome = await applyCheckoutEvent(
            payments,
            event.type,
            {
              ...session,
              payment_intent:
                typeof session.payment_intent === 'string'
                  ? session.payment_intent
                  : (session.payment_intent?.id ?? null),
            },
            {
              // Webhook payloads only carry the promotion code's ID.
              resolvePromotionCode: async (id) =>
                (await stripe.promotionCodes.retrieve(id)).code,
            },
          )

          if (outcome.kind === 'needs_review') {
            // Money arrived but doesn't match what we expected. Don't confirm
            // automatically and don't make Stripe retry forever: flag it.
            console.error(
              `[payments] NEEDS REVIEW: order ${outcome.orderId} (Stripe session ${session.id}): ${outcome.reason}`,
            )
          }

          return Response.json({ received: true, outcome: outcome.kind })
        } catch (error) {
          // A 500 makes Stripe retry the event later, which is what we want
          // for temporary database errors.
          console.error('Stripe webhook processing failed:', error)
          return new Response('Webhook processing failed', { status: 500 })
        }
      },
    },
  },
})
