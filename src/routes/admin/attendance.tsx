import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CalendarDays,
  CalendarX,
  CheckCheck,
  Clock,
  Layers,
  Loader2,
  UserCheck,
  Users,
} from 'lucide-react'

import { isAdmin } from '@/lib/admin'
import { useAuth } from '@/lib/AuthProvider'
import {
  ageOn,
  childName,
  countAttendance,
  getAttendanceClasses,
  getClassRoster,
  getClassSessions,
  getSessionAttendance,
  localDateKey,
  pickDefaultSession,
  saveAttendance,
} from '@/lib/attendance'
import type {
  AttendanceClass,
  AttendanceSession,
  AttendanceStatus,
  RosterEntry,
} from '@/lib/attendance'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Alert'
import { EmptyState } from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Skeleton'
import { DateChip } from '@/components/admin/DateChip'
import {
  BackLink,
  InitialsAvatar,
  selectClasses,
} from '@/components/admin-lists/AdminListParts'
import { formatDate, formatTime } from '@/lib/format'
import { cn } from '@/lib/cn'

export const Route = createFileRoute('/admin/attendance')({
  component: AdminAttendancePage,
})

type Marks = Record<string, AttendanceStatus | undefined>

const OPTIONS: ReadonlyArray<{
  value: AttendanceStatus
  label: string
  active: string
}> = [
  { value: 'present', label: 'Present', active: 'bg-brand-600 text-white' },
  { value: 'late', label: 'Late', active: 'bg-accent-500 text-white' },
  { value: 'absent', label: 'Absent', active: 'bg-slate-700 text-white' },
]

