import { createFileRoute, Navigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/AuthProvider'
import { createChild, updateChild } from '@/lib/profile'
import {
  getMyChildrenWithRegistrations,
  requestCancellation,
} from '@/lib/classes'
import type { Child, Registration } from '@/lib/types'
import {
  CalendarDays,
  Check,
  Loader2,
  Plus,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { ParentPortalLayout } from '@/components/layout/ParentPortalLayout'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { formatTime } from '@/lib/format'
import {
  ChildAvatar,
  ChildCard,
  ChildCardFrame,
  formatSessionDate,
} from '@/components/children/ChildCard'
import {
  FamilyStats,
  FamilyTips,
  SuggestedClasses,
} from '@/components/children/FamilyOverview'
import { WaitlistCard } from '@/components/children/WaitlistCard'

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

  // Cancel Session State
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
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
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

  function closeCancellation() {
    setCancellationRegistration(null)
    setCancellationReason('')
    setCancellationError('')
  }

  return (
    <ParentPortalLayout>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Family"
          title="My Children"
          description="Manage student profiles, classes and enrollment information."
          action={
            <Button
              variant={showAddForm ? 'secondary' : 'primary'}
              onClick={() => {
                setShowAddForm(!showAddForm)
                setFormError('')
              }}
            >
              {showAddForm ? (
                <X className="h-4 w-4" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {showAddForm ? 'Close form' : 'Add child'}
            </Button>
          }
        />

        {/* ERROR */}
        {error && (
          <div className="mb-6">
            <Alert variant="error">{error}</Alert>
          </div>
        )}

        {/* ADD FORM */}
        {showAddForm && (
          <Card className="mb-8 animate-in p-5 sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-white">
                <UserPlus className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-ink">
                  New student profile
                </h2>
                <p className="text-sm text-slate-500">
                  Add a child before registering them for a class.
                </p>
              </div>
            </div>

            {formError && (
              <div className="mb-5">
                <Alert variant="error">{formError}</Alert>
              </div>
            )}

            <form onSubmit={handleAddChild}>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field
                  label="First name"
                  icon={<User />}
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Jane"
                  disabled={saving}
                />
                <Field
                  label="Last name"
                  icon={<User />}
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Doe"
                  disabled={saving}
                />
                <Field
                  label="Birthday"
                  icon={<CalendarDays />}
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  disabled={saving}
                />
              </div>

              <div className="mt-5 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
                <Button
                  variant="secondary"
                  onClick={() => {
                    setShowAddForm(false)
                    setFormError('')
                  }}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={saving}>
                  {!saving && <Check className="h-4 w-4" />}
                  {saving ? 'Saving...' : 'Save student'}
                </Button>
              </div>
            </form>
          </Card>
        )}

        {/* LISTING */}
        {!loading && children.length > 0 && <FamilyStats children={children} />}

        <div className="grid gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2">
            {loading ? (
              <div className="grid gap-5 sm:grid-cols-2">
                {[0, 1, 2].map((i) => (
                  <Card key={i} className="p-6">
                    <div className="flex items-center gap-4">
                      <Skeleton className="h-14 w-14 rounded-xl" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-2/3" />
                        <Skeleton className="h-3 w-1/3" />
                      </div>
                    </div>
                    <Skeleton className="mt-6 h-16 w-full" />
                    <Skeleton className="mt-3 h-16 w-full" />
                  </Card>
                ))}
              </div>
            ) : children.length === 0 ? (
              <EmptyState
                icon={<Users />}
                title="No children added yet"
                description="Add your children to begin registering them for after-school classes."
                action={
                  <Button onClick={() => setShowAddForm(true)}>
                    <Plus className="h-4 w-4" />
                    Add first child
                  </Button>
                }
              />
            ) : (
              <div className="grid items-stretch gap-5 sm:grid-cols-2">
                {children.map((child, index) => {
                  const activeRegistrations =
                    child.registrations?.filter(
                      (registration) => registration.status !== 'cancelled',
                    ) ?? []

                  if (editingChildId === child.id) {
                    return (
                      <ChildCardFrame key={child.id}>
                        <form
                          onSubmit={handleUpdateChild}
                          className="flex h-full flex-col"
                        >
                          <div className="mb-5 flex items-center gap-4">
                            <ChildAvatar
                              child={{
                                first_name: editFirstName || child.first_name,
                                last_name: editLastName || child.last_name,
                              }}
                              index={index}
                            />
                            <div className="min-w-0 flex-1">
                              <h3 className="text-base font-bold text-ink">
                                Edit profile
                              </h3>
                              <p className="truncate text-sm text-slate-500">
                                {child.first_name} {child.last_name}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setEditingChildId(null)}
                              aria-label="Close"
                              className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>

                          {editError && (
                            <div className="mb-4">
                              <Alert variant="error">{editError}</Alert>
                            </div>
                          )}

                          <div className="space-y-4">
                            <Field
                              label="First name"
                              value={editFirstName}
                              onChange={(e) => setEditFirstName(e.target.value)}
                            />
                            <Field
                              label="Last name"
                              value={editLastName}
                              onChange={(e) => setEditLastName(e.target.value)}
                            />
                            <Field
                              label="Birthday"
                              type="date"
                              value={editDateOfBirth}
                              onChange={(e) =>
                                setEditDateOfBirth(e.target.value)
                              }
                            />
                          </div>

                          <div className="mt-auto flex justify-end gap-3 border-t border-slate-100 pt-5">
                            <Button
                              variant="secondary"
                              onClick={() => setEditingChildId(null)}
                              disabled={editSaving}
                            >
                              Cancel
                            </Button>
                            <Button type="submit" loading={editSaving}>
                              {editSaving ? 'Saving...' : 'Save changes'}
                            </Button>
                          </div>
                        </form>
                      </ChildCardFrame>
                    )
                  }

                  return (
                    <ChildCard
                      key={child.id}
                      child={child}
                      index={index}
                      activeRegistrations={activeRegistrations}
                      onEdit={() => {
                        setEditingChildId(child.id)
                        setEditFirstName(child.first_name)
                        setEditLastName(child.last_name)
                        setEditDateOfBirth(child.date_of_birth || '')
                      }}
                      onRequestCancellation={(registration) => {
                        setCancellationRegistration(registration)
                        setCancellationReason('')
                        setCancellationError('')
                      }}
                    />
                  )
                })}
                {children.length % 2 === 1 && (
                  <button
                    type="button"
                    onClick={() => setShowAddForm(true)}
                    className="hidden min-h-[180px] sm:flex flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-slate-300 text-sm font-semibold text-slate-500 transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                      <Plus className="h-5 w-5" />
                    </span>
                    Add another child
                  </button>
                )}
              </div>
            )}
          </div>

          <aside className="grid content-start gap-6 md:grid-cols-2 xl:grid-cols-1">
            <WaitlistCard />
            <SuggestedClasses children={children} />
            <FamilyTips />
          </aside>
        </div>

        {/* CANCELLATION MODAL */}
        {cancellationRegistration && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[2px]">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="cancel-title"
              className="w-full max-w-lg animate-in rounded-card bg-white shadow-lift"
            >
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
                <div>
                  <h2
                    id="cancel-title"
                    className="text-base font-bold text-ink"
                  >
                    Request cancellation
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Are you sure you want to request cancellation for this
                    registration?
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeCancellation}
                  disabled={cancellationSubmitting}
                  aria-label="Close"
                  className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-4 px-6 py-5">
                <div className="rounded-lg border border-l-4 border-slate-100 border-l-brand-500 bg-slate-50 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Registration
                  </p>
                  <p className="mt-1 font-semibold text-ink">
                    {cancellationRegistration.classes?.name ?? 'Class'}
                  </p>
                  {cancellationRegistration.sessions && (
                    <p className="mt-0.5 text-sm text-slate-500">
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

                <div className="space-y-1.5">
                  <label
                    htmlFor="cancellation-reason"
                    className="text-sm font-medium text-slate-700"
                  >
                    Reason{' '}
                    <span className="font-normal text-slate-400">
                      (optional)
                    </span>
                  </label>
                  <textarea
                    id="cancellation-reason"
                    value={cancellationReason}
                    onChange={(event) =>
                      setCancellationReason(event.target.value)
                    }
                    disabled={cancellationSubmitting}
                    placeholder="Optional reason for cancellation"
                    rows={4}
                    className="block w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-ink shadow-soft focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15"
                  />
                </div>

                {cancellationError && (
                  <Alert variant="error">{cancellationError}</Alert>
                )}
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 px-6 py-4 sm:flex-row sm:justify-end">
                <Button
                  variant="secondary"
                  onClick={closeCancellation}
                  disabled={cancellationSubmitting}
                >
                  Keep registration
                </Button>
                <Button
                  variant="danger"
                  onClick={handleCancellationRequest}
                  loading={cancellationSubmitting}
                >
                  {cancellationSubmitting
                    ? 'Submitting...'
                    : 'Submit cancellation request'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </main>
    </ParentPortalLayout>
  )
}
