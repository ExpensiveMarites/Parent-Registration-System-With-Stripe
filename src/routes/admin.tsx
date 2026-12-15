import {
  createFileRoute,
  Outlet,
  useLocation,
  useNavigate,
  Link,
} from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Loader2,
  School,
  BookOpen,
  CalendarDays,
  Users,
  ClipboardList,
  ArrowRight,
} from 'lucide-react'
import { useAuth } from '@/lib/AuthProvider'
import { getAdminDashboardStats, isAdmin } from '@/lib/admin'
import { AdminShell } from '@/components/layout/AdminHeader'
import { Card } from '@/components/ui/Card'
import { Alert } from '@/components/ui/Alert'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'

export const Route = createFileRoute('/admin')({
  component: AdminPage,
})

type DashboardStats = {
  schools: number
  openClasses: number
  upcomingSessions: number
  activeRegistrations: number
  pendingCancellations: number
}

function AdminPage() {
  const { loading: authLoading, isAuthenticated } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const [checkingAdmin, setCheckingAdmin] = useState(true)
  const [admin, setAdmin] = useState(false)

  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loadingStats, setLoadingStats] = useState(false)
  const [statsError, setStatsError] = useState<string | null>(null)

  const isDashboard = location.pathname === '/admin'

  // Redirect away in an effect (runs once per actual state transition)
  // instead of returning <Navigate /> from render, which can re-fire on
  // every render during the logout auth-state race and loop.
  useEffect(() => {
    if (authLoading || checkingAdmin) {
      return
    }

    if (!isAuthenticated) {
      navigate({ to: '/login', replace: true })
      return
    }

    if (!admin) {
      navigate({ to: '/classes', replace: true })
    }
  }, [authLoading, checkingAdmin, isAuthenticated, admin, navigate])

  useEffect(() => {
    if (authLoading) {
      return
    }

    if (!isAuthenticated) {
      setCheckingAdmin(false)
      setAdmin(false)
      setStats(null)
      return
    }

    let cancelled = false

    async function checkAdmin() {
      try {
        const result = await isAdmin()
        if (!cancelled) {
          setAdmin(result)
        }
      } catch (error) {
        console.error('Admin verification failed:', error)
        if (!cancelled) {
          setAdmin(false)
        }
      } finally {
        if (!cancelled) {
          setCheckingAdmin(false)
        }
      }
    }

    checkAdmin()

    return () => {
      cancelled = true
    }
  }, [authLoading, isAuthenticated])

  useEffect(() => {
    if (!admin) {
      return
    }

    let isMounted = true

    async function loadDashboard() {
      try {
        if (isMounted) {
          setLoadingStats(true)
          setStatsError(null)
        }

        const result = await getAdminDashboardStats()

        if (isMounted) {
          setStats(result)
        }
      } catch (error) {
        console.error('Failed to load admin dashboard:', error)
        if (isMounted) {
          setStatsError('Unable to load dashboard statistics.')
        }
      } finally {
        if (isMounted) {
          setLoadingStats(false)
        }
      }
    }

    loadDashboard()

    return () => {
      isMounted = false
    }
  }, [admin])

  if (authLoading || checkingAdmin || !isAuthenticated || !admin) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    )
  }

  const pendingCancellations = stats?.pendingCancellations ?? 0

  return (
    <AdminShell>
      {isDashboard && (
        <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
          {/* Page title */}
          <div className="animate-in">
            <h1 className="text-2xl font-bold text-ink">Admin Dashboard</h1>
            <p className="text-sm text-slate-500">
              Overview of your after school registration system.
            </p>
          </div>

          {statsError && <Alert variant="error">{statsError}</Alert>}

          {/* Statistics */}
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6 lg:[&>*:nth-child(-n+3)]:col-span-2 lg:[&>*:nth-child(n+4)]:col-span-3 2xl:grid-cols-5 2xl:[&>*]:col-span-1">
            <StatTile
              label="Schools"
              value={stats?.schools ?? 0}
              icon={<School />}
              hint="Partner schools"
              loading={loadingStats}
              tone="blue"
            />
            <StatTile
              label="Open classes"
              value={stats?.openClasses ?? 0}
              icon={<BookOpen />}
              hint="Accepting registrations"
              loading={loadingStats}
              tone="green"
              to="/admin/classes"
            />
            <StatTile
              label="Upcoming sessions"
              value={stats?.upcomingSessions ?? 0}
              icon={<CalendarDays />}
              hint="Scheduled ahead"
              loading={loadingStats}
              tone="violet"
              to="/admin/sessions"
            />
            <StatTile
              label="Active registrations"
              value={stats?.activeRegistrations ?? 0}
              icon={<Users />}
              hint="Paid and confirmed"
              loading={loadingStats}
              tone="pink"
              to="/admin/registrations"
            />
            <StatTile
              label="Pending cancellations"
              value={pendingCancellations}
              icon={<ClipboardList />}
              hint={
                pendingCancellations > 0 ? 'Needs your review' : 'All caught up'
              }
              loading={loadingStats}
              tone="amber"
              to="/admin/cancellations"
              highlight={Boolean(stats && stats.pendingCancellations > 0)}
            />
          </section>

          {/* Quick actions */}
          <section>
            <div className="mb-4">
              <h2 className="text-base font-bold text-ink">Quick actions</h2>
              <p className="text-sm text-slate-500">
                Manage the main parts of the registration system.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <QuickActionCard
                title="Manage classes"
                description="Create and manage after school classes."
                icon={<BookOpen />}
                to="/admin/classes"
                tone="blue"
              />
              <QuickActionCard
                title="Manage sessions"
                description="Review upcoming class sessions."
                icon={<CalendarDays />}
                to="/admin/sessions"
                tone="violet"
              />
              <QuickActionCard
                title="Registrations"
                description="View active parent registrations."
                icon={<Users />}
                to="/admin/registrations"
                tone="green"
              />
              <QuickActionCard
                title="Cancellation requests"
                description="Review requests from parents."
                icon={<ClipboardList />}
                to="/admin/cancellations"
                tone="amber"
              />
            </div>
          </section>
        </main>
      )}

      <Outlet />
    </AdminShell>
  )
}

