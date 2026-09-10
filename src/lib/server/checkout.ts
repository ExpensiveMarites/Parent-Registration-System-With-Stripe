import { createServerFn } from '@tanstack/react-start'
import Stripe from 'stripe'
import { supabaseServer } from '@/lib/server/supabase'
import { stripe } from '@/lib/server/stripe'

type CreateCheckoutInput = {
  classId: string
  childIds: string[]
  sessionId: string
  accessToken: string
}

export const createCheckoutSession = createServerFn({
  method: 'POST',
})
  .validator((data: CreateCheckoutInput) => data)
  .handler(async ({ data }) => {
    const { classId, childIds, sessionId, accessToken } = data

    if (!classId || childIds.length === 0 || !sessionId) {
      throw new Error('Invalid registration details.')
    }

    /*
     * Get the authenticated parent.
     */
    const {
      data: { user },
      error: userError,
    } = await supabaseServer.auth.getUser(accessToken)

    if (userError || !user) {
      throw new Error('Your session has expired. Please sign in again.')
    }

    /*
     * Verify the parent profile exists.
     */
    const { data: profile, error: profileError } = await supabaseServer
      .from('profiles')
      .select('id, role')
      .eq('id', user.id)
      .maybeSingle()

    if (profileError) {
      console.error('Failed to load profile:', profileError)
      throw new Error('Unable to verify your account.')
    }

    if (!profile || profile.role !== 'parent') {
      throw new Error('Only parent accounts can register children.')
    }

    /*
     * Load the class from the database.
     *
     * The browser must never be trusted for the price.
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
      throw new Error('Unable to load class.')
    }

    if (!classData) {
      throw new Error('Class not found.')
    }

    if (classData.status !== 'open') {
      throw new Error('This class is no longer open for registration.')
    }

    /*
     * Verify the selected session belongs to this class.
     */
    const { data: sessionData, error: sessionError } = await supabaseServer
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
      throw new Error('Unable to verify the selected session.')
    }

    if (!sessionData) {
      throw new Error('Selected session is invalid.')
    }

    if (
      sessionData.status !== 'scheduled' &&
      sessionData.status !== 'rescheduled'
    ) {
      throw new Error('Selected session is not available.')
    }

    /*
     * Verify that every selected child belongs
     * to the authenticated parent.
     */
    const { data: children, error: childrenError } = await supabaseServer
      .from('children')
      .select('id, first_name, last_name')
      .eq('parent_id', user.id)
      .in('id', childIds)

    if (childrenError) {
      console.error('Failed to load children:', childrenError)
      throw new Error('Unable to validate selected children.')
    }

    if (!children || children.length !== childIds.length) {
      throw new Error('One or more selected children are invalid.')
    }

    /*
     * Prevent duplicate registrations.
     */
    const { data: existingRegistrations, error: existingError } =
      await supabaseServer
        .from('registrations')
        .select('child_id')
        .eq('class_id', classId)
        .in('child_id', childIds)
        .neq('status', 'cancelled')

    if (existingError) {
      console.error('Failed to check existing registrations:', existingError)

      throw new Error('Unable to check existing registrations.')
    }

    if (existingRegistrations && existingRegistrations.length > 0) {
      throw new Error(
        'One or more selected children are already registered for this class.',
      )
    }

    /*
     * Check class capacity again on the server.
     */
    const { data: availability, error: availabilityError } =
      await supabaseServer.rpc('get_class_availability', {
        p_class_id: classId,
      })

    if (availabilityError) {
      console.error('Failed to check class availability:', availabilityError)

      throw new Error('Unable to check class availability.')
    }

    const availableCount = availability?.[0]?.available_count ?? 0

    if (childIds.length > availableCount) {
      throw new Error(
        `Only ${availableCount} spot${
          availableCount === 1 ? '' : 's'
        } remaining.`,
      )
    }

    /*
     * Calculate the amount on the server.
     */
    const totalAmountCents = classData.price_cents * childIds.length

    /*
     * Generate an idempotency key for this registration attempt.
     */
    const idempotencyKey = crypto.randomUUID()

    /*
     * Create the order first.
     */
    const { data: order, error: orderError } = await supabaseServer
      .from('orders')
      .insert({
        parent_id: user.id,
        amount_cents: totalAmountCents,
        currency: classData.currency,
        status: 'pending',
        idempotency_key: idempotencyKey,
      })
      .select('id')
      .single()

    if (orderError || !order) {
      console.error('Failed to create order:', orderError)
      throw new Error('Unable to create your order.')
    }

    /*
     * Create pending registrations for every selected child.
     */
    const registrationRows = childIds.map((childId) => ({
      child_id: childId,
      class_id: classId,
      order_id: sessionId,
      status: 'pending' as const,
    }))

    const { error: registrationError } = await supabaseServer
      .from('registrations')
      .insert(registrationRows)

    if (registrationError) {
      console.error('Failed to create registrations:', registrationError)

      /*
       * Clean up the order if registration creation fails.
       */
      await supabaseServer.from('orders').delete().eq('id', order.id)

      throw new Error('Unable to create your registrations.')
    }

    /*
     * Create the Stripe Checkout Session.
     */
    let checkoutSession: Stripe.Checkout.Session

    try {
      checkoutSession = await stripe.checkout.sessions.create({
        mode: 'payment',

        line_items: [
          {
            quantity: childIds.length,

            price_data: {
              currency: classData.currency,
              unit_amount: classData.price_cents,

              product_data: {
                name: classData.name,
                description: 'After-school class registration',
              },
            },
          },
        ],

        metadata: {
          order_id: order.id,
          class_id: classId,
          session_id: sessionId,
        },

        success_url:
          `${process.env.APP_URL}/classes/${classId}/register/success` +
          `?session_id={CHECKOUT_SESSION_ID}`,

        cancel_url: `${process.env.APP_URL}/classes/${classId}/register`,
      })
    } catch (stripeError) {
      console.error('Failed to create Stripe Checkout Session:', stripeError)

      /*
       * Mark the order as failed.
       */
      await supabaseServer
        .from('orders')
        .update({
          status: 'failed',
          updated_at: new Date().toISOString(),
        })
        .eq('id', order.id)

      /*
       * Cancel the pending registrations.
       */
      await supabaseServer
        .from('registrations')
        .update({
          status: 'cancelled',
          cancelled_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('order_id', order.id)

      throw new Error('Unable to start payment.')
    }

    /*
     * Save the Stripe Checkout Session ID.
     */
    const { error: updateOrderError } = await supabaseServer
      .from('orders')
      .update({
        stripe_checkout_session_id: checkoutSession.id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', order.id)

    if (updateOrderError) {
      console.error(
        'Failed to save Stripe Checkout Session ID:',
        updateOrderError,
      )

      throw new Error('Unable to finalize your order.')
    }

    if (!checkoutSession.url) {
      throw new Error('Stripe did not return a checkout URL.')
    }

    return {
      checkoutUrl: checkoutSession.url,
    }
  })
