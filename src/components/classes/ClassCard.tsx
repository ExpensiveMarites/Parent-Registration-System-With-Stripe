import { Link } from '@tanstack/react-router'
import { ArrowUpRight, CalendarRange, Clock, MapPin, Users } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { ClassImage } from '@/components/classes/ClassImage'
import {
  formatCurrency,
  formatDate,
  formatDayOfWeek,
  formatTime,
  statusMeta,
} from '@/lib/format'

export interface ClassCardItem {
  id: string
  name: string
  description?: string | null
  capacity?: number | null
  price_cents: number
  currency: string
  start_date?: string | null
  end_date?: string | null
  day_of_week?: number | null
  start_time?: string | null
  end_time?: string | null
  status?: string | null
  /** Photo uploaded by an admin (classes.image_url). */
  image_url?: string | null
  schools?: { name?: string | null } | { name?: string | null }[] | null
}

/** Supabase can type a to-one relation as an array; normalise it. */
export function schoolName(item: ClassCardItem) {
  const s = Array.isArray(item.schools) ? item.schools[0] : item.schools
  return s?.name ?? undefined
}

export function ClassCard({ classItem }: { classItem: ClassCardItem }) {
  const status = statusMeta(classItem.status)
  const school = schoolName(classItem)

  return (
    <Link
      to="/classes/$classId"
      params={{ classId: classItem.id }}
      className="group block h-full rounded-card"
    >
      <Card interactive className="flex h-full flex-col overflow-hidden">
        <div className="relative">
          <ClassImage
            name={classItem.name}
            imageUrl={classItem.image_url}
            className="h-40"
          />
          <Badge
            variant={status.variant}
            dot
            className="absolute right-4 top-4 bg-white/95 shadow-soft"
          >
            {status.label}
          </Badge>
          <span className="absolute bottom-0 left-6 translate-y-1/2 rounded-2xl bg-white px-3 py-1.5 font-display text-sm font-bold text-ink shadow-soft">
            {formatDayOfWeek(classItem.day_of_week)}s
          </span>
        </div>

        <div className="flex flex-1 flex-col p-6 pt-8">
          <h2 className="text-lg font-bold leading-snug text-ink">
            {classItem.name}
          </h2>

          {school && (
            <p className="mt-1.5 flex items-center gap-1.5 text-sm text-slate-500">
              <MapPin className="h-3.5 w-3.5" /> {school}
            </p>
          )}

          {classItem.description && (
            <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-slate-600">
              {classItem.description}
            </p>
          )}

          <dl className="mb-6 mt-5 space-y-2.5 text-sm">
            <Row icon={<Clock className="h-4 w-4" />} label="Time">
              {formatTime(classItem.start_time)} –{' '}
              {formatTime(classItem.end_time)}
            </Row>
            <Row icon={<CalendarRange className="h-4 w-4" />} label="Dates">
              {formatDate(classItem.start_date, {
                month: 'short',
                day: 'numeric',
              })}{' '}
              – {formatDate(classItem.end_date)}
            </Row>
            {classItem.capacity != null && (
              <Row icon={<Users className="h-4 w-4" />} label="Class size">
                Up to {classItem.capacity} students
              </Row>
            )}
          </dl>

          <div className="mt-auto flex items-end justify-between border-t border-slate-100 pt-5">
            <div>
              <p className="text-xs text-slate-500">Full term</p>
              <p className="font-display text-2xl font-extrabold text-ink">
                {formatCurrency(classItem.price_cents, classItem.currency)}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-xl bg-brand-50 px-3.5 py-2 text-sm font-semibold text-brand-700 transition-colors group-hover:bg-brand-600 group-hover:text-white">
              View class
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </span>
          </div>
        </div>
      </Card>
    </Link>
  )
}

function Row({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center gap-3">
      <dt className="flex items-center text-slate-400" title={label}>
        {icon}
        <span className="sr-only">{label}</span>
      </dt>
      <dd className="text-slate-700">{children}</dd>
    </div>
  )
}
