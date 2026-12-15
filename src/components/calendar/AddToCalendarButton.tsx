import { useState } from 'react'
import { CalendarPlus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import type { ButtonSize, ButtonVariant } from '@/components/ui/Button'
import { getSessionsByClassId } from '@/lib/classes'
import {
  buildClassIcs,
  downloadIcs,
  icsFileName,
  upcomingSessions,
} from '@/lib/calendar'
import { cn } from '@/lib/cn'

/**
 * Downloads "<class>.ics" with every upcoming, non-cancelled session of the
 * class. Sessions are fetched on click so the file is always current.
 */
export function AddToCalendarButton({
  classId,
  className,
  childFirstName,
  location,
  variant = 'secondary',
  size = 'sm',
  label = 'Add to calendar',
  buttonClassName,
}: {
  classId: string
  className: string
  childFirstName?: string | null
  location?: string | null
  variant?: ButtonVariant
  size?: ButtonSize
  label?: string
  buttonClassName?: string
}) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function handleClick() {
    try {
      setBusy(true)
      setMessage('')
      const sessions = upcomingSessions(await getSessionsByClassId(classId))

      if (sessions.length === 0) {
        setMessage('No upcoming sessions to add.')
        return
      }

      downloadIcs(
        icsFileName(className),
        buildClassIcs({ className, childFirstName, location, sessions }),
      )
    } catch (error) {
      console.error('Failed to build calendar file:', error)
      setMessage('Could not load the schedule. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <span className="inline-flex flex-col items-start">
      <Button
        variant={variant}
        size={size}
        onClick={handleClick}
        loading={busy}
        aria-label={`${label}: ${className}`}
        title={`Download ${className} sessions as a calendar file`}
        className={cn(buttonClassName)}
      >
        {!busy && <CalendarPlus className="h-4 w-4" aria-hidden />}
        {label}
      </Button>
      {message && (
        <span role="status" className="mt-1 text-xs text-slate-500">
          {message}
        </span>
      )}
    </span>
  )
}
