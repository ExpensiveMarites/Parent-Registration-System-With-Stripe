import { useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import {
  Plus,
  Pencil,
  Loader2,
  BookOpen,
  X,
  Calendar,
  DollarSign,
  Users,
  Check,
} from 'lucide-react'
import {
  createAdminClass,
  getAdminClasses,
  getAdminSchools,
  updateAdminClass,
  type AdminClass,
  type AdminSchool,
} from '@/lib/admin'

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
}

function AdminClassesPage() {
  const [classes, setClasses] = useState<AdminClass[]>([])
  const [schools, setSchools] = useState<AdminSchool[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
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
    })
    setModalOpen(true)
  }

  const updateField = (field: keyof ClassForm, value: any) =>
    setForm((f) => ({ ...f, [field]: value }))

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      setSaving(true)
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
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-emerald-50 via-slate-50 to-white">
      <main className="mx-auto max-w-7xl px-6 py-12 lg:px-8">
        {/* --- HEADER --- */}
        <header className="mb-12 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between animate-in fade-in duration-500">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="h-px w-8 bg-emerald-600"></span>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-600">
                Admin Control
              </p>
            </div>
            <h1 className="text-4xl font-black tracking-tight text-slate-900">
              Class Management
            </h1>
            <p className="mt-2 text-base font-medium text-slate-500">
              Create, edit, and monitor all after-school programs.
            </p>
          </div>

          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 bg-emerald-600 text-white px-6 py-3 rounded-2xl font-bold text-sm hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200 active:scale-95"
          >
            <Plus className="h-4 w-4" /> Create New Class
          </button>
        </header>

        {/* --- TABLE CONTAINER --- */}
        <div className="overflow-hidden rounded-[2.5rem] border border-emerald-100 bg-white shadow-xl shadow-emerald-500/5">
          {loading ? (
            <div className="flex min-h-[400px] items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
            </div>
          ) : classes.length === 0 ? (
            <div className="flex min-h-[400px] flex-col items-center justify-center text-center p-12">
              <div className="h-20 w-20 rounded-[2rem] bg-emerald-50 flex items-center justify-center text-emerald-600 mb-6">
                <BookOpen className="h-10 w-10" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900">
                No classes listed
              </h2>
              <p className="mt-2 text-slate-500 max-w-xs font-medium">
                Your catalog is empty. Start by adding your first educational
                program.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50/50 border-b border-slate-100">
                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                      Program Details
                    </th>
                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                      Location
                    </th>
                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                      Schedule
                    </th>
                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 text-center">
                      Status
                    </th>
                    <th className="px-8 py-5 text-right text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {classes.map((item) => (
                    <tr
                      key={item.id}
                      className="group hover:bg-emerald-50/30 transition-colors"
                    >
                      <td className="px-8 py-6">
                        <p className="font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                          {item.name}
                        </p>
                        <div className="flex items-center gap-3 mt-1">
                          <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            <Users className="w-3 h-3" /> {item.capacity} Seats
                          </span>
                          <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 uppercase tracking-wider">
                            <DollarSign className="w-3 h-3" />{' '}
                            {(item.price_cents / 100).toFixed(2)}
                          </span>
                        </div>
                      </td>
                      <td className="px-8 py-6">
                        <p className="text-sm font-bold text-slate-600 truncate max-w-[150px]">
                          {item.schools?.name}
                        </p>
                      </td>
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-2 text-slate-700 font-bold text-xs uppercase tracking-tight">
                          <Calendar className="w-3.5 h-3.5 text-slate-300" />
                          {
                            DAYS_OF_WEEK.find(
                              (d) => d.value === item.day_of_week,
                            )?.label
                          }
                        </div>
                        <p className="text-[10px] font-medium text-slate-400 mt-1">
                          {item.start_time.slice(0, 5)} -{' '}
                          {item.end_time.slice(0, 5)}
                        </p>
                      </td>
                      <td className="px-8 py-6 text-center">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="px-8 py-6 text-right">
                        <button
                          onClick={() => openEditModal(item)}
                          className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-400 hover:text-emerald-600 hover:border-emerald-200 hover:shadow-sm transition-all"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* --- MODAL --- */}
        {modalOpen && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-300">
            <div
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
              onClick={() => setModalOpen(false)}
            />
            <div className="relative w-full max-w-2xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
              <header className="px-10 py-8 border-b border-slate-50 flex items-center justify-between bg-white sticky top-0">
                <div>
                  <h2 className="text-2xl font-black tracking-tight text-slate-900">
                    {editingClass ? 'Update Class' : 'New Program'}
                  </h2>
                  <p className="text-sm font-medium text-slate-400 mt-1">
                    Configure class details and schedule.
                  </p>
                </div>
                <button
                  onClick={() => setModalOpen(false)}
                  className="h-10 w-10 flex items-center justify-center rounded-2xl bg-slate-50 text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all"
                >
                  <X className="h-5 h-5" />
                </button>
              </header>

              <form
                onSubmit={handleSubmit}
                className="p-10 space-y-6 max-h-[70vh] overflow-y-auto"
              >
                <div className="grid gap-6 sm:grid-cols-2">
                  <InputGroup
                    label="Class Name"
                    value={form.name}
                    onChange={(v) => updateField('name', v)}
                    placeholder="e.g. Science Club"
                  />
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">
                      School Location
                    </label>
                    <select
                      value={form.school_id}
                      onChange={(e) => updateField('school_id', e.target.value)}
                      className="w-full border border-slate-100 bg-slate-50/50 px-5 py-4 rounded-2xl text-sm focus:ring-4 focus:ring-emerald-500/5 focus:border-emerald-500 outline-none transition-all appearance-none"
                    >
                      <option value="">Select a school...</option>
                      {schools.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <InputGroup
                  label="Description"
                  value={form.description}
                  onChange={(v) => updateField('description', v)}
                  area
                />

                <div className="grid gap-6 sm:grid-cols-3">
                  <InputGroup
                    label="Capacity"
                    type="number"
                    value={form.capacity}
                    onChange={(v) => updateField('capacity', v)}
                  />
                  <InputGroup
                    label="Price ($)"
                    type="number"
                    value={form.price}
                    onChange={(v) => updateField('price', v)}
                  />
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">
                      Status
                    </label>
                    <select
                      value={form.status}
                      onChange={(e) => updateField('status', e.target.value)}
                      className="w-full border border-slate-100 bg-slate-50/50 px-5 py-4 rounded-2xl text-sm focus:ring-4 focus:ring-emerald-500/5 focus:border-emerald-500 outline-none appearance-none font-bold text-emerald-600 uppercase tracking-widest text-[10px]"
                    >
                      {STATUS_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-6 sm:grid-cols-2 pt-4 border-t border-slate-50">
                  <InputGroup
                    label="Start Date"
                    type="date"
                    value={form.start_date}
                    onChange={(v) => updateField('start_date', v)}
                  />
                  <InputGroup
                    label="End Date"
                    type="date"
                    value={form.end_date}
                    onChange={(v) => updateField('end_date', v)}
                  />
                </div>

                <div className="grid gap-6 sm:grid-cols-3">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">
                      Weekday
                    </label>
                    <select
                      value={form.day_of_week}
                      onChange={(e) =>
                        updateField('day_of_week', e.target.value)
                      }
                      className="w-full border border-slate-100 bg-slate-50/50 px-5 py-4 rounded-2xl text-sm focus:ring-4 focus:ring-emerald-500/5 focus:border-emerald-500 outline-none appearance-none"
                    >
                      {DAYS_OF_WEEK.map((d) => (
                        <option key={d.value} value={d.value}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <InputGroup
                    label="Start Time"
                    type="time"
                    value={form.start_time}
                    onChange={(v) => updateField('start_time', v)}
                  />
                  <InputGroup
                    label="End Time"
                    type="time"
                    value={form.end_time}
                    onChange={(v) => updateField('end_time', v)}
                  />
                </div>

                <div className="pt-8 flex items-center justify-end gap-4 sticky bottom-0 bg-white pb-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400 hover:text-slate-600 transition-colors px-6"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="bg-emerald-600 text-white px-10 py-4 rounded-[1.5rem] font-bold text-sm shadow-xl shadow-emerald-100 hover:bg-emerald-700 transition-all flex items-center gap-2"
                  >
                    {saving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                    {editingClass ? 'Update Program' : 'Publish Class'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

// --- SUB COMPONENTS ---

const StatusBadge = ({ status }: { status: string }) => {
  const styles: any = {
    draft: 'bg-slate-50 text-slate-500 border-slate-200',
    open: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    closed: 'bg-amber-50 text-amber-700 border-amber-100',
    cancelled: 'bg-red-50 text-red-700 border-red-100',
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[10px] font-black uppercase tracking-widest ${styles[status]}`}
    >
      <span className="h-1 w-1 rounded-full bg-current" />
      {status}
    </span>
  )
}

const InputGroup = ({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  disabled,
  area,
  small,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  placeholder?: string
  disabled?: boolean
  area?: boolean
  small?: boolean
}) => (
  <div className="space-y-2">
    <label className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400 ml-1">
      {label}
    </label>
    {area ? (
      <textarea
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        className="block w-full border border-slate-100 bg-slate-50/50 px-5 py-4 rounded-2xl text-sm focus:ring-4 focus:ring-emerald-500/5 focus:border-emerald-500 outline-none transition-all resize-none placeholder:text-slate-300"
      />
    ) : (
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        className={`block w-full border border-slate-100 bg-slate-50/50 rounded-2xl text-sm focus:ring-4 focus:ring-emerald-500/5 focus:border-emerald-500 outline-none transition-all placeholder:text-slate-300 ${
          small ? 'px-4 py-2.5' : 'px-5 py-4'
        }`}
      />
    )}
  </div>
)

