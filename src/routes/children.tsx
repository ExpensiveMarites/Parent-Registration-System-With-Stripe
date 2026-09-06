import { createFileRoute, Navigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'

import { useAuth } from '@/hooks/useAuth'
import { getMyChildren, createChild, updateChild } from '@/lib/profile'

export const Route = createFileRoute('/children')({
  component: ChildrenPage,
})

interface Child {
  id: string
  first_name: string
  last_name: string
  date_of_birth?: string
}

function ChildrenPage() {
  const { loading: authLoading, isAuthenticated } = useAuth()

  const [children, setChildren] = useState<Child[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [showAddForm, setShowAddForm] = useState(false)

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')

  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [editingChildId, setEditingChildId] = useState<string | null>(null)

  const [editFirstName, setEditFirstName] = useState('')
  const [editLastName, setEditLastName] = useState('')
  const [editDateOfBirth, setEditDateOfBirth] = useState('')

  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState('')

  useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false)
      return
    }

    async function loadChildren() {
      try {
        setLoading(true)
        setError('')
        const data = await getMyChildren()
        setChildren(data)
      } catch (error) {
        console.error('Children loading error:', error)
        setError(
          error instanceof Error ? error.message : 'Unable to load children.',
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

    const trimmedFirstName = firstName.trim()
    const trimmedLastName = lastName.trim()

    if (!trimmedFirstName || !trimmedLastName) {
      setFormError('First and last names are required.')
      return
    }

    try {
      setSaving(true)

      const child = await createChild({
        first_name: trimmedFirstName,
        last_name: trimmedLastName,
        date_of_birth: dateOfBirth || undefined,
      })

      // Update list and sort alphabetically
      setChildren((currentChildren) =>
        [...currentChildren, child].sort((a, b) =>
          a.first_name.localeCompare(b.first_name),
        ),
      )

      // Reset form
      setFirstName('')
      setLastName('')
      setDateOfBirth('')
      setShowAddForm(false)
    } catch (error) {
      console.error('Create child error:', error)
      setFormError(
        error instanceof Error ? error.message : 'Unable to add child.',
      )
    } finally {
      setSaving(false)
    }
  }

  function startEditingChild(child: any) {
    setEditingChildId(child.id)

    setEditFirstName(child.first_name)
    setEditLastName(child.last_name)
    setEditDateOfBirth(child.date_of_birth ?? '')

    setEditError('')
  }

  function cancelEditingChild() {
    setEditingChildId(null)

    setEditFirstName('')
    setEditLastName('')
    setEditDateOfBirth('')

    setEditError('')
  }

  async function handleUpdateChild(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!editingChildId) {
      return
    }

    setEditError('')

    const trimmedFirstName = editFirstName.trim()
    const trimmedLastName = editLastName.trim()

    if (!trimmedFirstName) {
      setEditError('First name is required.')
      return
    }

    if (!trimmedLastName) {
      setEditError('Last name is required.')
      return
    }

    try {
      setEditSaving(true)

      const updatedChild = await updateChild(editingChildId, {
        first_name: trimmedFirstName,
        last_name: trimmedLastName,
        date_of_birth: editDateOfBirth || undefined,
      })

      setChildren((currentChildren) =>
        currentChildren
          .map((child) => (child.id === updatedChild.id ? updatedChild : child))
          .sort((a, b) => a.first_name.localeCompare(b.first_name)),
      )

      cancelEditingChild()
    } catch (error) {
      console.error('Update child error:', error)

      if (error instanceof Error) {
        setEditError(error.message)
      } else {
        setEditError('Unable to update child.')
      }
    } finally {
      setEditSaving(false)
    }
  }

  if (authLoading)
    return (
      <main>
        <p>Checking authentication...</p>
      </main>
    )
  if (!isAuthenticated) return <Navigate to="/login" />

  return (
    <main style={{ maxWidth: '800px', margin: '40px auto', padding: '24px' }}>
      {/* HEADER SECTION */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '24px',
        }}
      >
        <div>
          <h1>My Children</h1>
          <p>Manage the children registered under your account.</p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowAddForm((current) => !current)
            setFormError('')
          }}
          style={{ padding: '8px 16px', cursor: 'pointer' }}
        >
          {showAddForm ? 'Cancel' : 'Add Child'}
        </button>
      </div>

      {/* CONDITIONAL ADD FORM (Now only appears once) */}
      {showAddForm && (
        <form
          onSubmit={handleAddChild}
          style={{
            border: '1px solid #ddd',
            borderRadius: '8px',
            padding: '20px',
            marginBottom: '32px',
            backgroundColor: '#f9f9f9',
          }}
        >
          <h2 style={{ marginTop: 0 }}>Add New Child</h2>
          {formError && <p style={{ color: 'red' }}>{formError}</p>}

          <div style={{ marginBottom: '12px' }}>
            <label htmlFor="firstName">First name</label>
            <br />
            <input
              id="firstName"
              type="text"
              style={{ width: '100%', padding: '8px', marginTop: '4px' }}
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              disabled={saving}
              required
            />
          </div>

          <div style={{ marginBottom: '12px' }}>
            <label htmlFor="lastName">Last name</label>
            <br />
            <input
              id="lastName"
              type="text"
              style={{ width: '100%', padding: '8px', marginTop: '4px' }}
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              disabled={saving}
              required
            />
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label htmlFor="dateOfBirth">Date of birth</label>
            <br />
            <input
              id="dateOfBirth"
              type="date"
              style={{ width: '100%', padding: '8px', marginTop: '4px' }}
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              disabled={saving}
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            style={{ padding: '10px 20px', cursor: 'pointer' }}
          >
            {saving ? 'Adding...' : 'Save Child'}
          </button>
        </form>
      )}

      {/* DATA DISPLAY SECTION */}
      {loading ? (
        <p>Loading children...</p>
      ) : error ? (
        <p style={{ color: 'red' }}>Error: {error}</p>
      ) : children.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '40px',
            border: '2px dashed #ccc',
          }}
        >
          <p>You don't have any children registered yet.</p>
        </div>
      ) : (
        <div>
          {children.map((child) => (
            <div
              key={child.id}
              style={{
                border: '1px solid #ddd',
                borderRadius: '8px',
                padding: '20px',
                marginBottom: '16px',
              }}
            >
              {editingChildId === child.id ? (
                <form onSubmit={handleUpdateChild}>
                  <h2>Edit Child</h2>

                  {editError && <p style={{ color: 'red' }}>{editError}</p>}

                  <div style={{ marginBottom: '16px' }}>
                    <label htmlFor={`edit-first-name-${child.id}`}>
                      First name
                    </label>

                    <br />

                    <input
                      id={`edit-first-name-${child.id}`}
                      type="text"
                      value={editFirstName}
                      onChange={(event) => setEditFirstName(event.target.value)}
                      disabled={editSaving}
                      required
                    />
                  </div>

                  <div style={{ marginBottom: '16px' }}>
                    <label htmlFor={`edit-last-name-${child.id}`}>
                      Last name
                    </label>

                    <br />

                    <input
                      id={`edit-last-name-${child.id}`}
                      type="text"
                      value={editLastName}
                      onChange={(event) => setEditLastName(event.target.value)}
                      disabled={editSaving}
                      required
                    />
                  </div>

                  <div style={{ marginBottom: '16px' }}>
                    <label htmlFor={`edit-date-of-birth-${child.id}`}>
                      Date of birth
                    </label>

                    <br />

                    <input
                      id={`edit-date-of-birth-${child.id}`}
                      type="date"
                      value={editDateOfBirth}
                      onChange={(event) =>
                        setEditDateOfBirth(event.target.value)
                      }
                      disabled={editSaving}
                    />
                  </div>

                  <button type="submit" disabled={editSaving}>
                    {editSaving ? 'Saving...' : 'Save Changes'}
                  </button>

                  <button
                    type="button"
                    onClick={cancelEditingChild}
                    disabled={editSaving}
                    style={{ marginLeft: '8px' }}
                  >
                    Cancel
                  </button>
                </form>
              ) : (
                <>
                  <h2>
                    {child.first_name} {child.last_name}
                  </h2>

                  {child.date_of_birth && (
                    <p>Date of birth: {child.date_of_birth}</p>
                  )}

                  <button
                    type="button"
                    onClick={() => startEditingChild(child)}
                  >
                    Edit
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </main>
  )
}
