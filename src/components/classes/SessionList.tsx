interface Session {
  id: string
  session_date: string
  start_time: string
  end_time: string
  status: 'scheduled' | 'cancelled' | 'rescheduled'
  original_session_date: string | null
  original_start_time: string | null
  original_end_time: string | null
}

interface SessionListProps {
  sessions: Session[]
}

function formatDate(dateString: string) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatTime(time: string) {
  const [hours, minutes] = time.split(':').map(Number)

  const date = new Date()

  date.setHours(hours)
  date.setMinutes(minutes)

  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })
}

function getStatusStyles(status: Session['status']) {
  switch (status) {
    case 'cancelled':
      return {
        badge: 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20',
        dot: 'bg-red-500',
      }

    case 'rescheduled':
      return {
        badge: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20',
        dot: 'bg-amber-500',
      }

    default:
      return {
        badge:
          'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20',
        dot: 'bg-emerald-500',
      }
  }
}

function getStatusLabel(status: Session['status']) {
  switch (status) {
    case 'cancelled':
      return 'Cancelled'

    case 'rescheduled':
      return 'Rescheduled'

    default:
      return 'Scheduled'
  }
}

export function SessionList({ sessions }: SessionListProps) {
  if (sessions.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h3 className="text-base font-semibold text-slate-900">
          No sessions scheduled
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          Session information is not available yet.
        </p>
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-5 py-4">
        <h3 className="font-semibold text-slate-900">Class Schedule</h3>

        <p className="mt-1 text-sm text-slate-500">
          Individual sessions and schedule changes.
        </p>
      </div>

      <div className="divide-y divide-slate-100">
        {sessions.map((session) => {
          const styles = getStatusStyles(session.status)

          const isChanged = session.status === 'rescheduled'

          return (
            <div
              key={session.id}
              className="px-5 py-5 transition-colors hover:bg-slate-50"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-4">
                  <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 sm:flex">
                    <svg
                      className="h-5 w-5 text-slate-500"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <rect x="3" y="4" width="18" height="18" rx="2" />
                      <line x1="16" y1="2" x2="16" y2="6" />
                      <line x1="8" y1="2" x2="8" y2="6" />
                      <line x1="3" y1="10" x2="21" y2="10" />
                    </svg>
                  </div>

                  <div>
                    <p className="font-medium text-slate-900">
                      {formatDate(session.session_date)}
                    </p>

                    {session.status === 'cancelled' ? (
                      <p className="mt-1 text-sm text-red-600">
                        This session has been cancelled.
                      </p>
                    ) : (
                      <p className="mt-1 text-sm text-slate-500">
                        {formatTime(session.start_time)}
                        {' to '}
                        {formatTime(session.end_time)}
                      </p>
                    )}

                    {isChanged && session.original_session_date && (
                      <p className="mt-2 text-xs text-amber-700">
                        Originally scheduled for{' '}
                        {formatDate(session.original_session_date)}
                        {session.original_start_time &&
                          session.original_end_time &&
                          `, ${formatTime(
                            session.original_start_time,
                          )} to ${formatTime(session.original_end_time)}`}
                      </p>
                    )}
                  </div>
                </div>

                <span
                  className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${styles.badge}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} />

                  {getStatusLabel(session.status)}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
