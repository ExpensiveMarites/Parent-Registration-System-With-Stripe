import type { ReactNode } from 'react'

type PageHeaderProps = {
  eyebrow?: string
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
}

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: PageHeaderProps) {
  return (
    <div className="mb-10 flex animate-in flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow && (
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-brand-700">
            {eyebrow}
          </p>
        )}
        <h1 className="text-3xl font-extrabold text-ink sm:text-4xl">
          {title}
        </h1>
        {description && (
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            {description}
          </p>
        )}
      </div>

      {action && <div className="flex shrink-0 gap-3">{action}</div>}
    </div>
  )
}
