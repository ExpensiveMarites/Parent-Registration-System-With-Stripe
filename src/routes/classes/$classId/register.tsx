import { createFileRoute, Link, Outlet, useMatch } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowLeft,
  CalendarDays,
  CalendarRange,
  Check,
  Clock,
  Loader2,
  Lock,
  MapPin,
  RotateCw,
} from 'lucide-react'
import { ParentPortalLayout } from '@/components/layout/ParentPortalLayout'
import { ClassImage } from '@/components/classes/ClassImage'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { cn } from '@/lib/cn'
import { supabase } from '@/lib/supabase'
import { getMyWaitlist } from '@/lib/waitlist'
import type { WaitlistEntry } from '@/lib/waitlist'
import {
  SpotOpenCallout,
  WaitlistPanel,
} from '@/components/class-details/WaitlistPanel'
import {
  getClassById,
  getClassAvailability,
  getMyChildren,
  getMyRegistrationsForClass,
  getSessionsByClassId,
} from '@/lib/classes'

export const Route = createFileRoute('/classes/$classId/register')({
  component: RegisterClassPage,
})

function formatDayOfWeek(day: number) {
  const days = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ]

  return days[day] ?? 'Unknown'
}

function formatTime(time: string) {
  const [hours, minutes] = time.split(':').map(Number)

  const date = new Date()
  date.setHours(hours)
  date.setMinutes(minutes)

  return date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatDate(dateString: string) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatCurrency(amountCents: number, currency: string) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(amountCents / 100)
}

function StepCard({
  step,
  title,
  description,
  done,
  children,
}: {
  step: number
  title: string
  description: string
  done?: boolean
  children: ReactNode
}) {
  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-start gap-3.5">
        <span
          className={cn(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-colors',
            done ? 'bg-brand-500 text-white' : 'bg-brand-600 text-white',
          )}
          aria-hidden
        >
          {done ? <Check className="h-4 w-4" /> : step}
        </span>
        <div>
          <h2 className="text-base font-bold text-ink">
            <span className="sr-only">Step {step}: </span>
            {title}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">{description}</p>
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </Card>
  )
}

function Notice({
  tone,
  title,
  children,
}: {
  tone: 'neutral' | 'danger' | 'warning'
  title: string
  children?: ReactNode
}) {
  return (
    <div
      className={cn(
        'rounded-xl border px-4 py-3 text-sm',
        tone === 'danger' && 'border-red-200 bg-red-50 text-red-800',
        tone === 'warning' && 'border-amber-200 bg-amber-50 text-amber-900',
        tone === 'neutral' && 'border-slate-200 bg-slate-50 text-slate-700',
      )}
    >
      <p className="font-semibold">{title}</p>
      {children && <p className="mt-0.5 opacity-90">{children}</p>}
    </div>
  )
}

function SelectMark({
  selected,
  round,
}: {
  selected: boolean
  round?: boolean
}) {
  return (
    <span
      className={cn(
        'flex h-5 w-5 shrink-0 items-center justify-center border-2 transition-colors',
        round ? 'rounded-full' : 'rounded-md',
        selected
          ? 'border-brand-600 bg-brand-600 text-white'
          : 'border-slate-300 bg-white',
      )}
      aria-hidden
    >
      {selected && <Check className="h-3 w-3" strokeWidth={3} />}
    </span>
  )
}

