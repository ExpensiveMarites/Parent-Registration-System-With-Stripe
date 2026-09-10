import { createFileRoute, Link, Outlet, useMatch } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { ParentPortalLayout } from '@/components/layout/ParentPortalLayout'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { supabase } from '@/lib/supabase'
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
        ] = await Promise.all([
          getClassById(classId),
          getMyChildren(),
          getMyRegistrationsForClass(classId),
          getSessionsByClassId(classId),
          getClassAvailability(classId),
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
        <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <Card className="p-8 text-center">
            <p className="text-sm text-slate-500">Loading registration...</p>
          </Card>
        </main>
      </ParentPortalLayout>
    )
  }

  if (error || !classData) {
    return (
      <ParentPortalLayout>
        <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <Card className="p-8">
            <h1 className="text-xl font-bold text-slate-900">
              Unable to register
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              {error || 'Class not found.'}
            </p>

            <Link
              to="/classes/$classId"
              params={{ classId }}
              className="mt-6 inline-block"
            >
              <Button variant="secondary">Back to Class</Button>
            </Link>
          </Card>
        </main>
      </ParentPortalLayout>
    )
  }

  const registeredChildIds = new Set(
    registrations
      .filter((registration) => registration.status !== 'cancelled')
      .map((registration) => registration.child_id),
  )

  const eligibleChildren = children.filter(
    (child) => !registeredChildIds.has(child.id),
  )

  const availableCount = availability?.available_count ?? classData.capacity

  const classIsOpen = classData.status === 'open'

  const classHasSpace = availableCount > 0

  const selectableSessions = sessions.filter(
    (session) =>
      session.status === 'scheduled' || session.status === 'rescheduled',
  )

  const canContinue =
    classIsOpen &&
    classHasSpace &&
    selectedChildIds.length > 0 &&
    selectedSessionId !== ''

  const totalAmountCents = classData.price_cents * selectedChildIds.length

  return (
    <ParentPortalLayout>
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8">
          <Link
            to="/classes/$classId"
            params={{ classId }}
            className="text-sm font-medium text-slate-500 transition hover:text-slate-900"
          >
            ← Back to Class
          </Link>

          <div className="mt-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">
              Registration
            </p>

            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
              Register a Child
            </h1>

            <p className="mt-2 text-slate-500">
              Select a child to register for this class.
            </p>
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            {/* Class Information */}
            <Card className="p-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Class
              </p>

              <h2 className="mt-2 text-2xl font-bold text-slate-900">
                {classData.name}
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                {classData.schools?.name}
              </p>

              {classData.description && (
                <p className="mt-4 text-sm leading-6 text-slate-600">
                  {classData.description}
                </p>
              )}

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Schedule
                  </p>

                  <p className="mt-2 text-sm font-semibold text-slate-900">
                    Every {formatDayOfWeek(classData.day_of_week)}
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    {formatTime(classData.start_time)} to{' '}
                    {formatTime(classData.end_time)}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Class Dates
                  </p>

                  <p className="mt-2 text-sm font-semibold text-slate-900">
                    {formatDate(classData.start_date)}
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    to {formatDate(classData.end_date)}
                  </p>
                </div>
              </div>
            </Card>

            {/* Child Selection */}
            <Card className="p-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">
                Step 1
              </p>

              <h2 className="mt-1 text-xl font-bold text-slate-900">
                Select Children
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Choose one or more children to register for this class.
              </p>

              {!classIsOpen ? (
                <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
                  <p className="font-semibold text-slate-800">
                    Registration is closed.
                  </p>
                </div>
              ) : !classHasSpace ? (
                <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-5">
                  <p className="font-semibold text-red-800">
                    This class is full.
                  </p>
                </div>
              ) : eligibleChildren.length === 0 ? (
                <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5">
                  <p className="font-semibold text-amber-900">
                    No eligible children found.
                  </p>

                  <p className="mt-1 text-sm text-amber-800">
                    Your children may already be registered for this class.
                  </p>
                </div>
              ) : (
                <div className="mt-6 space-y-3">
                  {eligibleChildren.map((child) => {
                    const selected = selectedChildIds.includes(child.id)

                    return (
                      <button
                        key={child.id}
                        type="button"
                        onClick={() => {
                          setSelectedChildIds((current) =>
                            current.includes(child.id)
                              ? current.filter((id) => id !== child.id)
                              : [...current, child.id],
                          )
                        }}
                        className={`w-full rounded-xl border p-5 text-left transition ${
                          selected
                            ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-100'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-4">
                          <div
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                              selected
                                ? 'border-emerald-600'
                                : 'border-slate-300'
                            }`}
                          >
                            {selected && (
                              <div className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                            )}
                          </div>

                          <div>
                            <p className="font-semibold text-slate-900">
                              {child.first_name} {child.last_name}
                            </p>

                            {child.date_of_birth && (
                              <p className="mt-1 text-sm text-slate-500">
                                Date of birth: {formatDate(child.date_of_birth)}
                              </p>
                            )}
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </Card>

            {/* Session Selection */}
            <Card className="p-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">
                Step 2
              </p>

              <h2 className="mt-1 text-xl font-bold text-slate-900">
                Select a Session
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Choose the session you want your child to attend.
              </p>

              {selectableSessions.length === 0 ? (
                <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
                  <p className="font-semibold text-slate-800">
                    No sessions are currently available.
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    Please check the class schedule for more information.
                  </p>
                </div>
              ) : (
                <div className="mt-6 space-y-3">
                  {sessions.map((session) => {
                    const isCancelled = session.status === 'cancelled'
                    const isRescheduled = session.status === 'rescheduled'
                    const selected = selectedSessionId === session.id

                    return (
                      <button
                        key={session.id}
                        type="button"
                        disabled={isCancelled}
                        onClick={() => {
                          if (!isCancelled) {
                            setSelectedSessionId(session.id)
                          }
                        }}
                        className={`w-full rounded-xl border p-5 text-left transition ${
                          isCancelled
                            ? 'cursor-not-allowed border-red-200 bg-red-50 opacity-70'
                            : selected
                              ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-100'
                              : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start gap-4">
                          <div
                            className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                              selected
                                ? 'border-emerald-600'
                                : 'border-slate-300'
                            }`}
                          >
                            {selected && (
                              <div className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                              <p className="font-semibold text-slate-900">
                                {formatDate(session.session_date)}
                              </p>

                              <span
                                className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${
                                  isCancelled
                                    ? 'bg-red-100 text-red-700'
                                    : isRescheduled
                                      ? 'bg-amber-100 text-amber-700'
                                      : 'bg-emerald-100 text-emerald-700'
                                }`}
                              >
                                {isCancelled
                                  ? 'Cancelled'
                                  : isRescheduled
                                    ? 'Rescheduled'
                                    : 'Scheduled'}
                              </span>
                            </div>

                            {!isCancelled && (
                              <p className="mt-2 text-sm text-slate-500">
                                {formatTime(session.start_time)} to{' '}
                                {formatTime(session.end_time)}
                              </p>
                            )}

                            {isRescheduled && session.original_session_date && (
                              <p className="mt-2 text-xs text-amber-700">
                                Originally scheduled for{' '}
                                {formatDate(session.original_session_date)}
                              </p>
                            )}

                            {isCancelled && (
                              <p className="mt-2 text-xs text-red-700">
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
            </Card>
          </div>

          {/* Summary */}
          <aside>
            <Card className="sticky top-6 p-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Registration Summary
              </p>

              <h2 className="mt-2 text-xl font-bold text-slate-900">
                {classData.name}
              </h2>

              <div className="mt-6 space-y-4 border-t border-slate-100 pt-6">
                <div className="flex justify-between gap-4">
                  <span className="text-sm text-slate-500">Children</span>

                  <span className="text-right text-sm font-semibold text-slate-900">
                    {selectedChildIds.length}
                  </span>
                </div>

                <div className="flex justify-between gap-4">
                  <span className="text-sm text-slate-500">
                    Price per child
                  </span>

                  <span className="font-semibold text-slate-900">
                    {formatCurrency(classData.price_cents, classData.currency)}
                  </span>
                </div>

                <div className="flex justify-between gap-4">
                  <span className="text-sm text-slate-500">Session</span>

                  <span className="text-right text-sm font-semibold text-slate-900">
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

                <div className="flex justify-between gap-4">
                  <span className="text-sm text-slate-500">
                    Available spots
                  </span>

                  <span className="font-semibold text-emerald-600">
                    {availableCount}
                  </span>
                </div>

                <div className="border-t border-slate-100 pt-4">
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-semibold text-slate-900">Total</span>

                    <span className="text-xl font-bold text-slate-900">
                      {formatCurrency(totalAmountCents, classData.currency)}
                    </span>
                  </div>
                </div>

                {/* <div className="flex justify-between gap-4">
                  <span className="text-sm text-slate-500">Class fee</span>

                  <span className="font-semibold text-slate-900">
                    {formatCurrency(classData.price_cents, classData.currency)}
                  </span>
                </div> */}
              </div>

              <div className="mt-6 border-t border-slate-100 pt-6">
                {error && (
                  <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4">
                    <p className="text-sm font-medium text-red-800">{error}</p>
                  </div>
                )}
                <Button
                  className="w-full"
                  disabled={!canContinue || checkoutLoading}
                  onClick={async () => {
                    try {
                      setCheckoutLoading(true)
                      setError('')

                      const {
                        data: { session },
                      } = await supabase.auth.getSession()

                      if (!session?.access_token) {
                        throw new Error(
                          'Your session has expired. Please sign in again.',
                        )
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
                        throw new Error(
                          result.error || 'Failed to start checkout.',
                        )
                      }

                      if (!result.checkoutUrl) {
                        throw new Error('Checkout URL was not returned.')
                      }

                      window.location.href = result.checkoutUrl
                    } catch (error) {
                      console.error('Failed to start checkout:', error)

                      setError(
                        error instanceof Error
                          ? error.message
                          : 'Unable to start checkout.',
                      )
                    } finally {
                      setCheckoutLoading(false)
                    }
                  }}
                >
                  {checkoutLoading
                    ? 'Starting payment...'
                    : 'Continue to Payment'}
                </Button>

                <p className="mt-3 text-center text-xs leading-5 text-slate-500">
                  You will review your registration before payment is processed.
                </p>
              </div>
            </Card>
          </aside>
        </div>
      </main>
    </ParentPortalLayout>
  )
}
