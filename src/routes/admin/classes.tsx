import { useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import {
  Plus,
  Pencil,
  BookOpen,
  CalendarDays,
  Clock,
  MapPin,
  Users,
  Check,
} from 'lucide-react'
import {
  createAdminClass,
  getAdminClasses,
  getAdminSchools,
  updateAdminClass,
} from '@/lib/admin'
import type { AdminClass, AdminSchool } from '@/lib/admin'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field } from '@/components/ui/Input'
import { Skeleton } from '@/components/ui/Skeleton'
import { ClassImage } from '@/components/classes/ClassImage'
import {
  AdminModal,
  AdminModalBody,
  AdminModalFooter,
  FieldLabel,
  selectClasses,
  textareaClasses,
} from '@/components/admin/AdminModal'
import { ClassImagePicker } from '@/components/admin/ClassImagePicker'
import { formatCurrency, formatTime, statusMeta } from '@/lib/format'

export const Route = createFileRoute('/admin/classes')({
  component: AdminClassesPage,
})

const DAYS_OF_WEEK = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
]

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
  { value: 'cancelled', label: 'Cancelled' },
] as const

type ClassStatus = (typeof STATUS_OPTIONS)[number]['value']

type ClassForm = {
  school_id: string
  name: string
  description: string
  capacity: string
  price: string
  currency: string
  start_date: string
  end_date: string
  day_of_week: string
  start_time: string
  end_time: string
  status: ClassStatus
  image_url: string | null
}

const emptyForm: ClassForm = {
  school_id: '',
  name: '',
  description: '',
  capacity: '',
  price: '',
  currency: 'USD',
  start_date: '',
  end_date: '',
  day_of_week: '1',
  start_time: '',
  end_time: '',
  status: 'draft',
  image_url: null,
}

