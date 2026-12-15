import { supabase } from '@/lib/supabase'

export type AttendanceStatus = 'present' | 'late' | 'absent'

export type AttendanceClass = {
  id: string
  name: string
  status: string
  day_of_week: number | null
  start_time: string | null
  end_time: string | null
}

export type AttendanceSession = {
  id: string
  class_id: string
  session_date: string
  start_time: string | null
  end_time: string | null
  status: 'scheduled' | 'cancelled' | 'rescheduled'
}

export type RosterEntry = {
  registration_id: string
  status: 'confirmed' | 'cancellation_requested'
  child: {
    id: string
    first_name: string
    last_name: string
    date_of_birth: string | null
  } | null
}

export type AttendanceRecord = {
  registration_id: string
  status: AttendanceStatus
  marked_at: string
}

function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null
  return value ?? null
}

export async function getAttendanceClasses() {
  const { data, error } = await supabase
    .from('classes')
    .select('id, name, status, day_of_week, start_time, end_time')
    .order('name', { ascending: true })

  if (error) throw new Error(error.message)
  return data as AttendanceClass[]
}

export async function getClassSessions(classId: string) {
  const { data, error } = await supabase
    .from('sessions')
    .select('id, class_id, session_date, start_time, end_time, status')
    .eq('class_id', classId)
    .order('session_date', { ascending: true })

  if (error) throw new Error(error.message)
  return data as AttendanceSession[]
}

/** Children currently enrolled in the class (confirmed or cancel requested). */
export async function getClassRoster(classId: string) {
  const { data, error } = await supabase
    .from('registrations')
    .select('id, status, children ( id, first_name, last_name, date_of_birth )')
    .eq('class_id', classId)
    .in('status', ['confirmed', 'cancellation_requested'])

  if (error) throw new Error(error.message)

  const roster: RosterEntry[] = data.map((row) => ({
    registration_id: row.id as string,
    status: row.status as RosterEntry['status'],
    child: one(row.children as RosterEntry['child'] | RosterEntry['child'][]),
  }))

  return roster.sort((a, b) =>
    childName(a.child).localeCompare(childName(b.child)),
  )
}

export async function getSessionAttendance(sessionId: string) {
  const { data, error } = await supabase
    .from('attendance')
    .select('registration_id, status, marked_at')
    .eq('session_id', sessionId)

  if (error) throw new Error(error.message)
  return data as AttendanceRecord[]
}

/** Upserts one status per registration for the session. */
export async function saveAttendance(
  sessionId: string,
  entries: ReadonlyArray<{
    registrationId: string
    status: AttendanceStatus
  }>,
  markedBy: string,
) {
  if (entries.length === 0) return
  const markedAt = new Date().toISOString()
  const { error } = await supabase.from('attendance').upsert(
    entries.map((entry) => ({
      session_id: sessionId,
      registration_id: entry.registrationId,
      status: entry.status,
      marked_by: markedBy,
      marked_at: markedAt,
    })),
    { onConflict: 'session_id,registration_id' },
  )

  if (error) throw new Error(error.message)
}

/* ------------------------------------------------------------------ */
/* Pure helpers                                                        */
/* ------------------------------------------------------------------ */

export function childName(child: RosterEntry['child']) {
  if (!child) return 'Unknown child'
  return `${child.first_name} ${child.last_name}`.trim()
}

/** YYYY-MM-DD in the browser's local time zone. */
export function localDateKey(date: Date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * Today's session if there is one, else the nearest past session, else the
 * first upcoming one. Sessions may be in any order.
 */
export function pickDefaultSession<T extends { session_date: string }>(
  sessions: readonly T[],
  today: string = localDateKey(),
): T | null {
  if (sessions.length === 0) return null
  const sorted = [...sessions].sort((a, b) =>
    a.session_date.localeCompare(b.session_date),
  )
  const exact = sorted.find((s) => s.session_date === today)
  if (exact) return exact
  const past = sorted.filter((s) => s.session_date < today)
  if (past.length > 0) return past[past.length - 1]
  return sorted[0]
}

/** Whole years between a YYYY-MM-DD birth date and `on` (YYYY-MM-DD). */
export function ageOn(dateOfBirth: string | null | undefined, on: string) {
  if (!dateOfBirth) return null
  const [by, bm, bd] = dateOfBirth.slice(0, 10).split('-').map(Number)
  const [oy, om, od] = on.slice(0, 10).split('-').map(Number)
  if ([by, bm, bd, oy, om, od].some((n) => Number.isNaN(n))) return null
  let age = oy - by
  if (om < bm || (om === bm && od < bd)) age -= 1
  return age >= 0 ? age : null
}

export function countAttendance(
  registrationIds: readonly string[],
  marks: Readonly<Record<string, AttendanceStatus | undefined>>,
) {
  const counts = { present: 0, late: 0, absent: 0, unmarked: 0 }
  for (const id of registrationIds) {
    const status = marks[id]
    if (status) counts[status] += 1
    else counts.unmarked += 1
  }
  return counts
}
