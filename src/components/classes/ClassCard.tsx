import { Link } from '@tanstack/react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'

interface ClassCardProps {
  classItem: any
}

function formatDayOfWeek(day: number) {
  const days = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ]

  return days[day] ?? 'Unknown'
}

function formatTime(time: string) {
  const [hours, minutes] = time.split(':').map(Number)

  const date = new Date()

  date.setHours(hours)
  date.setMinutes(minutes)

  return date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatDate(dateString: string) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatCurrency(amountCents: number, currency: string) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(amountCents / 100)
}

function getStatusVariant(status: string) {
  switch (status) {
    case 'open':
      return 'success' as const

    case 'closed':
      return 'warning' as const

    case 'cancelled':
      return 'danger' as const

    default:
      return 'neutral' as const
  }
}

function formatStatus(status: string) {
  switch (status) {
    case 'open':
      return 'Open'

    case 'closed':
      return 'Closed'

    case 'cancelled':
      return 'Cancelled'

    case 'draft':
      return 'Coming Soon'

    default:
      return status
  }
}

export function ClassCard({ classItem }: ClassCardProps) {
  return (
    <Card className="flex h-full flex-col overflow-hidden transition-shadow hover:shadow-md">
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="truncate text-xl font-semibold text-slate-900">
              {classItem.name}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {classItem.schools?.name}
            </p>
          </div>

          <Badge variant={getStatusVariant(classItem.status)}>
            {formatStatus(classItem.status)}
          </Badge>
        </div>

        {classItem.description && (
          <p className="mt-4 line-clamp-2 text-sm leading-6 text-slate-600">
            {classItem.description}
          </p>
        )}

        <div className="mt-6 space-y-3">
          <div className="flex gap-3">
            <span className="w-5 text-slate-400">📅</span>

            <div>
              <p className="text-sm font-medium text-slate-800">
                Every {formatDayOfWeek(classItem.day_of_week)}
              </p>

              <p className="text-sm text-slate-500">
                {formatTime(classItem.start_time)}
                {' to '}
                {formatTime(classItem.end_time)}
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <span className="w-5 text-slate-400">📆</span>

            <div>
              <p className="text-sm font-medium text-slate-800">Class dates</p>

              <p className="text-sm text-slate-500">
                {formatDate(classItem.start_date)}
                {' to '}
                {formatDate(classItem.end_date)}
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <span className="w-5 text-slate-400">👥</span>

            <div>
              <p className="text-sm font-medium text-slate-800">
                Class capacity
              </p>

              <p className="text-sm text-slate-500">
                {classItem.capacity} students
              </p>
            </div>
          </div>
        </div>

        <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-6">
          <div>
            <p className="text-xs text-slate-500">Registration fee</p>

            <p className="mt-1 text-xl font-bold text-slate-900">
              {formatCurrency(classItem.price_cents, classItem.currency)}
            </p>
          </div>

          <Link
            to="/classes/$classId"
            params={{
              classId: classItem.id,
            }}
          >
            <Button>View Class</Button>
          </Link>
        </div>
      </div>
    </Card>
  )
}
