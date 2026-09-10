import { createFileRoute } from '@tanstack/react-router'
import Stripe from 'stripe'

import { stripe } from '@/lib/server/stripe'
import { supabaseServer } from '@/lib/server/supabase'

export const Route = createFileRoute('/api/stripe/webhook')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const signature = request.headers.get('stripe-signature')

        if (!signature) {
          return new Response('Missing Stripe signature', {
            status: 400,
          })
        }

        const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET

        if (!webhookSecret) {
          console.error('STRIPE_WEBHOOK_SECRET is not configured.')

          return new Response('Webhook configuration error', {
            status: 500,
          })
        }

        const body = await request.text()

        let event: Stripe.Event

        try {
          event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
        } catch (error) {
          console.error('Stripe webhook signature verification failed:', error)

          return new Response('Invalid Stripe signature', {
            status: 400,
          })
        }

        console.log('Stripe webhook received:', event.type)

        try {
          switch (event.type) {
            case 'checkout.session.completed': {
              const session = event.data.object as Stripe.Checkout.Session

              console.log('Checkout session completed:', session.id)

              const orderId = session.metadata?.order_id

              if (!orderId) {
                console.error('CHECKOUT DEBUG: Missing order_id metadata', {
                  sessionId: session.id,
                  metadata: session.metadata,
                })

                return new Response('Missing order metadata', {
                  status: 400,
                })
              }

              if (session.payment_status !== 'paid') {
                console.log(`Checkout session ${session.id} is not paid yet.`)

                break
              }

              const paymentIntentId =
                typeof session.payment_intent === 'string'
                  ? session.payment_intent
                  : (session.payment_intent?.id ?? null)

              const { error } = await supabaseServer.rpc('confirm_paid_order', {
                p_order_id: orderId,
                p_checkout_session_id: session.id,
                p_payment_intent_id: paymentIntentId,
              })

              if (error) {
                console.error('Failed to confirm paid order:', error)

                return new Response('Failed to confirm order', {
                  status: 500,
                })
              }

              console.log(`Order ${orderId} confirmed successfully.`)

              break
            }

            default:
              console.log(`Unhandled Stripe event: ${event.type}`)
          }

          return Response.json({
            received: true,
          })
        } catch (error) {
          console.error(
            'CHECKOUT DEBUG: Stripe webhook processing failed:',
            error,
          )

          return new Response('Webhook processing failed', {
            status: 500,
          })
        }
      },
    },
  },
})
