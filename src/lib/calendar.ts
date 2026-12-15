/**
 * Calendar export helpers: RFC 5545 (.ics) files and Google Calendar links.
 *
 * Times are written as "floating" local times (no Z, no TZID) so a 3:30 PM
 * class shows at 3:30 PM in whatever calendar the parent imports it into.
 * This module is pure (no Supabase) so it can be unit tested in Node.
 */

export interface CalendarSession {
  id: string
  session_date: string
  start_time: string
  end_time: string
  status?: string | null
}

export interface ClassCalendarInput {
  className: string
  childFirstName?: string | null
  /** School name and/or address, already joined. */
  location?: string | null
  description?: string | null
  sessions: CalendarSession[]
  /** Used for DTSTAMP; defaults to now. */
  now?: Date
}

const CRLF = '\r\n'
const PRODID = '-//AfterSchool//Class Calendar//EN'
const UID_DOMAIN = 'afterschool.app'

/** Escape a TEXT value (RFC 5545 §3.3.11). */
export function escapeIcsText(value: string) {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
}

function utf8Length(char: string) {
  const code = char.codePointAt(0) ?? 0
  if (code < 0x80) return 1
  if (code < 0x800) return 2
  if (code < 0x10000) return 3
  return 4
}

/**
 * Fold a content line so no physical line is longer than 75 octets
 * (RFC 5545 §3.1). Continuation lines start with a single space, which
 * counts toward their 75 octets. Multi-byte characters are never split.
 */
export function foldIcsLine(line: string, limit = 75) {
  const parts: string[] = []
  let current = ''
  let currentBytes = 0
  let max = limit

  for (const char of line) {
    const bytes = utf8Length(char)
    if (currentBytes + bytes > max) {
      parts.push(current)
      current = ''
      currentBytes = 0
      max = limit - 1 // room for the leading space
    }
    current += char
    currentBytes += bytes
  }
  parts.push(current)

  return parts.join(`${CRLF} `)
}

function pad(value: number, length = 2) {
  return String(value).padStart(length, '0')
}

/** "2026-01-14" + "15:30:00" -> "20260114T153000" (floating local time). */
export function toIcsDateTime(date: string, time: string) {
  const [y, m, d] = date.split('-')
  const [hh = '00', mm = '00', ss = '00'] = time.split(':')
  return `${y}${m}${d}T${pad(Number(hh))}${pad(Number(mm))}${pad(Number(ss.slice(0, 2)))}`
}

/** UTC timestamp for DTSTAMP, e.g. "20261215T093000Z". */
export function toIcsUtcStamp(date: Date) {
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  )
}

export function eventTitle(className: string, childFirstName?: string | null) {
  return childFirstName?.trim()
    ? `${className} – ${childFirstName.trim()}`
    : className
}

export function isCancelledSession(session: CalendarSession) {
  return session.status === 'cancelled'
}

/** Sessions that haven't happened yet (by date) and aren't cancelled. */
export function upcomingSessions<T extends CalendarSession>(
  sessions: T[],
  today: string = localDateString(new Date()),
) {
  return sessions
    .filter((s) => !isCancelledSession(s) && s.session_date >= today)
    .sort((a, b) =>
      `${a.session_date}T${a.start_time}`.localeCompare(
        `${b.session_date}T${b.start_time}`,
      ),
    )
}

/** Local calendar date as YYYY-MM-DD (not UTC, unlike toISOString). */
export function localDateString(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Build a VCALENDAR with one VEVENT per non-cancelled session. */
export function buildClassIcs({
  className,
  childFirstName,
  location,
  description,
  sessions,
  now = new Date(),
}: ClassCalendarInput) {
  const stamp = toIcsUtcStamp(now)
  const summary = eventTitle(className, childFirstName)

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${PRODID}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(summary)}`,
  ]

  for (const session of sessions) {
    if (isCancelledSession(session)) continue
    lines.push(
      'BEGIN:VEVENT',
      `UID:session-${session.id}@${UID_DOMAIN}`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${toIcsDateTime(session.session_date, session.start_time)}`,
      `DTEND:${toIcsDateTime(session.session_date, session.end_time)}`,
      `SUMMARY:${escapeIcsText(summary)}`,
    )
    if (location?.trim()) {
      lines.push(`LOCATION:${escapeIcsText(location.trim())}`)
    }
    if (description?.trim()) {
      lines.push(`DESCRIPTION:${escapeIcsText(description.trim())}`)
    }
    lines.push('END:VEVENT')
  }

  lines.push('END:VCALENDAR')

  return lines.map((line) => foldIcsLine(line)).join(CRLF) + CRLF
}

/** "Art & Design: Term 1" -> "Art & Design - Term 1.ics" (safe for all OSes). */
export function icsFileName(className: string) {
  const base = className
    .replace(/[\\/:*?"<>|]+/g, ' - ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.-]+|[\s.-]+$/g, '')
  return `${base || 'class'}.ics`
}

/** Trigger a browser download of an .ics file. */
export function downloadIcs(fileName: string, content: string) {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.rel = 'noopener'
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Give the browser a moment to start the download before revoking.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Google Calendar "add event" link for a single session. */
export function googleCalendarUrl({
  title,
  session,
  location,
  details,
}: {
  title: string
  session: CalendarSession
  location?: string | null
  details?: string | null
}) {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${toIcsDateTime(session.session_date, session.start_time)}/${toIcsDateTime(session.session_date, session.end_time)}`,
  })
  if (location?.trim()) params.set('location', location.trim())
  if (details?.trim()) params.set('details', details.trim())
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

/** "School name, 1 Main St" from a school row, skipping empty parts. */
export function schoolLocation(
  school?: { name?: string | null; address?: string | null } | null,
) {
  return [school?.name, school?.address]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(', ')
}
