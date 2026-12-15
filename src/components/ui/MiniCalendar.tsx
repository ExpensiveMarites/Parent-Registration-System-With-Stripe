import { useMemo, useState } from 'react'
import {
  CalendarX2,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  User,
} from 'lucide-react'
import { cn } from '@/lib/cn'

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

export interface CalendarEvent {
  id: string
  /** YYYY-MM-DD */
  date: string
  title: string
  childName?: string
  timeLabel?: string
  location?: string
  cancelled?: boolean
}

function toKey(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

function longDate(key: string) {
  return new Date(`${key}T00:00:00`).toLocaleDateString([], {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
}

/**
 * Month calendar of class sessions. Days with sessions are highlighted;
 * selecting any day lists that day's classes underneath.
 */
export function MiniCalendar({
  events = [],
}: {
  events?: readonly CalendarEvent[]
}) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const [selected, setSelected] = useState<string | null>(null)
  const todayKey = toKey(new Date())

  const byDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>()
    for (const event of events) {
      const list = map.get(event.date)
      if (list) list.push(event)
      else map.set(event.date, [event])
    }
    return map
  }, [events])

  const cells = useMemo(() => {
    const start = new Date(cursor)
    start.setDate(1 - cursor.getDay())
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start)
      d.setDate(start.getDate() + i)
      return d
    })
  }, [cursor])

  const shift = (months: number) => {
    setCursor((c) => new Date(c.getFullYear(), c.getMonth() + months, 1))
    setSelected(null)
  }

  const selectedEvents = selected ? (byDate.get(selected) ?? []) : []

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-semibold text-ink">
          {cursor.toLocaleDateString([], { month: 'long', year: 'numeric' })}
        </p>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => shift(-1)}
            aria-label="Previous month"
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => shift(1)}
            aria-label="Next month"
            className="flex h-7 w-7 items-center justify-center rounded-md bg-ink text-white hover:bg-slate-700"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-y-1 text-center text-xs">
        {WEEKDAYS.map((d, i) => (
          <span key={i} className="py-1 font-semibold text-slate-400">
            {d}
          </span>
        ))}
        {cells.map((d) => {
          const key = toKey(d)
          const inMonth = d.getMonth() === cursor.getMonth()
          const dayEvents = byDate.get(key) ?? []
          const isClassDay = dayEvents.some((e) => !e.cancelled)
          const isCancelledDay = dayEvents.length > 0 && !isClassDay
          const isToday = key === todayKey
          const isSelected = key === selected
          const label = `${longDate(key)}${
            isClassDay
              ? ': class scheduled'
              : isCancelledDay
                ? ': session cancelled'
                : ''
          }`
          return (
            <span key={key} className="flex justify-center">
              <button
                type="button"
                onClick={() => setSelected(isSelected ? null : key)}
                aria-pressed={isSelected}
                aria-label={label}
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400',
                  !isClassDay && !isCancelledDay && 'hover:bg-slate-100',
                  !inMonth &&
                    !isClassDay &&
                    !isCancelledDay &&
                    'text-slate-300',
                  inMonth &&
                    !isClassDay &&
                    !isCancelledDay &&
                    !isToday &&
                    'text-slate-600',
                  isClassDay &&
                    'bg-brand-600 font-semibold text-white hover:bg-brand-700',
                  isCancelledDay &&
                    'bg-red-50 font-semibold text-red-600 line-through hover:bg-red-100',
                  isToday &&
                    !isClassDay &&
                    !isCancelledDay &&
                    'font-semibold text-brand-700 ring-1 ring-brand-300',
                  isSelected && 'ring-2 ring-accent-400 ring-offset-1',
                )}
              >
                {d.getDate()}
              </button>
            </span>
          )
        })}
      </div>

      <div className="mt-4 border-t border-slate-100 pt-4" aria-live="polite">
        {!selected ? (
          <p className="text-xs text-slate-500">
            Select a day to see its classes.
          </p>
        ) : (
          <>
            <p className="mb-2 text-xs font-semibold text-slate-700">
              {longDate(selected)}
            </p>
            {selectedEvents.length === 0 ? (
              <p className="text-xs text-slate-500">No classes on this day.</p>
            ) : (
              <ul className="space-y-2">
                {selectedEvents.map((event) => (
                  <li
                    key={event.id}
                    className={cn(
                      'rounded-lg border-l-4 px-3 py-2.5',
                      event.cancelled
                        ? 'border-red-400 bg-red-50/60'
                        : 'border-brand-600 bg-brand-50/60',
                    )}
                  >
                    <p
                      className={cn(
                        'text-sm font-semibold text-ink',
                        event.cancelled && 'text-slate-500 line-through',
                      )}
                    >
                      {event.title}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
                      {event.childName && (
                        <span className="inline-flex items-center gap-1">
                          <User className="h-3 w-3 text-slate-400" />
                          {event.childName}
                        </span>
                      )}
                      {event.timeLabel && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 text-slate-400" />
                          {event.timeLabel}
                        </span>
                      )}
                      {event.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-slate-400" />
                          {event.location}
                        </span>
                      )}
                    </div>
                    {event.cancelled && (
                      <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-red-600">
                        <CalendarX2 className="h-3 w-3" />
                        Session cancelled
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  )
}
