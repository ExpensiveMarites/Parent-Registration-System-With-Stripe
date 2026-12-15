import { Users } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface AvailabilityCardProps {
  capacity: number
  registeredCount: number
  availableCount: number
}

/** Availability meter: emerald, amber when under 25% left, red when full. */
export function AvailabilityCard({
  capacity,
  registeredCount,
  availableCount,
}: {
  capacity: number
  registeredCount: number
  availableCount: number
}) {
  const isFull = availableCount <= 0
  const leftRatio = capacity > 0 ? availableCount / capacity : 0
  const isLimited = !isFull && leftRatio < 0.25
  const filledPercent =
    capacity > 0 ? Math.min((registeredCount / capacity) * 100, 100) : 100

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
          <Users className="h-4 w-4 text-slate-400" aria-hidden />
          Availability
        </p>
        <p
          className={cn(
            'text-sm font-semibold',
            isFull
              ? 'text-red-600'
              : isLimited
                ? 'text-amber-600'
                : 'text-emerald-600',
          )}
        >
          {isFull
            ? 'Class full'
            : `${availableCount} ${availableCount === 1 ? 'spot' : 'spots'} left`}
        </p>
      </div>

      <div
        className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-label="Spots filled"
        aria-valuemin={0}
        aria-valuemax={capacity}
        aria-valuenow={registeredCount}
      >
        <div
          className={cn(
            'h-full rounded-full transition-all duration-500',
            isFull
              ? 'bg-red-500'
              : isLimited
                ? 'bg-amber-400'
                : 'bg-emerald-500',
          )}
          style={{ width: `${filledPercent}%` }}
        />
      </div>

      <p className="mt-2 text-xs text-slate-500">
        {registeredCount} of {capacity} spots filled
        {isLimited && (
          <span className="font-medium text-amber-700">
            {' '}
            · Limited availability
          </span>
        )}
      </p>
    </div>
  )
}
