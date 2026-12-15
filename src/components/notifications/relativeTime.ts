/** "Just now", "5 min ago", "3 hr ago", "Yesterday", "4 days ago", "Mar 2". */
export function relativeTime(iso: string, now: Date = new Date()) {
  const then = new Date(iso)
  const diffSec = Math.round((now.getTime() - then.getTime()) / 1000)

  if (Number.isNaN(diffSec)) return ''
  if (diffSec < 60) return 'Just now'

  const min = Math.floor(diffSec / 60)
  if (min < 60) return `${min} min ago`

  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr} hr ago`

  const days = Math.floor(hr / 24)
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`

  return then.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    ...(then.getFullYear() !== now.getFullYear() && { year: 'numeric' }),
  })
}
