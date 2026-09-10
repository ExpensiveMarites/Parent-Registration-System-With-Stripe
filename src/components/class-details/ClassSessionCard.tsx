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

export function ClassSessionCard({ session }: ClassSessionCardProps) {
  const isCancelled = session.status === 'cancelled'
  const isRescheduled = session.status === 'rescheduled'
  const statusConfig = {
    scheduled: [
      'Scheduled',
      'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    ],
    cancelled: ['Cancelled', 'bg-slate-100 text-slate-600 ring-slate-500/20'],
    rescheduled: [
      'Rescheduled',
      'bg-amber-50 text-amber-700 ring-amber-600/20',
    ],
  }[session.status]

  return (
    <div
      className={[
        'rounded-2xl border p-5 transition-shadow',
        isCancelled
          ? 'border-slate-200 bg-slate-50'
          : isRescheduled
            ? 'border-amber-200 bg-amber-50'
            : 'border-slate-200 bg-white hover:shadow-sm',
      ].join(' ')}
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex gap-4">
          <div
            className={[
              'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl',
              isCancelled
                ? 'bg-slate-200 text-slate-500'
                : isRescheduled
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-emerald-50 text-emerald-700',
            ].join(' ')}
          >
            <span className="text-lg">
              {isCancelled ? '×' : isRescheduled ? '↻' : '✓'}
            </span>
          </div>
          <div>
            <p
              className={[
                'text-lg font-semibold',
                isCancelled ? 'text-slate-500 line-through' : 'text-slate-900',
              ].join(' ')}
            >
              {formatDate(session.session_date)}
            </p>
            <p
              className={[
                'mt-1 text-sm',
                isCancelled ? 'text-slate-400' : 'text-slate-600',
              ].join(' ')}
            >
              {formatTime(session.start_time)} to {formatTime(session.end_time)}
            </p>
          </div>
        </div>
        <span
          className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${statusConfig[1]}`}
        >
          {statusConfig[0]}
        </span>
      </div>
      {isCancelled && (
        <div className="mt-5 rounded-xl border border-slate-200 bg-red-50 p-4">
          <p className="text-sm font-semibold text-red-700">
            This session has been cancelled.
          </p>
          <p className="mt-1 text-sm text-slate-500">
            There will be no class on this date.
          </p>
        </div>
      )}
      {isRescheduled && (
        <div className="mt-5 rounded-xl border border-amber-200 bg-white p-4">
          <p className="text-sm font-semibold text-amber-900">
            Session rescheduled
          </p>
          {session.original_session_date && (
            <p className="mt-2 text-sm text-slate-600">
              Original schedule:{' '}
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
          <p className="mt-2 text-sm text-slate-600">
            New schedule:{' '}
            <span className="font-medium text-slate-900">
              {formatDate(session.session_date)}
            </span>{' '}
            from{' '}
            <span className="font-medium text-slate-900">
              {formatTime(session.start_time)}
            </span>{' '}
            to{' '}
            <span className="font-medium text-slate-900">
              {formatTime(session.end_time)}
            </span>
          </p>
        </div>
      )}
    </div>
  )
}
