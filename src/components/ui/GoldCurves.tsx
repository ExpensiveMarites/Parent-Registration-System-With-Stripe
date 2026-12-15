import { useId } from 'react'
import { cn } from '@/lib/cn'

/**
 * Decorative dark-green backdrop with sweeping gold ribbons and fine lines.
 * Fills its (relative) parent; place content above it with `relative`.
 */
export function GoldCurves({
  className,
  variant = 'full',
  fadeLeft = false,
}: {
  className?: string
  /** Darken the left side so text placed there stays readable. */
  fadeLeft?: boolean
  /** "full" = both ribbons, "corner" = a lighter single sweep */
  variant?: 'full' | 'corner'
}) {
  const id = useId().replace(/:/g, '')
  return (
    <div
      aria-hidden
      className={cn(
        'pointer-events-none absolute inset-0 overflow-hidden',
        className,
      )}
      style={{
        background:
          'radial-gradient(120% 90% at 50% 45%, #13603f 0%, #0c412a 55%, #061f15 100%)',
      }}
    >
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 800 400"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#9c7222" />
            <stop offset="0.45" stopColor="#f3d27a" />
            <stop offset="0.7" stopColor="#d4a843" />
            <stop offset="1" stopColor="#7a581d" />
          </linearGradient>
        </defs>

        {/* top-left sweep */}
        <path
          d="M-40 330 C 120 120, 330 10, 620 -30"
          fill="none"
          stroke={`url(#g${id})`}
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M-40 300 C 110 110, 300 20, 560 -30"
          fill="none"
          stroke="#f3d27a"
          strokeOpacity="0.35"
          strokeWidth="1"
        />
        <path
          d="M-40 280 C 100 100, 280 20, 520 -30"
          fill="none"
          stroke="#f3d27a"
          strokeOpacity="0.2"
          strokeWidth="1"
        />

        {variant === 'full' && (
          <>
            {/* bottom-right sweep */}
            <path
              d="M200 440 C 480 400, 700 260, 840 60"
              fill="none"
              stroke={`url(#g${id})`}
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M260 440 C 520 405, 720 280, 840 110"
              fill="none"
              stroke="#f3d27a"
              strokeOpacity="0.3"
              strokeWidth="1"
            />
            <path
              d="M320 440 C 560 410, 740 300, 840 160"
              fill="none"
              stroke="#f3d27a"
              strokeOpacity="0.18"
              strokeWidth="1"
            />
          </>
        )}
      </svg>
      {fadeLeft && (
        <div className="absolute inset-0 bg-gradient-to-r from-brand-950/95 via-brand-900/70 to-transparent" />
      )}
    </div>
  )
}
