import { supabase } from '@/lib/supabase'

export type NotificationKind =
  | 'registration_confirmed'
  | 'refund_issued'
  | 'cancellation_approved'
  | 'cancellation_rejected'
  | 'session_changed'
  | 'waitlist_spot'
  | (string & {})

export type AppNotification = {
  id: string
  user_id: string
  kind: NotificationKind
  title: string
  body: string | null
  link: string | null
  read_at: string | null
  created_at: string
}

const COLUMNS = 'id, user_id, kind, title, body, link, read_at, created_at'
export const NOTIFICATION_LIMIT = 20
/** Polling fallback in case Realtime is not enabled for the table. */
export const NOTIFICATION_POLL_MS = 60_000

/** Latest notifications for the signed-in user (RLS limits rows to theirs). */
export async function listNotifications(limit = NOTIFICATION_LIMIT) {
  const { data, error } = await supabase
    .from('notifications')
    .select(COLUMNS)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw new Error(error.message)
  return data as AppNotification[]
}

export async function getUnreadCount() {
  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .is('read_at', null)

  if (error) throw new Error(error.message)
  return count ?? 0
}

/** Only read_at is updatable by users (column-level grant). */
export async function markRead(id: string) {
  const { error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', id)
    .is('read_at', null)

  if (error) throw new Error(error.message)
}

export async function markAllRead() {
  const { error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .is('read_at', null)

  if (error) throw new Error(error.message)
}

/**
 * Calls `onChange` when a new notification arrives for `userId` (Supabase
 * Realtime, if enabled for the table) and also every 60s as a fallback.
 * Returns an unsubscribe function.
 */
export function subscribeToNotifications(
  userId: string,
  onChange: (inserted?: AppNotification) => void,
) {
  const channel = supabase
    // Unique topic so a remount (e.g. StrictMode) never reuses a channel
    // that is still being torn down.
    .channel(`notifications:${userId}:${Math.random().toString(36).slice(2)}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => onChange(payload.new as AppNotification),
    )
    .subscribe()

  const interval = setInterval(() => onChange(), NOTIFICATION_POLL_MS)

  return () => {
    clearInterval(interval)
    void supabase.removeChannel(channel)
  }
}
