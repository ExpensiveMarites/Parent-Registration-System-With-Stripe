import { describe, expect, it } from 'vitest'
import { relativeTime } from './relativeTime'

const now = new Date('2026-12-15T12:00:00Z')
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString()

describe('relativeTime', () => {
  it('formats recent times', () => {
    expect(relativeTime(ago(10_000), now)).toBe('Just now')
    expect(relativeTime(ago(5 * 60_000), now)).toBe('5 min ago')
    expect(relativeTime(ago(3 * 3_600_000), now)).toBe('3 hr ago')
    expect(relativeTime(ago(26 * 3_600_000), now)).toBe('Yesterday')
    expect(relativeTime(ago(4 * 86_400_000), now)).toBe('4 days ago')
  })

  it('falls back to a date for older items', () => {
    expect(relativeTime(ago(30 * 86_400_000), now)).toMatch(/Nov/)
  })

  it('returns an empty string for invalid input', () => {
    expect(relativeTime('nope', now)).toBe('')
  })
})
