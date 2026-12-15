import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Ban,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Hourglass,
  Inbox,
  Loader2,
  Mail,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react'

import {
  approveCancellationRequest,
  getAdminCancellationRequests,
  getRegistrationRefunds,
  isAdmin,
  rejectCancellationRequest,
} from '@/lib/admin'

import type { AdminCancellationRequest, RegistrationRefund } from '@/lib/admin'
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
  registrationStatusMeta,
  requestStatusMeta,
  tdClasses,
  thClasses,
} from '@/components/admin-lists/AdminListParts'
import { cn } from '@/lib/cn'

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
  const [notice, setNotice] = useState<{
    tone: 'success' | 'warning'
    message: string
  } | null>(null)
  const [refunds, setRefunds] = useState<Map<string, RegistrationRefund>>(
    () => new Map(),
  )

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
      setRefunds(
        await getRegistrationRefunds(
          data
            .filter((request) => request.status === 'approved')
            .map((request) => request.registration_id),
        ),
      )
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

  async function handleApprove(requestId: string, retryRefund = false) {
    const confirmed = window.confirm(
      retryRefund
        ? "Refund the child's share of the payment to the parent's card now? Skip this if you already refunded it directly in Stripe."
        : "Approve cancellation request? The student registration will be marked as cancelled and the child's share of the payment refunded to the parent's card.",
    )
    if (!confirmed) return

    try {
      setProcessingId(requestId)
      setError(null)
      setNotice(null)

      const target = requests.find((r) => r.id === requestId)
      const result = await approveCancellationRequest(requestId)

      if (result.refunded && result.amountCents != null) {
        const money = formatMoney(
          result.amountCents,
          result.currency ?? target?.registrations?.orders?.currency ?? 'usd',
        )
        setNotice({
          tone: result.warning ? 'warning' : 'success',
          message: `Approved. Refunded ${money}.${result.warning ? ` ${result.warning}` : ''}`,
        })
        if (target) {
          setRefunds((current) =>
            new Map(current).set(target.registration_id, {
              id: target.registration_id,
              refund_cents: result.amountCents ?? null,
              refunded_at: new Date().toISOString(),
              stripe_refund_id: result.refundId ?? null,
            }),
          )
        }
      } else if (result.error) {
        setNotice({ tone: 'warning', message: result.error })
      } else {
        setNotice({
          tone: 'warning',
          message: `Approved. No automatic refund: ${result.reason ?? 'nothing to refund'}. Refund in Stripe if needed.`,
        })
      }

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
      setNotice(null)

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
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    )
  }

  const tabs = [
    { id: 'pending', label: 'Pending', count: stats.pending },
    { id: 'approved', label: 'Approved', count: stats.approved },
    { id: 'rejected', label: 'Rejected', count: stats.rejected },
    { id: 'all', label: 'All requests', count: stats.total },
  ] as const

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <BackLink />

      <PageHeader
        eyebrow="Admin"
        title="Cancellation requests"
        description="Review parent requests to withdraw from programs and release seats."
        action={
          <Button
            variant="secondary"
            onClick={() => loadRequests(true)}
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

      {notice &&
        (notice.tone === 'success' ? (
          <div className="mb-6">
            <Alert variant="success">{notice.message}</Alert>
          </div>
        ) : (
          <div
            role="status"
            className="mb-6 flex animate-in items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
              aria-hidden
            />
            <div>{notice.message}</div>
          </div>
        ))}

      {/* Summary tiles */}
      <section className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <SummaryTile
          icon={<Inbox />}
          label="Total requests"
          value={stats.total}
          tone="blue"
        />
        <SummaryTile
          icon={<Hourglass />}
          label="Pending review"
          value={stats.pending}
          tone="amber"
          highlight={stats.pending > 0}
        />
        <SummaryTile
          icon={<CheckCircle2 />}
          label="Approved"
          value={stats.approved}
          tone="green"
        />
        <SummaryTile
          icon={<XCircle />}
          label="Rejected"
          value={stats.rejected}
          tone="pink"
        />
      </section>

      {/* Toolbar */}
      <section className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Search student, parent, class or reason"
          className="flex-1"
        />
        <FilterPills
          label="Filter by status"
          options={tabs}
          value={filterTab}
          onChange={setFilterTab}
        />
      </section>

      {filteredRequests.length === 0 ? (
        <EmptyState
          icon={<Ban />}
          title={`No ${filterTab === 'all' ? '' : `${filterTab} `}cancellation requests`}
          description={
            searchQuery
              ? 'No requests match your search. Try different terms.'
              : 'There are currently no cancellation requests with this status.'
          }
          action={
            searchQuery && (
              <Button variant="secondary" onClick={() => setSearchQuery('')}>
                <X className="h-4 w-4" /> Clear search
              </Button>
            )
          }
        />
      ) : (
        <>
          {/* Desktop table */}
          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className={thClasses}>Student</th>
                    <th className={thClasses}>Class</th>
                    <th className={thClasses}>Reason</th>
                    <th className={thClasses}>Status</th>
                    <th className={cn(thClasses, 'text-right')}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRequests.map((request) => {
                    const registration = request.registrations
                    const child = registration?.children
                    const parent = child?.profiles
                    const isProcessing = processingId === request.id
                    const refund = refunds.get(request.registration_id)
                    const isPending = request.status === 'pending'
                    const status = requestStatusMeta(request.status)

                    return (
                      <tr
                        key={request.id}
                        className="border-t border-slate-100 align-top transition-colors hover:bg-slate-50/70"
                      >
                        <td className={tdClasses}>
                          <div className="flex items-center gap-3">
                            <InitialsAvatar
                              firstName={child?.first_name}
                              lastName={child?.last_name}
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-ink">
                                {child
                                  ? `${child.first_name} ${child.last_name}`
                                  : 'Unknown student'}
                              </p>
                              <p className="text-xs text-slate-500">
                                {parent?.full_name || 'Unknown parent'}
                              </p>
                              {parent?.email && (
                                <p className="flex items-center gap-1 text-xs text-slate-400">
                                  <Mail className="h-3 w-3 shrink-0" />
                                  <span className="max-w-[180px] truncate">
                                    {parent.email}
                                  </span>
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className={tdClasses}>
                          <ClassDetails registration={registration} />
                        </td>

                        <td className={cn(tdClasses, 'max-w-xs')}>
                          <p
                            className="line-clamp-3 text-sm text-slate-600"
                            title={request.reason?.trim() || undefined}
                          >
                            {request.reason?.trim() || (
                              <span className="italic text-slate-400">
                                No reason given
                              </span>
                            )}
                          </p>
                        </td>

                        <td className={tdClasses}>
                          <Badge variant={status.variant} dot>
                            {status.label}
                          </Badge>
                          <p className="mt-1.5 whitespace-nowrap text-xs text-slate-400">
                            Requested {formatDateTime(request.requested_at)}
                          </p>
                          {request.reviewed_at && (
                            <p className="whitespace-nowrap text-xs text-slate-400">
                              Reviewed {formatDateTime(request.reviewed_at)}
                            </p>
                          )}
                          <RefundInfo request={request} refund={refund} />
                        </td>

                        <td className={cn(tdClasses, 'text-right')}>
                          {isPending ? (
                            <RequestActions
                              isProcessing={isProcessing}
                              onReject={() => handleReject(request.id)}
                              onApprove={() => handleApprove(request.id)}
                            />
                          ) : canRetryRefund(request, refund) ? (
                            <RetryRefundButton
                              isProcessing={isProcessing}
                              onClick={() => handleApprove(request.id, true)}
                            />
                          ) : (
                            <span className="text-xs text-slate-400">
                              Finalized
                            </span>
                          )}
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
            {filteredRequests.map((request) => {
              const registration = request.registrations
              const child = registration?.children
              const parent = child?.profiles
              const isProcessing = processingId === request.id
              const refund = refunds.get(request.registration_id)
              const isPending = request.status === 'pending'
              const status = requestStatusMeta(request.status)

              return (
                <Card
                  key={request.id}
                  className={cn(
                    'border-l-4 p-4',
                    REQUEST_BORDER[request.status],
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
                            : 'Unknown student'}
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

                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <ClassDetails registration={registration} />
                  </div>

                  <div className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50/70 px-3 py-2 text-sm text-slate-700">
                    <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <p>
                      {request.reason?.trim() || (
                        <span className="italic text-slate-400">
                          No reason given
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-slate-400">
                      <p className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Requested {formatDateTime(request.requested_at)}
                      </p>
                      {request.reviewed_at && (
                        <p>Reviewed {formatDateTime(request.reviewed_at)}</p>
                      )}
                      <RefundInfo request={request} refund={refund} />
                    </div>
                    {isPending && (
                      <RequestActions
                        isProcessing={isProcessing}
                        onReject={() => handleReject(request.id)}
                        onApprove={() => handleApprove(request.id)}
                      />
                    )}
                    {!isPending && canRetryRefund(request, refund) && (
                      <RetryRefundButton
                        isProcessing={isProcessing}
                        onClick={() => handleApprove(request.id, true)}
                      />
                    )}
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

const REQUEST_BORDER: Record<AdminCancellationRequest['status'], string> = {
  pending: 'border-l-amber-400',
  approved: 'border-l-emerald-500',
  rejected: 'border-l-red-400',
}

/** Approved, paid, and no refund on record: the admin can retry it. */
function canRetryRefund(
  request: AdminCancellationRequest,
  refund: RegistrationRefund | undefined,
) {
  return (
    request.status === 'approved' &&
    request.registrations?.orders?.status === 'paid' &&
    !refund?.stripe_refund_id &&
    refund?.refund_cents == null
  )
}

function RefundInfo({
  request,
  refund,
}: {
  request: AdminCancellationRequest
  refund: RegistrationRefund | undefined
}) {
  if (request.status !== 'approved') return null

  if (refund?.refund_cents != null) {
    return (
      <p className="mt-1 whitespace-nowrap text-xs font-medium text-brand-700">
        Refunded{' '}
        {formatMoney(
          refund.refund_cents,
          request.registrations?.orders?.currency ?? 'usd',
        )}
        {refund.refunded_at ? ` · ${formatDateTime(refund.refunded_at)}` : ''}
      </p>
    )
  }

  if (canRetryRefund(request, refund)) {
    return (
      <p className="mt-1 whitespace-nowrap text-xs font-medium text-amber-700">
        No refund recorded
      </p>
    )
  }

  return null
}

function RetryRefundButton({
  isProcessing,
  onClick,
}: {
  isProcessing: boolean
  onClick: () => void
}) {
  return (
    <Button variant="soft" size="sm" onClick={onClick} loading={isProcessing}>
      {!isProcessing && <RotateCcw className="h-4 w-4" />}
      Refund
    </Button>
  )
}

function RequestActions({
  isProcessing,
  onReject,
  onApprove,
}: {
  isProcessing: boolean
  onReject: () => void
  onApprove: () => void
}) {
  return (
    <div className="inline-flex items-center gap-2">
      <Button
        variant="soft"
        size="sm"
        onClick={onReject}
        loading={isProcessing}
      >
        {!isProcessing && <X className="h-4 w-4" />}
        Reject
      </Button>
      <Button
        variant="danger"
        size="sm"
        onClick={onApprove}
        loading={isProcessing}
      >
        {!isProcessing && <Check className="h-4 w-4" />}
        Approve
      </Button>
    </div>
  )
}

function ClassDetails({
  registration,
}: {
  registration: AdminCancellationRequest['registrations']
}) {
  const classData = registration?.classes
  const session = registration?.sessions
  const order = registration?.orders
  const enrollment = registration?.status
    ? registrationStatusMeta(registration.status)
    : null

  return (
    <div className="text-sm">
      <p className="font-medium text-slate-700">
        {classData?.name || 'Class unassigned'}
      </p>
      <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
        <Calendar className="h-3 w-3 shrink-0 text-brand-600" />
        {session
          ? `${formatSessionDate(session.session_date)} (${formatTime(session.start_time)})`
          : 'Full term program'}
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
        <span className="font-semibold text-ink">
          {order
            ? formatMoney(order.amount_cents, order.currency)
            : 'No invoice'}
        </span>
        {enrollment && (
          <>
            <span aria-hidden>·</span>
            <span>Enrollment: {enrollment.label}</span>
          </>
        )}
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
