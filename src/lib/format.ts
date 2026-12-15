const DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]

export function formatDayOfWeek(day?: number | null) {
  return day == null ? 'TBA' : (DAYS[day] ?? 'TBA')
}

export function formatTime(time?: string | null) {
  if (!time) return ''
  const [hours, minutes] = time.split(':').map(Number)
  const date = new Date()
  date.setHours(hours, minutes, 0, 0)
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export function formatDate(
  dateString?: string | null,
  opts: Intl.DateTimeFormatOptions = {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  },
) {
  if (!dateString) return ''
  return new Date(`${dateString}T00:00:00`).toLocaleDateString([], opts)
}

export function formatCurrency(amountCents: number, currency = 'usd') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(amountCents / 100)
}

export type StatusVariant =
  'success' | 'warning' | 'danger' | 'neutral' | 'info'

/** Badge colour + label for class and registration statuses. */
export function statusMeta(status?: string | null): {
  variant: StatusVariant
  label: string
} {
  switch (status) {
    case 'open':
      return { variant: 'success', label: 'Open' }
    case 'paid':
    case 'confirmed':
    case 'active':
      return { variant: 'success', label: 'Confirmed' }
    case 'pending':
      return { variant: 'warning', label: 'Awaiting payment' }
    case 'closed':
    case 'full':
      return {
        variant: 'warning',
        label: status === 'full' ? 'Full' : 'Closed',
      }
    case 'cancelled':
      return { variant: 'danger', label: 'Cancelled' }
    case 'draft':
      return { variant: 'info', label: 'Coming soon' }
    default:
      return {
        variant: 'neutral',
        label: status ? status[0].toUpperCase() + status.slice(1) : 'Unknown',
      }
  }
}
