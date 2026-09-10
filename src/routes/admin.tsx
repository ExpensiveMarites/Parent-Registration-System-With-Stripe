import {
  createFileRoute,
  Outlet,
  useLocation,
  useNavigate,
  Link,
} from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import {
  Loader2,
  School,
  BookOpen,
  CalendarDays,
  Users,
  ClipboardList,
  AlertCircle,
  ArrowRight,
} from 'lucide-react'
import { useAuth } from '@/lib/AuthProvider'
import { getAdminDashboardStats, isAdmin } from '@/lib/admin'
import { AdminHeader } from '@/components/layout/AdminHeader'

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
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <AdminHeader />

      {isDashboard && (
        <main className="mx-auto max-w-7xl px-6 py-10 lg:px-8">
          {/* PAGE HEADER */}
          <div className="mb-8">
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-600">
              Administration
            </p>

            <h1 className="mt-2 text-3xl font-black text-slate-900">
              Dashboard
            </h1>

            <p className="mt-2 text-sm font-medium text-slate-500">
              Overview of your after school registration system.
            </p>
          </div>

          {/* ERROR */}
          {statsError && (
            <div className="mb-6 flex items-center gap-3 rounded-2xl border border-red-100 bg-red-50 px-5 py-4 text-sm font-medium text-red-700">
              <AlertCircle className="h-5 w-5 shrink-0" />
              {statsError}
            </div>
          )}

          {/* STATISTICS */}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            <DashboardStatCard
              label="Schools"
              value={stats?.schools ?? 0}
              icon={School}
              loading={loadingStats}
            />

            <DashboardStatCard
              label="Open Classes"
              value={stats?.openClasses ?? 0}
              icon={BookOpen}
              loading={loadingStats}
            />

            <DashboardStatCard
              label="Upcoming Sessions"
              value={stats?.upcomingSessions ?? 0}
              icon={CalendarDays}
              loading={loadingStats}
            />

            <DashboardStatCard
              label="Active Registrations"
              value={stats?.activeRegistrations ?? 0}
              icon={Users}
              loading={loadingStats}
            />

            <DashboardStatCard
              label="Pending Cancellations"
              value={stats?.pendingCancellations ?? 0}
              icon={ClipboardList}
              loading={loadingStats}
              highlight={Boolean(stats && stats.pendingCancellations > 0)}
            />
          </div>

          {/* QUICK ACTIONS */}
          <section className="mt-10">
            <div className="mb-5">
              <h2 className="text-xl font-black text-slate-900">
                Quick Actions
              </h2>

              <p className="mt-1 text-sm font-medium text-slate-500">
                Manage the main parts of the registration system.
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
              <QuickActionCard
                title="Manage Classes"
                description="Create and manage after school classes."
                icon={BookOpen}
                to="/admin/classes"
              />

              <QuickActionCard
                title="Manage Sessions"
                description="Review upcoming class sessions."
                icon={CalendarDays}
                to="/admin/sessions"
              />

              <QuickActionCard
                title="Registrations"
                description="View active parent registrations."
                icon={Users}
                to="/admin/registrations"
              />

              <QuickActionCard
                title="Cancellation Requests"
                description="Review requests from parents."
                icon={ClipboardList}
                to="/admin/cancellations"
              />
            </div>
          </section>
        </main>
      )}

      <Outlet />
    </div>
  )
}

type DashboardStatCardProps = {
  label: string
  value: number
  icon: React.ElementType
  loading?: boolean
  highlight?: boolean
}

function DashboardStatCard({
  label,
  value,
  icon: Icon,
  loading = false,
  highlight = false,
}: DashboardStatCardProps) {
  return (
    <div
      className={`rounded-2xl border bg-white p-5 shadow-sm ${
        highlight ? 'border-amber-200' : 'border-slate-100'
      }`}
    >
      <div className="flex items-start justify-between">
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${
            highlight
              ? 'bg-amber-50 text-amber-600'
              : 'bg-emerald-50 text-emerald-600'
          }`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>

      <div className="mt-5">
        <p className="text-sm font-bold text-slate-500">{label}</p>

        {loading ? (
          <div className="mt-2 h-9 w-16 animate-pulse rounded-lg bg-slate-100" />
        ) : (
          <p className="mt-1 text-3xl font-black text-slate-900">{value}</p>
        )}
      </div>
    </div>
  )
}

type QuickActionCardProps = {
  title: string
  description: string
  icon: React.ElementType
  to:
    | '/admin/classes'
    | '/admin/sessions'
    | '/admin/registrations'
    | '/admin/cancellations'
}

function QuickActionCard({
  title,
  description,
  icon: Icon,
  to,
}: QuickActionCardProps) {
  return (
    <Link
      to={to}
      className="group rounded-2xl border border-slate-100 bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-emerald-100 hover:shadow-md"
    >
      <div className="flex items-start justify-between">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-50 text-slate-500 transition-colors group-hover:bg-emerald-50 group-hover:text-emerald-600">
          <Icon className="h-5 w-5" />
        </div>

        <ArrowRight className="h-5 w-5 text-slate-300 transition-all group-hover:translate-x-1 group-hover:text-emerald-600" />
      </div>

      <h3 className="mt-5 text-base font-black text-slate-900">{title}</h3>

      <p className="mt-2 text-sm font-medium leading-6 text-slate-500">
        {description}
      </p>
    </Link>
  )
}
