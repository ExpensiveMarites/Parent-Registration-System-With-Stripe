import { supabase } from '@/lib/supabase'
import type {
  CreateDiscountInput,
  DiscountCode,
  DiscountListResponse,
} from '@/lib/discounts'

function normalizeSchool(
  school:
    | { id: string; name: string }[]
    | { id: string; name: string }
    | null
    | undefined,
) {
  if (Array.isArray(school)) {
    return school[0] ?? null
  }

  return school ?? null
}

function normalizeClass(raw: any): AdminClass {
  return {
    ...raw,
    schools: normalizeSchool(raw.schools),
  }
}

export async function isAdmin() {
  const { data, error } = await supabase.rpc('is_admin')

  if (error) {
    console.error('Failed to verify admin access:', error)
    return false
  }

  return data === true
}

export async function getAdminDashboardStats() {
  const today = new Date().toISOString().split('T')[0]

  const [
    schoolsResult,
    openClassesResult,
    upcomingSessionsResult,
    activeRegistrationsResult,
    pendingCancellationsResult,
  ] = await Promise.all([
    supabase.from('schools').select('id', { count: 'exact', head: true }),

    supabase
      .from('classes')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'open'),

    supabase
      .from('sessions')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'scheduled')
      .gte('session_date', today),

    supabase
      .from('registrations')
      .select('id', { count: 'exact', head: true })
      .in('status', ['pending', 'confirmed', 'cancellation_requested']),

    supabase
      .from('cancellation_requests')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending'),
  ])

  const errors = [
    schoolsResult.error,
    openClassesResult.error,
    upcomingSessionsResult.error,
    activeRegistrationsResult.error,
    pendingCancellationsResult.error,
  ].filter(Boolean)

  if (errors.length > 0) {
    throw errors[0]
  }

  return {
    schools: schoolsResult.count ?? 0,
    openClasses: openClassesResult.count ?? 0,
    upcomingSessions: upcomingSessionsResult.count ?? 0,
    activeRegistrations: activeRegistrationsResult.count ?? 0,
    pendingCancellations: pendingCancellationsResult.count ?? 0,
  }
}

export type AdminClass = {
  id: string
  school_id: string
  name: string
  description: string | null
  capacity: number
  price_cents: number
  currency: string
  start_date: string
  end_date: string
  day_of_week: number
  start_time: string
  end_time: string
  status: 'draft' | 'open' | 'closed' | 'cancelled'
  /** Uploaded class photo (null/absent until one is uploaded). */
  image_url?: string | null
  schools: {
    id: string
    name: string
  } | null
}

export type AdminSchool = {
  id: string
  name: string
  address: string | null
}

export async function getAdminClasses() {
  const { data, error } = await supabase
    .from('classes')
    .select(
      `
      *,
      schools (
        id,
        name
      )
    `,
    )
    .order('start_date', { ascending: true })
    .order('name', { ascending: true })

  if (error) {
    throw error
  }

  return (data ?? []).map(normalizeClass)
}

export async function getAdminSchools() {
  const { data, error } = await supabase
    .from('schools')
    .select(
      `
      id,
      name,
      address
    `,
    )
    .order('name', { ascending: true })

  if (error) {
    throw error
  }

  return (data ?? []) as AdminSchool[]
}

export async function createAdminClass(input: {
  school_id: string
  name: string
  description: string | null
  capacity: number
  price_cents: number
  currency: string
  start_date: string
  end_date: string
  day_of_week: number
  start_time: string
  end_time: string
  status: 'draft' | 'open' | 'closed' | 'cancelled'
  image_url?: string | null
}) {
  const { data, error } = await supabase
    .from('classes')
    .insert({
      school_id: input.school_id,
      name: input.name,
      description: input.description,
      capacity: input.capacity,
      price_cents: input.price_cents,
      currency: input.currency,
      start_date: input.start_date,
      end_date: input.end_date,
      day_of_week: input.day_of_week,
      start_time: input.start_time,
      end_time: input.end_time,
      status: input.status,
      // Only send image_url when provided, so this works before the column exists.
      ...(input.image_url !== undefined ? { image_url: input.image_url } : {}),
    })
    .select(
      `
      *,
      schools (
        id,
        name
      )
    `,
    )
    .single()

  if (error) {
    throw error
  }

  return normalizeClass(data)
}

