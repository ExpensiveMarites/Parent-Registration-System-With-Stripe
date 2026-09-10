import { createFileRoute, Navigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/AuthProvider'
import { createChild, updateChild } from '@/lib/profile'
import {
  getMyChildrenWithRegistrations,
  requestCancellation,
} from '@/lib/classes'
import type { Child, Registration } from '@/lib/types'
import { Link } from '@tanstack/react-router'
import {
  User,
  Calendar,
  Plus,
  Edit2,
  X,
  Check,
  Loader2,
  GraduationCap,
  Clock,
  MapPin,
  BookOpen,
} from 'lucide-react'
import { ParentPortalLayout } from '@/components/layout/ParentPortalLayout'

export const Route = createFileRoute('/children')({
  component: ChildrenPage,
})

function ChildrenPage() {
  const { loading: authLoading, isAuthenticated } = useAuth()

  const [children, setChildren] = useState<Child[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Add Form State
  const [showAddForm, setShowAddForm] = useState(false)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  // Edit Form State
  const [editingChildId, setEditingChildId] = useState<string | null>(null)
  const [editFirstName, setEditFirstName] = useState('')
  const [editLastName, setEditLastName] = useState('')
  const [editDateOfBirth, setEditDateOfBirth] = useState('')
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState('')

  //Cancel Session State
  const [cancellationRegistration, setCancellationRegistration] =
    useState<Registration | null>(null)

  const [cancellationReason, setCancellationReason] = useState('')
  const [cancellationSubmitting, setCancellationSubmitting] = useState(false)
  const [cancellationError, setCancellationError] = useState('')

  useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false)
      return
    }

    async function loadChildren() {
      try {
        setLoading(true)
        setError('')

        const data = await getMyChildrenWithRegistrations()

        setChildren(data)
      } catch (err) {
        console.error('Failed to load children:', err)

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load family information.',
        )
      } finally {
        setLoading(false)
      }
    }

    loadChildren()
  }, [isAuthenticated])

  async function handleAddChild(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setFormError('')

    if (!firstName.trim() || !lastName.trim()) {
      setFormError('Identity fields are required.')
      return
    }

    try {
      setSaving(true)

      const child = await createChild({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        date_of_birth: dateOfBirth || undefined,
      })

      const newChild: Child = {
        ...child,
        registrations: [],
      }

      setChildren((curr) =>
        [...curr, newChild].sort((a, b) =>
          a.first_name.localeCompare(b.first_name),
        ),
      )

      setFirstName('')
      setLastName('')
      setDateOfBirth('')
      setShowAddForm(false)
    } catch (err) {
      console.error('Failed to create child:', err)

      setFormError('Unable to save student profile.')
    } finally {
      setSaving(false)
    }
  }

  async function handleUpdateChild(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!editingChildId) return

    setEditError('')

    if (!editFirstName.trim() || !editLastName.trim()) {
      setEditError('First and last name are required.')
      return
    }

    try {
      setEditSaving(true)

      const updated = await updateChild(editingChildId, {
        first_name: editFirstName.trim(),
        last_name: editLastName.trim(),
        date_of_birth: editDateOfBirth || undefined,
      })

      setChildren((curr) =>
        curr
          .map((child) =>
            child.id === updated.id
              ? {
                  ...updated,
                  registrations: child.registrations ?? [],
                }
              : child,
          )
          .sort((a, b) => a.first_name.localeCompare(b.first_name)),
      )

      setEditingChildId(null)
    } catch (err) {
      console.error('Failed to update child:', err)

      setEditError('Update failed.')
    } finally {
      setEditSaving(false)
    }
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" />
  }

  async function handleCancellationRequest() {
    if (!cancellationRegistration) return

    try {
      setCancellationSubmitting(true)
      setCancellationError('')

      await requestCancellation(cancellationRegistration.id, cancellationReason)

      setChildren((currentChildren) =>
        currentChildren.map((child) => ({
          ...child,
          registrations: child.registrations.map((registration) =>
            registration.id === cancellationRegistration.id
              ? {
                  ...registration,
                  cancellation_requests: [
                    ...(registration.cancellation_requests ?? []),
                    {
                      id: crypto.randomUUID(),
                      registration_id: registration.id,
                      reason: cancellationReason.trim() || null,
                      status: 'pending',
                      requested_at: new Date().toISOString(),
                      reviewed_at: null,
                    },
                  ],
                }
              : registration,
          ),
        })),
      )

      setCancellationRegistration(null)
      setCancellationReason('')
    } catch (err) {
      console.error('Cancellation request failed:', err)

      setCancellationError(
        err instanceof Error
          ? err.message
          : 'Unable to submit cancellation request.',
      )
    } finally {
      setCancellationSubmitting(false)
    }
  }

  return (
    <ParentPortalLayout>
      <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-emerald-50/50 via-slate-50 to-white">
        <main className="mx-auto max-w-6xl px-6 py-12">
          {/* HEADER */}
          <header className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between animate-in fade-in duration-500">
            <div>
              <div className="mb-2 flex items-center gap-2">
                <span className="h-px w-8 bg-emerald-600" />

                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-600">
                  Family Management
                </p>
              </div>

              <h1 className="text-4xl font-black tracking-tight text-slate-900">
                My Children
              </h1>

              <p className="mt-2 text-base font-medium text-slate-500">
                Manage student profiles, classes, and enrollment information.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowAddForm(!showAddForm)
                setFormError('')
              }}
              className={`flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold transition-all shadow-lg ${
                showAddForm
                  ? 'bg-slate-800 text-white hover:bg-slate-900'
                  : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-200'
              }`}
            >
              {showAddForm ? (
                <X className="h-4 w-4" />
              ) : (
                <Plus className="h-4 w-4" />
              )}

              {showAddForm ? 'Close Form' : 'Add Child'}
            </button>
          </header>

          {/* ERROR */}
          {error && (
            <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          {/* ADD FORM */}
          {showAddForm && (
            <section className="mb-12 animate-in slide-in-from-top-4 duration-300">
              <div className="overflow-hidden rounded-[2.5rem] border border-emerald-100 bg-white p-8 shadow-xl shadow-emerald-500/5">
                <div className="mb-8 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50">
                    <User className="h-5 w-5 text-emerald-600" />
                  </div>

                  <div>
                    <h2 className="text-xl font-bold text-slate-900">
                      New Student Profile
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                      Add a child before registering them for a class.
                    </p>
                  </div>
                </div>

                {formError && (
                  <p className="mb-6 text-xs font-bold uppercase tracking-wider text-red-600">
                    {formError}
                  </p>
                )}

                <form
                  onSubmit={handleAddChild}
                  className="grid gap-6 sm:grid-cols-3"
                >
                  <InputGroup
                    label="First Name"
                    value={firstName}
                    onChange={setFirstName}
                    placeholder="Jane"
                    disabled={saving}
                  />

                  <InputGroup
                    label="Last Name"
                    value={lastName}
                    onChange={setLastName}
                    placeholder="Doe"
                    disabled={saving}
                  />

                  <InputGroup
                    label="Birthday"
                    value={dateOfBirth}
                    onChange={setDateOfBirth}
                    type="date"
                    disabled={saving}
                  />

                  <div className="flex justify-end sm:col-span-3">
                    <button
                      type="submit"
                      disabled={saving}
                      className="flex items-center gap-2 rounded-2xl bg-emerald-600 px-8 py-3 text-sm font-bold text-white transition-all hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {saving ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Check className="h-4 w-4" />
                      )}

                      {saving ? 'Saving...' : 'Save Student'}
                    </button>
                  </div>
                </form>
              </div>
            </section>
          )}

          {/* LISTING */}
          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : children.length === 0 ? (
            <div className="rounded-[3rem] border-2 border-dashed border-emerald-100 bg-white/50 p-16 text-center">
              <div className="mb-6 inline-flex h-20 w-20 items-center justify-center rounded-[2rem] bg-emerald-50 text-emerald-600">
                <GraduationCap className="h-10 w-10" />
              </div>

              <h2 className="text-2xl font-bold text-slate-900">
                No students found
              </h2>

              <p className="mx-auto mt-2 max-w-xs font-medium text-slate-500">
                Add your children to begin registering them for after-school
                classes.
              </p>

              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="mt-6 rounded-full bg-emerald-600 px-8 py-3 text-sm font-bold text-white hover:bg-emerald-700"
              >
                Add First Child
              </button>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              {children.map((child) => {
                const activeRegistrations =
                  child.registrations?.filter(
                    (registration) => registration.status !== 'cancelled',
                  ) ?? []

                return (
                  <div
                    key={child.id}
                    className="group relative overflow-hidden rounded-[2.5rem] border border-slate-100 bg-white p-8 shadow-sm transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-emerald-500/5"
                  >
                    {editingChildId === child.id ? (
                      <form onSubmit={handleUpdateChild} className="space-y-4">
                        <div className="mb-4 flex items-center justify-between">
                          <h3 className="text-[10px] font-bold uppercase tracking-widest text-emerald-600">
                            Editing Profile
                          </h3>

                          <button
                            type="button"
                            onClick={() => setEditingChildId(null)}
                            className="rounded-lg p-1 hover:bg-slate-50"
                          >
                            <X className="h-4 w-4 text-slate-400" />
                          </button>
                        </div>

                        {editError && (
                          <p className="text-xs font-medium text-red-600">
                            {editError}
                          </p>
                        )}

                        <InputGroup
                          label="First"
                          value={editFirstName}
                          onChange={setEditFirstName}
                          small
                        />

                        <InputGroup
                          label="Last"
                          value={editLastName}
                          onChange={setEditLastName}
                          small
                        />

                        <InputGroup
                          label="DOB"
                          value={editDateOfBirth}
                          onChange={setEditDateOfBirth}
                          type="date"
                          small
                        />

                        <button
                          type="submit"
                          disabled={editSaving}
                          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 py-3 text-xs font-bold uppercase tracking-widest text-white disabled:opacity-60"
                        >
                          {editSaving && (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          )}

                          {editSaving ? 'Saving...' : 'Update'}
                        </button>
                      </form>
                    ) : (
                      <>
                        {/* CHILD HEADER */}
                        <div className="flex items-center gap-5">
                          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[1.5rem] bg-emerald-50 text-2xl font-black text-emerald-600">
                            {child.first_name[0]}
                          </div>

                          <div className="min-w-0">
                            <h3 className="text-xl font-bold text-slate-900">
                              {child.first_name} {child.last_name}
                            </h3>

                            <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-emerald-600">
                              <Check className="h-3 w-3" />
                              Active Student
                            </p>
                          </div>
                        </div>

                        {/* CHILD INFORMATION */}
                        <div className="mt-8 space-y-4 border-t border-slate-50 pt-6">
                          <div className="flex items-center gap-3 text-slate-500">
                            <Calendar className="h-4 w-4 text-slate-300" />

                            <span className="text-sm font-medium">
                              {child.date_of_birth
                                ? new Date(
                                    `${child.date_of_birth}T00:00:00`,
                                  ).toLocaleDateString()
                                : 'No DOB provided'}
                            </span>
                          </div>
                        </div>

                        {/* ENROLLMENTS */}
                        <div className="mt-6 border-t border-slate-50 pt-6">
                          <div className="mb-4 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <BookOpen className="h-4 w-4 text-emerald-600" />
                              <h4 className="text-xs font-bold uppercase tracking-[0.15em] text-slate-400">
                                Enrolled Classes
                              </h4>
                            </div>
                            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                              {activeRegistrations.length}
                            </span>
                          </div>

                          {activeRegistrations.length === 0 ? (
                            <div className="rounded-2xl bg-slate-50 px-4 py-5 text-center">
                              <p className="text-xs font-medium text-slate-500">
                                Not enrolled in any classes yet.
                              </p>
                              <Link
                                to="/classes"
                                className="mt-2 inline-block text-xs font-bold text-emerald-600 hover:text-emerald-700"
                              >
                                Browse classes
                              </Link>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              {activeRegistrations.map((registration) => {
                                const classData = registration.classes
                                const session = registration.sessions
                                const school = classData?.schools

                                return (
                                  <div
                                    key={registration.id}
                                    className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4"
                                  >
                                    <div className="flex items-start justify-between gap-3">
                                      <div className="min-w-0">
                                        <h5 className="text-sm font-bold text-slate-900">
                                          {classData?.name ?? 'Class'}
                                        </h5>
                                        {school?.name && (
                                          <div className="mt-1 flex items-center gap-1.5">
                                            <MapPin className="h-3 w-3 text-slate-400" />
                                            <p className="truncate text-xs font-medium text-slate-500">
                                              {school.name}
                                            </p>
                                          </div>
                                        )}
                                      </div>
                                      <RegistrationStatus
                                        status={registration.status}
                                      />
                                    </div>

                                    {/* SESSION INFO */}
                                    {session && (
                                      <div className="mt-4 rounded-xl bg-white p-3">
                                        <div className="flex items-center gap-2">
                                          <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                                          <p className="text-xs font-bold text-slate-700">
                                            {formatSessionDate(
                                              session.session_date,
                                            )}
                                          </p>
                                        </div>
                                        <div className="mt-2 flex items-center gap-2">
                                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                                          <p className="text-xs text-slate-500">
                                            {formatTime(session.start_time)} to{' '}
                                            {formatTime(session.end_time)}
                                          </p>
                                        </div>
                                      </div>
                                    )}

                                    {registration.status === 'confirmed' &&
                                      !registration.cancellation_requests?.some(
                                        (request) =>
                                          request.status === 'pending',
                                      ) && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setCancellationRegistration(
                                              registration,
                                            )
                                            setCancellationReason('')
                                            setCancellationError('')
                                          }}
                                          className="mt-4 text-xs font-bold uppercase tracking-wider text-red-500 transition-colors hover:text-red-600"
                                        >
                                          Request Cancellation
                                        </button>
                                      )}

                                    {registration.cancellation_requests?.some(
                                      (request) => request.status === 'pending',
                                    ) && (
                                      <div className="mt-4 rounded-xl border border-amber-100 bg-amber-50 px-4 py-3">
                                        <p className="text-xs font-bold text-amber-700">
                                          Cancellation Pending
                                        </p>

                                        <p className="mt-1 text-xs text-amber-600">
                                          Your cancellation request is waiting
                                          for review.
                                        </p>
                                      </div>
                                    )}
                                  </div>
                                )
                              })}
                            </div>
                          )}
                        </div>

                        {/* EDIT */}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingChildId(child.id)
                            setEditFirstName(child.first_name)
                            setEditLastName(child.last_name)
                            setEditDateOfBirth(child.date_of_birth || '')
                          }}
                          className="mt-6 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400 transition-colors hover:text-emerald-600"
                        >
                          <Edit2 className="h-3 w-3" />
                          Edit Profile
                        </button>
                      </>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {cancellationRegistration && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-6 backdrop-blur-sm">
              <div className="w-full max-w-lg rounded-[2rem] bg-white p-8 shadow-2xl">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">
                      Request Cancellation
                    </h2>

                    <p className="mt-2 text-sm text-slate-500">
                      Are you sure you want to request cancellation for this
                      registration?
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setCancellationRegistration(null)
                      setCancellationReason('')
                      setCancellationError('')
                    }}
                    disabled={cancellationSubmitting}
                    className="rounded-xl p-2 text-slate-400 hover:bg-slate-50 hover:text-slate-600"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-6 rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Registration
                  </p>

                  <p className="mt-1 font-bold text-slate-900">
                    {cancellationRegistration.classes?.name ?? 'Class'}
                  </p>

                  {cancellationRegistration.sessions && (
                    <p className="mt-1 text-xs text-slate-500">
                      {formatSessionDate(
                        cancellationRegistration.sessions.session_date,
                      )}
                      {' · '}
                      {formatTime(cancellationRegistration.sessions.start_time)}
                      {' to '}
                      {formatTime(cancellationRegistration.sessions.end_time)}
                    </p>
                  )}
                </div>

                <div className="mt-6">
                  <label className="ml-1 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                    Reason
                  </label>

                  <textarea
                    value={cancellationReason}
                    onChange={(event) =>
                      setCancellationReason(event.target.value)
                    }
                    disabled={cancellationSubmitting}
                    placeholder="Optional reason for cancellation"
                    rows={4}
                    className="mt-2 block w-full resize-none rounded-2xl border border-slate-100 bg-slate-50/50 px-5 py-4 text-sm text-slate-900 outline-none transition-all focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/5"
                  />
                </div>

                {cancellationError && (
                  <div className="mt-4 rounded-xl border border-red-100 bg-red-50 px-4 py-3">
                    <p className="text-xs font-medium text-red-600">
                      {cancellationError}
                    </p>
                  </div>
                )}

                <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setCancellationRegistration(null)
                      setCancellationReason('')
                      setCancellationError('')
                    }}
                    disabled={cancellationSubmitting}
                    className="rounded-2xl px-5 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Keep Registration
                  </button>

                  <button
                    type="button"
                    onClick={handleCancellationRequest}
                    disabled={cancellationSubmitting}
                    className="flex items-center justify-center gap-2 rounded-2xl bg-red-600 px-5 py-3 text-sm font-bold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {cancellationSubmitting && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}

                    {cancellationSubmitting
                      ? 'Submitting...'
                      : 'Submit Cancellation Request'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </ParentPortalLayout>
  )
}

