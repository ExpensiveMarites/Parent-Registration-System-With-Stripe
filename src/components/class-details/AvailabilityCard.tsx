export interface AvailabilityCardProps {
  capacity: number
  registeredCount: number
  availableCount: number
}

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
  const isLimited = availableCount > 0 && availableCount <= 3

  return (
    <div className="rounded-xl bg-slate-50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        Availability
      </p>

      <p className="mt-2 text-sm font-semibold text-slate-900">
        {isFull
          ? 'Class Full'
          : `${availableCount} ${availableCount === 1 ? 'spot' : 'spots'} available`}
      </p>

      <p className="mt-1 text-xs text-slate-500">
        {registeredCount} of {capacity} spots filled
      </p>

      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
        <div
          className={[
            'h-full rounded-full transition-all',
            isFull
              ? 'bg-red-500'
              : isLimited
                ? 'bg-amber-500'
                : 'bg-emerald-500',
          ].join(' ')}
          style={{
            width: `${Math.min((registeredCount / capacity) * 100, 100)}%`,
          }}
        />
      </div>

      {isLimited && !isFull && (
        <p className="mt-2 text-xs font-medium text-amber-700">
          Limited availability
        </p>
      )}
    </div>
  )
}
