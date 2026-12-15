import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'

/** Shared admin modal shell: overlay, white panel, header with close button. */
export function AdminModal({
  title,
  description,
  onClose,
  children,
  size = 'lg',
}: {
  title: ReactNode
  description?: ReactNode
  onClose: () => void
  children: ReactNode
  size?: 'lg' | '2xl'
}) {
  return (
    <div className="fixed inset-0 z-[70] flex animate-in items-center justify-center p-4 sm:p-6">
      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          'relative flex max-h-[calc(100vh-2rem)] w-full flex-col overflow-hidden rounded-card bg-white shadow-lift',
          size === '2xl' ? 'max-w-2xl' : 'max-w-lg',
        )}
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-ink">{title}</h2>
            {description && (
              <p className="mt-0.5 text-sm text-slate-500">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
        {children}
      </div>
    </div>
  )
}

/** Scrollable modal body. */
export function AdminModalBody({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6',
        className,
      )}
    >
      {children}
    </div>
  )
}

/** Footer with right-aligned actions. */
export function AdminModalFooter({ children }: { children: ReactNode }) {
  return (
    <footer className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
      {children}
    </footer>
  )
}

/** Classes for native <select>/<textarea> to match <Field>. */
export const selectClasses =
  'h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-ink shadow-soft focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15'

export const textareaClasses =
  'w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-ink shadow-soft placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15'

export function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor: string
  children: ReactNode
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-sm font-medium text-slate-700"
    >
      {children}
    </label>
  )
}
