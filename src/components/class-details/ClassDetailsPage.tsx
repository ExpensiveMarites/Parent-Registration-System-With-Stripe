import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, Outlet, useMatch, useParams } from '@tanstack/react-router'
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  RotateCw,
} from 'lucide-react'
import {
  getClassById,
  getSessionsByClassId,
  getClassAvailability,
  getMyChildren,
  getMyRegistrationsForClass,
} from '@/lib/classes'
import { AvailabilityCard } from '@/components/class-details/AvailabilityCard'
import { ButtonLink } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { ClassImage } from '@/components/classes/ClassImage'
import { ClassSessionCard } from './ClassSessionCard'
import { SpotOpenCallout, WaitlistPanel } from './WaitlistPanel'
import { getMyWaitlist } from '@/lib/waitlist'
import type { WaitlistEntry } from '@/lib/waitlist'
import { ParentPortalLayout } from '@/components/layout/ParentPortalLayout'
import { statusMeta } from '@/lib/format'
import { cn } from '@/lib/cn'
import {
  formatCurrency,
  formatDate,
  formatDateOfBirth,
  formatDayOfWeek,
  formatTime,
} from './classDetails.utils'

// --- REUSABLE SUB-COMPONENTS ---

const InfoRow = ({
  icon,
  label,
  children,
}: {
  icon: ReactNode
  label: string
  children: ReactNode
}) => (
  <div className="flex items-start gap-3">
    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 [&>svg]:h-4 [&>svg]:w-4">
      {icon}
    </span>
    <div className="min-w-0">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-sm font-semibold text-ink">{children}</p>
    </div>
  </div>
)

const Notice = ({
  children,
  variant,
}: {
  children: ReactNode
  variant: 'error' | 'warning'
}) => (
  <div
    className={cn(
      'rounded-xl border px-4 py-3 text-sm font-medium',
      variant === 'error'
        ? 'border-red-200 bg-red-50 text-red-700'
        : 'border-amber-200 bg-amber-50 text-amber-800',
    )}
  >
    {children}
  </div>
)

// --- MAIN PAGE ---

