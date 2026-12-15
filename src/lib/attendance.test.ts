import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

const { ageOn, countAttendance, pickDefaultSession } =
  await import('@/lib/attendance')

const s = (session_date: string) => ({ session_date })

describe('pickDefaultSession', () => {
  it("prefers today's session", () => {
    expect(
      pickDefaultSession(
        [s('2026-12-08'), s('2026-12-15'), s('2026-12-22')],
        '2026-12-15',
      ),
    ).toEqual(s('2026-12-15'))
  })

  it('falls back to the nearest past session', () => {
    expect(
      pickDefaultSession(
        [s('2026-12-22'), s('2026-12-01'), s('2026-12-08')],
        '2026-12-15',
      ),
    ).toEqual(s('2026-12-08'))
  })

  it('uses the first upcoming session when none are past', () => {
    expect(
      pickDefaultSession([s('2027-01-12'), s('2027-01-05')], '2026-12-15'),
    ).toEqual(s('2027-01-05'))
    expect(pickDefaultSession([], '2026-12-15')).toBeNull()
  })
})

describe('ageOn', () => {
  it('counts whole years', () => {
    expect(ageOn('2018-12-16', '2026-12-15')).toBe(7)
    expect(ageOn('2018-12-15', '2026-12-15')).toBe(8)
    expect(ageOn(null, '2026-12-15')).toBeNull()
  })
})

describe('countAttendance', () => {
  it('tallies marks and unmarked children', () => {
    expect(
      countAttendance(['a', 'b', 'c', 'd'], {
        a: 'present',
        b: 'late',
        c: 'present',
      }),
    ).toEqual({ present: 2, late: 1, absent: 0, unmarked: 1 })
  })
})
