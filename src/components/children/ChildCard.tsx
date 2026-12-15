import type { ReactNode } from 'react'
import {
  BookOpen,
  Cake,
  CalendarDays,
  CalendarX2,
  Clock,
  Edit2,
  History,
  MapPin,
  RotateCcw,
} from 'lucide-react'
import type { Child, Registration } from '@/lib/types'
import { Badge } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import { GoldCurves } from '@/components/ui/GoldCurves'
import {
  formatCurrency,
  formatDate,
  formatTime,
  statusMeta,
} from '@/lib/format'
import { schoolLocation } from '@/lib/calendar'
import { AddToCalendarButton } from '@/components/calendar/AddToCalendarButton'

const AVATAR_TONES = [
  'bg-gradient-to-br from-brand-600 to-brand-800',
  'bg-gradient-to-br from-brand-500 to-brand-700',
  'bg-gradient-to-br from-accent-400 to-accent-600',
  'bg-gradient-to-br from-brand-700 to-brand-950',
  'bg-gradient-to-br from-accent-500 to-accent-700',
]

const BORDER_BY_VARIANT: Record<string, string> = {
  success: 'border-l-emerald-500',
  warning: 'border-l-amber-400',
  danger: 'border-l-red-500',
  info: 'border-l-sky-500',
  neutral: 'border-l-slate-300',
}

export function formatSessionDate(date: string) {
  return formatDate(date, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function ageFrom(dateOfBirth: string) {
  const dob = new Date(`${dateOfBirth}T00:00:00`)
  if (Number.isNaN(dob.getTime())) return null
  const now = new Date()
  let age = now.getFullYear() - dob.getFullYear()
  const m = now.getMonth() - dob.getMonth()
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age--
  return age >= 0 ? age : null
}

export function ChildAvatar({
  child,
  index,
}: {
  child: Pick<Child, 'first_name' | 'last_name'>
  index: number
}) {
  const initials =
    `${child.first_name.charAt(0)}${child.last_name.charAt(0)}`.toUpperCase()
  return (
    <div
      className={cn(
        'flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-lg font-bold text-white shadow-soft',
        AVATAR_TONES[index % AVATAR_TONES.length],
      )}
      aria-hidden
    >
      {initials}
    </div>
  )
}

/** Card frame shared by the view and edit states so heights stay equal. */
export function ChildCardFrame({ children }: { children: ReactNode }) {
  return <Card className="flex h-full flex-col p-5 sm:p-6">{children}</Card>
}

export function ChildCard({
  child,
  index,
  activeRegistrations,
  onEdit,
  onRequestCancellation,
}: {
  child: Child
  index: number
  activeRegistrations: Registration[]
  onEdit: () => void
  onRequestCancellation: (registration: Registration) => void
}) {
  const age = child.date_of_birth ? ageFrom(child.date_of_birth) : null
  const today = new Date().toISOString().slice(0, 10)
  const nextSession = activeRegistrations
    .filter((r) => r.sessions?.status !== 'cancelled')
    .map((r) => r.sessions?.session_date)
    .filter((d): d is string => !!d && d >= today)
    .sort()[0]

  return (
    <ChildCardFrame>
      {/* BANNER */}
      <div
        aria-hidden
        className="relative -mx-5 -mt-5 h-20 overflow-hidden rounded-t-card sm:-mx-6 sm:-mt-6"
      >
        <GoldCurves variant="corner" />
      </div>

      {/* HEADER */}
      <div className="relative -mt-8 flex items-end justify-between gap-4">
        <div className="rounded-2xl bg-white p-1 shadow-soft">
          <ChildAvatar child={child} index={index} />
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onEdit}
          aria-label={`Edit ${child.first_name}'s profile`}
          className="shrink-0"
        >
          <Edit2 className="h-4 w-4" />
          <span className="hidden sm:inline">Edit</span>
        </Button>
      </div>
      <div className="mt-3 min-w-0">
        <h3 className="truncate text-lg font-bold text-ink">
          {child.first_name} {child.last_name}
        </h3>
        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-500">
          <Cake className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span className="truncate whitespace-nowrap [overflow-wrap:normal]">
            {child.date_of_birth
              ? `${age != null ? `Age ${age} · ` : ''}${formatDate(child.date_of_birth)}`
              : 'No birthday provided'}
          </span>
        </p>
      </div>

      {/* QUICK STATS */}
      <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
        {[
          {
            label: 'Classes',
            value: String(
              activeRegistrations.filter((r) => r.status === 'confirmed')
                .length,
            ),
            tone: 'bg-brand-50 text-brand-700',
          },
          {
            label: 'Unpaid',
            value: String(
              activeRegistrations.filter((r) => r.status === 'pending').length,
            ),
            tone: 'bg-accent-50 text-accent-700',
          },
          {
            label: 'Next class',
            value: nextSession
              ? formatDate(nextSession, { month: 'short', day: 'numeric' })
              : '—',
            tone: 'bg-slate-50 text-slate-700',
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className={cn('rounded-xl px-2 py-2.5', stat.tone)}
          >
            <dd className="font-display text-lg font-extrabold leading-none">
              {stat.value}
            </dd>
            <dt className="mt-1 whitespace-nowrap text-[11px] font-semibold opacity-80">
              {stat.label}
            </dt>
          </div>
        ))}
      </dl>

      {/* ENROLLMENTS */}
      <div className="mt-5 flex flex-1 flex-col border-t border-slate-100 pt-5">
        <div className="mb-3 flex items-center justify-between">
          <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <BookOpen className="h-4 w-4 text-brand-600" />
            Enrolled classes
          </h4>
          <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
            {activeRegistrations.length}
          </span>
        </div>

        {activeRegistrations.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-4 py-6 text-center">
            <p className="text-sm text-slate-500">
              Not enrolled in any classes yet.
            </p>
            <ButtonLink to="/classes" variant="soft" size="sm" className="mt-3">
              Browse classes
            </ButtonLink>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {activeRegistrations.map((registration) => (
              <RegistrationRow
                key={registration.id}
                registration={registration}
                childFirstName={child.first_name}
                onRequestCancellation={() =>
                  onRequestCancellation(registration)
                }
              />
            ))}
          </ul>
        )}
      </div>

      <PastClasses child={child} />
    </ChildCardFrame>
  )
}

