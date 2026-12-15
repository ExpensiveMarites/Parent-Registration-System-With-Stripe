import logo from '@/image/logo.png'
import { cn } from '@/lib/cn'

export function Logo({
  subtitle = 'Parent Portal',
  inverted = false,
  className,
}: {
  subtitle?: string
  inverted?: boolean
  className?: string
}) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <img
        src={logo}
        alt=""
        className="h-10 w-10 shrink-0 object-contain"
        width={40}
        height={40}
      />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            'font-display text-lg font-extrabold tracking-tight',
            inverted ? 'text-white' : 'text-ink',
          )}
        >
          AfterSchool
        </span>
        <span
          className={cn(
            'mt-1 text-[10px] font-semibold uppercase tracking-[0.2em]',
            inverted ? 'text-brand-200' : 'text-brand-600',
          )}
        >
          {subtitle}
        </span>
      </span>
    </span>
  )
}
