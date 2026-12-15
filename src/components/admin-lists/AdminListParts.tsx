import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, Search, X } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import { statusMeta } from '@/lib/format'
import type { StatusVariant } from '@/lib/format'

/* ------------------------------------------------------------------ */
/* Status → badge mapping                                              */
/* ------------------------------------------------------------------ */

type Meta = { variant: StatusVariant; label: string }

export function registrationStatusMeta(status?: string | null): Meta {
  switch (status) {
    case 'pending':
      return { variant: 'warning', label: 'Pending' }
    case 'cancellation_requested':
      return { variant: 'warning', label: 'Cancel requested' }
    default:
      return statusMeta(status)
  }
}

export function orderStatusMeta(status?: string | null): Meta {
  switch (status) {
    case 'paid':
      return { variant: 'success', label: 'Paid' }
    case 'pending':
      return { variant: 'warning', label: 'Pending' }
    case 'failed':
      return { variant: 'danger', label: 'Failed' }
    case 'refunded':
      return { variant: 'neutral', label: 'Refunded' }
    default:
      return statusMeta(status)
  }
}

export function requestStatusMeta(status?: string | null): Meta {
  switch (status) {
    case 'pending':
      return { variant: 'warning', label: 'Pending review' }
    case 'approved':
      return { variant: 'success', label: 'Approved' }
    case 'rejected':
      return { variant: 'danger', label: 'Rejected' }
    default:
      return statusMeta(status)
  }
}

/* ------------------------------------------------------------------ */
/* Layout pieces                                                       */
/* ------------------------------------------------------------------ */

export function BackLink() {
  return (
    <Link
      to="/admin"
      className="group mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-500 transition-colors hover:text-brand-700"
    >
      <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
      Back to dashboard
    </Link>
  )
}

const TILE_TONES = {
  blue: { icon: 'bg-brand-600 text-white', soft: 'bg-brand-50' },
  green: { icon: 'bg-brand-500 text-white', soft: 'bg-emerald-50' },
  amber: { icon: 'bg-accent-500 text-white', soft: 'bg-amber-50' },
  pink: { icon: 'bg-brand-900 text-white', soft: 'bg-accent-50' },
  slate: { icon: 'bg-slate-500 text-white', soft: 'bg-slate-100' },
} as const

export type TileTone = keyof typeof TILE_TONES

export function SummaryTile({
  icon,
  label,
  value,
  tone,
  highlight = false,
}: {
  icon: ReactNode
  label: string
  value: number
  tone: TileTone
  highlight?: boolean
}) {
  const t = TILE_TONES[tone]
  return (
    <Card
      className={cn(
        'relative h-full overflow-hidden p-4',
        highlight && 'ring-2 ring-amber-400/40',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full',
          t.soft,
        )}
      />
      <div className="relative flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm text-slate-500">{label}</p>
          <p className="mt-0.5 text-2xl font-extrabold text-ink">{value}</p>
        </div>
        <span
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl [&>svg]:h-5 [&>svg]:w-5',
            t.icon,
          )}
        >
          {icon}
        </span>
      </div>
    </Card>
  )
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
  className?: string
}) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-10 text-sm shadow-soft placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}

export const selectClasses =
  'h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-soft focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15'

export function FilterPills<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: ReadonlyArray<{ id: T; label: string; count?: number }>
  value: T
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div
      className="flex gap-2 overflow-x-auto pb-1 lg:pb-0"
      role="group"
      aria-label={label}
    >
      {options.map((option) => {
        const active = value === option.id
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
            aria-pressed={active}
            className={cn(
              'inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors',
              active
                ? 'bg-ink text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300',
            )}
          >
            {option.label}
            {option.count !== undefined && (
              <span
                className={cn(
                  'rounded-full px-1.5 text-xs font-semibold',
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-slate-500',
                )}
              >
                {option.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Avatars                                                             */
/* ------------------------------------------------------------------ */

const AVATAR_TONES = [
  'bg-gradient-to-br from-brand-600 to-brand-800',
  'bg-gradient-to-br from-brand-500 to-brand-700',
  'bg-gradient-to-br from-accent-400 to-accent-600',
  'bg-gradient-to-br from-brand-700 to-brand-950',
  'bg-gradient-to-br from-accent-500 to-accent-700',
]

export function InitialsAvatar({
  firstName,
  lastName,
  size = 'md',
}: {
  firstName?: string | null
  lastName?: string | null
  size?: 'md' | 'lg'
}) {
  const initials =
    `${firstName?.[0] ?? ''}${lastName?.[0] ?? ''}`.toUpperCase() || '?'
  const seed = `${firstName ?? ''}${lastName ?? ''}`
  let hash = 0
  for (let i = 0; i < seed.length; i++) hash += seed.charCodeAt(i)
  return (
    <span
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full font-semibold text-white shadow-soft',
        size === 'lg' ? 'h-11 w-11 text-sm' : 'h-9 w-9 text-xs',
        AVATAR_TONES[hash % AVATAR_TONES.length],
      )}
    >
      {initials}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Table cell classes                                                  */
/* ------------------------------------------------------------------ */

export const thClasses =
  'px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500'
export const tdClasses = 'px-4 py-3 align-middle'