const TONES = {
  blue: {
    icon: 'bg-brand-600 text-white',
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
    soft: 'bg-amber-50',
  },
  pink: {
    icon: 'bg-brand-900 text-white',
    bar: 'bg-brand-900',
    soft: 'bg-accent-50',
  },
  violet: {
    icon: 'bg-brand-500 text-white',
    bar: 'bg-brand-500',
    soft: 'bg-brand-50',
  },
} as const

type Tone = keyof typeof TONES

type AdminPath =
  | '/admin/classes'
  | '/admin/sessions'
  | '/admin/registrations'
  | '/admin/cancellations'

function StatTile({
  label,
  value,
  icon,
  hint,
  loading = false,
  tone,
  to,
  highlight = false,
}: {
  label: string
  value: number
  icon: ReactNode
  hint: string
  loading?: boolean
  tone: Tone
  to?: AdminPath
  highlight?: boolean
}) {
  const t = TONES[tone]
  const body = (
    <Card
      interactive={Boolean(to)}
      className={cn(
        'relative h-full overflow-hidden p-5',
        highlight && 'border-amber-300 ring-1 ring-amber-200',
      )}
    >
      <span
        aria-hidden
        className={`pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full ${t.soft}`}
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-slate-500 [overflow-wrap:normal]">
            {label}
          </p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-12" />
          ) : (
            <p className="mt-1 font-display text-3xl font-extrabold text-ink">
              {value}
            </p>
          )}
        </div>
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl [&>svg]:h-5 [&>svg]:w-5 ${t.icon}`}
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

function QuickActionCard({
  title,
  description,
  icon,
  to,
  tone,
}: {
  title: string
  description: string
  icon: ReactNode
  to: AdminPath
  tone: Tone
}) {
  return (
    <Link to={to} className="group block h-full">
      <Card interactive className="flex h-full flex-col p-5">
        <div className="flex items-start justify-between">
          <span
            className={`flex h-11 w-11 items-center justify-center rounded-xl transition-transform group-hover:scale-110 [&>svg]:h-5 [&>svg]:w-5 ${TONES[tone].icon}`}
          >
            {icon}
          </span>
          <ArrowRight className="h-5 w-5 text-slate-300 transition-all group-hover:translate-x-1 group-hover:text-brand-600" />
        </div>
        <h3 className="mt-4 font-semibold text-ink">{title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-slate-500">
          {description}
        </p>
      </Card>
    </Link>
  )
}
