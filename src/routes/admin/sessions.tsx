import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
  Ban,
  CalendarCheck,
  CalendarDays,
  CalendarX,
  Check,
  ChevronLeft,
  Clock,
  Layers,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import {
  cancelAdminSession,
  createAdminSession,
  getAdminClasses,
  getAdminSessions,
  isAdmin,
  rescheduleAdminSession,
} from '@/lib/admin'
import type { AdminClass, AdminSession } from '@/lib/admin'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Alert'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field } from '@/components/ui/Input'
import { Skeleton } from '@/components/ui/Skeleton'
import { ClassImage } from '@/components/classes/ClassImage'
import {
  AdminModal,
  AdminModalBody,
  AdminModalFooter,
  FieldLabel,
  selectClasses,
} from '@/components/admin/AdminModal'
import { DateChip } from '@/components/admin/DateChip'
import { cn } from '@/lib/cn'

export const Route = createFileRoute('/admin/sessions')({
  component: AdminSessionsPage,
})

const DAYS_OF_WEEK = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]

type FilterTab = 'all' | 'scheduled' | 'rescheduled' | 'cancelled'

function AdminSessionsPage() {
  const [classes, setClasses] = useState<AdminClass[]>([])
  const [sessions, setSessions] = useState<AdminSession[]>([])
  const [selectedClassId, setSelectedClassId] = useState('')

  const [loading, setLoading] = useState(true)
  const [sessionsLoading, setSessionsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filterTab, setFilterTab] = useState<FilterTab>('all')

  // Reschedule Modal state
  const [rescheduleSession, setRescheduleSession] =
    useState<AdminSession | null>(null)
  const [rescheduleDate, setRescheduleDate] = useState('')
  const [rescheduleStartTime, setRescheduleStartTime] = useState('')
  const [rescheduleEndTime, setRescheduleEndTime] = useState('')
  const [rescheduling, setRescheduling] = useState(false)

  // Add Session Modal state
  const [showAddModal, setShowAddModal] = useState(false)
  const [sessionDate, setSessionDate] = useState('')
  const [sessionStartTime, setSessionStartTime] = useState('')
  const [sessionEndTime, setSessionEndTime] = useState('')
  const [sessionStatus, setSessionStatus] = useState<
    'scheduled' | 'cancelled' | 'rescheduled'
  >('scheduled')
  const [creatingSession, setCreatingSession] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      try {
        setLoading(true)
        setError(null)

        const admin = await isAdmin()
        if (!admin) {
          throw new Error('You do not have permission to access this page.')
        }

        const data = await getAdminClasses()
        setClasses(data)

        if (data.length > 0) {
          setSelectedClassId(data[0].id)
        }
      } catch (err) {
        console.error('Failed to load admin sessions:', err)
        setError(
          err instanceof Error ? err.message : 'Failed to load sessions.',
        )
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [])

  async function loadSessions(classId = selectedClassId) {
    if (!classId) {
      setSessions([])
      return
    }

    try {
      setSessionsLoading(true)
      setError(null)
      const data = await getAdminSessions(classId)
      setSessions(data)
    } catch (err) {
      console.error('Failed to load sessions:', err)
      setError(err instanceof Error ? err.message : 'Failed to load sessions.')
    } finally {
      setSessionsLoading(false)
    }
  }

  useEffect(() => {
    if (selectedClassId) {
      loadSessions(selectedClassId)
    }
  }, [selectedClassId])

  const selectedClass =
    classes.find((item) => item.id === selectedClassId) ?? null

  // Pre-fill time when opening Add Modal from selected class defaults
  function openAddModal() {
    setCreateError(null)
    if (selectedClass) {
      setSessionStartTime(selectedClass.start_time.slice(0, 5))
      setSessionEndTime(selectedClass.end_time.slice(0, 5))
    }
    setShowAddModal(true)
  }

  // Filtered sessions
  const filteredSessions = useMemo(() => {
    if (filterTab === 'all') return sessions
    return sessions.filter((s) => s.status === filterTab)
  }, [sessions, filterTab])

  // Quick stats
  const stats = useMemo(() => {
    return {
      total: sessions.length,
      scheduled: sessions.filter((s) => s.status === 'scheduled').length,
      rescheduled: sessions.filter((s) => s.status === 'rescheduled').length,
      cancelled: sessions.filter((s) => s.status === 'cancelled').length,
    }
  }, [sessions])

  async function handleCreateSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!selectedClassId) {
      setCreateError('Please select a class.')
      return
    }

    if (!sessionDate || !sessionStartTime || !sessionEndTime) {
      setCreateError('Please complete all session fields.')
      return
    }

    if (sessionStartTime >= sessionEndTime) {
      setCreateError('End time must be after start time.')
      return
    }

    try {
      setCreatingSession(true)
      setCreateError(null)

      await createAdminSession({
        class_id: selectedClassId,
        session_date: sessionDate,
        start_time: sessionStartTime,
        end_time: sessionEndTime,
        status: sessionStatus,
      })

      setShowAddModal(false)
      setSessionDate('')
      setSessionStatus('scheduled')
      await loadSessions()
    } catch (err) {
      console.error('Failed to create session:', err)
      setCreateError(
        err instanceof Error ? err.message : 'Failed to create session.',
      )
    } finally {
      setCreatingSession(false)
    }
  }

  async function handleCancelSession(session: AdminSession) {
    const confirmed = window.confirm(
      `Cancel session on ${formatDate(session.session_date)}?`,
    )
    if (!confirmed) return

    try {
      setError(null)
      await cancelAdminSession(session.id)
      await loadSessions()
    } catch (err) {
      console.error('Failed to cancel session:', err)
      setError(err instanceof Error ? err.message : 'Failed to cancel session.')
    }
  }

  function openReschedule(session: AdminSession) {
    setRescheduleSession(session)
    setRescheduleDate(session.session_date)
    setRescheduleStartTime(session.start_time.slice(0, 5))
    setRescheduleEndTime(session.end_time.slice(0, 5))
  }

  function closeReschedule() {
    if (rescheduling) return
    setRescheduleSession(null)
    setRescheduleDate('')
    setRescheduleStartTime('')
    setRescheduleEndTime('')
  }

  async function handleReschedule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!rescheduleSession) return

    if (!rescheduleDate || !rescheduleStartTime || !rescheduleEndTime) {
      setError('Please complete the date and time fields.')
      return
    }

    if (rescheduleStartTime >= rescheduleEndTime) {
      setError('End time must be later than start time.')
      return
    }

    try {
      setRescheduling(true)
      setError(null)

      await rescheduleAdminSession(
        rescheduleSession.id,
        rescheduleDate,
        rescheduleStartTime,
        rescheduleEndTime,
      )

      await loadSessions()
      closeReschedule()
    } catch (err) {
      console.error('Failed to reschedule session:', err)
      setError(
        err instanceof Error ? err.message : 'Failed to reschedule session.',
      )
    } finally {
      setRescheduling(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    )
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Back link */}
      <Link
        to="/admin"
        className="group inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-brand-700"
      >
        <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
        Back to dashboard
      </Link>

      {/* Page title */}
      <div className="flex animate-in flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">Sessions</h1>
          <p className="text-sm text-slate-500">
            Organize session dates, modify meeting times, and track status.
          </p>
        </div>
        <Button onClick={openAddModal} disabled={!selectedClassId}>
          <Plus className="h-4 w-4" /> Add session
        </Button>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {/* Class selector + summary */}
      <Card className="p-5">
        <div className="grid gap-5 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <label
              htmlFor="class"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700"
            >
              <Layers className="h-4 w-4 text-brand-600" />
              Class
            </label>
            <select
              id="class"
              value={selectedClassId}
              onChange={(event) => setSelectedClassId(event.target.value)}
              className={selectClasses}
            >
              <option value="" disabled>
                Select a class…
              </option>
              {classes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} {item.schools ? `(${item.schools.name})` : ''}
                </option>
              ))}
            </select>
          </div>

          {selectedClass && (
            <div className="flex items-center gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-3 lg:col-span-7">
              <ClassImage
                name={selectedClass.name}
                imageUrl={selectedClass.image_url}
                className="hidden h-16 w-24 shrink-0 rounded-lg sm:flex"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h2 className="truncate text-base font-bold text-ink">
                    {selectedClass.name}
                  </h2>
                  {selectedClass.schools?.name && (
                    <span className="inline-flex items-center gap-1 text-sm text-slate-500">
                      <MapPin className="h-3.5 w-3.5" />
                      {selectedClass.schools.name}
                    </span>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5 text-brand-600" />
                    {DAYS_OF_WEEK[selectedClass.day_of_week]}s
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-brand-600" />
                    {formatTime(selectedClass.start_time)} –{' '}
                    {formatTime(selectedClass.end_time)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-brand-600" />
                    {formatDate(selectedClass.start_date)} –{' '}
                    {formatDate(selectedClass.end_date)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Metrics */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile
          label="Total sessions"
          value={stats.total}
          icon={<CalendarDays />}
          tone="bg-brand-600 text-white"
          loading={sessionsLoading}
        />
        <StatTile
          label="Scheduled"
          value={stats.scheduled}
          icon={<CalendarCheck />}
          tone="bg-brand-500 text-white"
          loading={sessionsLoading}
        />
        <StatTile
          label="Rescheduled"
          value={stats.rescheduled}
          icon={<RefreshCw />}
          tone="bg-accent-500 text-white"
          loading={sessionsLoading}
        />
        <StatTile
          label="Cancelled"
          value={stats.cancelled}
          icon={<CalendarX />}
          tone="bg-red-500 text-white"
          loading={sessionsLoading}
        />
      </section>

      {/* Sessions list */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="-mx-1 flex gap-1 overflow-x-auto px-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'scheduled', label: 'Scheduled' },
                { id: 'rescheduled', label: 'Rescheduled' },
                { id: 'cancelled', label: 'Cancelled' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                className={cn(
                  'whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors',
                  filterTab === tab.id
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="text-sm text-slate-500">
            Showing {filteredSessions.length}{' '}
            {filteredSessions.length === 1 ? 'session' : 'sessions'}
          </span>
        </div>

        {sessionsLoading ? (
          <div className="space-y-3 p-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        ) : filteredSessions.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={<CalendarDays />}
              title="No sessions found"
              description={
                filterTab === 'all'
                  ? 'No individual sessions have been generated for this class yet.'
                  : `There are no sessions currently marked as ${filterTab}.`
              }
              action={
                filterTab === 'all' ? (
                  <Button onClick={openAddModal}>
                    <Plus className="h-4 w-4" /> Add first session
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <ul className="space-y-3 p-4">
            {filteredSessions.map((session) => (
              <SessionRow
                key={session.id}
                session={session}
                onCancel={handleCancelSession}
                onReschedule={openReschedule}
              />
            ))}
          </ul>
        )}
      </Card>

      {/* Reschedule modal */}
      {rescheduleSession && (
        <AdminModal
          title="Reschedule session"
          description={
            <>
              Original:{' '}
              <span className="font-semibold text-slate-700">
                {formatDate(rescheduleSession.session_date)}
              </span>{' '}
              at {formatTime(rescheduleSession.start_time)}
            </>
          }
          onClose={closeReschedule}
        >
          <form
            onSubmit={handleReschedule}
            className="flex min-h-0 flex-1 flex-col"
          >
            <AdminModalBody>
              <Field
                label="New session date"
                type="date"
                value={rescheduleDate}
                onChange={(event) => setRescheduleDate(event.target.value)}
                required
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Start time"
                  type="time"
                  value={rescheduleStartTime}
                  onChange={(event) =>
                    setRescheduleStartTime(event.target.value)
                  }
                  required
                />
                <Field
                  label="End time"
                  type="time"
                  value={rescheduleEndTime}
                  onChange={(event) => setRescheduleEndTime(event.target.value)}
                  required
                />
              </div>
            </AdminModalBody>
            <AdminModalFooter>
              <Button
                variant="secondary"
                onClick={closeReschedule}
                disabled={rescheduling}
              >
                Cancel
              </Button>
              <Button type="submit" loading={rescheduling}>
                {!rescheduling && <Check className="h-4 w-4" />}
                {rescheduling ? 'Updating…' : 'Save reschedule'}
              </Button>
            </AdminModalFooter>
          </form>
        </AdminModal>
      )}

      {/* Add session modal */}
      {showAddModal && (
        <AdminModal
          title="Schedule class session"
          description={selectedClass?.name ?? 'Add new single date meeting'}
          onClose={() => setShowAddModal(false)}
        >
          <form
            onSubmit={handleCreateSession}
            className="flex min-h-0 flex-1 flex-col"
          >
            <AdminModalBody>
              <Field
                label="Meeting date"
                type="date"
                value={sessionDate}
                onChange={(event) => setSessionDate(event.target.value)}
                required
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Start time"
                  type="time"
                  value={sessionStartTime}
                  onChange={(event) => setSessionStartTime(event.target.value)}
                  required
                />
                <Field
                  label="End time"
                  type="time"
                  value={sessionEndTime}
                  onChange={(event) => setSessionEndTime(event.target.value)}
                  required
                />
              </div>
              <div>
                <FieldLabel htmlFor="session-status">Initial status</FieldLabel>
                <select
                  id="session-status"
                  value={sessionStatus}
                  onChange={(event) =>
                    setSessionStatus(
                      event.target.value as
                        'scheduled' | 'cancelled' | 'rescheduled',
                    )
                  }
                  className={selectClasses}
                >
                  <option value="scheduled">Scheduled</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="rescheduled">Rescheduled</option>
                </select>
              </div>

              {createError && <Alert variant="error">{createError}</Alert>}
            </AdminModalBody>
            <AdminModalFooter>
              <Button
                variant="secondary"
                onClick={() => setShowAddModal(false)}
                disabled={creatingSession}
              >
                Cancel
              </Button>
              <Button type="submit" loading={creatingSession}>
                {!creatingSession && <Check className="h-4 w-4" />}
                {creatingSession ? 'Creating…' : 'Create session'}
              </Button>
            </AdminModalFooter>
          </form>
        </AdminModal>
      )}
    </main>
  )
}

const STATUS_META: Record<
  AdminSession['status'],
  {
    label: string
    variant: 'info' | 'warning' | 'danger'
    border: string
    chip: 'brand' | 'amber' | 'red'
  }
> = {
  scheduled: {
    label: 'Scheduled',
    variant: 'info',
    border: 'border-l-brand-500',
    chip: 'brand',
  },
  rescheduled: {
    label: 'Rescheduled',
    variant: 'warning',
    border: 'border-l-amber-400',
    chip: 'amber',
  },
  cancelled: {
    label: 'Cancelled',
    variant: 'danger',
    border: 'border-l-red-400',
    chip: 'red',
  },
}

function SessionRow({
  session,
  onCancel,
  onReschedule,
}: {
  session: AdminSession
  onCancel: (session: AdminSession) => void
  onReschedule: (session: AdminSession) => void
}) {
  const isCancelled = session.status === 'cancelled'
  const sessionDayName = getWeekdayName(session.session_date)
  const meta = STATUS_META[session.status]

  return (
    <li
      className={cn(
        'flex flex-col gap-3 rounded-lg border border-l-4 border-slate-100 p-3 transition-colors hover:bg-slate-50 sm:flex-row sm:items-center',
        meta.border,
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <DateChip date={session.session_date} tone={meta.chip} />
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              'font-semibold text-ink',
              isCancelled && 'text-slate-500 line-through',
            )}
          >
            {formatDate(session.session_date)}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
            <span>{sessionDayName}</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {formatTime(session.start_time)} – {formatTime(session.end_time)}
            </span>
          </p>
        </div>
        <Badge variant={meta.variant} dot className="shrink-0">
          {meta.label}
        </Badge>
      </div>

      {!isCancelled && (
        <div className="flex items-center gap-2 sm:justify-end">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onReschedule(session)}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reschedule
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onCancel(session)}
            className="text-red-600 hover:bg-red-50 hover:text-red-700"
          >
            <Ban className="h-3.5 w-3.5" />
            Cancel
          </Button>
        </div>
      )}
    </li>
  )
}

function StatTile({
  label,
  value,
  icon,
  tone,
  loading,
}: {
  label: string
  value: number
  icon: ReactNode
  tone: string
  loading: boolean
}) {
  return (
    <Card className="flex items-center justify-between gap-3 p-4">
      <div className="min-w-0">
        <p className="truncate text-sm text-slate-500">{label}</p>
        {loading ? (
          <Skeleton className="mt-1.5 h-7 w-10" />
        ) : (
          <p className="mt-0.5 font-display text-2xl font-extrabold text-ink">
            {value}
          </p>
        )}
      </div>
      <span
        className={cn(
          'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl [&>svg]:h-5 [&>svg]:w-5',
          tone,
        )}
      >
        {icon}
      </span>
    </Card>
  )
}

function getWeekdayName(dateString: string) {
  if (!dateString) return ''
  const [year, month, day] = dateString.split('-').map(Number)
  const d = new Date(year, month - 1, day)
  return DAYS_OF_WEEK[d.getDay()]
}

function formatDate(date: string) {
  if (!date) return ''
  const [year, month, day] = date.split('-').map(Number)
  const value = new Date(year, month - 1, day)
  return value.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatTime(time: string) {
  if (!time) return ''
  const [hourString, minuteString] = time.split(':')
  const hour = Number(hourString)
  const minute = Number(minuteString)
  const suffix = hour >= 12 ? 'PM' : 'AM'
  const displayHour = hour % 12 || 12
  return `${displayHour}:${minute.toString().padStart(2, '0')} ${suffix}`
}
