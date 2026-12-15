import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowRight, BellRing, Check, Hourglass, Users } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button, ButtonLink } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { getMyWaitlist, joinWaitlist } from '@/lib/waitlist'
import type { WaitlistEntry } from '@/lib/waitlist'

interface WaitlistChild {
  id: string
  first_name: string
  last_name: string
}

function joinNames(names: string[]) {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/**
 * Gold callout for waitlist entries that were offered a spot. Links to the
 * register page (or is plain text when already there).
 */
export function SpotOpenCallout({
  classId,
  entries,
  onRegisterPage = false,
}: {
  classId: string
  entries: WaitlistEntry[]
  onRegisterPage?: boolean
}) {
  const notified = entries.filter((e) => e.status === 'notified')
  if (notified.length === 0) return null

  const names = joinNames(
    notified.map((e) => e.children?.first_name ?? 'your child'),
  )

  return (
    <div
      role="status"
      className="flex animate-in items-start gap-3 rounded-xl border border-accent-300 bg-accent-50 px-4 py-3.5 shadow-soft"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-400 text-white">
        <BellRing className="h-4 w-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">
          A spot opened for {names}
          {onRegisterPage ? '' : ' — register now'}
        </p>
        <p className="mt-0.5 text-sm text-accent-700">
          {onRegisterPage
            ? 'Complete registration soon to claim it before it goes to the next family.'
            : 'Spots are offered in waitlist order and held for a short time.'}
        </p>
        {!onRegisterPage && (
          <Link
            to="/classes/$classId/register"
            params={{ classId }}
            className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800 hover:underline"
          >
            Register now <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>
    </div>
  )
}

/**
 * Replaces Register / Continue to payment when a class is full: lets the
 * parent put children who aren't registered or already waiting on the list.
 */
export function WaitlistPanel({
  classId,
  children,
  registeredChildIds,
  entries,
  onEntriesChange,
  hideHeader = false,
  className,
}: {
  classId: string
  children: WaitlistChild[]
  registeredChildIds: Set<string>
  entries: WaitlistEntry[]
  onEntriesChange: (entries: WaitlistEntry[]) => void
  /** Hide the "This class is full" heading when the host already says so. */
  hideHeader?: boolean
  className?: string
}) {
  const [selected, setSelected] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [justJoined, setJustJoined] = useState(false)

  const activeByChild = new Map(entries.map((e) => [e.child_id, e]))
  const waiting = entries.filter((e) => e.status === 'waiting')
  const eligible = children.filter(
    (c) => !registeredChildIds.has(c.id) && !activeByChild.has(c.id),
  )

  async function handleJoin() {
    if (selected.length === 0) return
    try {
      setSubmitting(true)
      setError('')
      await joinWaitlist(classId, selected)
      onEntriesChange(await getMyWaitlist(classId))
      setSelected([])
      setJustJoined(true)
    } catch (err) {
      console.error('Failed to join waitlist:', err)
      setError('We could not add you to the waitlist. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={cn('space-y-4', className)}>
      {!hideHeader && (
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Hourglass className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-semibold text-ink">This class is full</p>
            <p className="mt-0.5 text-sm text-slate-500">
              Join the waitlist and we&apos;ll let you know as soon as a spot
              opens.
            </p>
          </div>
        </div>
      )}

      {justJoined && (
        <Alert variant="success">
          You&apos;re on the waitlist — we&apos;ll notify you when a spot opens.
        </Alert>
      )}

      {waiting.length > 0 && (
        <ul className="space-y-2">
          {waiting.map((entry) => (
            <li
              key={entry.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-sm"
            >
              <span className="truncate font-medium text-ink">
                {entry.children
                  ? `${entry.children.first_name} ${entry.children.last_name}`
                  : 'Your child'}
              </span>
              <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-brand-700">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-brand-500"
                  aria-hidden
                />
                On the waitlist
              </span>
            </li>
          ))}
        </ul>
      )}

      {children.length === 0 ? (
        <ButtonLink to="/children" variant="secondary" className="w-full">
          <Users className="h-4 w-4" /> Add a child first
        </ButtonLink>
      ) : eligible.length === 0 ? (
        waiting.length === 0 && (
          <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-500">
            All your children are already registered or waiting for this class.
          </p>
        )
      ) : (
        <div className="space-y-3">
          <p className="text-sm font-medium text-slate-700">
            {waiting.length > 0 ? 'Add another child' : 'Who should we add?'}
          </p>
          <div className="space-y-2">
            {eligible.map((child) => {
              const isSelected = selected.includes(child.id)
              return (
                <button
                  key={child.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() =>
                    setSelected((current) =>
                      current.includes(child.id)
                        ? current.filter((id) => id !== child.id)
                        : [...current, child.id],
                    )
                  }
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition',
                    isSelected
                      ? 'border-brand-500 bg-brand-50/60 ring-4 ring-brand-500/10'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50',
                  )}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-900 text-xs font-bold text-white">
                    {child.first_name[0]}
                    {child.last_name[0]}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">
                    {child.first_name} {child.last_name}
                  </span>
                  <span
                    className={cn(
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors',
                      isSelected
                        ? 'border-brand-600 bg-brand-600 text-white'
                        : 'border-slate-300 bg-white',
                    )}
                    aria-hidden
                  >
                    {isSelected && (
                      <Check className="h-3 w-3" strokeWidth={3} />
                    )}
                  </span>
                </button>
              )
            })}
          </div>

          {error && <Alert variant="error">{error}</Alert>}

          <Button
            size="lg"
            className="w-full"
            disabled={selected.length === 0}
            loading={submitting}
            onClick={handleJoin}
          >
            {submitting ? 'Joining…' : 'Join the waitlist'}
          </Button>
        </div>
      )}
    </div>
  )
}
