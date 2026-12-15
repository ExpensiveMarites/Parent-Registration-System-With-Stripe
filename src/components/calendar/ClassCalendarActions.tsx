import { useEffect, useState } from 'react'
import { CalendarDays, ExternalLink } from 'lucide-react'
import { AddToCalendarButton } from '@/components/calendar/AddToCalendarButton'
import { buttonClasses } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import {
  eventTitle,
  googleCalendarUrl,
  schoolLocation,
  upcomingSessions,
} from '@/lib/calendar'
import type { CalendarSession } from '@/lib/calendar'
import {
  getClassById,
  getMyChildren,
  getSessionsByClassId,
} from '@/lib/classes'
import { formatDate, formatTime } from '@/lib/format'

interface Loaded {
  className: string
  location: string
  childNames: string
  nextSession: CalendarSession | null
}

function joinNames(names: string[]) {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`
}

/**
 * "Add to calendar" block for the registration success page: an .ics of all
 * upcoming sessions plus a Google Calendar link for the next one.
 */
export function ClassCalendarActions({
  classId,
  childIds,
}: {
  classId: string
  childIds: string[]
}) {
  const [data, setData] = useState<Loaded | null>(null)
  const [failed, setFailed] = useState(false)
  const childKey = childIds.join(',')

  useEffect(() => {
    let active = true
    Promise.all([
      getClassById(classId),
      getSessionsByClassId(classId),
      getMyChildren(),
    ])
      .then(([cls, sessions, children]) => {
        if (!active) return
        if (!cls) {
          setFailed(true)
          return
        }
        const ids = new Set(childKey ? childKey.split(',') : [])
        const names = children
          .filter((child) => ids.has(child.id))
          .map((child) => child.first_name)
        const school = Array.isArray(cls.schools) ? cls.schools[0] : cls.schools
        setData({
          className: cls.name,
          location: schoolLocation(school),
          childNames: joinNames(names),
          nextSession: upcomingSessions(sessions)[0] ?? null,
        })
      })
      .catch((error) => {
        console.error('Failed to load calendar details:', error)
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
  }, [classId, childKey])

  if (failed) return null

  return (
    <div className="mt-4 rounded-xl border border-slate-200/70 p-4 text-left">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
          <CalendarDays className="h-4 w-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">Add to your calendar</p>
          {data === null ? (
            <Skeleton className="mt-1.5 h-4 w-40" />
          ) : (
            <p className="mt-0.5 text-sm text-slate-500">
              {data.nextSession
                ? `Next session ${formatDate(data.nextSession.session_date, {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })}, ${formatTime(data.nextSession.start_time)}`
                : 'No upcoming sessions scheduled yet.'}
            </p>
          )}
        </div>
      </div>

      {data?.nextSession && (
        <div className="mt-3 flex flex-wrap gap-2 sm:pl-12">
          <AddToCalendarButton
            classId={classId}
            className={data.className}
            childFirstName={data.childNames}
            location={data.location}
          />
          <a
            href={googleCalendarUrl({
              title: eventTitle(data.className, data.childNames),
              session: data.nextSession,
              location: data.location,
            })}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses({ variant: 'ghost', size: 'sm' })}
          >
            Google Calendar
            <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </a>
        </div>
      )}
    </div>
  )
}