/**
 * Classes the child was enrolled in and then left (approved cancellation or
 * refund). Abandoned, never-paid checkouts are also 'cancelled' but are not
 * shown: they were never real enrolments.
 */
function PastClasses({ child }: { child: Child }) {
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- rows from older queries may lack registrations
  const past = (child.registrations ?? []).filter(
    (r) =>
      r.status === 'cancelled' &&
      (r.refund_cents != null ||
        r.cancellation_requests?.some((c) => c.status === 'approved')),
  )
  if (past.length === 0) return null

  return (
    <div
      data-class-history
      className="mt-5 scroll-mt-24 rounded-xl border-t border-slate-100 pt-5 transition-shadow duration-700"
    >
      <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
        <History className="h-4 w-4 text-slate-400" />
        Past classes
      </h4>
      <ul className="space-y-2">
        {past.map((r) => {
          const currency = r.classes?.currency ?? 'usd'
          const approved = r.cancellation_requests?.find(
            (c) => c.status === 'approved',
          )
          // Timestamps (not plain dates), so don't use formatDate here.
          const cancelledAt = approved?.reviewed_at ?? r.refunded_at
          const cancelledLabel = cancelledAt
            ? new Date(cancelledAt).toLocaleDateString([], {
                month: 'short',
                day: 'numeric',
              })
            : ''
          return (
            <li
              key={r.id}
              className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2.5"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-700">
                  {r.classes?.name ?? 'Class'}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Cancelled{cancelledLabel ? ` ${cancelledLabel}` : ''}
                </p>
              </div>
              {r.refund_cents != null ? (
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
                  <RotateCcw className="h-3 w-3" />
                  Refunded {formatCurrency(r.refund_cents, currency)}
                </span>
              ) : (
                <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
                  No refund
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function RegistrationRow({
  registration,
  childFirstName,
  onRequestCancellation,
}: {
  registration: Registration
  childFirstName: string
  onRequestCancellation: () => void
}) {
  const classData = registration.classes
  const session = registration.sessions
  const school = classData?.schools
  const meta = statusMeta(registration.status)
  const hasPendingCancellation = registration.cancellation_requests?.some(
    (request) => request.status === 'pending',
  )
  const canRequestCancellation =
    registration.status === 'confirmed' && !hasPendingCancellation
  const sessionCancelled = session?.status === 'cancelled'
  // Unpaid (pending) registrations aren't on the schedule yet, and a
  // cancelled session has nothing to add.
  const canAddToCalendar =
    !!classData && registration.status !== 'pending' && !sessionCancelled

  return (
    <li
      className={cn(
        'rounded-lg border border-l-4 border-slate-100 bg-white p-3 transition-colors hover:bg-slate-50/70',
        BORDER_BY_VARIANT[meta.variant],
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">
            {classData?.name ?? 'Class'}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            {school?.name && (
              <span className="inline-flex min-w-0 items-center gap-1">
                <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                <span className="truncate">{school.name}</span>
              </span>
            )}
            {session && (
              <span
                className={cn(
                  'inline-flex flex-wrap items-center gap-x-3 gap-y-1',
                  sessionCancelled && 'text-slate-400 line-through',
                )}
              >
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="h-3 w-3 text-slate-400" />
                  {formatSessionDate(session.session_date)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3 text-slate-400" />
                  {formatTime(session.start_time)} –{' '}
                  {formatTime(session.end_time)}
                </span>
              </span>
            )}
          </div>
          {sessionCancelled && (
            <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-red-600">
              <CalendarX2 className="h-3 w-3" />
              This session was cancelled by the school.
            </p>
          )}
        </div>
        <Badge variant={meta.variant} dot className="shrink-0">
          {meta.label}
        </Badge>
      </div>

      {(canRequestCancellation ||
        hasPendingCancellation ||
        canAddToCalendar) && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          {canRequestCancellation ? (
            <button
              type="button"
              onClick={onRequestCancellation}
              className="text-xs font-medium text-red-600 transition-colors hover:text-red-700 hover:underline"
            >
              Request cancellation
            </button>
          ) : hasPendingCancellation ? (
            <div className="flex items-center gap-2">
              <Badge variant="warning" dot>
                Cancellation pending
              </Badge>
              <span className="text-xs text-slate-500">Waiting for review</span>
            </div>
          ) : (
            <span aria-hidden />
          )}

          {canAddToCalendar && (
            <AddToCalendarButton
              classId={classData.id}
              className={classData.name}
              childFirstName={childFirstName}
              location={schoolLocation(school)}
              variant="ghost"
              buttonClassName="-mr-1.5 h-7 gap-1.5 rounded-lg px-2 text-xs text-brand-700 hover:bg-brand-50 hover:text-brand-800 [&>svg]:h-3.5 [&>svg]:w-3.5"
            />
          )}
        </div>
      )}
    </li>
  )
}
