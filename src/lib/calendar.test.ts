import { describe, expect, it } from 'vitest'
import {
  buildClassIcs,
  escapeIcsText,
  foldIcsLine,
  googleCalendarUrl,
  icsFileName,
  toIcsDateTime,
  upcomingSessions,
} from './calendar'

const NOW = new Date(Date.UTC(2026, 11, 15, 9, 30, 5))

const sessions = [
  {
    id: 's1',
    session_date: '2027-01-12',
    start_time: '15:30:00',
    end_time: '16:45:00',
    status: 'scheduled',
  },
  {
    id: 's2',
    session_date: '2027-01-19',
    start_time: '15:30:00',
    end_time: '16:45:00',
    status: 'cancelled',
  },
  {
    id: 's3',
    session_date: '2027-01-26',
    start_time: '16:00',
    end_time: '17:00',
    status: 'rescheduled',
  },
]

function utf8Bytes(s: string) {
  return new TextEncoder().encode(s).length
}

describe('escapeIcsText', () => {
  it('escapes backslashes, semicolons, commas and newlines', () => {
    expect(escapeIcsText('a\\b;c,d\ne\r\nf')).toBe('a\\\\b\\;c\\,d\\ne\\nf')
  })

  it('leaves colons alone', () => {
    expect(escapeIcsText('Room 4: Art')).toBe('Room 4: Art')
  })
})

describe('foldIcsLine', () => {
  it('does not fold lines of 75 octets or fewer', () => {
    const line = 'X'.repeat(75)
    expect(foldIcsLine(line)).toBe(line)
  })

  it('folds long lines at 75 octets with CRLF + space', () => {
    const line = `SUMMARY:${'a'.repeat(200)}`
    const folded = foldIcsLine(line)
    const physical = folded.split('\r\n')
    expect(physical.length).toBeGreaterThan(1)
    for (const [i, part] of physical.entries()) {
      expect(utf8Bytes(part)).toBeLessThanOrEqual(75)
      if (i > 0) expect(part.startsWith(' ')).toBe(true)
    }
    // Unfolding restores the original line.
    expect(folded.replace(/\r\n /g, '')).toBe(line)
  })

  it('never splits a multi-byte character', () => {
    const line = `SUMMARY:${'é'.repeat(60)}–${'ü'.repeat(40)}`
    const folded = foldIcsLine(line)
    for (const part of folded.split('\r\n')) {
      expect(utf8Bytes(part)).toBeLessThanOrEqual(75)
      expect(part).not.toContain('�')
    }
    expect(folded.replace(/\r\n /g, '')).toBe(line)
  })
})

describe('toIcsDateTime', () => {
  it('formats floating local date-times', () => {
    expect(toIcsDateTime('2027-01-12', '15:30:00')).toBe('20270112T153000')
    expect(toIcsDateTime('2027-01-12', '9:05')).toBe('20270112T090500')
  })
})

describe('buildClassIcs', () => {
  const ics = buildClassIcs({
    className: 'Art, Craft; Design',
    childFirstName: 'Ava',
    location: 'Oak School\n12 Elm St, Springfield',
    sessions,
    now: NOW,
  })

  it('uses CRLF line endings throughout', () => {
    expect(ics.endsWith('\r\n')).toBe(true)
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/)
  })

  it('wraps events in a VCALENDAR', () => {
    const lines = ics.split('\r\n')
    expect(lines[0]).toBe('BEGIN:VCALENDAR')
    expect(lines).toContain('VERSION:2.0')
    expect(lines.some((l) => l.startsWith('PRODID:'))).toBe(true)
    expect(lines.at(-2)).toBe('END:VCALENDAR')
  })

  it('skips cancelled sessions', () => {
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2)
    expect(ics).not.toContain('session-s2@')
    expect(ics).toContain('UID:session-s1@')
    expect(ics).toContain('UID:session-s3@')
  })

  it('writes floating start/end times, DTSTAMP and escaped text', () => {
    expect(ics).toContain('DTSTART:20270112T153000')
    expect(ics).toContain('DTEND:20270112T164500')
    expect(ics).toContain('DTSTART:20270126T160000')
    expect(ics).toContain('DTSTAMP:20261215T093005Z')
    expect(ics).toContain('SUMMARY:Art\\, Craft\\; Design – Ava')
    expect(ics).toContain('LOCATION:Oak School\\n12 Elm St\\, Springfield')
  })

  it('folds long lines', () => {
    const long = buildClassIcs({
      className: 'A very long class name '.repeat(6),
      sessions: [sessions[0]],
      now: NOW,
    })
    for (const line of long.split('\r\n')) {
      expect(utf8Bytes(line)).toBeLessThanOrEqual(75)
    }
    expect(long).toContain('\r\n ')
  })

  it('omits the child name when unknown', () => {
    const plain = buildClassIcs({
      className: 'Chess',
      sessions: [sessions[0]],
      now: NOW,
    })
    expect(plain).toContain('SUMMARY:Chess\r\n')
    expect(plain).not.toContain('LOCATION:')
  })

  it('produces a stable UID per session', () => {
    const again = buildClassIcs({
      className: 'Renamed',
      sessions,
      now: new Date(),
    })
    expect(again).toContain('UID:session-s1@')
  })
})

describe('upcomingSessions', () => {
  it('drops past and cancelled sessions and sorts by time', () => {
    const result = upcomingSessions(
      [sessions[2], sessions[1], sessions[0]],
      '2027-01-13',
    )
    expect(result.map((s) => s.id)).toEqual(['s3'])
    expect(
      upcomingSessions([sessions[2], sessions[0]], '2027-01-01').map(
        (s) => s.id,
      ),
    ).toEqual(['s1', 's3'])
  })
})

describe('googleCalendarUrl', () => {
  it('builds a TEMPLATE link for one session', () => {
    const url = new URL(
      googleCalendarUrl({
        title: 'Chess – Ava',
        session: sessions[0],
        location: 'Oak School',
      }),
    )
    expect(url.origin + url.pathname).toBe(
      'https://calendar.google.com/calendar/render',
    )
    expect(url.searchParams.get('action')).toBe('TEMPLATE')
    expect(url.searchParams.get('text')).toBe('Chess – Ava')
    expect(url.searchParams.get('dates')).toBe(
      '20270112T153000/20270112T164500',
    )
    expect(url.searchParams.get('location')).toBe('Oak School')
  })
})

describe('icsFileName', () => {
  it('keeps the class name and strips unsafe characters', () => {
    expect(icsFileName('Chess Club')).toBe('Chess Club.ics')
    expect(icsFileName('Art/Design: Term 1')).toBe('Art - Design - Term 1.ics')
    expect(icsFileName('  ')).toBe('class.ics')
  })
})
