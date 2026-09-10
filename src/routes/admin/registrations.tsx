import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  Clock,
  CreditCard,
  Filter,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  User,
  Users,
  X,
} from 'lucide-react'

import { getAdminRegistrations, isAdmin } from '@/lib/admin'
import type { AdminRegistration } from '@/lib/admin'

export const Route = createFileRoute('/admin/registrations')({
  component: AdminRegistrationsPage,
})

type StatusFilter =
  'all' | 'pending' | 'confirmed' | 'cancellation_requested' | 'cancelled'

function AdminRegistrationsPage() {
  const [registrations, setRegistrations] = useState<AdminRegistration[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [classFilter, setClassFilter] = useState('')

  async function loadRegistrations(isManualRefresh = false) {
    try {
      if (isManualRefresh) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }
      setError(null)

      const admin = await isAdmin()
      if (!admin) {
        throw new Error('You do not have permission to view registrations.')
      }

      const data = await getAdminRegistrations()
      setRegistrations(data)
    } catch (err) {
      console.error('Failed to load admin registrations:', err)
      setError(
        err instanceof Error ? err.message : 'Failed to load registrations.',
      )
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadRegistrations()
  }, [])

  const classes = useMemo(() => {
    const uniqueClasses = new Map<string, string>()

    for (const registration of registrations) {
      if (registration.classes) {
        uniqueClasses.set(registration.classes.id, registration.classes.name)
      }
    }

    return Array.from(uniqueClasses.entries()).sort((a, b) =>
      a[1].localeCompare(b[1]),
    )
  }, [registrations])

  // Filter logic: Search Query + Class + Status
  const filteredRegistrations = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return registrations.filter((registration) => {
      const matchesStatus =
        statusFilter === 'all' || registration.status === statusFilter

      const matchesClass = !classFilter || registration.class_id === classFilter

      if (!matchesStatus || !matchesClass) return false

      if (!query) return true

      const childName =
        `${registration.children?.first_name ?? ''} ${registration.children?.last_name ?? ''}`.toLowerCase()
      const parentName =
        registration.children?.profiles?.full_name?.toLowerCase() ?? ''
      const parentEmail =
        registration.children?.profiles?.email?.toLowerCase() ?? ''
      const className = registration.classes?.name?.toLowerCase() ?? ''

      return (
        childName.includes(query) ||
        parentName.includes(query) ||
        parentEmail.includes(query) ||
        className.includes(query)
      )
    })
  }, [registrations, statusFilter, classFilter, searchQuery])

  // Quick stats
  const stats = useMemo(() => {
    return {
      total: registrations.length,
      confirmed: registrations.filter((r) => r.status === 'confirmed').length,
      pending: registrations.filter((r) => r.status === 'pending').length,
      cancellations: registrations.filter(
        (r) => r.status === 'cancellation_requested',
      ).length,
    }
  }, [registrations])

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
        {/* BACK BREADCRUMB */}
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
                Enrollment Overview
              </p>
            </div>
            <h1 className="text-4xl font-black tracking-tight text-slate-900">
              Parent Registrations
            </h1>
            <p className="mt-2 text-base font-medium text-slate-500">
              Monitor active signups, track student statuses, and review
              invoices.
            </p>
          </div>

          <button
            type="button"
            onClick={() => loadRegistrations(true)}
            disabled={refreshing}
            className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-bold text-slate-700 shadow-sm transition-all hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 active:scale-95 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? 'animate-spin text-emerald-600' : ''}`}
            />
            {refreshing ? 'Refreshing...' : 'Refresh List'}
          </button>
        </header>

        {error && (
          <div className="mb-8 flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50/80 px-5 py-4 text-sm font-semibold text-red-800 shadow-sm backdrop-blur-sm">
            <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {/* STATS OVERVIEW CARDS */}
        <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <MetricCard label="Total Enrolled" value={stats.total} />
          <MetricCard
            label="Confirmed"
            value={stats.confirmed}
            color="text-emerald-700 bg-emerald-50/70 border-emerald-200/70"
          />
          <MetricCard
            label="Pending Action"
            value={stats.pending}
            color="text-amber-700 bg-amber-50/70 border-amber-200/70"
          />
          <MetricCard
            label="Cancellation Req."
            value={stats.cancellations}
            color="text-rose-700 bg-rose-50/70 border-rose-200/70"
          />
        </div>

        {/* FILTER & SEARCH CONTROL CARD */}
        <div className="mb-8 rounded-[2.5rem] border border-emerald-100/80 bg-white/90 p-6 shadow-xl shadow-emerald-500/5 backdrop-blur-md">
          <div className="grid gap-4 md:grid-cols-12 md:items-center">
            {/* Search input */}
            <div className="md:col-span-6 relative">
              <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search child, parent, or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-2xl border border-slate-200/80 bg-slate-50/70 pl-11 pr-10 py-3.5 text-sm font-bold text-slate-800 placeholder:text-slate-400 placeholder:font-normal outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Class filter dropdown */}
            <div className="md:col-span-3">
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="w-full rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-3.5 text-sm font-bold text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
              >
                <option value="">All Classes</option>
                {classes.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            {/* Status filter dropdown */}
            <div className="md:col-span-3">
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as StatusFilter)
                }
                className="w-full rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-3.5 text-sm font-bold text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
              >
                <option value="all">All Statuses</option>
                <option value="confirmed">Confirmed</option>
                <option value="pending">Pending</option>
                <option value="cancellation_requested">
                  Cancellation Requested
                </option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>
        </div>

        {/* REGISTRATIONS TABLE CARD */}
        <div className="overflow-hidden rounded-[2.5rem] border border-emerald-100/80 bg-white shadow-xl shadow-emerald-500/5">
          {/* Header count banner */}
          <div className="flex items-center justify-between border-b border-slate-100 px-8 py-5">
            <div>
              <h2 className="text-lg font-black tracking-tight text-slate-900">
                Registered Students
              </h2>
              <p className="text-xs font-medium text-slate-400">
                Showing {filteredRegistrations.length}{' '}
                {filteredRegistrations.length === 1 ? 'record' : 'records'}
              </p>
            </div>
          </div>

          {filteredRegistrations.length === 0 ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center p-12 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <CalendarDays className="h-8 w-8" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">
                No registrations found
              </h3>
              <p className="mt-1 max-w-sm text-sm font-medium text-slate-400">
                {searchQuery || classFilter || statusFilter !== 'all'
                  ? 'No students match your selected filters. Try clearing your search parameters.'
                  : 'There are no parent registrations submitted in the system yet.'}
              </p>
              {(searchQuery || classFilter || statusFilter !== 'all') && (
                <button
                  onClick={() => {
                    setSearchQuery('')
                    setClassFilter('')
                    setStatusFilter('all')
                  }}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-600 transition-all hover:bg-slate-200"
                >
                  Clear all filters
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/50">
                    <th className="px-8 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                      Child
                    </th>
                    <th className="px-8 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                      Parent Contact
                    </th>
                    <th className="px-8 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                      Class & Schedule
                    </th>
                    <th className="px-8 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 text-center">
                      Payment
                    </th>
                    <th className="px-8 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 text-center">
                      Status
                    </th>
                    <th className="px-8 py-4 text-right text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                      Submitted
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-50">
                  {filteredRegistrations.map((registration) => {
                    const child = registration.children
                    const parent = child?.profiles
                    const session = registration.sessions
                    const order = registration.orders

                    const childInitials = child
                      ? `${child.first_name?.[0] ?? ''}${child.last_name?.[0] ?? ''}`.toUpperCase()
                      : '?'

                    return (
                      <tr
                        key={registration.id}
                        className="group hover:bg-emerald-50/30 transition-colors"
                      >
                        {/* Child info with Avatar */}
                        <td className="px-8 py-5">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100/70 font-black text-xs text-emerald-800 shadow-sm border border-emerald-200/50">
                              {childInitials}
                            </div>
                            <div>
                              <p className="font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                                {child
                                  ? `${child.first_name} ${child.last_name}`
                                  : 'Unknown child'}
                              </p>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Student
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Parent contact */}
                        <td className="px-8 py-5">
                          <div className="font-bold text-slate-800 text-sm">
                            {parent?.full_name || 'Unknown parent'}
                          </div>
                          {parent?.email && (
                            <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium mt-0.5">
                              <Mail className="h-3 w-3 text-slate-400" />
                              <span className="truncate max-w-[180px]">
                                {parent.email}
                              </span>
                            </div>
                          )}
                        </td>

                        {/* Class and Session info */}
                        <td className="px-8 py-5">
                          <div className="font-bold text-slate-900 text-sm">
                            {registration.classes?.name || 'Class not assigned'}
                          </div>

                          {session ? (
                            <div className="flex items-center gap-2 mt-1 text-xs text-slate-500 font-medium">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3 w-3 text-emerald-600" />
                                {formatDate(session.session_date)}
                              </span>
                              <span>•</span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3 text-slate-400" />
                                {formatTime(session.start_time)}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 italic">
                              No single session assigned
                            </span>
                          )}
                        </td>

                        {/* Payment details */}
                        <td className="px-8 py-5 text-center">
                          {order ? (
                            <div className="inline-flex flex-col items-center">
                              <PaymentBadge status={order.status} />
                              <span className="mt-1 text-xs font-black text-slate-800">
                                {(order.amount_cents / 100).toLocaleString(
                                  'en-US',
                                  {
                                    style: 'currency',
                                    currency: order.currency.toUpperCase(),
                                  },
                                )}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs font-bold text-slate-400 italic">
                              No invoice
                            </span>
                          )}
                        </td>

                        {/* Registration status */}
                        <td className="px-8 py-5 text-center">
                          <RegistrationStatusBadge
                            status={registration.status}
                          />
                        </td>

                        {/* Date registered */}
                        <td className="px-8 py-5 text-right">
                          <span className="text-xs font-bold text-slate-500">
                            {formatDateTime(registration.registered_at)}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

function MetricCard({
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
      className={`rounded-2xl border p-5 shadow-sm backdrop-blur-sm transition ${color}`}
    >
      <p className="text-[10px] font-black uppercase tracking-wider opacity-60">
        {label}
      </p>
      <p className="mt-1 text-2xl font-black">{value}</p>
    </div>
  )
}

function RegistrationStatusBadge({
  status,
}: {
  status: AdminRegistration['status']
}) {
  const styles: Record<AdminRegistration['status'], string> = {
    confirmed: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
    pending: 'bg-amber-50 text-amber-700 border-amber-200/70',
    cancellation_requested: 'bg-rose-50 text-rose-700 border-rose-200/70',
    cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
  }

  const labels: Record<AdminRegistration['status'], string> = {
    confirmed: 'Confirmed',
    pending: 'Pending',
    cancellation_requested: 'Cancel Requested',
    cancelled: 'Cancelled',
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[10px] font-black uppercase tracking-widest ${styles[status]}`}
    >
      <span className="h-1 w-1 rounded-full bg-current" />
      {labels[status]}
    </span>
  )
}

function PaymentBadge({
  status,
}: {
  status: NonNullable<AdminRegistration['orders']>['status']
}) {
  const styles: Record<
    NonNullable<AdminRegistration['orders']>['status'],
    string
  > = {
    paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    pending: 'bg-amber-50 text-amber-700 border-amber-200',
    failed: 'bg-rose-50 text-rose-700 border-rose-200',
    cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
    refunded: 'bg-purple-50 text-purple-700 border-purple-200',
  }

  return (
    <span
      className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[10px] font-black uppercase tracking-wider ${styles[status]}`}
    >
      {status}
    </span>
  )
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(`${date}T00:00:00`))
}

function formatDateTime(date: string) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(date))
}

function formatTime(time: string) {
  const [hour, minute] = time.split(':').map(Number)
  const date = new Date()
  date.setHours(hour, minute, 0, 0)
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}