export async function updateAdminClass(
  classId: string,
  input: {
    school_id: string
    name: string
    description: string | null
    capacity: number
    price_cents: number
    currency: string
    start_date: string
    end_date: string
    day_of_week: number
    start_time: string
    end_time: string
    status: 'draft' | 'open' | 'closed' | 'cancelled'
    image_url?: string | null
  },
) {
  // Only send image_url when provided, so this works before the column exists.
  const { image_url, ...rest } = input
  const payload = image_url !== undefined ? { ...rest, image_url } : rest

  const { data, error } = await supabase
    .from('classes')
    .update(payload)
    .eq('id', classId)
    .select(
      `
      *,
      schools (
        id,
        name
      )
    `,
    )
    .single()

  if (error) {
    throw error
  }

  return normalizeClass(data)
}

// export type AdminSession = {
//   id: string
//   class_id: string
//   session_date: string
//   start_time: string
//   end_time: string
//   status: 'scheduled' | 'cancelled' | 'rescheduled'
//   original_session_date: string | null
//   original_session_start_time: string | null
//   original_session_end_time: string | null
//   created_at: string
//   updated_at: string
// }

export type AdminSession = {
  id: string
  class_id: string
  session_date: string
  start_time: string
  end_time: string
  status: 'scheduled' | 'cancelled' | 'rescheduled'
  created_at: string
  updated_at: string
}

// export async function getAdminSessions(classId: string) {
//   const { data, error } = await supabase
//     .from('sessions')
//     .select(
//       `
//       id,
//       class_id,
//       session_date,
//       start_time,
//       end_time,
//       status,
//       original_session_date,
//       original_session_start_time,
//       original_session_end_time,
//       created_at,
//       updated_at
//     `,
//     )
//     .eq('class_id', classId)
//     .order('session_date', { ascending: true })

//   if (error) {
//     throw new Error(error.message)
//   }

//   return data as AdminSession[]
// }