export function ClassDetailsPage() {
  const { classId } = useParams({ from: '/classes/$classId' })
  const registerMatch = useMatch({
    from: '/classes/$classId/register',
    shouldThrow: false,
  })

  const [data, setData] = useState<{
    class: any
    sessions: any[]
    availability: any
    children: any[]
    registrations: any[]
    waitlist: WaitlistEntry[]
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadAllData() {
      try {
        setLoading(true)
        const [cls, kids, regs, sess, avail, waitlist] = await Promise.all([
          getClassById(classId),
          getMyChildren(),
          getMyRegistrationsForClass(classId),
          getSessionsByClassId(classId),
          getClassAvailability(classId),
          // The waitlist is an extra; never let it break the page.
          getMyWaitlist(classId).catch((err) => {
            console.error('Failed to load waitlist:', err)
            return [] as WaitlistEntry[]
          }),
        ])

        if (!cls) throw new Error('Class not found')
        setData({
          class: cls,
          children: kids,
          registrations: regs,
          sessions: sess,
          availability: avail,
          waitlist,
        })
      } catch (err) {
        setError('Unable to load class information.')
      } finally {
        setLoading(false)
      }
    }
    loadAllData()
  }, [classId])

  if (registerMatch) return <Outlet />
  if (loading)
    return (
      <ParentPortalLayout>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2
            className="h-8 w-8 animate-spin text-brand-600"
            aria-label="Loading class information"
          />
        </div>
      </ParentPortalLayout>
    )
  if (error || !data)
    return (
      <ParentPortalLayout>
        <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
          <EmptyState
            icon={<RotateCw />}
            title="Something went wrong"
            description={error}
            action={
              <ButtonLink to="/classes" variant="secondary">
                <ArrowLeft className="h-4 w-4" /> Back to classes
              </ButtonLink>
            }
          />
        </main>
      </ParentPortalLayout>
    )

  const {
    class: classData,
    sessions,
    availability,
    children,
    registrations,
    waitlist,
  } = data
  const availableCount = availability?.available_count ?? 0
  const registeredChildIds = new Set(
    registrations
      .filter((r) => r.status !== 'cancelled' && r.status !== 'pending')
      .map((r) => r.child_id),
  )

  const status = statusMeta(classData.status)
  const imageUrl: string | null | undefined = classData.image_url

  return (
    <ParentPortalLayout>
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <Link
          to="/classes"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-brand-700"
        >
          <ArrowLeft className="h-4 w-4" /> All classes
        </Link>

        {/* HERO */}
        <section className="relative animate-in overflow-hidden rounded-card shadow-soft">
          <ClassImage
            name={classData.name}
            imageUrl={imageUrl}
            iconSize="lg"
            className="h-56 w-full sm:h-64"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/20 to-transparent"
          />
          <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-7">
            <Badge variant={status.variant} dot className="shadow-soft">
              {status.label}
            </Badge>
            <h1 className="mt-3 text-2xl font-bold leading-tight sm:text-3xl">
              {classData.name}
            </h1>
            {classData.schools?.name && (
              <p className="mt-1.5 flex items-center gap-1.5 text-sm text-white/85">
                <MapPin className="h-4 w-4" /> {classData.schools.name}
              </p>
            )}
          </div>
        </section>

        {classData.status === 'open' && (
          <SpotOpenCallout classId={classId} entries={waitlist} />
        )}

        <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
          {/* LEFT COLUMN */}
          <div className="min-w-0 space-y-6">
            <Card className="p-6">
              <h2 className="text-base font-bold text-ink">About this class</h2>
              {classData.description ? (
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                  {classData.description}
                </p>
              ) : (
                <p className="mt-2 text-sm text-slate-500">
                  No description has been added yet.
                </p>
              )}

              <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
                <InfoRow icon={<CalendarDays />} label="Schedule">
                  Every {formatDayOfWeek(classData.day_of_week)}
                </InfoRow>
                <InfoRow icon={<Clock />} label="Time">
                  {formatTime(classData.start_time)} –{' '}
                  {formatTime(classData.end_time)}
                </InfoRow>
                <InfoRow icon={<CalendarRange />} label="Dates">
                  {formatDate(classData.start_date)} –{' '}
                  {formatDate(classData.end_date)}
                </InfoRow>
              </div>
            </Card>

            <Card className="p-6">
              <div className="mb-5">
                <h2 className="text-base font-bold text-ink">
                  Upcoming sessions
                </h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  Review scheduled dates and any recent adjustments.
                </p>
              </div>

              {sessions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
                  No sessions scheduled yet.
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {sessions.map((s) => (
                    <ClassSessionCard key={s.id} session={s} />
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* SUMMARY */}
          <aside className="lg:sticky lg:top-24">
            <Card className="p-6">
              <p className="text-xs text-slate-500">Full term</p>
              <p className="font-display text-3xl font-extrabold text-ink">
                {formatCurrency(classData.price_cents, classData.currency)}
              </p>
              <p className="mt-1 text-sm text-slate-500">per child</p>

              <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-5 text-sm text-slate-600">
                <p className="flex items-center gap-2.5">
                  <CalendarDays className="h-4 w-4 text-slate-400" />
                  Every {formatDayOfWeek(classData.day_of_week)}
                </p>
                <p className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 text-slate-400" />
                  {formatTime(classData.start_time)} –{' '}
                  {formatTime(classData.end_time)}
                </p>
                <p className="flex items-center gap-2.5">
                  <CalendarRange className="h-4 w-4 text-slate-400" />
                  {formatDate(classData.start_date)} –{' '}
                  {formatDate(classData.end_date)}
                </p>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-5">
                <AvailabilityCard
                  capacity={availability?.capacity ?? classData.capacity}
                  registeredCount={availability?.registered_count ?? 0}
                  availableCount={availableCount}
                />
              </div>

              <div className="mt-5 border-t border-slate-100 pt-5">
                {classData.status !== 'open' ? (
                  <Notice variant="warning">
                    Registration is currently closed.
                  </Notice>
                ) : availableCount <= 0 ? (
                  <WaitlistPanel
                    classId={classId}
                    children={children}
                    registeredChildIds={registeredChildIds}
                    entries={waitlist}
                    onEntriesChange={(entries) =>
                      setData((current) =>
                        current ? { ...current, waitlist: entries } : current,
                      )
                    }
                  />
                ) : children.length === 0 ? (
                  <div className="space-y-3">
                    <Notice variant="warning">
                      Add a child to your account first.
                    </Notice>
                    <ButtonLink
                      to="/children"
                      variant="secondary"
                      className="w-full"
                    >
                      Manage my children
                    </ButtonLink>
                  </div>
                ) : (
                  <>
                    <p className="text-sm font-medium text-slate-700">
                      Your children
                    </p>
                    <ul className="mt-2.5 space-y-2">
                      {children.map((child) => {
                        const alreadyRegistered = registeredChildIds.has(
                          child.id,
                        )

                        return (
                          <li
                            key={child.id}
                            className="flex items-center gap-3 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2"
                          >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-900 text-xs font-bold text-white">
                              {child.first_name?.[0]}
                              {child.last_name?.[0]}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-ink">
                                {child.first_name} {child.last_name}
                              </p>
                              {child.date_of_birth && (
                                <p className="text-xs text-slate-500">
                                  Born {formatDateOfBirth(child.date_of_birth)}
                                </p>
                              )}
                            </div>
                            {alreadyRegistered && (
                              <Badge variant="success" className="shrink-0">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Registered
                              </Badge>
                            )}
                          </li>
                        )
                      })}
                    </ul>

                    <ButtonLink
                      to="/classes/$classId/register"
                      params={{ classId }}
                      size="lg"
                      className="mt-5 w-full"
                    >
                      Register <ArrowRight className="h-4 w-4" />
                    </ButtonLink>
                  </>
                )}
              </div>
            </Card>
          </aside>
        </div>
      </main>
    </ParentPortalLayout>
  )
}