function AdminClassesPage() {
  const [classes, setClasses] = useState<AdminClass[]>([])
  const [schools, setSchools] = useState<AdminSchool[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingClass, setEditingClass] = useState<AdminClass | null>(null)
  const [form, setForm] = useState<ClassForm>(emptyForm)

  async function loadData() {
    try {
      setLoading(true)
      const [classData, schoolData] = await Promise.all([
        getAdminClasses(),
        getAdminSchools(),
      ])
      setClasses(classData)
      setSchools(schoolData)
    } catch (err) {
      console.error('Failed to load admin classes', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  function openCreateModal() {
    setEditingClass(null)
    setForm(emptyForm)
    setModalOpen(true)
  }

  function openEditModal(item: AdminClass) {
    setEditingClass(item)
    setForm({
      school_id: item.school_id,
      name: item.name,
      description: item.description ?? '',
      capacity: String(item.capacity),
      price: (item.price_cents / 100).toFixed(2),
      currency: item.currency.toUpperCase(),
      start_date: item.start_date,
      end_date: item.end_date,
      day_of_week: String(item.day_of_week),
      start_time: item.start_time.slice(0, 5),
      end_time: item.end_time.slice(0, 5),
      status: item.status,
      image_url: item.image_url ?? null,
    })
    setModalOpen(true)
  }

  const updateField = (field: keyof ClassForm, value: any) =>
    setForm((f) => ({ ...f, [field]: value }))

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      setSaving(true)
      // Only send image_url when it changed, so saving still works on
      // databases that don't have the image_url column yet.
      const originalImage = editingClass?.image_url ?? null
      const input = {
        school_id: form.school_id,
        name: form.name.trim(),
        description: form.description.trim() || null,
        capacity: Number(form.capacity),
        price_cents: Math.round(Number(form.price) * 100),
        currency: form.currency.trim().toLowerCase(),
        start_date: form.start_date,
        end_date: form.end_date,
        day_of_week: Number(form.day_of_week),
        start_time: form.start_time,
        end_time: form.end_time,
        status: form.status,
        image_url:
          form.image_url !== originalImage ? form.image_url : undefined,
      }

      if (editingClass) {
        const updated = await updateAdminClass(editingClass.id, input)
        setClasses((curr) =>
          curr.map((i) => (i.id === updated.id ? updated : i)),
        )
      } else {
        const created = await createAdminClass(input)
        setClasses((curr) =>
          [...curr, created].sort((a, b) =>
            a.start_date.localeCompare(b.start_date),
          ),
        )
      }
      setModalOpen(false)
    } catch (err) {
      console.error('Failed to save class:', err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Page title */}
      <div className="flex animate-in flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">Classes</h1>
          <p className="text-sm text-slate-500">
            Create, edit, and monitor all after-school programs.
          </p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" /> New class
        </Button>
      </div>

      {loading ? (
        <Card className="space-y-3 p-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </Card>
      ) : classes.length === 0 ? (
        <EmptyState
          icon={<BookOpen />}
          title="No classes yet"
          description="Your catalog is empty. Start by adding your first after-school program."
          action={
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" /> New class
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="text-base font-bold text-ink">All classes</h2>
            <span className="text-sm text-slate-500">
              {classes.length} {classes.length === 1 ? 'class' : 'classes'}
            </span>
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">School</th>
                  <th className="px-4 py-3">Schedule</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {classes.map((item) => (
                  <tr
                    key={item.id}
                    className="border-t border-slate-100 hover:bg-slate-50/70"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <ClassImage
                          name={item.name}
                          imageUrl={item.image_url}
                          className="h-12 w-16 shrink-0 rounded-lg"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink">
                            {item.name}
                          </p>
                          <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                            <Users className="h-3.5 w-3.5" />
                            {item.capacity} seats
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="max-w-[180px] truncate text-slate-600">
                        {item.schools?.name ?? '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <ScheduleText item={item} />
                    </td>
                    <td className="px-4 py-3 font-semibold text-ink">
                      {formatCurrency(item.price_cents, item.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openEditModal(item)}
                        aria-label={`Edit ${item.name}`}
                      >
                        <Pencil className="h-4 w-4" /> Edit
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile list */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {classes.map((item) => (
              <li key={item.id} className="flex gap-3 p-4">
                <ClassImage
                  name={item.name}
                  imageUrl={item.image_url}
                  className="h-12 w-16 shrink-0 rounded-lg"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate font-semibold text-ink">
                      {item.name}
                    </p>
                    <StatusBadge status={item.status} />
                  </div>
                  {item.schools?.name && (
                    <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      {item.schools.name}
                    </p>
                  )}
                  <div className="mt-2">
                    <ScheduleText item={item} />
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ink">
                      {formatCurrency(item.price_cents, item.currency)}
                      <span className="ml-2 text-xs font-normal text-slate-500">
                        {item.capacity} seats
                      </span>
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => openEditModal(item)}
                    >
                      <Pencil className="h-4 w-4" /> Edit
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Create / edit modal */}
      {modalOpen && (
        <AdminModal
          size="2xl"
          title={editingClass ? 'Edit class' : 'New class'}
          description="Configure class details and schedule."
          onClose={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            className="flex min-h-0 flex-1 flex-col"
          >
            <AdminModalBody>
              <ClassImagePicker
                name={form.name}
                value={form.image_url}
                onChange={(url) => updateField('image_url', url)}
                onUploadingChange={setUploadingImage}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Class name"
                  value={form.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  placeholder="e.g. Science Club"
                />
                <div>
                  <FieldLabel htmlFor="class-school">School</FieldLabel>
                  <select
                    id="class-school"
                    value={form.school_id}
                    onChange={(e) => updateField('school_id', e.target.value)}
                    className={selectClasses}
                  >
                    <option value="">Select a school…</option>
                    {schools.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <FieldLabel htmlFor="class-description">Description</FieldLabel>
                <textarea
                  id="class-description"
                  rows={3}
                  value={form.description}
                  onChange={(e) => updateField('description', e.target.value)}
                  className={textareaClasses}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <Field
                  label="Capacity"
                  type="number"
                  value={form.capacity}
                  onChange={(e) => updateField('capacity', e.target.value)}
                />
                <Field
                  label="Price ($)"
                  type="number"
                  value={form.price}
                  onChange={(e) => updateField('price', e.target.value)}
                />
                <div>
                  <FieldLabel htmlFor="class-status">Status</FieldLabel>
                  <select
                    id="class-status"
                    value={form.status}
                    onChange={(e) => updateField('status', e.target.value)}
                    className={selectClasses}
                  >
                    {STATUS_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-5">
                <h3 className="mb-3 text-sm font-bold text-ink">Schedule</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Start date"
                    type="date"
                    value={form.start_date}
                    onChange={(e) => updateField('start_date', e.target.value)}
                  />
                  <Field
                    label="End date"
                    type="date"
                    value={form.end_date}
                    onChange={(e) => updateField('end_date', e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <FieldLabel htmlFor="class-weekday">Weekday</FieldLabel>
                  <select
                    id="class-weekday"
                    value={form.day_of_week}
                    onChange={(e) => updateField('day_of_week', e.target.value)}
                    className={selectClasses}
                  >
                    {DAYS_OF_WEEK.map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
                <Field
                  label="Start time"
                  type="time"
                  value={form.start_time}
                  onChange={(e) => updateField('start_time', e.target.value)}
                />
                <Field
                  label="End time"
                  type="time"
                  value={form.end_time}
                  onChange={(e) => updateField('end_time', e.target.value)}
                />
              </div>
            </AdminModalBody>

            <AdminModalFooter>
              <Button variant="secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={saving} disabled={uploadingImage}>
                {!saving && <Check className="h-4 w-4" />}
                {editingClass ? 'Save changes' : 'Create class'}
              </Button>
            </AdminModalFooter>
          </form>
        </AdminModal>
      )}
    </main>
  )
}

// --- SUB COMPONENTS ---

function ScheduleText({ item }: { item: AdminClass }) {
  return (
    <div className="space-y-0.5 text-sm">
      <p className="flex items-center gap-1.5 font-medium text-slate-700">
        <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
        {DAYS_OF_WEEK.find((d) => d.value === item.day_of_week)?.label}s
      </p>
      <p className="flex items-center gap-1.5 text-xs text-slate-500">
        <Clock className="h-3.5 w-3.5 text-slate-400" />
        {formatTime(item.start_time)} – {formatTime(item.end_time)}
      </p>
    </div>
  )
}

function StatusBadge({ status }: { status: ClassStatus }) {
  const { variant } = statusMeta(status)
  const label = STATUS_OPTIONS.find((o) => o.value === status)?.label ?? status
  return (
    <Badge variant={status === 'draft' ? 'neutral' : variant} dot>
      {label}
    </Badge>
  )
}
