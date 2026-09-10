import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Ban,
  Calendar,
  Check,
  ChevronLeft,
  Clock,
  DollarSign,
  FileText,
  Loader2,
  Mail,
  MessageSquare,
  RefreshCw,
  Search,
  User,
  X,
} from 'lucide-react'

import {
  approveCancellationRequest,
  getAdminCancellationRequests,
  isAdmin,
  rejectCancellationRequest,
} from '@/lib/admin'

import type { AdminCancellationRequest } from '@/lib/admin'

export const Route = createFileRoute('/admin/cancellations')({
  component: AdminCancellationsPage,
})

type FilterTab = 'all' | 'pending' | 'approved' | 'rejected'

export function AdminCancellationsPage() {
  const [requests, setRequests] = useState<AdminCancellationRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filterTab, setFilterTab] = useState<FilterTab>('pending')
  const [searchQuery, setSearchQuery] = useState('')
  const [processingId, setProcessingId] = useState<string | null>(null)

  useEffect(() => {
    loadRequests()
  }, [])

  async function loadRequests(isManual = false) {
    try {
      if (isManual) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }
      setError(null)

      const admin = await isAdmin()
      if (!admin) {
        throw new Error('You do not have permission to access this page.')
      }

      const data = await getAdminCancellationRequests()
      setRequests(data)
    } catch (err) {
      console.error('Failed to load cancellation requests:', err)
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load cancellation requests.',
      )
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  async function handleApprove(requestId: string) {
    const confirmed = window.confirm(
      'Approve cancellation request? The student registration will be marked as cancelled.',
    )
    if (!confirmed) return

    try {
      setProcessingId(requestId)
      setError(null)

      await approveCancellationRequest(requestId)

      setRequests((current) =>
        current.map((request) =>
          request.id === requestId
            ? {
                ...request,
                status: 'approved',
                reviewed_at: new Date().toISOString(),
                registrations: request.registrations
                  ? {
                      ...request.registrations,
                      status: 'cancelled',
                    }
                  : null,
              }
            : request,
        ),
      )
    } catch (err) {
      console.error('Failed to approve cancellation request:', err)
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to approve cancellation request.',
      )
    } finally {
      setProcessingId(null)
    }
  }

  async function handleReject(requestId: string) {
    const confirmed = window.confirm(
      'Reject cancellation request? The student will remain enrolled.',
    )
    if (!confirmed) return

    try {
      setProcessingId(requestId)
      setError(null)

      await rejectCancellationRequest(requestId)

      setRequests((current) =>
        current.map((request) =>
          request.id === requestId
            ? {
                ...request,
                status: 'rejected',
                reviewed_at: new Date().toISOString(),
                registrations: request.registrations
                  ? {
                      ...request.registrations,
                      status: 'confirmed',
                    }
                  : null,
              }
            : request,
        ),
      )
    } catch (err) {
      console.error('Failed to reject cancellation request:', err)
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to reject cancellation request.',
      )
    } finally {
      setProcessingId(null)
    }
  }

  const filteredRequests = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return requests.filter((request) => {
      const matchesTab = filterTab === 'all' || request.status === filterTab
      if (!matchesTab) return false

      if (!query) return true

      const childName =
        `${request.registrations?.children?.first_name ?? ''} ${request.registrations?.children?.last_name ?? ''}`.toLowerCase()
      const parentName =
        request.registrations?.children?.profiles?.full_name?.toLowerCase() ??
        ''
      const className =
        request.registrations?.classes?.name?.toLowerCase() ?? ''
      const reason = request.reason?.toLowerCase() ?? ''

      return (
        childName.includes(query) ||
        parentName.includes(query) ||
        className.includes(query) ||
        reason.includes(query)
      )
    })
  }, [requests, filterTab, searchQuery])

  const stats = useMemo(() => {
    return {
      total: requests.length,
      pending: requests.filter((request) => request.status === 'pending')
        .length,
      approved: requests.filter((request) => request.status === 'approved')
        .length,
      rejected: requests.filter((request) => request.status === 'rejected')
        .length,
    }
  }, [requests])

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
        {/* BREADCRUMB */}
        <div className="mb-6">
          <Link
            to="/admin"
            className="group inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-1.5 text-xs font-bold text-slate-500 shadow-sm border border-slate-200/80 transition-all hover:border-emerald-200 hover:text-emerald-700 hover:shadow"
          >
            <ChevronLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
            Back to Dashboard
          </Link>
        </div>

        {/* HEADER */}
        <header className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between animate-in fade-in duration-500">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="h-px w-8 bg-emerald-600" />
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-600">
                Administration
              </p>
            </div>
            <h1 className="text-4xl font-black tracking-tight text-slate-900">
              Cancellation Requests
            </h1>
            <p className="mt-2 text-base font-medium text-slate-500">
              Review parent requests to withdraw from programs and release
              seats.
            </p>
          </div>

          <button
            type="button"
            onClick={() => loadRequests(true)}
            disabled={refreshing}
            className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-bold text-slate-700 shadow-sm transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 active:scale-95 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? 'animate-spin text-emerald-600' : ''}`}
            />
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
        </header>

        {/* ERROR MESSAGE */}
        {error && (
          <div className="mb-8 flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50/80 px-5 py-4 text-sm font-semibold text-red-800 shadow-sm backdrop-blur-sm">
            <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {/* STATS OVERVIEW */}
        <section className="mb-8 grid grid-cols-2 gap-4 xl:grid-cols-4">
          <StatBadge label="Total Requests" value={stats.total} />
          <StatBadge
            label="Pending Review"
            value={stats.pending}
            color="text-amber-700 bg-amber-50/70 border-amber-200/70"
            highlight={stats.pending > 0}
          />
          <StatBadge
            label="Approved"
            value={stats.approved}
            color="text-emerald-700 bg-emerald-50/70 border-emerald-200/70"
          />
          <StatBadge
            label="Rejected"
            value={stats.rejected}
            color="text-slate-600 bg-slate-100/70 border-slate-200"
          />
        </section>

        {/* CONTROLS (TABS & SEARCH) */}
        <section className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-[2rem] border border-emerald-100/80 bg-white/90 p-4 shadow-xl shadow-emerald-500/5 backdrop-blur-md">
          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto bg-slate-100/80 p-1.5 rounded-2xl">
            {(
              [
                { id: 'pending', label: 'Pending', count: stats.pending },
                { id: 'approved', label: 'Approved', count: stats.approved },
                { id: 'rejected', label: 'Rejected', count: stats.rejected },
                { id: 'all', label: 'All Requests', count: stats.total },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilterTab(tab.id)}
                className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                  filterTab === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] font-black ${
                    filterTab === tab.id
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200/80 text-slate-600'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Quick Search */}
          <div className="relative sm:w-80">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search request, student, class..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-2xl border border-slate-200/80 bg-slate-50/70 pl-11 pr-9 py-2.5 text-xs font-bold text-slate-800 placeholder:text-slate-400 placeholder:font-normal outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </section>

        {/* REQUESTS LIST */}
        {filteredRequests.length === 0 ? (
          <div className="flex min-h-[380px] flex-col items-center justify-center rounded-[2.5rem] border border-emerald-100/80 bg-white p-12 text-center shadow-xl shadow-emerald-500/5">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <Ban className="h-8 w-8" />
            </div>
            <h3 className="text-xl font-bold text-slate-900">
              No {filterTab === 'all' ? '' : `${filterTab} `}cancellation
              requests
            </h3>
            <p className="mt-1 max-w-sm text-sm font-medium text-slate-400">
              {searchQuery
                ? 'No requests match your search criteria. Try modifying your terms.'
                : 'There are currently no cancellation requests in this status bucket.'}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {filteredRequests.map((request) => {
              const registration = request.registrations
              const child = registration?.children
              const parent = child?.profiles
              const classData = registration?.classes
              const session = registration?.sessions
              const order = registration?.orders

              const isProcessing = processingId === request.id
              const isPending = request.status === 'pending'

              const studentInitials = child
                ? `${child.first_name?.[0] ?? ''}${child.last_name?.[0] ?? ''}`.toUpperCase()
                : '?'

              return (
                <article
                  key={request.id}
                  className="overflow-hidden rounded-[2.5rem] border border-emerald-100/80 bg-white shadow-xl shadow-emerald-500/5 transition-all hover:shadow-emerald-500/10"
                >
                  {/* CARD TOP BAR */}
                  <div className="flex flex-col gap-4 border-b border-slate-100 px-8 py-6 sm:flex-row sm:items-center sm:justify-between bg-slate-50/40">
                    <div className="flex items-center gap-4">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100/70 font-black text-sm text-emerald-800 shadow-sm border border-emerald-200/50">
                        {studentInitials}
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center gap-3">
                          <h2 className="text-xl font-black tracking-tight text-slate-900">
                            {child
                              ? `${child.first_name} ${child.last_name}`
                              : 'Unknown Student'}
                          </h2>
                          <StatusBadge status={request.status} />
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-400">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Submitted {formatDateTime(request.requested_at)}
                          </span>
                          <span>•</span>
                          <span className="font-mono text-[11px]">
                            ID: {request.id.slice(0, 8)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* ACTION BUTTONS (PENDING ONLY) */}
                    {isPending && (
                      <div className="flex items-center gap-3 pt-2 sm:pt-0">
                        <button
                          type="button"
                          onClick={() => handleReject(request.id)}
                          disabled={isProcessing}
                          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 active:scale-95 disabled:opacity-50"
                        >
                          {isProcessing ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <X className="h-3.5 w-3.5" />
                          )}
                          Reject Request
                        </button>

                        <button
                          type="button"
                          onClick={() => handleApprove(request.id)}
                          disabled={isProcessing}
                          className="flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-rose-200 transition hover:bg-rose-700 active:scale-95 disabled:opacity-50"
                        >
                          {isProcessing ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                          Approve Cancellation
                        </button>
                      </div>
                    )}
                  </div>

                  {/* DETAILS 3-COL GRID */}
                  <div className="grid gap-6 px-8 py-6 md:grid-cols-3">
                    {/* Col 1: Family Info */}
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-3">
                        Family Contact
                      </p>
                      <div className="space-y-3">
                        <InfoItem
                          icon={<User className="h-4 w-4" />}
                          label="Parent"
                          value={parent?.full_name || 'Unknown parent'}
                        />
                        {parent?.email && (
                          <InfoItem
                            icon={<Mail className="h-4 w-4" />}
                            label="Email"
                            value={parent.email}
                            isEmail
                          />
                        )}
                      </div>
                    </div>

                    {/* Col 2: Enrolled Class */}
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-3">
                        Class Program
                      </p>
                      <div className="space-y-3">
                        <InfoItem
                          icon={<FileText className="h-4 w-4" />}
                          label="Course"
                          value={classData?.name || 'Class unassigned'}
                        />
                        <InfoItem
                          icon={<Calendar className="h-4 w-4" />}
                          label="Meeting Date"
                          value={
                            session
                              ? `${formatSessionDate(session.session_date)} (${formatTime(session.start_time)})`
                              : 'Full term program'
                          }
                        />
                      </div>
                    </div>

                    {/* Col 3: Order / Payment */}
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-3">
                        Order Details
                      </p>
                      <div className="space-y-3">
                        <InfoItem
                          icon={<DollarSign className="h-4 w-4" />}
                          label="Amount Paid"
                          value={
                            order
                              ? formatMoney(order.amount_cents, order.currency)
                              : 'No invoice'
                          }
                        />
                        <InfoItem
                          icon={<Clock className="h-4 w-4" />}
                          label="Enrollment Status"
                          value={
                            registration?.status
                              ? registration.status.toUpperCase()
                              : 'Active'
                          }
                        />
                      </div>
                    </div>
                  </div>

                  {/* PARENT NOTE CALLOUT */}
                  <div className="border-t border-slate-100 bg-amber-50/40 px-8 py-5">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 rounded-lg bg-amber-100 p-1.5 text-amber-700">
                        <MessageSquare className="h-4 w-4" />
                      </div>
                      <div className="flex-1">
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-700">
                          Parent's Stated Reason
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-800 leading-relaxed italic">
                          "
                          {request.reason?.trim() ||
                            'No explicit reason specified.'}
                          "
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* REVIEWED TIMESTAMP FOOTER */}
                  {request.reviewed_at && (
                    <div className="border-t border-slate-100 px-8 py-3.5 bg-slate-50/30 flex items-center justify-between text-xs font-semibold text-slate-400">
                      <span>
                        Audited on {formatDateTime(request.reviewed_at)}
                      </span>
                      <span className="font-bold text-slate-500">
                        Action finalized
                      </span>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}

function StatBadge({
  label,
  value,
  color = 'text-slate-800 bg-white border-slate-200/80',
  highlight = false,
}: {
  label: string
  value: number
  color?: string
  highlight?: boolean
}) {
  return (
    <div
      className={`rounded-2xl border p-5 shadow-sm backdrop-blur-sm transition ${color} ${
        highlight ? 'ring-2 ring-amber-400/50' : ''
      }`}
    >
      <p className="text-[10px] font-black uppercase tracking-wider opacity-60">
        {label}
      </p>
      <p className="mt-1 text-2xl font-black">{value}</p>
    </div>
  )
}

function StatusBadge({
  status,
}: {
  status: 'pending' | 'approved' | 'rejected'
}) {
  const styles = {
    pending: 'bg-amber-50 text-amber-700 border-amber-200/70',
    approved: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
    rejected: 'bg-slate-100 text-slate-600 border-slate-200',
  }

  const labels = {
    pending: 'Pending Decision',
    approved: 'Approved & Cancelled',
    rejected: 'Rejected / Active',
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

function InfoItem({
  icon,
  label,
  value,
  isEmail = false,
}: {
  icon: React.ReactNode
  label: string
  value: string
  isEmail?: boolean
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          {label}
        </p>
        <p
          className={`mt-0.5 truncate text-sm font-bold text-slate-800 ${
            isEmail ? 'text-emerald-700 hover:underline cursor-pointer' : ''
          }`}
        >
          {value}
        </p>
      </div>
    </div>
  )
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatSessionDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

function formatTime(value: string) {
  const [hours, minutes] = value.split(':').map(Number)
  const date = new Date()
  date.setHours(hours, minutes, 0, 0)
  return date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatMoney(amountCents: number, currency: string) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(amountCents / 100)
}
