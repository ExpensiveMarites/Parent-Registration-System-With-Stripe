import type { HTMLAttributes } from 'react'

type BadgeVariant = 'success' | 'warning' | 'danger' | 'neutral'

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  variant?: BadgeVariant
}

export function Badge({
  variant = 'neutral',
  className = '',
  ...props
}: BadgeProps) {
  const variants = {
    success: 'bg-emerald-100 text-emerald-700',

    warning: 'bg-amber-100 text-amber-700',

    danger: 'bg-red-100 text-red-700',

    neutral: 'bg-slate-100 text-slate-700',
  }

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${variants[variant]} ${className}`}
      {...props}
    />
  )
}
