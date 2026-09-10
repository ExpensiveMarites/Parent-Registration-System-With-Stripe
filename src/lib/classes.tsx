import { supabase } from '@/lib/supabase'
import type { Child } from '@/lib/types'

export async function getSchools() {
  const { data, error } = await supabase
    .from('schools')
    .select(
      `
      id,
      name,
      address
    `,
    )
    .order('name')

  if (error) {
    throw error
  }

  return data
}

export async function getOpenClasses() {
  const { data, error } = await supabase
    .from('classes')
    .select(
      `
      id,
      school_id,
      name,
      description,
      capacity,
      price_cents,
      currency,
      start_date,
      end_date,
      day_of_week,
      start_time,
      end_time,
      status,
      schools (
        id,
        name,
        address
      )
    `,
    )
    .eq('status', 'open')
    .order('start_date')
    .order('name')

  if (error) {
    throw error
  }

  return data
}

export async function getClassById(classId: string) {
  const { data, error } = await supabase
    .from('classes')
    .select(
      `
      id,
      school_id,
      name,
      description,
      capacity,
      price_cents,
      currency,
      start_date,
      end_date,
      day_of_week,
      start_time,
      end_time,
      status,
      schools (
        id,
        name,
        address
      )
    `,
    )
    .eq('id', classId)
    .maybeSingle()

  if (error) {
    throw error
  }

  return data
}

export async function getSessionsByClassId(classId: string) {
  const { data, error } = await supabase
    .from('sessions')
    .select(
      `
      id,
      class_id,
      session_date,
      start_time,
      end_time,
      status,
      original_session_date,
      original_start_time,
      original_end_time
    `,
    )
    .eq('class_id', classId)
    .order('session_date', {
      ascending: true,
    })
    .order('start_time', {
      ascending: true,
    })

  if (error) {
    throw error
  }

  return data
}

export async function getClassAvailability(classId: string) {
  const { data, error } = await supabase.rpc('get_class_availability', {
    p_class_id: classId,
  })

  if (error) {
    throw error
  }

  return data?.[0] ?? null
}

export async function getMyChildren() {
  const { data, error } = await supabase
    .from('children')
    .select(
      `
      id,
      first_name,
      last_name,
      date_of_birth
    `,
    )
    .order('first_name')
    .order('last_name')

  if (error) {
    throw error
  }

  return data ?? []
}

export async function getMyRegistrationsForClass(classId: string) {
  const { data, error } = await supabase
    .from('registrations')
    .select(
      `
      id,
      child_id,
      status
    `,
    )
    .eq('class_id', classId)

  if (error) {
    throw error
  }

  return data ?? []
}

export async function getMyRegistrationByCheckoutSession(
  checkoutSessionId: string,
) {
  const { data, error } = await supabase
    .from('orders')
    .select(
      `
      id,
      status,
      stripe_checkout_session_id,
      amount_cents,
      currency,
      registrations (
        id,
        status,
        child_id,
        class_id,
        session_id
      )
    `,
    )
    .eq('stripe_checkout_session_id', checkoutSessionId)
    .maybeSingle()

  if (error) {
    throw error
  }

  return data
}

export async function getMyChildrenWithRegistrations(): Promise<Child[]> {
  const { data, error } = await supabase
    .from('children')
    .select(
      `
      id,
      first_name,
      last_name,
      date_of_birth,

      registrations (
        id,
        child_id,
        class_id,
        session_id,
        order_id,
        status,

        cancellation_requests (
          id,
          reason,
          status,
          requested_at,
          reviewed_at
        ),

        classes (
          id,
          name,
          description,
          price_cents,
          currency,

          schools (
            id,
            name,
            address
          )
        ),

        sessions (
          id,
          class_id,
          session_date,
          start_time,
          end_time,
          status,
          original_session_date,
          original_start_time,
          original_end_time
        )
      )
    `,
    )
    .order('first_name')
    .order('last_name')

  if (error) {
    console.error('Failed to load children with registrations:', error)
    throw error
  }

  console.log('CHILDREN WITH REGISTRATIONS:', data)

  if (!data || data.length === 0) {
    return []
  }

  return data.map((child) => ({
    ...child,
    registrations: (child.registrations ?? []).map((registration) => ({
      ...registration,
      classes: normalizeSingle(registration.classes),
      sessions: normalizeSingle(registration.sessions),
    })),
  }))
}

function normalizeSingle<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) {
    return value[0] ?? null
  }

  return value ?? null
}

export async function requestCancellation(
  registrationId: string,
  reason?: string,
) {
  const { data, error } = await supabase
    .from('cancellation_requests')
    .insert({
      registration_id: registrationId,
      reason: reason?.trim() || null,
    })
    .select(
      `
      id,
      registration_id,
      reason,
      status,
      requested_at,
      reviewed_at,
      created_at,
      updated_at
    `,
    )
    .single()

  if (error) {
    throw error
  }

  return data
}

export async function getMyCancellationRequests() {
  const { data, error } = await supabase
    .from('cancellation_requests')
    .select(
      `
      id,
      registration_id,
      reason,
      status,
      requested_at,
      reviewed_at,
      created_at,
      updated_at
    `,
    )
    .order('requested_at', {
      ascending: false,
    })

  if (error) {
    throw error
  }

  return data ?? []
}
