import { createFileRoute, Link, Navigate } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock,
  GraduationCap,
  Loader2,
  Palette,
  Plus,
  Search,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react'
import { useAuth } from '@/lib/AuthProvider'
import { getMyChildren, getMyProfile } from '@/lib/profile'
import { ParentPortalLayout } from '@/components/layout/ParentPortalLayout'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Skeleton'
import { GoldCurves } from '@/components/ui/GoldCurves'
import { MiniCalendar } from '@/components/ui/MiniCalendar'
import type { CalendarEvent } from '@/components/ui/MiniCalendar'
import { formatDate, formatTime, statusMeta } from '@/lib/format'

export const Route = createFileRoute('/dashboard')({
  head: () => ({ meta: [{ title: 'Dashboard · AfterSchool' }] }),
  component: DashboardPage,
})

type Profile = { full_name?: string | null; email?: string | null }

type ChildWithRegistrations = Awaited<ReturnType<typeof getMyChildren>>[number]

type UpcomingItem = {
  id: string
  childName: string
  className: string
  schoolName?: string
  date?: string
  startTime?: string
  endTime?: string
  status: string
}

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

function DashboardPage() {
  const { user, loading: authLoading, isAuthenticated } = useAuth()

  const [profile, setProfile] = useState<Profile | null>(null)
  const [children, setChildren] = useState<ChildWithRegistrations[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false)
      return
    }

    let active = true
    async function loadParentData() {
      try {
        setLoading(true)
        setLoadError(false)
        const [profileResult, childrenResult] = await Promise.all([
          getMyProfile(),
          getMyChildren(),
        ])
        if (!active) return
        setProfile(profileResult)
        setChildren(childrenResult)
      } catch (err) {
        console.error('Failed to load dashboard data:', err)
        if (active) setLoadError(true)
      } finally {
        if (active) setLoading(false)
      }
    }

    loadParentData()
    return () => {
      active = false
    }
  }, [isAuthenticated])

  const {
    upcoming,
    activeCount,
    pendingCount,
    cancelledCount,
    calendarEvents,
  } = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10)
    const items: UpcomingItem[] = []
    const events: CalendarEvent[] = []
    let active = 0
    let pending = 0
    let cancelled = 0

    for (const child of children) {
      for (const reg of child.registrations) {
        if (reg.status === 'cancelled') {
          cancelled++
          continue
        }
        if (reg.status === 'pending') pending++
        else active++

        const session = 'session' in reg ? reg.session : null
        const cls = 'class' in reg ? reg.class : null
        const sessionCancelled = session?.status === 'cancelled'
        if (session?.session_date) {
          events.push({
            id: reg.id,
            date: session.session_date,
            title: cls?.name ?? 'Class',
            childName: child.first_name,
            timeLabel: `${formatTime(session.start_time)} – ${formatTime(session.end_time)}`,
            location: (cls?.schools as { name?: string } | null)?.name,
            cancelled: sessionCancelled,
          })
        }
        if (session?.session_date && session.session_date < today) continue
        if (sessionCancelled) continue

        items.push({
          id: reg.id,
          childName: child.first_name,
          className: cls?.name ?? 'Class',
          schoolName: (cls?.schools as { name?: string } | null)?.name,
          date: session?.session_date,
          startTime: session?.start_time,
          endTime: session?.end_time,
          status: reg.status,
        })
      }
    }

    items.sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))
    return {
      upcoming: items.slice(0, 5),
      activeCount: active,
      pendingCount: pending,
      cancelledCount: cancelled,
      calendarEvents: events,
    }
  }, [children])

  if (authLoading) {
    return (
      <div className="bg-mesh flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    )
  }

  if (!isAuthenticated) return <Navigate to="/login" />

  const displayName =
    profile?.full_name?.split(' ')[0] ||
    user?.email?.split('@')[0].split(/[._-]/)[0] ||
    'there'
  const firstName = displayName.charAt(0).toUpperCase() + displayName.slice(1)

  const next = upcoming.find((u) => u.date)
  const totalRegs = activeCount + pendingCount + cancelledCount

  return (
    <ParentPortalLayout>
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* Page title */}
        <div className="flex animate-in flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-ink">Parent Dashboard</h1>
            <p className="text-sm text-slate-500">
              {new Date().toLocaleDateString([], {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
            </p>
          </div>
        </div>

        {/* Welcome banner */}
        <section className="relative animate-in overflow-hidden rounded-card px-6 py-9 text-white shadow-lift sm:px-10">
          <GoldCurves fadeLeft />
          <div className="relative flex flex-col gap-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-300">
                {greeting()},
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">
                Welcome back, {firstName}
              </h2>
              <p className="mt-2 max-w-lg text-sm text-white/75">
                {pendingCount > 0
                  ? `You have ${pendingCount} registration${pendingCount > 1 ? 's' : ''} waiting for payment.`
                  : upcoming.length > 0
                    ? "Here's what's coming up for your family."
                    : 'Find a class your kids will love this term.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <ButtonLink to="/classes" variant="light">
                <Search className="h-4 w-4" /> Browse classes
              </ButtonLink>
              <ButtonLink to="/children" variant="outline-light">
                <Plus className="h-4 w-4" /> Add a child
              </ButtonLink>
            </div>
          </div>
        </section>

        {loadError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            We couldn't load your family's details. Please refresh the page.
          </div>
        )}

        {/* Stats */}
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile
            icon={<Users />}
            label="Children"
            value={children.length}
            hint="Profiles on your account"
            loading={loading}
            tone="blue"
            to="/children"
          />
          <StatTile
            icon={<CheckCircle2 />}
            label="Active registrations"
            value={activeCount}
            hint="Paid and confirmed"
            loading={loading}
            tone="green"
          />
          <StatTile
            icon={<Clock />}
            label="Awaiting payment"
            value={pendingCount}
            hint={
              pendingCount > 0
                ? 'Finish checkout to save the spot'
                : 'All paid up'
            }
            loading={loading}
            tone="amber"
          />
          <StatTile
            icon={<CalendarDays />}
            label="Upcoming sessions"
            value={upcoming.length}
            hint={
              next?.date
                ? `Next: ${formatDate(next.date, { month: 'short', day: 'numeric' })}`
                : 'Nothing booked yet'
            }
            loading={loading}
            tone="pink"
          />
        </section>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left: next class + upcoming + quick links */}
          <div className="flex flex-col gap-6 lg:col-span-2">
            {loading ? (
              <Skeleton className="h-40 rounded-card" />
            ) : next ? (
              <NextClassCard item={next} />
            ) : null}

            <Card className="flex-1 p-5">
              <SectionTitle
                title="Upcoming classes"
                action={
                  <Link
                    to="/classes"
                    className="text-sm font-semibold text-brand-700 hover:text-brand-800"
                  >
                    Find more
                  </Link>
                }
              />
              {loading ? (
                <div className="space-y-3">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-16" />
                  ))}
                </div>
              ) : upcoming.length === 0 ? (
                <EmptyState
                  icon={<CalendarDays />}
                  title="Nothing scheduled yet"
                  description="Once you register a child for a class, their sessions will appear here."
                  action={
                    <ButtonLink to="/classes">
                      Browse classes <ArrowRight className="h-4 w-4" />
                    </ButtonLink>
                  }
                />
              ) : (
                <ul className="space-y-3">
                  {upcoming.map((item) => {
                    const meta = statusMeta(item.status)
                    return (
                      <li
                        key={item.id}
                        className={
                          'flex items-center gap-4 rounded-lg border border-l-4 border-slate-100 p-3 transition-colors hover:bg-slate-50 ' +
                          (meta.variant === 'warning'
                            ? 'border-l-amber-400'
                            : meta.variant === 'success'
                              ? 'border-l-emerald-500'
                              : 'border-l-brand-500')
                        }
                      >
                        <DateChip date={item.date} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-ink">
                            {item.className}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <GraduationCap className="h-3.5 w-3.5" />
                              {item.childName}
                            </span>
                            {item.startTime && (
                              <span className="inline-flex items-center gap-1">
                                <CalendarClock className="h-3.5 w-3.5" />
                                {formatTime(item.startTime)} –{' '}
                                {formatTime(item.endTime)}
                              </span>
                            )}
                            {item.schoolName && (
                              <span className="hidden sm:inline">
                                {item.schoolName}
                              </span>
                            )}
                          </p>
                        </div>
                        <Badge variant={meta.variant} dot>
                          {meta.label}
                        </Badge>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>

            {/* Quick links */}
            <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <QuickLink
                to="/classes"
                icon={<Search />}
                label="Find a class"
                tone="blue"
              />
              <QuickLink
                to="/children"
                icon={<UserPlus />}
                label="Add a child"
                tone="pink"
              />
              <QuickLink
                to="/children"
                icon={<Users />}
                label="My children"
                tone="green"
              />
              <QuickLink
                to="/classes"
                icon={<Sparkles />}
                label="New this term"
                tone="amber"
              />
            </section>
          </div>

          {/* Right: calendar + registration chart */}
          <div className="space-y-6">
            <Card className="p-5">
              <h2 className="mb-4 text-base font-bold text-ink">Schedule</h2>
              <MiniCalendar events={calendarEvents} />
              <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-sm bg-brand-600" />
                  Class day
                </span>
                {calendarEvents.some((e) => e.cancelled) && (
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-sm bg-red-200" />
                    Cancelled
                  </span>
                )}
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="mb-4 text-base font-bold text-ink">
                Registrations
              </h2>
              {loading ? (
                <Skeleton className="h-36" />
              ) : (
                <StatusDonut
                  segments={[
                    {
                      label: 'Confirmed',
                      value: activeCount,
                      color: '#155f3e',
                    },
                    {
                      label: 'Awaiting payment',
                      value: pendingCount,
                      color: '#d4a843',
                    },
                    {
                      label: 'Cancelled',
                      value: cancelledCount,
                      color: '#cbd5e1',
                    },
                  ]}
                  total={totalRegs}
                />
              )}
            </Card>
          </div>
        </div>

        {/* Family: full width so it never leaves a gap */}
        <section>
          <SectionTitle
            title="Your family"
            action={
              <Link
                to="/children"
                className="text-sm font-semibold text-brand-700 hover:text-brand-800"
              >
                Manage
              </Link>
            }
          />
          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Skeleton className="h-24 rounded-card" />
              <Skeleton className="h-24 rounded-card" />
            </div>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {children.map((child, i) => {
                const count = child.registrations.filter(
                  (r) => r.status !== 'cancelled',
                ).length
                const tone = AVATAR_TONES[i % AVATAR_TONES.length]
                return (
                  <li key={child.id}>
                    <Link to="/children" className="block h-full">
                      <Card
                        interactive
                        className="flex h-full items-center gap-4 p-4"
                      >
                        <span
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl font-display text-lg font-bold text-white ${tone}`}
                        >
                          {child.first_name[0]}
                          {child.last_name[0]}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-ink">
                            {child.first_name} {child.last_name}
                          </p>
                          <p className="text-sm text-slate-500">
                            {count === 0
                              ? 'Not enrolled yet'
                              : `${count} class${count > 1 ? 'es' : ''}`}
                            {child.date_of_birth &&
                              ` · ${formatDate(child.date_of_birth, { month: 'short', year: 'numeric' })}`}
                          </p>
                        </div>
                      </Card>
                    </Link>
                  </li>
                )
              })}
              <li>
                <Link
                  to="/children"
                  className="flex h-full min-h-[82px] items-center justify-center gap-2 rounded-card border-2 border-dashed border-slate-300 text-sm font-semibold text-slate-500 transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700"
                >
                  <Plus className="h-4 w-4" /> Add a child
                </Link>
              </li>
            </ul>
          )}
        </section>
      </main>
    </ParentPortalLayout>
  )
}

const AVATAR_TONES = [
  'bg-gradient-to-br from-brand-600 to-brand-800',
  'bg-gradient-to-br from-brand-500 to-brand-700',
  'bg-gradient-to-br from-accent-400 to-accent-600',
  'bg-gradient-to-br from-brand-700 to-brand-950',
  'bg-gradient-to-br from-accent-500 to-accent-700',
]

const TONES = {
  blue: {
    icon: 'bg-brand-700 text-white',
    bar: 'bg-brand-600',
    soft: 'bg-brand-50',
  },
  green: {
    icon: 'bg-brand-500 text-white',
    bar: 'bg-brand-500',
    soft: 'bg-emerald-50',
  },
  amber: {
    icon: 'bg-accent-500 text-white',
    bar: 'bg-accent-400',
    soft: 'bg-accent-50',
  },
  pink: {
    icon: 'bg-brand-950 text-accent-300',
    bar: 'bg-brand-900',
    soft: 'bg-accent-50',
  },
} as const

type Tone = keyof typeof TONES

function SectionTitle({
  title,
  action,
}: {
  title: string
  action?: ReactNode
}) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <h2 className="text-base font-bold text-ink">{title}</h2>
      {action}
    </div>
  )
}

function DateChip({ date }: { date?: string }) {
  if (!date) {
    return (
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-500">
        TBA
      </span>
    )
  }
  return (
    <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-brand-50 text-brand-800">
      <span className="text-[10px] font-bold uppercase tracking-wider text-brand-600">
        {formatDate(date, { month: 'short' })}
      </span>
      <span className="font-display text-lg font-extrabold leading-none">
        {formatDate(date, { day: 'numeric' })}
      </span>
    </span>
  )
}

function daysUntil(date: string) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const d = new Date(`${date}T00:00:00`)
  return Math.round((d.getTime() - today.getTime()) / 86_400_000)
}

function NextClassCard({ item }: { item: UpcomingItem }) {
  const days = item.date ? daysUntil(item.date) : null
  const when =
    days === null
      ? 'Date to be announced'
      : days <= 0
        ? 'Today'
        : days === 1
          ? 'Tomorrow'
          : `In ${days} days`
  return (
    <Card className="relative overflow-hidden border-l-4 border-l-accent-400 p-6">
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-xl bg-brand-700 text-white shadow-lift">
          <span className="text-xs font-bold uppercase tracking-wider text-accent-300">
            {item.date ? formatDate(item.date, { month: 'short' }) : '—'}
          </span>
          <span className="font-display text-3xl font-extrabold leading-none">
            {item.date ? formatDate(item.date, { day: 'numeric' }) : '?'}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-50 px-2.5 py-1 text-xs font-semibold text-accent-700">
            <Clock className="h-3.5 w-3.5" /> Next class · {when}
          </span>
          <h3 className="mt-2 truncate font-display text-xl font-semibold text-ink">
            {item.className}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {item.childName}
            {item.startTime &&
              ` · ${formatTime(item.startTime)} – ${formatTime(item.endTime)}`}
            {item.schoolName && ` · ${item.schoolName}`}
          </p>
        </div>
      </div>
    </Card>
  )
}

function StatusDonut({
  segments,
  total,
}: {
  segments: { label: string; value: number; color: string }[]
  total: number
}) {
  const r = 42
  const c = 2 * Math.PI * r
  let offset = 0
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col">
      <div className="relative h-32 w-32 shrink-0">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke="#f1f5f9"
            strokeWidth="12"
          />
          {total > 0 &&
            segments.map((s) => {
              const len = (s.value / total) * c
              const el = (
                <circle
                  key={s.label}
                  cx="50"
                  cy="50"
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="12"
                  strokeDasharray={`${len} ${c - len}`}
                  strokeDashoffset={-offset}
                />
              )
              offset += len
              return el
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-2xl font-extrabold text-ink">
            {total}
          </span>
          <span className="text-[11px] text-slate-500">total</span>
        </div>
      </div>
      <ul className="w-full flex-1 space-y-2.5 text-sm">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 whitespace-nowrap text-slate-600">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ background: s.color }}
              />
              {s.label}
            </span>
            <span className="font-semibold text-ink">{s.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function QuickLink({
  to,
  icon,
  label,
  tone,
}: {
  to: string
  icon: ReactNode
  label: string
  tone: Tone
}) {
  return (
    <Link
      to={to}
      className={`group flex flex-col items-center gap-3 rounded-card border border-slate-200/70 bg-white p-4 text-center shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-lift`}
    >
      <span
        className={`flex h-11 w-11 items-center justify-center rounded-xl transition-transform group-hover:scale-110 [&>svg]:h-5 [&>svg]:w-5 ${TONES[tone].icon}`}
      >
        {icon}
      </span>
      <span className="text-sm font-semibold text-ink">{label}</span>
    </Link>
  )
}

function StatTile({
  icon,
  label,
  value,
  hint,
  loading,
  to,
  tone,
}: {
  icon: ReactNode
  label: string
  value: number
  hint: string
  loading: boolean
  to?: string
  tone: Tone
}) {
  const t = TONES[tone]
  const body = (
    <Card
      interactive={Boolean(to)}
      className="relative h-full overflow-hidden p-5"
    >
      <span
        aria-hidden
        className={`pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full ${t.soft}`}
      />
      <div className="relative flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-500">{label}</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-12" />
          ) : (
            <p className="mt-1 font-display text-3xl font-extrabold text-ink">
              {value}
            </p>
          )}
        </div>
        <span
          className={`flex h-11 w-11 items-center justify-center rounded-xl [&>svg]:h-5 [&>svg]:w-5 ${t.icon}`}
        >
          {icon}
        </span>
      </div>
      <div className="relative mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span className={`h-1.5 w-1.5 rounded-full ${t.bar}`} />
        {hint}
      </div>
    </Card>
  )
  return to ? (
    <Link to={to} className="block h-full">
      {body}
    </Link>
  ) : (
    body
  )
}
