import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Hourglass } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import { getMyWaitlist, leaveWaitlist } from '@/lib/waitlist'
import type { WaitlistEntry } from '@/lib/waitlist'

/**
 * The family's active waitlist entries with a "Leave" action. Renders
 * nothing while loading, on error, or when there are no entries.
 */
export function WaitlistCard() {
  const [entries, setEntries] = useState<WaitlistEntry[]>([])
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [leavingId, setLeavingId] = useState<string | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getMyWaitlist()
      .then((rows) => {
        if (active) setEntries(rows)
      })
      .catch((err) => console.error('Failed to load waitlist:', err))
    return () => {
      active = false
    }
  }, [])

  // Drop the "Confirm" state if the parent doesn't follow through.
  useEffect(() => {
    if (!confirmingId) return
    const timer = setTimeout(() => setConfirmingId(null), 4000)
    return () => clearTimeout(timer)
  }, [confirmingId])

  async function handleLeave(entry: WaitlistEntry) {
    if (confirmingId !== entry.id) {
      setConfirmingId(entry.id)
      return
    }
    try {
      setLeavingId(entry.id)
      setError('')
      await leaveWaitlist(entry.id)
      setEntries((current) => current.filter((e) => e.id !== entry.id))
    } catch (err) {
      console.error('Failed to leave waitlist:', err)
      setError('Could not leave the waitlist. Please try again.')
    } finally {
      setLeavingId(null)
      setConfirmingId(null)
    }
  }

  if (entries.length === 0) return null

  return (
    <Card className="animate-in p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-base font-bold text-ink">
          <Hourglass className="h-4 w-4 text-accent-500" />
          Waitlists
        </h2>
        <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
          {entries.length}
        </span>
      </div>

      <ul className="divide-y divide-slate-100">
        {entries.map((entry) => {
          const spotOpen = entry.status === 'notified'
          const confirming = confirmingId === entry.id
          return (
            <li key={entry.id} className="py-3 first:pt-0 last:pb-0">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    to="/classes/$classId"
                    params={{ classId: entry.class_id }}
                    className="block truncate text-sm font-semibold text-ink hover:text-brand-700"
                  >
                    {entry.classes?.name ?? 'Class'}
                  </Link>
                  <p className="truncate text-xs text-slate-500">
                    {entry.children
                      ? `${entry.children.first_name} ${entry.children.last_name}`
                      : 'Your child'}
                  </p>
                </div>
                {spotOpen ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-accent-50 px-2.5 py-1 text-xs font-semibold text-accent-700 ring-1 ring-inset ring-accent-400/40">
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-accent-400"
                      aria-hidden
                    />
                    Spot open
                  </span>
                ) : (
                  <Badge variant="neutral" dot className="shrink-0">
                    Waiting
                  </Badge>
                )}
              </div>

              <div className="mt-1.5 flex items-center justify-between gap-3">
                {spotOpen ? (
                  <Link
                    to="/classes/$classId/register"
                    params={{ classId: entry.class_id }}
                    className="text-xs font-semibold text-brand-700 hover:underline"
                  >
                    Register now
                  </Link>
                ) : (
                  <span aria-hidden />
                )}
                <button
                  type="button"
                  onClick={() => handleLeave(entry)}
                  disabled={leavingId === entry.id}
                  aria-label={
                    confirming
                      ? `Confirm leaving the ${entry.classes?.name ?? 'class'} waitlist`
                      : `Leave the ${entry.classes?.name ?? 'class'} waitlist`
                  }
                  className={cn(
                    'rounded-md px-1.5 py-0.5 text-xs font-medium transition-colors disabled:opacity-50',
                    confirming
                      ? 'bg-red-50 text-red-700 hover:bg-red-100'
                      : 'text-slate-500 hover:text-red-600',
                  )}
                >
                  {leavingId === entry.id
                    ? 'Leaving…'
                    : confirming
                      ? 'Confirm leave'
                      : 'Leave'}
                </button>
              </div>
            </li>
          )
        })}
      </ul>

      {error && (
        <p role="alert" className="mt-3 text-xs text-red-700">
          {error}
        </p>
      )}
    </Card>
  )
}
