import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Ban,
  CalendarClock,
  Hash,
  Loader2,
  Percent,
  Plus,
  RefreshCw,
  Tag,
  TicketPercent,
  Users,
} from 'lucide-react'

import {
  createDiscountCode,
  deactivateDiscountCode,
  getDiscountCodes,
  isAdmin,
} from '@/lib/admin'
import { DISCOUNT_CODE_PATTERN, describeDiscount } from '@/lib/discounts'
import type { CreateDiscountInput, DiscountCode } from '@/lib/discounts'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Alert'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field } from '@/components/ui/Input'
import {
  BackLink,
  FilterPills,
  SummaryTile,
  tdClasses,
  thClasses,
} from '@/components/admin-lists/AdminListParts'
import { cn } from '@/lib/cn'

export const Route = createFileRoute('/admin/discounts')({
  component: AdminDiscountsPage,
})

type DiscountKind = 'percent' | 'amount'

type FormState = {
  code: string
  kind: DiscountKind
  value: string
  maxRedemptions: string
  expiresOn: string
}

const EMPTY_FORM: FormState = {
  code: '',
  kind: 'percent',
  value: '',
  maxRedemptions: '',
  expiresOn: '',
}

type CodeStatus = 'active' | 'expired' | 'used_up' | 'inactive'

function codeStatus(code: DiscountCode): CodeStatus {
  if (!code.active) return 'inactive'
  if (code.expiresAt && Date.parse(code.expiresAt) <= Date.now()) {
    return 'expired'
  }
  if (code.maxRedemptions != null && code.timesRedeemed >= code.maxRedemptions)
    return 'used_up'
  return 'active'
}

const STATUS_META: Record<
  CodeStatus,
  { label: string; variant: 'success' | 'warning' | 'neutral' }
> = {
  active: { label: 'Active', variant: 'success' },
  expired: { label: 'Expired', variant: 'neutral' },
  used_up: { label: 'Fully used', variant: 'neutral' },
  inactive: { label: 'Deactivated', variant: 'neutral' },
}

function todayIso() {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function formatExpiry(value: string | null) {
  if (!value) return 'No expiry'
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function currencySymbol(currency: string) {
  return (
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
    })
      .formatToParts(0)
      .find((part) => part.type === 'currency')?.value ?? currency.toUpperCase()
  )
}