export async function getAdminSessions(classId: string) {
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
      created_at,
      updated_at
    `,
    )
    .eq('class_id', classId)
    .order('session_date', { ascending: true })

  if (error) {
    throw new Error(error.message)
  }

  return (data ?? []) as AdminSession[]
}

export async function createAdminSession(input: {
  class_id: string
  session_date: string
  start_time: string
  end_time: string
  status: 'scheduled' | 'cancelled' | 'rescheduled'
}) {
  const { data, error } = await supabase
    .from('sessions')
    .insert({
      class_id: input.class_id,
      session_date: input.session_date,
      start_time: input.start_time,
      end_time: input.end_time,
      status: input.status,
    })
    .select(
      `
      id,
      class_id,
      session_date,
      start_time,
      end_time,
      status,
      created_at,
      updated_at
    `,
    )
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return data as AdminSession
}

// export async function generateAdminSessions(classId: string) {
//   const { data: classData, error: classError } = await supabase
//     .from('classes')
//     .select(
//       `
//       id,
//       start_date,
//       end_date,
//       day_of_week,
//       start_time,
//       end_time
//     `,
//     )
//     .eq('id', classId)
//     .single()

//   if (classError) {
//     throw new Error(classError.message)
//   }

//   const sessions: Array<{
//     class_id: string
//     session_date: string
//     start_time: string
//     end_time: string
//     status: 'scheduled'
//   }> = []

//   const current = new Date(`${classData.start_date}T00:00:00`)
//   const end = new Date(`${classData.end_date}T00:00:00`)

//   while (current <= end) {
//     if (current.getDay() === classData.day_of_week) {
//       sessions.push({
//         class_id: classId,
//         session_date: current.toISOString().slice(0, 10),
//         start_time: classData.start_time,
//         end_time: classData.end_time,
//         status: 'scheduled',
//       })
//     }

//     current.setDate(current.getDate() + 1)
//   }

//   if (sessions.length === 0) {
//     return []
//   }

//   const { data, error } = await supabase.from('sessions').upsert(sessions, {
//     onConflict: 'class_id,session_date',
//     ignoreDuplicates: true,
//   }).select(`
//     id,
//     class_id,
//     session_date,
//     start_time,
//     end_time,
//     status,
//     created_at,
//     updated_at
//   `)

//   if (error) {
//     throw new Error(error.message)
//   }

//   return data as AdminSession[]
// }

// export async function cancelAdminSession(sessionId: string) {
//   const { data, error } = await supabase
//     .from('sessions')
//     .update({
//       status: 'cancelled',
//       updated_at: new Date().toISOString(),
//     })
//     .eq('id', sessionId)
//     .select(
//       `
//       id,
//       class_id,
//       session_date,
//       start_time,
//       end_time,
//       status,
//       original_session_date,
//       original_session_start_time,
//       original_session_end_time,
//       created_at,
//       updated_at
//     `,
//     )
//     .single()

//   if (error) {
//     throw new Error(error.message)
//   }

//   return data as AdminSession
// }

export async function cancelAdminSession(sessionId: string) {
  const { data, error } = await supabase
    .from('sessions')
    .update({
      status: 'cancelled',
      updated_at: new Date().toISOString(),
    })
    .eq('id', sessionId)
    .select(
      `
      id,
      class_id,
      session_date,
      start_time,
      end_time,
      status,
      created_at,
      updated_at
    `,
    )
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return data as AdminSession
}

export async function rescheduleAdminSession(
  sessionId: string,
  sessionDate: string,
  startTime: string,
  endTime: string,
) {
  const { data, error } = await supabase
    .from('sessions')
    .update({
      session_date: sessionDate,
      start_time: startTime,
      end_time: endTime,
      status: 'rescheduled',
      updated_at: new Date().toISOString(),
    })
    .eq('id', sessionId)
    .select(
      `
      id,
      class_id,
      session_date,
      start_time,
      end_time,
      status,
      created_at,
      updated_at
    `,
    )
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return data as AdminSession
}

function normalizeRegistration(raw: any): AdminRegistration {
  const child = Array.isArray(raw.children)
    ? (raw.children[0] ?? null)
    : (raw.children ?? null)

  return {
    ...raw,
    children: child
      ? {
          ...child,
          profiles: Array.isArray(child.profiles)
            ? (child.profiles[0] ?? null)
            : (child.profiles ?? null),
        }
      : null,
  }
}

export type AdminRegistration = {
  id: string
  child_id: string
  class_id: string
  session_id: string | null
  order_id: string
  status: 'pending' | 'confirmed' | 'cancellation_requested' | 'cancelled'
  registered_at: string
  cancelled_at: string | null
  created_at: string
  updated_at: string

  children: {
    id: string
    first_name: string
    last_name: string
    profiles: {
      id: string
      full_name: string
      email: string
    } | null
  } | null

  classes: {
    id: string
    name: string
  } | null

  sessions: {
    id: string
    session_date: string
    start_time: string
    end_time: string
    status: 'scheduled' | 'cancelled' | 'rescheduled'
  } | null

  orders: {
    id: string
    status: 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded'
    amount_cents: number
    currency: string
  } | null
}

export async function getAdminRegistrations() {
  const { data, error } = await supabase
    .from('registrations')
    .select(
      `
      id,
      child_id,
      class_id,
      session_id,
      order_id,
      status,
      registered_at,
      cancelled_at,
      created_at,
      updated_at,

      children (
        id,
        first_name,
        last_name,
        profiles (
          id,
          full_name,
          email
        )
      ),

      classes (
        id,
        name
      ),

      sessions (
        id,
        session_date,
        start_time,
        end_time,
        status
      ),

      orders (
        id,
        status,
        amount_cents,
        currency
      )
      `,
    )
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(error.message)
  }

  return (data ?? []).map(normalizeRegistration)
}

/** Calls an admin-only server route with the signed-in user's token. */
async function adminApiFetch<T>(
  path: string,
  init: { method?: 'GET' | 'POST'; body?: unknown } = {},
): Promise<T> {
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session?.access_token) {
    throw new Error('Your session has expired. Please sign in again.')
  }

  const response = await fetch(path, {
    method: init.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      ...(init.body !== undefined
        ? { 'Content-Type': 'application/json' }
        : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  })

  const data = (await response.json().catch(() => null)) as
    (T & { error?: string }) | null

  if (!response.ok || !data) {
    throw new Error(data?.error || 'Request failed. Please try again.')
  }

  return data
}

export type ApproveCancellationResult = {
  approved: true
  refunded: boolean
  amountCents?: number
  currency?: string
  refundId?: string
  /** Why no automatic refund was needed (not paid, already refunded, ...). */
  reason?: string
  /** The refund was attempted but failed: refund manually in Stripe. */
  error?: string
  /** Refund went through but something after it did not. */
  warning?: string
}

/**
 * Approve a cancellation and refund the child's share automatically.
 * Calling it again for an approved request retries a refund that failed.
 */