function AdminAttendancePage() {
  const { user } = useAuth()
  const userId = user?.id ?? null

  const [classes, setClasses] = useState<AttendanceClass[]>([])
  const [selectedClassId, setSelectedClassId] = useState('')
  const [sessions, setSessions] = useState<AttendanceSession[]>([])
  const [selectedSessionId, setSelectedSessionId] = useState('')
  const [roster, setRoster] = useState<RosterEntry[]>([])
  const [marks, setMarks] = useState<Marks>({})

  const [loading, setLoading] = useState(true)
  const [classLoading, setClassLoading] = useState(false)
  const [marksLoading, setMarksLoading] = useState(false)
  const [markingAll, setMarkingAll] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  /** Latest request per registration, so stale failures don't roll back newer clicks. */
  const requestSeq = useRef<Record<string, number>>({})
  const sessionStripRef = useRef<HTMLDivElement>(null)

  // Admin check + classes.
  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        setLoading(true)
        setError(null)
        if (!(await isAdmin())) {
          throw new Error('You do not have permission to take attendance.')
        }
        const data = await getAttendanceClasses()
        if (cancelled) return
        setClasses(data)
        const initial = data.find((c) => c.status === 'open') ?? data.at(0)
        if (initial) setSelectedClassId(initial.id)
      } catch (err) {
        console.error('Failed to load attendance classes:', err)
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Failed to load classes.',
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  // Sessions + roster for the selected class.
  useEffect(() => {
    if (!selectedClassId) return
    let cancelled = false
    async function load() {
      try {
        setClassLoading(true)
        setError(null)
        setSaveError(null)
        const [sessionData, rosterData] = await Promise.all([
          getClassSessions(selectedClassId),
          getClassRoster(selectedClassId),
        ])
        if (cancelled) return
        setSessions(sessionData)
        setRoster(rosterData)
        setSelectedSessionId(pickDefaultSession(sessionData)?.id ?? '')
      } catch (err) {
        console.error('Failed to load class attendance data:', err)
        if (!cancelled) {
          setSessions([])
          setRoster([])
          setSelectedSessionId('')
          setError(
            err instanceof Error ? err.message : 'Failed to load the class.',
          )
        }
      } finally {
        if (!cancelled) setClassLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [selectedClassId])

  // Existing marks for the selected session.
  useEffect(() => {
    setMarks({})
    requestSeq.current = {}
    if (!selectedSessionId) return
    let cancelled = false
    async function load() {
      try {
        setMarksLoading(true)
        setSaveError(null)
        const rows = await getSessionAttendance(selectedSessionId)
        if (cancelled) return
        const next: Marks = {}
        for (const row of rows) next[row.registration_id] = row.status
        setMarks(next)
      } catch (err) {
        console.error('Failed to load attendance:', err)
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Failed to load attendance.',
          )
        }
      } finally {
        if (!cancelled) setMarksLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [selectedSessionId])

  // Keep the selected date visible in the horizontal strip.
  useEffect(() => {
    sessionStripRef.current
      ?.querySelector<HTMLElement>('[aria-pressed="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [selectedSessionId, sessions])

  const selectedSession =
    sessions.find((s) => s.id === selectedSessionId) ?? null
  const isCancelled = selectedSession?.status === 'cancelled'
  const today = localDateKey()

  const registrationIds = useMemo(
    () => roster.map((r) => r.registration_id),
    [roster],
  )
  const counts = useMemo(
    () => countAttendance(registrationIds, marks),
    [registrationIds, marks],
  )

  async function setStatus(registrationId: string, status: AttendanceStatus) {
    if (!selectedSessionId || !userId) return
    const sessionId = selectedSessionId
    const previous = marks[registrationId]
    if (previous === status) return

    const seq = (requestSeq.current[registrationId] ?? 0) + 1
    requestSeq.current[registrationId] = seq
    setMarks((m) => ({ ...m, [registrationId]: status }))
    setSaveError(null)

    try {
      await saveAttendance(sessionId, [{ registrationId, status }], userId)
    } catch (err) {
      console.error('Failed to save attendance:', err)
      if (requestSeq.current[registrationId] === seq) {
        setMarks((m) => ({ ...m, [registrationId]: previous }))
      }
      setSaveError(
        err instanceof Error
          ? `Couldn't save: ${err.message}`
          : "Couldn't save attendance. Please try again.",
      )
    }
  }

  async function markEveryonePresent() {
    if (!selectedSessionId || !userId || roster.length === 0) return
    const sessionId = selectedSessionId
    const snapshot = marks
    const targets = registrationIds.filter((id) => marks[id] !== 'present')
    if (targets.length === 0) return

    for (const id of targets) {
      requestSeq.current[id] = (requestSeq.current[id] ?? 0) + 1
    }
    const seqs = Object.fromEntries(
      targets.map((id) => [id, requestSeq.current[id]]),
    )

    setMarks((m) => {
      const next = { ...m }
      for (const id of targets) next[id] = 'present'
      return next
    })
    setSaveError(null)
    setMarkingAll(true)

    try {
      await saveAttendance(
        sessionId,
        targets.map((registrationId) => ({
          registrationId,
          status: 'present' as const,
        })),
        userId,
      )
    } catch (err) {
      console.error('Failed to mark everyone present:', err)
      setMarks((m) => {
        const next = { ...m }
        for (const id of targets) {
          if (requestSeq.current[id] === seqs[id]) next[id] = snapshot[id]
        }
        return next
      })
      setSaveError(
        err instanceof Error
          ? `Couldn't save: ${err.message}`
          : "Couldn't save attendance. Please try again.",
      )
    } finally {
      setMarkingAll(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    )
  }

  const selectedClass = classes.find((c) => c.id === selectedClassId) ?? null

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <BackLink />
        <PageHeader
          eyebrow="Admin"
          title="Attendance"
          description="Take the register for a class session. Each mark is saved as you go."
        />
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {classes.length === 0 && !error ? (
        <EmptyState
          icon={<Layers />}
          title="No classes yet"
          description="Create a class and its sessions before taking attendance."
        />
      ) : (
        <>
          {/* Class + session pickers */}
          <Card className="space-y-5 p-5">
            <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
              <div>
                <label
                  htmlFor="attendance-class"
                  className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700"
                >
                  <Layers className="h-4 w-4 text-brand-600" aria-hidden />
                  Class
                </label>
                <select
                  id="attendance-class"
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className={selectClasses}
                >
                  <option value="" disabled>
                    Select a class…
                  </option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.status !== 'open' ? ` (${c.status})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              {selectedClass?.start_time && (
                <p className="flex items-center gap-1.5 text-sm text-slate-500 sm:pb-3">
                  <Clock className="h-4 w-4 text-brand-600" aria-hidden />
                  {formatTime(selectedClass.start_time)} –{' '}
                  {formatTime(selectedClass.end_time)}
                </p>
              )}
            </div>

            <div>
              <p className="mb-2 flex items-center gap-1.5 text-sm font-medium text-slate-700">
                <CalendarDays className="h-4 w-4 text-brand-600" aria-hidden />
                Session
              </p>
              {classLoading ? (
                <div className="flex gap-2">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="h-[76px] w-[72px]" />
                  ))}
                </div>
              ) : sessions.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 px-4 py-5 text-center text-sm text-slate-500">
                  This class has no sessions yet.
                </p>
              ) : (
                <div
                  ref={sessionStripRef}
                  role="group"
                  aria-label="Session date"
                  className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 pt-1"
                >
                  {sessions.map((s) => {
                    const selected = s.id === selectedSessionId
                    const cancelled = s.status === 'cancelled'
                    return (
                      <button
                        key={s.id}
                        type="button"
                        aria-pressed={selected}
                        aria-label={`${formatDate(s.session_date, {
                          weekday: 'long',
                          month: 'long',
                          day: 'numeric',
                          year: 'numeric',
                        })}${cancelled ? ', cancelled' : ''}${
                          s.session_date === today ? ', today' : ''
                        }`}
                        onClick={() => setSelectedSessionId(s.id)}
                        className={cn(
                          'flex shrink-0 flex-col items-center gap-1 rounded-xl border p-1.5 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
                          selected
                            ? 'border-brand-500 bg-white ring-2 ring-brand-500/25'
                            : 'border-transparent hover:border-slate-200 hover:bg-slate-50',
                          cancelled && !selected && 'opacity-60',
                        )}
                      >
                        <DateChip
                          date={s.session_date}
                          tone={cancelled ? 'red' : 'brand'}
                        />
                        <span
                          className={cn(
                            'text-[10px] font-semibold uppercase tracking-wider',
                            s.session_date === today
                              ? 'text-accent-600'
                              : cancelled
                                ? 'text-red-500'
                                : 'text-slate-400',
                          )}
                        >
                          {s.session_date === today
                            ? 'Today'
                            : cancelled
                              ? 'Cancelled'
                              : formatDate(s.session_date, {
                                  weekday: 'short',
                                })}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </Card>

          {/* Roster */}
          {selectedSession && !classLoading && (
            <Card className="overflow-hidden">
              <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h2 className="font-display text-xl font-semibold text-ink">
                    {formatDate(selectedSession.session_date, {
                      weekday: 'long',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </h2>
                  {!isCancelled && (
                    <p
                      className="mt-1 text-sm text-slate-500"
                      aria-live="polite"
                    >
                      Present {counts.present} · Late {counts.late} · Absent{' '}
                      {counts.absent} · Not marked {counts.unmarked}
                    </p>
                  )}
                </div>
                {!isCancelled && roster.length > 0 && (
                  <Button
                    variant="soft"
                    size="sm"
                    onClick={markEveryonePresent}
                    loading={markingAll}
                    disabled={
                      marksLoading ||
                      !userId ||
                      counts.present === roster.length
                    }
                  >
                    {!markingAll && (
                      <CheckCheck className="h-4 w-4" aria-hidden />
                    )}
                    Mark everyone present
                  </Button>
                )}
              </div>

              {saveError && (
                <div className="border-b border-slate-100 px-5 py-3">
                  <Alert variant="error">{saveError}</Alert>
                </div>
              )}

              {isCancelled ? (
                <div className="flex items-start gap-3 bg-amber-50/60 px-5 py-6 text-sm text-amber-800">
                  <CalendarX className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
                  <div>
                    <p className="font-semibold">This session was cancelled</p>
                    <p className="mt-0.5 text-amber-700">
                      There is no register to take. Pick another date above.
                    </p>
                  </div>
                </div>
              ) : roster.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    icon={<Users />}
                    title="No enrolled children"
                    description="Children appear here once their registration is confirmed."
                  />
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {roster.map((entry) => {
                    const name = childName(entry.child)
                    const age = ageOn(
                      entry.child?.date_of_birth,
                      selectedSession.session_date,
                    )
                    const current = marks[entry.registration_id]
                    return (
                      <li
                        key={entry.registration_id}
                        className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <InitialsAvatar
                            firstName={entry.child?.first_name}
                            lastName={entry.child?.last_name}
                          />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-ink">
                              {name}
                            </p>
                            <p className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              {age != null && (
                                <span>
                                  {age} {age === 1 ? 'year' : 'years'} old
                                </span>
                              )}
                              {entry.status === 'cancellation_requested' && (
                                <Badge variant="warning">
                                  Cancellation requested
                                </Badge>
                              )}
                            </p>
                          </div>
                        </div>

                        <fieldset
                          disabled={marksLoading || !userId}
                          className="flex shrink-0 rounded-xl border border-slate-200 bg-slate-50 p-1 disabled:opacity-60"
                        >
                          <legend className="sr-only">
                            Attendance for {name}
                          </legend>
                          {OPTIONS.map((opt) => {
                            const checked = current === opt.value
                            const inputId = `att-${entry.registration_id}-${opt.value}`
                            return (
                              <label
                                key={opt.value}
                                htmlFor={inputId}
                                className={cn(
                                  'relative flex-1 cursor-pointer rounded-lg px-3.5 py-1.5 text-center text-sm font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-brand-500 sm:flex-none',
                                  checked
                                    ? cn(opt.active, 'shadow-soft')
                                    : 'text-slate-600 hover:bg-white hover:text-ink',
                                )}
                              >
                                <input
                                  id={inputId}
                                  type="radio"
                                  name={`att-${entry.registration_id}`}
                                  value={opt.value}
                                  checked={checked}
                                  onChange={() =>
                                    void setStatus(
                                      entry.registration_id,
                                      opt.value,
                                    )
                                  }
                                  className="sr-only"
                                />
                                {opt.label}
                              </label>
                            )
                          })}
                        </fieldset>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          )}

          {!classLoading && sessions.length > 0 && !selectedSession && (
            <EmptyState
              icon={<UserCheck />}
              title="Pick a session"
              description="Choose a date above to take attendance."
            />
          )}
        </>
      )}
    </main>
  )
}
