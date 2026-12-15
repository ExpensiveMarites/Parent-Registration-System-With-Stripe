import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/format'

const TONES = {
  brand: { box: 'bg-brand-50 text-brand-800', month: 'text-brand-600' },
  amber: { box: 'bg-amber-50 text-amber-800', month: 'text-amber-600' },
  red: { box: 'bg-red-50 text-red-800', month: 'text-red-500' },
} as const

/** Compact month/day tile, matching the parent dashboard. */
export function DateChip({
  date,
  tone = 'brand',
}: {
  date?: string | null
  tone?: keyof typeof TONES
}) {
  if (!date) {
    return (
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-500">
        TBA
      </span>
    )
  }
  const t = TONES[tone]
  return (
    <span
      className={cn(
        'flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg',
        t.box,
      )}
    >
      <span
        className={cn(
          'text-[10px] font-bold uppercase tracking-wider',
          t.month,
        )}
      >
        {formatDate(date, { month: 'short' })}
      </span>
      <span className="font-display text-lg font-extrabold leading-none">
        {formatDate(date, { day: 'numeric' })}
      </span>
    </span>
  )
}