export function AdminDiscountsPage() {
  const [codes, setCodes] = useState<DiscountCode[]>([])
  const [currency, setCurrency] = useState('usd')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [processingId, setProcessingId] = useState<string | null>(null)
  const [showInactive, setShowInactive] = useState<'current' | 'all'>('current')

  useEffect(() => {
    loadCodes()
  }, [])

  async function loadCodes(isManual = false) {
    try {
      if (isManual) setRefreshing(true)
      else setLoading(true)
      setError(null)

      const admin = await isAdmin()
      if (!admin) {
        throw new Error('You do not have permission to access this page.')
      }

      const data = await getDiscountCodes()
      setCodes(data.codes)
      setCurrency(data.currency)
    } catch (err) {
      console.error('Failed to load discount codes:', err)
      setError(
        err instanceof Error ? err.message : 'Failed to load discount codes.',
      )
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  function buildInput(): CreateDiscountInput | string {
    const code = form.code.trim().toUpperCase()
    if (!DISCOUNT_CODE_PATTERN.test(code)) {
      return 'Codes must be 3-40 letters, numbers, dashes or underscores.'
    }

    const value = Number(form.value)
    const input: CreateDiscountInput = { code }

    if (form.kind === 'percent') {
      if (!Number.isInteger(value) || value < 1 || value > 100) {
        return 'Enter a whole percentage between 1 and 100.'
      }
      input.percentOff = value
    } else {
      const cents = Math.round(value * 100)
      if (!Number.isFinite(value) || cents <= 0) {
        return 'Enter an amount greater than zero.'
      }
      input.amountOffCents = cents
    }

    if (form.maxRedemptions.trim()) {
      const max = Number(form.maxRedemptions)
      if (!Number.isInteger(max) || max < 1) {
        return 'Maximum uses must be a whole number of at least 1.'
      }
      input.maxRedemptions = max
    }

    if (form.expiresOn) {
      // Valid through the end of the chosen day, in the admin's time zone.
      const end = new Date(`${form.expiresOn}T23:59:59`)
      if (Number.isNaN(end.getTime()) || end.getTime() <= Date.now()) {
        return 'Expiry date must be today or later.'
      }
      input.expiresAt = end.toISOString()
    }

    return input
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault()
    setFormError(null)
    setSuccess(null)

    const input = buildInput()
    if (typeof input === 'string') {
      setFormError(input)
      return
    }

    try {
      setCreating(true)
      const created = await createDiscountCode(input)
      setCodes((current) => [created, ...current])
      setForm(EMPTY_FORM)
      setSuccess(
        `Code ${created.code} created: ${describeDiscount(created)}. Parents can enter it at checkout.`,
      )
    } catch (err) {
      console.error('Failed to create discount code:', err)
      setFormError(
        err instanceof Error ? err.message : 'Failed to create the code.',
      )
    } finally {
      setCreating(false)
    }
  }

  async function handleDeactivate(code: DiscountCode) {
    const confirmed = window.confirm(
      `Deactivate ${code.code}? Parents will no longer be able to use it. Payments already made are not affected.`,
    )
    if (!confirmed) return

    try {
      setProcessingId(code.id)
      setError(null)
      setSuccess(null)
      const updated = await deactivateDiscountCode(code.id)
      setCodes((current) =>
        current.map((c) => (c.id === updated.id ? updated : c)),
      )
      setSuccess(`Code ${updated.code} deactivated.`)
    } catch (err) {
      console.error('Failed to deactivate discount code:', err)
      setError(
        err instanceof Error ? err.message : 'Failed to deactivate the code.',
      )
    } finally {
      setProcessingId(null)
    }
  }

  const stats = useMemo(() => {
    const statuses = codes.map(codeStatus)
    return {
      total: codes.length,
      active: statuses.filter((s) => s === 'active').length,
      redemptions: codes.reduce((sum, c) => sum + c.timesRedeemed, 0),
      inactive: statuses.filter((s) => s !== 'active').length,
    }
  }, [codes])

  const visibleCodes = useMemo(
    () =>
      showInactive === 'all'
        ? codes
        : codes.filter((code) => codeStatus(code) === 'active'),
    [codes, showInactive],
  )

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    )
  }

  const update = (patch: Partial<FormState>) =>
    setForm((current) => ({ ...current, ...patch }))

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <BackLink />

      <PageHeader
        eyebrow="Admin"
        title="Discount codes"
        description="Create codes parents can enter at checkout. Codes are managed in Stripe and apply once per payment."
        action={
          <Button
            variant="secondary"
            onClick={() => loadCodes(true)}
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
      {success && (
        <div className="mb-6">
          <Alert variant="success">{success}</Alert>
        </div>
      )}

      <section className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <SummaryTile
          icon={<TicketPercent />}
          label="Total codes"
          value={stats.total}
          tone="blue"
        />
        <SummaryTile
          icon={<Tag />}
          label="Active"
          value={stats.active}
          tone="green"
        />
        <SummaryTile
          icon={<Users />}
          label="Times used"
          value={stats.redemptions}
          tone="amber"
        />
        <SummaryTile
          icon={<Ban />}
          label="Inactive or expired"
          value={stats.inactive}
          tone="slate"
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        {/* Create form */}
        <Card className="h-fit p-5 sm:p-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            New code
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Parents type the code on the Stripe payment page.
          </p>

          <form className="mt-5 space-y-4" onSubmit={handleCreate} noValidate>
            <Field
              label="Code"
              placeholder="SPRING10"
              icon={<Hash />}
              value={form.code}
              onChange={(e) => update({ code: e.target.value.toUpperCase() })}
              className="font-mono uppercase tracking-wide"
              maxLength={40}
              autoComplete="off"
              required
            />

            <div className="space-y-1.5">
              <p className="text-sm font-medium text-slate-700">Discount</p>
              <FilterPills
                label="Discount type"
                options={[
                  { id: 'percent', label: 'Percentage' },
                  {
                    id: 'amount',
                    label: `Fixed amount (${currency.toUpperCase()})`,
                  },
                ]}
                value={form.kind}
                onChange={(kind) => update({ kind, value: '' })}
              />
            </div>

            <Field
              label={form.kind === 'percent' ? 'Percent off' : 'Amount off'}
              type="number"
              inputMode="decimal"
              min={form.kind === 'percent' ? 1 : 0.01}
              max={form.kind === 'percent' ? 100 : undefined}
              step={form.kind === 'percent' ? 1 : 0.01}
              placeholder={form.kind === 'percent' ? '10' : '20.00'}
              icon={
                form.kind === 'percent' ? (
                  <Percent />
                ) : (
                  <span className="text-sm font-semibold">
                    {currencySymbol(currency)}
                  </span>
                )
              }
              value={form.value}
              onChange={(e) => update({ value: e.target.value })}
              required
            />

            <Field
              label="Maximum uses"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              placeholder="Unlimited"
              icon={<Users />}
              value={form.maxRedemptions}
              onChange={(e) => update({ maxRedemptions: e.target.value })}
              hint="Optional. Each checkout counts as one use."
            />

            <Field
              label="Expires on"
              type="date"
              min={todayIso()}
              icon={<CalendarClock />}
              value={form.expiresOn}
              onChange={(e) => update({ expiresOn: e.target.value })}
              hint="Optional. Valid through the end of this day."
            />

            {formError && <Alert variant="error">{formError}</Alert>}

            <Button type="submit" className="w-full" loading={creating}>
              {!creating && <Plus className="h-4 w-4" />}
              {creating ? 'Creating...' : 'Create code'}
            </Button>
          </form>
        </Card>

        {/* List */}
        <section className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold text-ink">
              Codes
            </h2>
            <FilterPills
              label="Show codes"
              options={[
                { id: 'current', label: 'Active', count: stats.active },
                { id: 'all', label: 'All codes', count: stats.total },
              ]}
              value={showInactive}
              onChange={setShowInactive}
            />
          </div>

          {visibleCodes.length === 0 ? (
            <EmptyState
              icon={<TicketPercent />}
              title={
                showInactive === 'all'
                  ? 'No discount codes yet'
                  : 'No active codes'
              }
              description="Create a code with the form to offer families a discount."
            />
          ) : (
            <>
              {/* Desktop table */}
              <Card className="hidden overflow-hidden md:block">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className={thClasses}>Code</th>
                        <th className={thClasses}>Discount</th>
                        <th className={thClasses}>Used</th>
                        <th className={thClasses}>Expires</th>
                        <th className={thClasses}>Status</th>
                        <th className={cn(thClasses, 'text-right')}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleCodes.map((code) => {
                        const status = STATUS_META[codeStatus(code)]
                        return (
                          <tr
                            key={code.id}
                            className="border-t border-slate-100 transition-colors hover:bg-slate-50/70"
                          >
                            <td className={tdClasses}>
                              <span className="font-mono font-semibold tracking-wide text-ink">
                                {code.code}
                              </span>
                            </td>
                            <td className={cn(tdClasses, 'text-slate-700')}>
                              {describeDiscount(code)}
                            </td>
                            <td className={cn(tdClasses, 'text-slate-600')}>
                              {usageLabel(code)}
                            </td>
                            <td
                              className={cn(
                                tdClasses,
                                'whitespace-nowrap text-slate-600',
                              )}
                            >
                              {formatExpiry(code.expiresAt)}
                            </td>
                            <td className={tdClasses}>
                              <Badge variant={status.variant} dot>
                                {status.label}
                              </Badge>
                            </td>
                            <td className={cn(tdClasses, 'text-right')}>
                              {code.active ? (
                                <DeactivateButton
                                  processing={processingId === code.id}
                                  onClick={() => handleDeactivate(code)}
                                />
                              ) : (
                                <span className="text-xs text-slate-400">
                                  Deactivated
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
                {visibleCodes.map((code) => {
                  const status = STATUS_META[codeStatus(code)]
                  return (
                    <Card key={code.id} className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-mono font-semibold tracking-wide text-ink">
                            {code.code}
                          </p>
                          <p className="mt-0.5 text-sm text-slate-700">
                            {describeDiscount(code)}
                          </p>
                        </div>
                        <Badge
                          variant={status.variant}
                          dot
                          className="shrink-0"
                        >
                          {status.label}
                        </Badge>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                        <div className="text-xs text-slate-500">
                          <p>Used {usageLabel(code)}</p>
                          <p>{formatExpiry(code.expiresAt)}</p>
                        </div>
                        {code.active && (
                          <DeactivateButton
                            processing={processingId === code.id}
                            onClick={() => handleDeactivate(code)}
                          />
                        )}
                      </div>
                    </Card>
                  )
                })}
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  )
}

function usageLabel(code: DiscountCode) {
  return code.maxRedemptions != null
    ? `${code.timesRedeemed} / ${code.maxRedemptions}`
    : `${code.timesRedeemed} / unlimited`
}

function DeactivateButton({
  processing,
  onClick,
}: {
  processing: boolean
  onClick: () => void
}) {
  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={onClick}
      loading={processing}
    >
      {!processing && <Ban className="h-4 w-4" />}
      Deactivate
    </Button>
  )
}
