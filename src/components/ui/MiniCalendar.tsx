import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/cn'

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

function toKey(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/** Month calendar that highlights the given ISO dates (YYYY-MM-DD). */
export function MiniCalendar({
  markedDates = [],
}: {
  markedDates?: readonly string[]
}) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const marked = useMemo(() => new Set(markedDates), [markedDates])
  const todayKey = toKey(new Date())

  const cells = useMemo(() => {
    const start = new Date(cursor)
    start.setDate(1 - cursor.getDay())
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start)
      d.setDate(start.getDate() + i)
      return d
    })
  }, [cursor])

  const shift = (months: number) =>
    setCursor((c) => new Date(c.getFullYear(), c.getMonth() + months, 1))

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
          const isMarked = marked.has(key)
          const isToday = key === todayKey
          return (
            <span key={key} className="flex justify-center">
              <span
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-md',
                  !inMonth && 'text-slate-300',
                  inMonth && !isMarked && !isToday && 'text-slate-600',
                  isMarked && 'bg-brand-600 font-semibold text-white',
                  isToday &&
                    !isMarked &&
                    'font-semibold text-brand-700 ring-1 ring-brand-300',
                )}
                aria-label={isMarked ? `${key}: class scheduled` : undefined}
              >
                {d.getDate()}
              </span>
            </span>
          )
        })}
      </div>
    </div>
  )
}
