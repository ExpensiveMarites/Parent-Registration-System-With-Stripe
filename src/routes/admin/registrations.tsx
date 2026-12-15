import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import {
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
  Hourglass,
  Loader2,
  Mail,
  RefreshCw,
  Users,
  X,
  XCircle,
} from 'lucide-react'

import { getAdminRegistrations, isAdmin } from '@/lib/admin'
import type { AdminRegistration } from '@/lib/admin'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Alert'
import { EmptyState } from '@/components/ui/EmptyState'
import {
  BackLink,
  FilterPills,
  InitialsAvatar,
  SearchInput,
  SummaryTile,
  orderStatusMeta,
  registrationStatusMeta,
  selectClasses,
  tdClasses,
  thClasses,
} from '@/components/admin-lists/AdminListParts'
import { cn } from '@/lib/cn'

export const Route = createFileRoute('/admin/registrations')({
  component: AdminRegistrationsPage,
})

type StatusFilter =
  'all' | 'pending' | 'confirmed' | 'cancellation_requested' | 'cancelled'

const STATUS_BORDER: Record<AdminRegistration['status'], string> = {
  confirmed: 'border-l-emerald-500',
  pending: 'border-l-amber-400',
  cancellation_requested: 'border-l-amber-500',
  cancelled: 'border-l-red-400',
}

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
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    )
  }

  const hasFilters = Boolean(
    searchQuery || classFilter || statusFilter !== 'all',
  )

  const statusOptions: ReadonlyArray<{ id: StatusFilter; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'confirmed', label: 'Confirmed' },
    { id: 'pending', label: 'Pending' },
    { id: 'cancellation_requested', label: 'Cancel requested' },
    { id: 'cancelled', label: 'Cancelled' },
  ]

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <BackLink />

      <PageHeader
        eyebrow="Admin"
        title="Registrations"
        description="Monitor signups, track student statuses and review invoices."
        action={
          <Button
            variant="secondary"
            onClick={() => loadRegistrations(true)}
            disabled={refreshing}
          >
            <RefreshCw
              className={cn('h-4 w-4', refreshing && 'animate-spin')}
            />
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </Button>
        }
      />

      {error && (
        <div className="mb-6">
          <Alert variant="error">{error}</Alert>
        </div>
      )}

      {/* Summary tiles */}
      <section className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <SummaryTile
          icon={<Users />}
          label="Total"
          value={stats.total}
          tone="blue"
        />
        <SummaryTile
          icon={<CheckCircle2 />}
          label="Confirmed"
          value={stats.confirmed}
          tone="green"
        />
        <SummaryTile
          icon={<Hourglass />}
          label="Pending"
          value={stats.pending}
          tone="amber"
        />
        <SummaryTile
          icon={<XCircle />}
          label="Cancel requests"
          value={stats.cancellations}
          tone="pink"
          highlight={stats.cancellations > 0}
        />
      </section>

      {/* Toolbar */}
      <section className="mb-6 flex flex-col gap-3">
        <div className="flex flex-col gap-3 md:flex-row">
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search child, parent, email or class"
            className="flex-1"
          />
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter by class"
            className={cn(selectClasses, 'md:w-64')}
          >
            <option value="">All classes</option>
            {classes.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <FilterPills
          label="Filter by status"
          options={statusOptions}
          value={statusFilter}
          onChange={setStatusFilter}
        />
      </section>

      {filteredRegistrations.length === 0 ? (
        <EmptyState
          icon={<CalendarDays />}
          title="No registrations found"
          description={
            hasFilters
              ? 'No students match your selected filters. Try clearing your search.'
              : 'There are no parent registrations in the system yet.'
          }
          action={
            hasFilters && (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearchQuery('')
                  setClassFilter('')
                  setStatusFilter('all')
                }}
              >
                <X className="h-4 w-4" /> Clear filters
              </Button>
            )
          }
        />
      ) : (
        <>
          <p className="mb-3 text-sm text-slate-500" aria-live="polite">
            Showing {filteredRegistrations.length} of {registrations.length}{' '}
            {registrations.length === 1 ? 'record' : 'records'}
          </p>

          {/* Desktop table */}
          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className={thClasses}>Child</th>
                    <th className={thClasses}>Parent</th>
                    <th className={thClasses}>Class & session</th>
                    <th className={thClasses}>Payment</th>
                    <th className={thClasses}>Status</th>
                    <th className={cn(thClasses, 'text-right')}>Submitted</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRegistrations.map((registration) => {
                    const child = registration.children
                    const parent = child?.profiles
                    const session = registration.sessions
                    const order = registration.orders
                    const status = registrationStatusMeta(registration.status)

                    return (
                      <tr
                        key={registration.id}
                        className="border-t border-slate-100 transition-colors hover:bg-slate-50/70"
                      >
                        <td className={tdClasses}>
                          <div className="flex items-center gap-3">
                            <InitialsAvatar
                              firstName={child?.first_name}
                              lastName={child?.last_name}
                            />
                            <span className="font-semibold text-ink">
                              {child
                                ? `${child.first_name} ${child.last_name}`
                                : 'Unknown child'}
                            </span>
                          </div>
                        </td>

                        <td className={tdClasses}>
                          <div className="font-medium text-slate-700">
                            {parent?.full_name || 'Unknown parent'}
                          </div>
                          {parent?.email && (
                            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                              <Mail className="h-3 w-3 shrink-0" />
                              <span className="max-w-[200px] truncate">
                                {parent.email}
                              </span>
                            </div>
                          )}
                        </td>

                        <td className={tdClasses}>
                          <div className="font-medium text-slate-700">
                            {registration.classes?.name || 'Class not assigned'}
                          </div>
                          <SessionLine session={session} />
                        </td>

                        <td className={tdClasses}>
                          <PaymentCell order={order} />
                        </td>

                        <td className={tdClasses}>
                          <Badge variant={status.variant} dot>
                            {status.label}
                          </Badge>
                        </td>

                        <td
                          className={cn(
                            tdClasses,
                            'whitespace-nowrap text-right text-xs text-slate-500',
                          )}
                        >
                          {formatDateTime(registration.registered_at)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {filteredRegistrations.map((registration) => {
              const child = registration.children
              const parent = child?.profiles
              const session = registration.sessions
              const order = registration.orders
              const status = registrationStatusMeta(registration.status)

              return (
                <Card
                  key={registration.id}
                  className={cn(
                    'border-l-4 p-4',
                    STATUS_BORDER[registration.status],
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <InitialsAvatar
                        firstName={child?.first_name}
                        lastName={child?.last_name}
                      />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-ink">
                          {child
                            ? `${child.first_name} ${child.last_name}`
                            : 'Unknown child'}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {parent?.full_name || 'Unknown parent'}
                          {parent?.email ? ` · ${parent.email}` : ''}
                        </p>
                      </div>
                    </div>
                    <Badge variant={status.variant} dot className="shrink-0">
                      {status.label}
                    </Badge>
                  </div>

                  <div className="mt-3 border-t border-slate-100 pt-3 text-sm">
                    <p className="font-medium text-slate-700">
                      {registration.classes?.name || 'Class not assigned'}
                    </p>
                    <SessionLine session={session} />
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <PaymentCell order={order} />
                    <span className="text-xs text-slate-400">
                      {formatDateTime(registration.registered_at)}
                    </span>
                  </div>
                </Card>
              )
            })}
          </div>
        </>
      )}
    </main>
  )
}

function SessionLine({ session }: { session: AdminRegistration['sessions'] }) {
  if (!session) {
    return (
      <p className="mt-0.5 text-xs italic text-slate-400">
        No single session assigned
      </p>
    )
  }
  return (
    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
      <span className="inline-flex items-center gap-1">
        <Calendar className="h-3 w-3 text-brand-600" />
        {formatDate(session.session_date)}
      </span>
      <span className="inline-flex items-center gap-1">
        <Clock className="h-3 w-3 text-slate-400" />
        {formatTime(session.start_time)}
      </span>
    </div>
  )
}

function PaymentCell({ order }: { order: AdminRegistration['orders'] }) {
  if (!order) {
    return <span className="text-xs italic text-slate-400">No invoice</span>
  }
  const meta = orderStatusMeta(order.status)
  return (
    <div className="flex items-center gap-2">
      <span className="font-semibold text-ink">
        {(order.amount_cents / 100).toLocaleString('en-US', {
          style: 'currency',
          currency: order.currency.toUpperCase(),
        })}
      </span>
      <Badge variant={meta.variant}>{meta.label}</Badge>
    </div>
  )
}

function formatDate(date: string | null | undefined) {
  if (!date) return '—'
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(`${date}T00:00:00`))
}

function formatDateTime(date: string | null | undefined) {
  if (!date) return '—'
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