/* -------------------------------------------------------------------------- */
/* HELPERS                                                                    */
/* -------------------------------------------------------------------------- */

function RegistrationStatus({ status }: { status: string }) {
  const statusConfig: Record<
    string,
    {
      label: string
      className: string
    }
  > = {
    confirmed: {
      label: 'Confirmed',
      className: 'bg-emerald-50 text-emerald-700',
    },

    pending: {
      label: 'Pending',
      className: 'bg-amber-50 text-amber-700',
    },

    cancelled: {
      label: 'Cancelled',
      className: 'bg-slate-100 text-slate-500',
    },
  }

  const config = statusConfig[status] ?? {
    label: status,
    className: 'bg-slate-100 text-slate-600',
  }

  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${config.className}`}
    >
      {config.label}
    </span>
  )
}

function formatSessionDate(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatTime(time: string) {
  const [hours, minutes] = time.split(':').map(Number)

  const date = new Date()
  date.setHours(hours, minutes, 0, 0)

  return date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })
}

const InputGroup = ({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  disabled,
  small,
}: any) => (
  <div className="space-y-2">
    <label className="ml-1 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
      {label}
    </label>

    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      placeholder={placeholder}
      className={`block w-full rounded-2xl border border-slate-100 text-slate-900 outline-none transition-all focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/5 ${
        small ? 'px-4 py-2.5 text-xs' : 'bg-slate-50/50 px-5 py-4 text-sm'
      }`}
    />
  </div>
)

const SkeletonCard = () => (
  <div className="h-96 animate-pulse rounded-[2.5rem] border border-slate-100 bg-white" />
)
