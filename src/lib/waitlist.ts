import { supabase } from '@/lib/supabase'

export type WaitlistStatus = 'waiting' | 'notified' | 'enrolled' | 'removed'

export interface WaitlistEntry {
  id: string
  class_id: string
  child_id: string
  status: WaitlistStatus
  notified_at: string | null
  created_at: string
  classes: { id: string; name: string } | null
  children: { id: string; first_name: string; last_name: string } | null
}

/** Entries that still hold a place in the queue. */
export const ACTIVE_WAITLIST_STATUSES: WaitlistStatus[] = [
  'waiting',
  'notified',
]

function single<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null
  return value ?? null
}

/**
 * The signed-in parent's active waitlist entries (RLS limits rows to their
 * own), oldest first. Pass a classId to narrow to one class.
 */
export async function getMyWaitlist(
  classId?: string,
): Promise<WaitlistEntry[]> {
  let query = supabase
    .from('waitlist_entries')
    .select(
      `
      id,
      class_id,
      child_id,
      status,
      notified_at,
      created_at,
      classes ( id, name ),
      children ( id, first_name, last_name )
    `,
    )
    .in('status', ACTIVE_WAITLIST_STATUSES)
    .order('created_at', { ascending: true })

  if (classId) query = query.eq('class_id', classId)

  const { data, error } = await query
  if (error) throw error

  return data.map((row) => ({
    ...row,
    status: row.status as WaitlistStatus,
    classes: single(row.classes),
    children: single(row.children),
  }))
}

export interface JoinWaitlistResult {
  /** Child ids added to the waitlist now. */
  joined: string[]
  /** Child ids that were already on this class's waitlist. */
  alreadyWaiting: string[]
}

/**
 * Put one or more of the parent's children on a class's waitlist. Each child
 * is inserted separately so one duplicate doesn't block the others; a unique
 * violation (23505) means that child is already on the waitlist.
 */
export async function joinWaitlist(
  classId: string,
  childIds: string[],
): Promise<JoinWaitlistResult> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError) throw userError
  if (!user) throw new Error('Please sign in to join the waitlist.')

  const result: JoinWaitlistResult = { joined: [], alreadyWaiting: [] }

  for (const childId of [...new Set(childIds)]) {
    const { error } = await supabase.from('waitlist_entries').insert({
      class_id: classId,
      child_id: childId,
      parent_id: user.id,
      status: 'waiting',
    })

    if (!error) {
      result.joined.push(childId)
    } else if (error.code === '23505') {
      result.alreadyWaiting.push(childId)
    } else {
      throw error
    }
  }

  return result
}

/** Remove an entry (the parent's own; RLS enforces it). */
export async function leaveWaitlist(entryId: string) {
  const { error } = await supabase
    .from('waitlist_entries')
    .delete()
    .eq('id', entryId)

  if (error) throw error
}
