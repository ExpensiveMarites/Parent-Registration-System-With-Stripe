import { Clock, History } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { cn } from '@/lib/cn'
import { formatDate, formatTime } from './classDetails.utils'

type SessionStatus = 'scheduled' | 'cancelled' | 'rescheduled'

interface Session {
  id: string
  session_date: string
  start_time: string
  end_time: string
  status: SessionStatus
  original_session_date: string | null
  original_start_time: string | null
  original_end_time: string | null
}

interface ClassSessionCardProps {
  session: Session
}

const STATUS = {
  scheduled: {
    label: 'Scheduled',
    variant: 'success',
    border: 'border-l-emerald-500',
    tile: 'bg-brand-50 text-brand-700',
  },
  cancelled: {
    label: 'Cancelled',
    variant: 'danger',
    border: 'border-l-red-400',
    tile: 'bg-slate-100 text-slate-400',
  },
  rescheduled: {
    label: 'Rescheduled',
    variant: 'warning',
    border: 'border-l-amber-400',
    tile: 'bg-amber-50 text-amber-700',
  },
} as const

export function ClassSessionCard({ session }: ClassSessionCardProps) {
  const isCancelled = session.status === 'cancelled'
  const isRescheduled = session.status === 'rescheduled'
  const meta = STATUS[session.status]
  const date = new Date(`${session.session_date}T00:00:00`)

  return (
    <div
      className={cn(
        'rounded-xl border border-l-4 border-slate-200/70 bg-white p-4 transition-shadow hover:shadow-soft',
        meta.border,
        isCancelled && 'bg-slate-50/70',
      )}
    >
      <div className="flex items-start gap-3.5">
        <div
          className={cn(
            'flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg leading-none',
            meta.tile,
          )}
          aria-hidden
        >
          <span className="text-[10px] font-semibold uppercase">
            {date.toLocaleDateString([], { month: 'short' })}
          </span>
          <span className="mt-0.5 text-lg font-bold">{date.getDate()}</span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p
              className={cn(
                'text-sm font-semibold',
                isCancelled ? 'text-slate-400 line-through' : 'text-ink',
              )}
            >
              {formatDate(session.session_date)}
            </p>
            <Badge variant={meta.variant} dot className="shrink-0">
              {meta.label}
            </Badge>
          </div>
          <p
            className={cn(
              'mt-1 flex items-center gap-1.5 text-sm',
              isCancelled ? 'text-slate-400' : 'text-slate-500',
            )}
          >
            <Clock className="h-3.5 w-3.5" aria-hidden />
            {formatTime(session.start_time)} – {formatTime(session.end_time)}
          </p>
        </div>
      </div>

      {isCancelled && (
        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
          <span className="font-semibold">
            This session has been cancelled.
          </span>{' '}
          There will be no class on this date.
        </p>
      )}

      {isRescheduled && (
        <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <p className="flex items-center gap-1.5 font-semibold">
            <History className="h-3.5 w-3.5" aria-hidden /> Session rescheduled
          </p>
          {session.original_session_date && (
            <p className="mt-1 text-amber-800">
              Originally{' '}
              <span className="font-medium">
                {formatDate(session.original_session_date)}
              </span>
              {session.original_start_time && session.original_end_time && (
                <>
                  {' '}
                  from{' '}
                  <span className="font-medium">
                    {formatTime(session.original_start_time)}
                  </span>{' '}
                  to{' '}
                  <span className="font-medium">
                    {formatTime(session.original_end_time)}
                  </span>
                </>
              )}
            </p>
          )}
          <p className="mt-1 text-amber-800">
            Now{' '}
            <span className="font-medium">
              {formatDate(session.session_date)}
            </span>{' '}
            from{' '}
            <span className="font-medium">
              {formatTime(session.start_time)}
            </span>{' '}
            to{' '}
            <span className="font-medium">{formatTime(session.end_time)}</span>
          </p>
        </div>
      )}
    </div>
  )
}
