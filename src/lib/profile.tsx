import { supabase } from '@/lib/supabase'

export async function getMyProfile() {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError) {
    throw userError
  }

  if (!user) {
    return null
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  if (profileError) {
    throw profileError
  }

  return profile
}

// export async function getProfileById(profileId: string) {
//   const {
//     data: profile,
//     error,
//   } = await supabase
//     .from("profiles")
//     .select("*")
//     .eq("id", profileId)
//     .single();

//   if (error) {
//     throw error;
//   }

//   return profile;
// }

export async function getMyChildren() {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError) {
    throw userError
  }

  if (!user) {
    throw new Error('You must be logged in to view your children.')
  }

  /*
   * Get the parent's children first.
   */
  const { data: children, error: childrenError } = await supabase
    .from('children')
    .select(
      `
      id,
      first_name,
      last_name,
      date_of_birth
    `,
    )
    .eq('parent_id', user.id)
    .order('first_name')
    .order('last_name')

  if (childrenError) {
    console.error('Failed to load children:', childrenError)
    throw childrenError
  }

  if (!children || children.length === 0) {
    return []
  }

  const childIds = children.map((child) => child.id)

  /*
   * Get registrations belonging to these children.
   */
  const { data: registrations, error: registrationsError } = await supabase
    .from('registrations')
    .select(
      `
      id,
      child_id,
      class_id,
      session_id,
      order_id,
      status
    `,
    )
    .in('child_id', childIds)
    .order('created_at', {
      ascending: false,
    })

  if (registrationsError) {
    console.error('Failed to load child registrations:', registrationsError)
    throw registrationsError
  }

  if (!registrations || registrations.length === 0) {
    return children.map((child) => ({
      ...child,
      registrations: [],
    }))
  }

  const classIds = [
    ...new Set(registrations.map((registration) => registration.class_id)),
  ]

  const sessionIds = [
    ...new Set(registrations.map((registration) => registration.session_id)),
  ]

  /*
   * Get class information.
   */
  const { data: classes, error: classesError } = await supabase
    .from('classes')
    .select(
      `
      id,
      name,
      description,
      price_cents,
      currency,
      school_id,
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
    .in('id', classIds)

  if (classesError) {
    console.error('Failed to load registered classes:', classesError)
    throw classesError
  }

  /*
   * Get the exact sessions referenced by registrations.
   */
  const { data: sessions, error: sessionsError } = await supabase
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
    .in('id', sessionIds)

  if (sessionsError) {
    console.error('Failed to load registration sessions:', sessionsError)
    throw sessionsError
  }

  /*
   * Build lookup maps.
   */
  const classMap = new Map(
    (classes ?? []).map((classItem) => [classItem.id, classItem]),
  )

  const sessionMap = new Map(
    (sessions ?? []).map((session) => [session.id, session]),
  )

  /*
   * Attach class and session information
   * directly to each registration.
   */
  const registrationsWithDetails = registrations.map((registration) => ({
    ...registration,
    class: classMap.get(registration.class_id) ?? null,
    session: sessionMap.get(registration.session_id) ?? null,
  }))

  /*
   * Attach registrations to their children.
   */
  return children.map((child) => ({
    ...child,
    registrations: registrationsWithDetails.filter(
      (registration) => registration.child_id === child.id,
    ),
  }))
}

export async function createChild(input: {
  first_name: string
  last_name: string
  date_of_birth?: string
}) {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError) {
    throw userError
  }

  if (!user) {
    throw new Error('You must be logged in to create a child.')
  }

  const { data: child, error: childError } = await supabase
    .from('children')
    .insert({
      parent_id: user.id,
      first_name: input.first_name,
      last_name: input.last_name,
      date_of_birth: input.date_of_birth || null,
    })
    .select()
    .single()

  if (childError) {
    throw childError
  }

  return child
}

export async function updateChild(
  childId: string,
  input: {
    first_name: string
    last_name: string
    date_of_birth?: string
  },
) {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError) {
    throw userError
  }

  if (!user) {
    throw new Error('You must be logged in to update a child.')
  }

  const { data: child, error: childError } = await supabase
    .from('children')
    .update({
      first_name: input.first_name,
      last_name: input.last_name,
      date_of_birth: input.date_of_birth || null,
    })
    .eq('id', childId)
    .eq('parent_id', user.id)
    .select()
    .single()

  if (childError) {
    throw childError
  }

  return child
}