export async function approveCancellationRequest(requestId: string) {
  return adminApiFetch<ApproveCancellationResult>(
    '/api/admin/cancellations/approve',
    { method: 'POST', body: { requestId } },
  )
}

export type RegistrationRefund = {
  id: string
  refund_cents: number | null
  refunded_at: string | null
  stripe_refund_id: string | null
}

/**
 * Refund details for the given registrations. Returns an empty map if they
 * can't be loaded (e.g. before the refund columns exist) so pages still work.
 */
export async function getRegistrationRefunds(registrationIds: string[]) {
  const refunds = new Map<string, RegistrationRefund>()
  if (registrationIds.length === 0) return refunds

  const { data, error } = await supabase
    .from('registrations')
    .select('id, refund_cents, refunded_at, stripe_refund_id')
    .in('id', registrationIds)

  if (error) {
    console.error('Failed to load refund details:', error)
    return refunds
  }

  for (const row of data as RegistrationRefund[]) {
    refunds.set(row.id, row)
  }
  return refunds
}

/* Discount codes (Stripe promotion codes, managed via /api/admin/discounts) */

export async function getDiscountCodes() {
  return adminApiFetch<DiscountListResponse>('/api/admin/discounts')
}

export async function createDiscountCode(input: CreateDiscountInput) {
  const { code } = await adminApiFetch<{ code: DiscountCode }>(
    '/api/admin/discounts',
    { method: 'POST', body: input },
  )
  return code
}

export async function deactivateDiscountCode(id: string) {
  const { code } = await adminApiFetch<{ code: DiscountCode }>(
    '/api/admin/discounts',
    { method: 'POST', body: { action: 'deactivate', id } },
  )
  return code
}

export async function rejectCancellationRequest(requestId: string) {
  const { error } = await supabase.rpc('reject_cancellation_request', {
    p_request_id: requestId,
  })

  if (error) {
    console.error('Failed to reject cancellation request:', error)

    throw new Error(error.message)
  }
}
function normalizeCancellationRequest(raw: any): AdminCancellationRequest {
  const reg = Array.isArray(raw.registrations)
    ? (raw.registrations[0] ?? null)
    : (raw.registrations ?? null)

  return {
    ...raw,
    registrations: reg
      ? {
          ...reg,
          children: Array.isArray(reg.children)
            ? (reg.children[0] ?? null)
            : (reg.children ?? null),
          classes: Array.isArray(reg.classes)
            ? (reg.classes[0] ?? null)
            : (reg.classes ?? null),
          sessions: Array.isArray(reg.sessions)
            ? (reg.sessions[0] ?? null)
            : (reg.sessions ?? null),
          orders: Array.isArray(reg.orders)
            ? (reg.orders[0] ?? null)
            : (reg.orders ?? null),
        }
      : null,
  }
}

export type AdminCancellationRequest = {
  id: string
  registration_id: string
  reason: string | null
  status: 'pending' | 'approved' | 'rejected'
  requested_at: string
  reviewed_at: string | null
  created_at: string
  updated_at: string

  registrations: {
    id: string
    child_id: string
    class_id: string
    session_id: string | null
    order_id: string

    status: 'pending' | 'confirmed' | 'cancellation_requested' | 'cancelled'

    children: {
      id: string
      first_name: string
      last_name: string

      profiles: {
        id: string
        full_name: string
        email: string
      } | null
    } | null

    classes: {
      id: string
      name: string
    } | null

    sessions: {
      id: string
      session_date: string
      start_time: string
      end_time: string
      status: 'scheduled' | 'cancelled' | 'rescheduled'
    } | null

    orders: {
      id: string
      status: 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded'
      amount_cents: number
      currency: string
    } | null
  } | null
}

export async function getAdminCancellationRequests() {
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
      updated_at,

      registrations (
        id,
        child_id,
        class_id,
        session_id,
        order_id,
        status,

        children (
          id,
          first_name,
          last_name,

          profiles (
            id,
            full_name,
            email
          )
        ),

        classes (
          id,
          name
        ),

        sessions (
          id,
          session_date,
          start_time,
          end_time,
          status
        ),

        orders (
          id,
          status,
          amount_cents,
          currency
        )
      )
      `,
    )
    .order('requested_at', { ascending: false })

  if (error) {
    console.error('Failed to load admin cancellation requests:', error)

    throw new Error(error.message)
  }

  return (data ?? []).map(normalizeCancellationRequest)
}
