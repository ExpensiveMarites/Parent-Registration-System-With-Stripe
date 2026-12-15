import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

type CardProps = HTMLAttributes<HTMLDivElement> & {
  interactive?: boolean
}

export function Card({ className, interactive, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-card border border-slate-200/70 bg-white shadow-soft',
        interactive &&
          'transition-all duration-300 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift',
        className,
      )}
      {...props}
    />
  )
}