function RegisterClassPage() {
  const { classId } = Route.useParams()
  const successMatch = useMatch({
    from: '/classes/$classId/register/success',
    shouldThrow: false,
  })

  const [classData, setClassData] = useState<any>(null)
  const [children, setChildren] = useState<any[]>([])
  const [registrations, setRegistrations] = useState<any[]>([])
  const [sessions, setSessions] = useState<any[]>([])
  const [availability, setAvailability] = useState<any>(null)
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([])

  const [selectedChildIds, setSelectedChildIds] = useState<string[]>([])
  const [selectedSessionId, setSelectedSessionId] = useState('')

  const [loading, setLoading] = useState(true)

  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadRegistrationData() {
      try {
        setLoading(true)
        setError('')

        const [
          classResult,
          childrenResult,
          registrationsResult,
          sessionsResult,
          availabilityResult,
          waitlistResult,
        ] = await Promise.all([
          getClassById(classId),
          getMyChildren(),
          getMyRegistrationsForClass(classId),
          getSessionsByClassId(classId),
          getClassAvailability(classId),
          // The waitlist is an extra; never let it block registration.
          getMyWaitlist(classId).catch((err) => {
            console.error('Failed to load waitlist:', err)
            return [] as WaitlistEntry[]
          }),
        ])

        if (!classResult) {
          setError('Class not found.')
          return
        }

        setClassData(classResult)
        setChildren(childrenResult ?? [])
        setRegistrations(registrationsResult ?? [])
        setSessions(sessionsResult ?? [])
        setAvailability(availabilityResult)
        setWaitlist(waitlistResult)

        // A child offered a spot from the waitlist is who the parent came
        // here to register, so start with them selected.
        const offered = waitlistResult
          .filter((entry) => entry.status === 'notified')
          .map((entry) => entry.child_id)
        if (offered.length > 0) setSelectedChildIds(offered)
      } catch (error) {
        console.error('Failed to load registration page:', error)

        setError('Unable to load registration information right now.')
      } finally {
        setLoading(false)
      }
    }

    loadRegistrationData()
  }, [classId])

  if (successMatch) {
    return <Outlet />
  }

  if (loading) {
    return (
      <ParentPortalLayout>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2
            className="h-8 w-8 animate-spin text-brand-600"
            aria-label="Loading registration"
          />
        </div>
      </ParentPortalLayout>
    )
  }

  if (error || !classData) {
    return (
      <ParentPortalLayout>
        <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
          <EmptyState
            icon={<RotateCw />}
            title="Unable to register"
            description={error || 'Class not found.'}
            action={
              <ButtonLink
                to="/classes/$classId"
                params={{ classId }}
                variant="secondary"
              >
                <ArrowLeft className="h-4 w-4" /> Back to class
              </ButtonLink>
            }
          />
        </main>
      </ParentPortalLayout>
    )
  }

  const registeredChildIds = new Set(
    registrations
      // A 'pending' registration is an unfinished checkout; the server
      // releases it if it was abandoned, so those children stay selectable.
      .filter(
        (registration) =>
          registration.status !== 'cancelled' &&
          registration.status !== 'pending',
      )
      .map((registration) => registration.child_id),
  )

  const eligibleChildren = children.filter(
    (child) => !registeredChildIds.has(child.id),
  )

  // Unknown availability is treated as full; the server has the final say.
  const availableCount = availability?.available_count ?? 0

  const classIsOpen = classData.status === 'open'

  const classHasSpace = availableCount > 0

  const selectableSessions = sessions.filter(
    (session) =>
      session.status === 'scheduled' || session.status === 'rescheduled',
  )

  const isFull = classIsOpen && !classHasSpace

  const canContinue =
    classIsOpen &&
    classHasSpace &&
    selectedChildIds.length > 0 &&
    selectedSessionId !== ''

  const totalAmountCents = classData.price_cents * selectedChildIds.length

  const selectedChildren = children.filter((child) =>
    selectedChildIds.includes(child.id),
  )
  const selectedSession = selectedSessionId
    ? sessions.find((item) => item.id === selectedSessionId)
    : undefined

  const startCheckout = async () => {
    try {
      setCheckoutLoading(true)
      setError('')

      const {
        data: { session },
      } = await supabase.auth.getSession()

      if (!session?.access_token) {
        throw new Error('Your session has expired. Please sign in again.')
      }

      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          classId,
          childIds: selectedChildIds,
          sessionId: selectedSessionId,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Failed to start checkout.')
      }

      if (!result.checkoutUrl) {
        throw new Error('Checkout URL was not returned.')
      }

      window.location.href = result.checkoutUrl
    } catch (error) {
      console.error('Failed to start checkout:', error)

      setError(
        error instanceof Error ? error.message : 'Unable to start checkout.',
      )
    } finally {
      setCheckoutLoading(false)
    }
  }

  return (
    <ParentPortalLayout>
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="animate-in">
          <Link
            to="/classes/$classId"
            params={{ classId }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-brand-700"
          >
            <ArrowLeft className="h-4 w-4" /> Back to class
          </Link>

          <h1 className="mt-4 text-2xl font-bold text-ink">Register a child</h1>
          <p className="text-sm text-slate-500">
            Choose who&apos;s joining{' '}
            <span className="font-medium text-slate-700">{classData.name}</span>
            , pick a session, then continue to secure payment.
          </p>
        </div>

        {classIsOpen && classHasSpace && (
          <SpotOpenCallout
            classId={classId}
            entries={waitlist}
            onRegisterPage
          />
        )}

        <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
          <div className="min-w-0 space-y-6">
            {/* Step 1: Child Selection */}
            <StepCard
              step={1}
              title={isFull ? 'Join the waitlist' : 'Choose children'}
              description={
                isFull
                  ? 'This class is full. Choose who should wait for the next spot.'
                  : 'Select one or more children to register for this class.'
              }
              done={!isFull && selectedChildIds.length > 0}
            >
              {!classIsOpen ? (
                <Notice tone="neutral" title="Registration is closed." />
              ) : !classHasSpace ? (
                <WaitlistPanel
                  classId={classId}
                  children={children}
                  registeredChildIds={registeredChildIds}
                  entries={waitlist}
                  onEntriesChange={setWaitlist}
                  hideHeader
                />
              ) : eligibleChildren.length === 0 ? (
                <Notice tone="warning" title="No eligible children found.">
                  Your children may already be registered for this class.
                </Notice>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {eligibleChildren.map((child) => {
                    const selected = selectedChildIds.includes(child.id)

                    return (
                      <button
                        key={child.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setSelectedChildIds((current) =>
                            current.includes(child.id)
                              ? current.filter((id) => id !== child.id)
                              : [...current, child.id],
                          )
                        }}
                        className={cn(
                          'flex w-full items-center gap-3 rounded-xl border p-4 text-left transition',
                          selected
                            ? 'border-brand-500 bg-brand-50/60 ring-4 ring-brand-500/10'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50',
                        )}
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-900 text-sm font-bold text-white">
                          {child.first_name?.[0]}
                          {child.last_name?.[0]}
                        </span>

                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-ink">
                            {child.first_name} {child.last_name}
                          </span>

                          {child.date_of_birth && (
                            <span className="mt-0.5 block text-xs text-slate-500">
                              Born {formatDate(child.date_of_birth)}
                            </span>
                          )}
                        </span>

                        <SelectMark selected={selected} />
                      </button>
                    )
                  })}
                </div>
              )}
            </StepCard>

            {/* Steps 2–3 only make sense when there's a seat to book. */}
            {!isFull && (
              <>
                {/* Step 2: Session Selection */}
                <StepCard
                  step={2}
                  title="Choose a session"
                  description="Pick the session you want your child to attend."
                  done={selectedSessionId !== ''}
                >
                  {selectableSessions.length === 0 ? (
                    <Notice
                      tone="neutral"
                      title="No sessions are currently available."
                    >
                      Please check the class schedule for more information.
                    </Notice>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {sessions.map((session) => {
                        const isCancelled = session.status === 'cancelled'
                        const isRescheduled = session.status === 'rescheduled'
                        const selected = selectedSessionId === session.id

                        return (
                          <button
                            key={session.id}
                            type="button"
                            disabled={isCancelled}
                            aria-pressed={selected}
                            onClick={() => {
                              if (!isCancelled) {
                                setSelectedSessionId(session.id)
                              }
                            }}
                            className={cn(
                              'w-full rounded-xl border p-4 text-left transition',
                              isCancelled
                                ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-70'
                                : selected
                                  ? 'border-brand-500 bg-brand-50/60 ring-4 ring-brand-500/10'
                                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50',
                            )}
                          >
                            <div className="flex items-start gap-3">
                              <SelectMark selected={selected} round />

                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p
                                    className={cn(
                                      'text-sm font-semibold',
                                      isCancelled
                                        ? 'text-slate-400 line-through'
                                        : 'text-ink',
                                    )}
                                  >
                                    {formatDate(session.session_date)}
                                  </p>

                                  <Badge
                                    variant={
                                      isCancelled
                                        ? 'danger'
                                        : isRescheduled
                                          ? 'warning'
                                          : 'success'
                                    }
                                    dot
                                  >
                                    {isCancelled
                                      ? 'Cancelled'
                                      : isRescheduled
                                        ? 'Rescheduled'
                                        : 'Scheduled'}
                                  </Badge>
                                </div>

                                {!isCancelled && (
                                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                                    <Clock className="h-3.5 w-3.5" />
                                    {formatTime(session.start_time)} –{' '}
                                    {formatTime(session.end_time)}
                                  </p>
                                )}

                                {isRescheduled &&
                                  session.original_session_date && (
                                    <p className="mt-1.5 text-xs text-amber-700">
                                      Originally scheduled for{' '}
                                      {formatDate(
                                        session.original_session_date,
                                      )}
                                    </p>
                                  )}

                                {isCancelled && (
                                  <p className="mt-1.5 text-xs text-red-700">
                                    This session is cancelled and cannot be
                                    selected.
                                  </p>
                                )}
                              </div>
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </StepCard>

                {/* Step 3: Review */}
                <StepCard
                  step={3}
                  title="Review"
                  description="Check the details below, then continue to payment."
                  done={canContinue}
                >
                  <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200/70 text-sm">
                    <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:justify-between sm:gap-4">
                      <dt className="text-slate-500">Class</dt>
                      <dd className="font-semibold text-ink sm:text-right">
                        {classData.name}
                        {classData.schools?.name && (
                          <span className="block text-xs font-normal text-slate-500">
                            {classData.schools.name}
                          </span>
                        )}
                      </dd>
                    </div>
                    <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:justify-between sm:gap-4">
                      <dt className="text-slate-500">Schedule</dt>
                      <dd className="font-semibold text-ink sm:text-right">
                        Every {formatDayOfWeek(classData.day_of_week)},{' '}
                        {formatTime(classData.start_time)} –{' '}
                        {formatTime(classData.end_time)}
                      </dd>
                    </div>
                    <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:justify-between sm:gap-4">
                      <dt className="text-slate-500">Children</dt>
                      <dd
                        className={cn(
                          'sm:text-right',
                          selectedChildren.length > 0
                            ? 'font-semibold text-ink'
                            : 'text-slate-400',
                        )}
                      >
                        {selectedChildren.length > 0
                          ? selectedChildren
                              .map(
                                (child) =>
                                  `${child.first_name} ${child.last_name}`,
                              )
                              .join(', ')
                          : 'None selected'}
                      </dd>
                    </div>
                    <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:justify-between sm:gap-4">
                      <dt className="text-slate-500">Session</dt>
                      <dd
                        className={cn(
                          'sm:text-right',
                          selectedSession
                            ? 'font-semibold text-ink'
                            : 'text-slate-400',
                        )}
                      >
                        {selectedSession
                          ? `${formatDate(selectedSession.session_date)}`
                          : 'Not selected'}
                      </dd>
                    </div>
                  </dl>
                </StepCard>
              </>
            )}
          </div>

          {/* Summary */}
          <aside className="lg:sticky lg:top-24">
            <Card className="overflow-hidden">
              <div className="flex items-center gap-3.5 border-b border-slate-100 p-5">
                <ClassImage
                  name={classData.name}
                  imageUrl={classData.image_url}
                  className="h-16 w-16 shrink-0 rounded-lg"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Order summary
                  </p>
                  <h2 className="mt-0.5 truncate text-base font-bold text-ink">
                    {classData.name}
                  </h2>
                  {classData.schools?.name && (
                    <p className="flex items-center gap-1 truncate text-xs text-slate-500">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {classData.schools.name}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2 border-b border-slate-100 px-5 py-4 text-sm text-slate-600">
                <p className="flex items-center gap-2.5">
                  <CalendarDays className="h-4 w-4 text-slate-400" />
                  Every {formatDayOfWeek(classData.day_of_week)}
                </p>
                <p className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 text-slate-400" />
                  {formatTime(classData.start_time)} to{' '}
                  {formatTime(classData.end_time)}
                </p>
                <p className="flex items-center gap-2.5">
                  <CalendarRange className="h-4 w-4 text-slate-400" />
                  {formatDate(classData.start_date)} –{' '}
                  {formatDate(classData.end_date)}
                </p>
              </div>

              <div className="space-y-3 p-5">
                {selectedChildren.length > 0 ? (
                  <ul className="space-y-2">
                    {selectedChildren.map((child) => (
                      <li
                        key={child.id}
                        className="flex justify-between gap-4 text-sm"
                      >
                        <span className="truncate text-slate-600">
                          {child.first_name} {child.last_name}
                        </span>
                        <span className="font-medium text-ink">
                          {formatCurrency(
                            classData.price_cents,
                            classData.currency,
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="flex justify-between gap-4 text-sm">
                    <span className="text-slate-500">Price per child</span>
                    <span className="font-medium text-ink">
                      {formatCurrency(
                        classData.price_cents,
                        classData.currency,
                      )}
                    </span>
                  </div>
                )}

                <div className="flex justify-between gap-4 text-sm">
                  <span className="text-slate-500">Session</span>
                  <span className="text-right font-medium text-ink">
                    {selectedSessionId
                      ? (() => {
                          const session = sessions.find(
                            (item) => item.id === selectedSessionId,
                          )

                          return session
                            ? `${formatDate(session.session_date)}`
                            : 'Not selected'
                        })()
                      : 'Not selected'}
                  </span>
                </div>

                <div className="flex justify-between gap-4 text-sm">
                  <span className="text-slate-500">Available spots</span>
                  <span
                    className={cn(
                      'font-semibold',
                      availableCount > 0 ? 'text-emerald-600' : 'text-red-600',
                    )}
                  >
                    {availableCount}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-3">
                  <span className="text-sm font-semibold text-ink">
                    Total
                    {selectedChildIds.length > 0 && (
                      <span className="font-normal text-slate-500">
                        {' '}
                        ({selectedChildIds.length}{' '}
                        {selectedChildIds.length === 1 ? 'child' : 'children'})
                      </span>
                    )}
                  </span>
                  <span className="font-display text-2xl font-extrabold text-ink">
                    {formatCurrency(totalAmountCents, classData.currency)}
                  </span>
                </div>

                {error && <Alert variant="error">{error}</Alert>}

                {isFull ? (
                  <p className="rounded-xl bg-slate-50 px-4 py-3 text-center text-sm text-slate-600">
                    This class is full. Join the waitlist and we&apos;ll notify
                    you when a spot opens.
                  </p>
                ) : (
                  <Button
                    size="lg"
                    className="w-full"
                    disabled={!canContinue || checkoutLoading}
                    loading={checkoutLoading}
                    onClick={startCheckout}
                  >
                    {checkoutLoading
                      ? 'Starting payment...'
                      : 'Continue to Payment'}
                  </Button>
                )}

                {!isFull && (
                  <p className="flex items-center justify-center gap-1.5 text-center text-xs text-slate-500">
                    <Lock className="h-3 w-3" />
                    You will review your registration before payment is
                    processed.
                  </p>
                )}
              </div>
            </Card>
          </aside>
        </div>
      </main>
    </ParentPortalLayout>
  )
}
