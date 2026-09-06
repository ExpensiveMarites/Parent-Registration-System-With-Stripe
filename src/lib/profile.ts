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
    return []
  }

  const { data: children, error: childrenError } = await supabase
    .from('children')
    .select('*')
    .eq('parent_id', user.id)
    .order('first_name', { ascending: true })

  if (childrenError) {
    throw childrenError
  }

  return children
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
