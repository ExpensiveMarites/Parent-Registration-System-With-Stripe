import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  CalendarDays,
  ChevronLeft,
  Loader2,
  Plus,
  RefreshCw,
  X,
  Clock,
  MapPin,
  Calendar,
  AlertCircle,
  Check,
  Ban,
  Sparkles,
  Layers,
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
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-emerald-50/70 via-slate-50 to-white pb-20">
      <main className="mx-auto max-w-7xl px-6 py-10 lg:px-8">
        {/* TOP BACK BREADCRUMB */}
        <div className="mb-6">
          <Link
            to="/admin"
            className="group inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-1.5 text-xs font-bold text-slate-500 shadow-sm border border-slate-200/80 transition-all hover:border-emerald-200 hover:text-emerald-700 hover:shadow"
          >
            <ChevronLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
            Back to Dashboard
          </Link>
        </div>

        {/* HEADER SECTION */}
        <header className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between animate-in fade-in duration-500">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="h-px w-8 bg-emerald-600"></span>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-600">
                Schedule & Attendance
              </p>
            </div>
            <h1 className="text-4xl font-black tracking-tight text-slate-900">
              Session Management
            </h1>
            <p className="mt-2 text-base font-medium text-slate-500">
              Organize session dates, modify meeting times, and track status.
            </p>
          </div>

          <button
            onClick={openAddModal}
            disabled={!selectedClassId}
            className="flex items-center justify-center gap-2 bg-emerald-600 text-white px-6 py-3.5 rounded-2xl font-bold text-sm hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus className="h-4 w-4" /> Add New Session
          </button>
        </header>

        {error && (
          <div className="mb-8 flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50/80 px-5 py-4 text-sm font-semibold text-red-800 shadow-sm backdrop-blur-sm">
            <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {/* CLASS SELECTOR & PROGRAM INFO BANNER */}
        <div className="mb-8 overflow-hidden rounded-[2.5rem] border border-emerald-100/80 bg-white/90 p-8 shadow-xl shadow-emerald-500/5 backdrop-blur-md">
          <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
            {/* Left: Class Dropdown */}
            <div className="lg:col-span-5 space-y-2">
              <label
                htmlFor="class"
                className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 ml-1"
              >
                <Layers className="h-3.5 w-3.5 text-emerald-600" />
                Active Class Program
              </label>

              <div className="relative">
                <select
                  id="class"
                  value={selectedClassId}
                  onChange={(event) => setSelectedClassId(event.target.value)}
                  className="w-full appearance-none rounded-2xl border border-slate-200/80 bg-slate-50/70 px-5 py-4 text-sm font-bold text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                >
                  <option value="" disabled>
                    Select an active class...
                  </option>
                  {classes.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} {item.schools ? `(${item.schools.name})` : ''}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-4 flex items-center pr-1 text-slate-400">
                  <ChevronLeft className="h-4 w-4 -rotate-90" />
                </div>
              </div>
            </div>

            {/* Right: Selected Class Summary */}
            {selectedClass && (
              <div className="lg:col-span-7 flex flex-col justify-center rounded-2xl bg-emerald-50/60 border border-emerald-100/60 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                  <h3 className="font-extrabold text-slate-900 text-lg tracking-tight">
                    {selectedClass.name}
                  </h3>
                  {selectedClass.schools?.name && (
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1 text-xs font-bold text-emerald-800 shadow-sm border border-emerald-100">
                      <MapPin className="h-3 w-3 text-emerald-600" />
                      {selectedClass.schools.name}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 text-xs font-bold text-slate-600">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/80 px-2.5 py-1.5 border border-emerald-100/80">
                    <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                    {DAYS_OF_WEEK[selectedClass.day_of_week]}s
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/80 px-2.5 py-1.5 border border-emerald-100/80">
                    <Clock className="h-3.5 w-3.5 text-emerald-600" />
                    {formatTime(selectedClass.start_time)} –{' '}
                    {formatTime(selectedClass.end_time)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/80 px-2.5 py-1.5 border border-emerald-100/80">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                    {formatDate(selectedClass.start_date)} to{' '}
                    {formatDate(selectedClass.end_date)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* METRICS ROW */}
        <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatBadge label="Total Sessions" value={stats.total} />
          <StatBadge
            label="Scheduled"
            value={stats.scheduled}
            color="text-emerald-700 bg-emerald-50 border-emerald-200/60"
          />
          <StatBadge
            label="Rescheduled"
            value={stats.rescheduled}
            color="text-amber-700 bg-amber-50 border-amber-200/60"
          />
          <StatBadge
            label="Cancelled"
            value={stats.cancelled}
            color="text-rose-700 bg-rose-50 border-rose-200/60"
          />
        </div>

        {/* SESSIONS TABLE CONTAINER */}
        <div className="overflow-hidden rounded-[2.5rem] border border-emerald-100/80 bg-white shadow-xl shadow-emerald-500/5">
          {/* Table Toolbar / Tabs */}
          <div className="flex flex-col gap-4 border-b border-slate-100 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-1.5 bg-slate-100/80 p-1.5 rounded-2xl">
              {(
                [
                  { id: 'all', label: 'All Sessions' },
                  { id: 'scheduled', label: 'Scheduled' },
                  { id: 'rescheduled', label: 'Rescheduled' },
                  { id: 'cancelled', label: 'Cancelled' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setFilterTab(tab.id)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition-all ${
                    filterTab === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Showing {filteredSessions.length}{' '}
              {filteredSessions.length === 1 ? 'session' : 'sessions'}
            </span>
          </div>

          {/* Loading state */}
          {sessionsLoading ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
              <p className="text-xs font-bold tracking-wider uppercase text-slate-400">
                Loading session schedule...
              </p>
            </div>
          ) : filteredSessions.length === 0 ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center p-12 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <CalendarDays className="h-8 w-8" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">
                No sessions found
              </h3>
              <p className="mt-1 max-w-sm text-sm font-medium text-slate-400">
                {filterTab === 'all'
                  ? 'No individual sessions have been generated for this class yet.'
                  : `There are no sessions currently marked as ${filterTab}.`}
              </p>
              {filterTab === 'all' && (
                <button
                  onClick={openAddModal}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-200 transition-all hover:bg-emerald-700"
                >
                  <Plus className="h-4 w-4" /> Add First Session
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/50">
                    <th className="px-8 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                      Date & Day
                    </th>
                    <th className="px-8 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                      Time Frame
                    </th>
                    <th className="px-8 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 text-center">
                      Status
                    </th>
                    <th className="px-8 py-4 text-right text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {filteredSessions.map((session) => (
                    <SessionRow
                      key={session.id}
                      session={session}
                      onCancel={handleCancelSession}
                      onReschedule={openReschedule}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* --- RESCHEDULE MODAL --- */}
      {rescheduleSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            onClick={closeReschedule}
          />
          <div className="relative w-full max-w-lg overflow-hidden rounded-[2.5rem] bg-white shadow-2xl animate-in zoom-in-95 duration-200">
            <header className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-white px-8 py-6">
              <div>
                <h2 className="text-xl font-black tracking-tight text-slate-900">
                  Reschedule Session
                </h2>
                <p className="mt-1 text-xs font-medium text-slate-400">
                  Original:{' '}
                  <span className="font-bold text-slate-600">
                    {formatDate(rescheduleSession.session_date)}
                  </span>{' '}
                  at {formatTime(rescheduleSession.start_time)}
                </p>
              </div>
              <button
                type="button"
                onClick={closeReschedule}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-50 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <form onSubmit={handleReschedule} className="space-y-6 p-8">
              <div className="space-y-2">
                <label className="ml-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  New Session Date
                </label>
                <input
                  type="date"
                  value={rescheduleDate}
                  onChange={(event) => setRescheduleDate(event.target.value)}
                  className="w-full rounded-2xl border border-slate-100 bg-slate-50/50 px-5 py-4 text-sm font-bold text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/5"
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="ml-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={rescheduleStartTime}
                    onChange={(event) =>
                      setRescheduleStartTime(event.target.value)
                    }
                    className="w-full rounded-2xl border border-slate-100 bg-slate-50/50 px-5 py-4 text-sm font-bold text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/5"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label className="ml-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={rescheduleEndTime}
                    onChange={(event) =>
                      setRescheduleEndTime(event.target.value)
                    }
                    className="w-full rounded-2xl border border-slate-100 bg-slate-50/50 px-5 py-4 text-sm font-bold text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/5"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={closeReschedule}
                  disabled={rescheduling}
                  className="px-6 py-3 text-xs font-bold uppercase tracking-widest text-slate-400 hover:text-slate-600 transition"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={rescheduling}
                  className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-200 transition hover:bg-emerald-700 disabled:opacity-50"
                >
                  {rescheduling ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  {rescheduling ? 'Updating...' : 'Save Reschedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- ADD SESSION MODAL --- */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            onClick={() => setShowAddModal(false)}
          />
          <div className="relative w-full max-w-lg overflow-hidden rounded-[2.5rem] bg-white shadow-2xl animate-in zoom-in-95 duration-200">
            <header className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-white px-8 py-6">
              <div>
                <h2 className="text-xl font-black tracking-tight text-slate-900">
                  Schedule Class Session
                </h2>
                <p className="mt-1 text-xs font-medium text-slate-400">
                  {selectedClass?.name ?? 'Add new single date meeting'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-50 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <form onSubmit={handleCreateSession} className="space-y-6 p-8">
              <div className="space-y-2">
                <label className="ml-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  Meeting Date
                </label>
                <input
                  type="date"
                  value={sessionDate}
                  onChange={(event) => setSessionDate(event.target.value)}
                  className="w-full rounded-2xl border border-slate-100 bg-slate-50/50 px-5 py-4 text-sm font-bold text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/5"
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="ml-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={sessionStartTime}
                    onChange={(event) =>
                      setSessionStartTime(event.target.value)
                    }
                    className="w-full rounded-2xl border border-slate-100 bg-slate-50/50 px-5 py-4 text-sm font-bold text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/5"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label className="ml-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={sessionEndTime}
                    onChange={(event) => setSessionEndTime(event.target.value)}
                    className="w-full rounded-2xl border border-slate-100 bg-slate-50/50 px-5 py-4 text-sm font-bold text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/5"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="ml-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  Initial Status
                </label>
                <select
                  value={sessionStatus}
                  onChange={(event) =>
                    setSessionStatus(
                      event.target.value as
                        'scheduled' | 'cancelled' | 'rescheduled',
                    )
                  }
                  className="w-full rounded-2xl border border-slate-100 bg-slate-50/50 px-5 py-4 text-sm font-bold text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/5"
                >
                  <option value="scheduled">Scheduled</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="rescheduled">Rescheduled</option>
                </select>
              </div>

              {createError && (
                <div className="rounded-xl border border-red-100 bg-red-50 p-4 text-xs font-bold text-red-700">
                  {createError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  disabled={creatingSession}
                  className="px-6 py-3 text-xs font-bold uppercase tracking-widest text-slate-400 hover:text-slate-600 transition"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={creatingSession}
                  className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-200 transition hover:bg-emerald-700 disabled:opacity-50"
                >
                  {creatingSession ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  {creatingSession ? 'Creating...' : 'Create Session'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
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

  return (
    <tr className="group hover:bg-emerald-50/30 transition-colors">
      <td className="px-8 py-5">
        <div className="font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
          {formatDate(session.session_date)}
        </div>
        <p className="text-[11px] font-semibold text-slate-400 mt-0.5">
          {sessionDayName}
        </p>
      </td>

      <td className="px-8 py-5">
        <div className="inline-flex items-center gap-1.5 font-bold text-xs text-slate-700">
          <Clock className="h-3.5 w-3.5 text-slate-400" />
          {formatTime(session.start_time)} – {formatTime(session.end_time)}
        </div>
      </td>

      <td className="px-8 py-5 text-center">
        <StatusBadge status={session.status} />
      </td>

      <td className="px-8 py-5 text-right">
        <div className="flex items-center justify-end gap-2">
          {!isCancelled ? (
            <>
              <button
                type="button"
                onClick={() => onReschedule(session)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 shadow-sm transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700"
              >
                <RefreshCw className="h-3 w-3" />
                Reschedule
              </button>

              <button
                type="button"
                onClick={() => onCancel(session)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-400 shadow-sm transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
              >
                <Ban className="h-3 w-3" />
                Cancel
              </button>
            </>
          ) : (
            <span className="text-xs font-bold text-slate-300 italic">
              Cancelled
            </span>
          )}
        </div>
      </td>
    </tr>
  )
}

function StatusBadge({ status }: { status: AdminSession['status'] }) {
  const styles = {
    scheduled: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    cancelled: 'bg-rose-50 text-rose-700 border-rose-100',
    rescheduled: 'bg-amber-50 text-amber-700 border-amber-100',
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[10px] font-black uppercase tracking-widest ${styles[status]}`}
    >
      <span className="h-1 w-1 rounded-full bg-current" />
      {status}
    </span>
  )
}

function StatBadge({
  label,
  value,
  color = 'text-slate-800 bg-white border-slate-200/80',
}: {
  label: string
  value: number
  color?: string
}) {
  return (
    <div
      className={`rounded-2xl border p-4 shadow-sm backdrop-blur-sm transition ${color}`}
    >
      <p className="text-[10px] font-black uppercase tracking-wider opacity-60">
        {label}
      </p>
      <p className="mt-1 text-2xl font-black">{value}</p>
    </div>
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
