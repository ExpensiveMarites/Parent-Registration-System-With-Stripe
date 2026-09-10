import { supabase } from '@/lib/supabase'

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
    })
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
  },
) {
  const { data, error } = await supabase
    .from('classes')
    .update(input)
    .eq('id', classId)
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

export async function approveCancellationRequest(requestId: string) {
  const { error } = await supabase.rpc('approve_cancellation_request', {
    p_request_id: requestId,
  })

  if (error) {
    console.error('Failed to approve cancellation request:', error)

    throw new Error(error.message)
  }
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
  const reg = Array.isArray(raw.registrations) ? raw.registrations[0] ?? null : raw.registrations ?? null

  return {
    ...raw,
    registrations: reg
      ? {
          ...reg,
          children: Array.isArray(reg.children)
            ? reg.children[0] ?? null
            : reg.children ?? null,
          classes: Array.isArray(reg.classes)
            ? reg.classes[0] ?? null
            : reg.classes ?? null,
          sessions: Array.isArray(reg.sessions)
            ? reg.sessions[0] ?? null
            : reg.sessions ?? null,
          orders: Array.isArray(reg.orders)
            ? reg.orders[0] ?? null
            : reg.orders ?? null,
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
