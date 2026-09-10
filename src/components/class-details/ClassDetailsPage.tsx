import { useEffect, useState } from 'react'
import { Link, Outlet, useMatch, useParams } from '@tanstack/react-router'
import {
  getClassById,
  getSessionsByClassId,
  getClassAvailability,
  getMyChildren,
  getMyRegistrationsForClass,
} from '@/lib/classes'
import { AvailabilityCard } from '@/components/class-details/AvailabilityCard'
import { Button } from '@/components/ui/Button'
import { ClassSessionCard } from './ClassSessionCard'
import { ParentPortalLayout } from '@/components/layout/ParentPortalLayout'
import {
  formatCurrency,
  formatDate,
  formatDateOfBirth,
  formatDayOfWeek,
  formatTime,
} from './classDetails.utils'

// --- REUSABLE SUB-COMPONENTS ---

const SectionHeader = ({
  label,
  title,
  description,
}: {
  label: string
  title?: string
  description?: string
}) => (
  <div className="mb-6">
    <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
      {label}
    </p>
    {title && (
      <h2 className="mt-1 text-2xl font-bold text-slate-900">{title}</h2>
    )}
    {description && (
      <p className="mt-2 text-sm text-slate-500">{description}</p>
    )}
  </div>
)

const InfoTile = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4 transition-colors hover:bg-slate-50">
    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
      {label}
    </p>
    <p className="mt-1 text-sm font-semibold text-slate-900">{value}</p>
  </div>
)

const FeedbackState = ({
  children,
  variant = 'default',
}: {
  children: React.ReactNode
  variant?: 'default' | 'error' | 'warning'
}) => {
  const styles = {
    default: 'border-slate-200 bg-white text-slate-500',
    error: 'border-red-200 bg-red-50 text-red-700',
    warning: 'border-amber-200 bg-amber-50 text-amber-800',
  }
  return (
    <div
      className={`mx-auto max-w-5xl rounded-xl border p-8 text-center shadow-sm ${styles[variant]}`}
    >
      {children}
    </div>
  )
}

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
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadAllData() {
      try {
        setLoading(true)
        const [cls, kids, regs, sess, avail] = await Promise.all([
          getClassById(classId),
          getMyChildren(),
          getMyRegistrationsForClass(classId),
          getSessionsByClassId(classId),
          getClassAvailability(classId),
        ])

        if (!cls) throw new Error('Class not found')
        setData({
          class: cls,
          children: kids,
          registrations: regs,
          sessions: sess,
          availability: avail,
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
      <div className="py-20 bg-slate-50 min-h-screen">
        <FeedbackState>Loading class information...</FeedbackState>
      </div>
    )
  if (error || !data)
    return (
      <div className="py-20 bg-slate-50 min-h-screen">
        <FeedbackState variant="error">{error}</FeedbackState>
      </div>
    )

  const {
    class: classData,
    sessions,
    availability,
    children,
    registrations,
  } = data
  const availableCount = availability?.available_count ?? classData.capacity
  const registeredChildIds = new Set(
    registrations
      .filter((r) => r.status !== 'cancelled')
      .map((r) => r.child_id),
  )

  return (
    <ParentPortalLayout>
      <div className="min-h-screen bg-slate-50 px-4 py-12">
        <main className="mx-auto max-w-5xl space-y-8">
        {/* HERO SECTION */}
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="p-8 sm:p-10">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-indigo-600">
                    {classData.schools?.name}
                  </span>
                  <span className="text-slate-300">•</span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    {classData.status}
                  </span>
                </div>
                <h1 className="text-4xl font-black tracking-tight text-slate-900">
                  {classData.name}
                </h1>
                <p className="max-w-2xl text-base leading-relaxed text-slate-500">
                  {classData.description}
                </p>
              </div>
            </div>

            <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <InfoTile
                label="Schedule"
                value={`Every ${formatDayOfWeek(classData.day_of_week)}`}
              />
              <InfoTile
                label="Time"
                value={`${formatTime(classData.start_time)} - ${formatTime(classData.end_time)}`}
              />
              <InfoTile
                label="Dates"
                value={`${formatDate(classData.start_date)} - ${formatDate(classData.end_date)}`}
              />
              <InfoTile
                label="Fee"
                value={formatCurrency(
                  classData.price_cents,
                  classData.currency,
                )}
              />
              <AvailabilityCard
                capacity={availability?.capacity ?? classData.capacity}
                registeredCount={availability?.registered_count ?? 0}
                availableCount={availableCount}
              />
            </div>
          </div>
        </div>

        {/* SESSIONS SECTION */}
        <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <SectionHeader
            label="Curriculum"
            title="Upcoming Sessions"
            description="Review scheduled dates and any recent adjustments."
          />

          {sessions.length === 0 ? (
            <div className="rounded-xl bg-slate-50 py-12 text-center text-slate-400">
              No sessions scheduled yet.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {sessions.map((s) => (
                <ClassSessionCard key={s.id} session={s} />
              ))}
            </div>
          )}
        </section>

        {/* REGISTRATION SECTION */}
        <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <SectionHeader
            label="Enrollment"
            title="Register a Child"
            description="Choose a family member to secure a spot in this class."
          />

          <div className="mt-4">
            {classData.status !== 'open' ? (
              <FeedbackState variant="warning">
                Registration is currently closed.
              </FeedbackState>
            ) : availableCount <= 0 ? (
              <FeedbackState variant="error">
                This class is full. No spots available.
              </FeedbackState>
            ) : children.length === 0 ? (
              <FeedbackState variant="warning">
                Add a child to your account first.
              </FeedbackState>
            ) : (
              <>
                <div className="mt-6 space-y-3">
                  {children.map((child) => {
                    const alreadyRegistered = registeredChildIds.has(child.id)

                    return (
                      <div
                        key={child.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-5"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">
                            {child.first_name} {child.last_name}
                          </p>

                          {child.date_of_birth && (
                            <p className="mt-1 text-sm text-slate-500">
                              Date of birth:{' '}
                              {formatDateOfBirth(child.date_of_birth)}
                            </p>
                          )}
                        </div>

                        {alreadyRegistered && (
                          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                            Already registered
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>

                <div className="mt-8 flex justify-end border-t border-slate-200 pt-6">
                  <Link to="/classes/$classId/register" params={{ classId }}>
                    <Button>Register a Child</Button>
                  </Link>
                </div>
              </>
            )}
          </div>
        </section>
      </main>
      </div>
    </ParentPortalLayout>
  )
}
