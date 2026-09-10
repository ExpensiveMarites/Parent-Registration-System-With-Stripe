import { createFileRoute, Outlet, useMatch } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { ParentPortalLayout } from '@/components/layout/ParentPortalLayout'
import { ClassCard } from '@/components/classes/ClassCard'
import { getOpenClasses } from '@/lib/classes'
import { supabase } from '@/lib/supabase'
import { Link } from '@tanstack/react-router'
import {
  Search,
  Sparkles,
  ArrowRight,
} from 'lucide-react'

export const Route = createFileRoute('/classes')({
  component: ClassesPage,
})

function ClassesPage() {
  const [classes, setClasses] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const classDetailsMatch = useMatch({
    from: '/classes/$classId',
    shouldThrow: false,
  })

  useEffect(() => {
    async function loadClasses() {
      try {
        setLoading(true)
        setError('')
        const data = await getOpenClasses()
        setClasses(data ?? [])
      } catch (err) {
        setError('Unable to load classes right now.')
      } finally {
        setLoading(false)
      }
    }
    loadClasses()
  }, [])

  if (classDetailsMatch) {
    return <Outlet />
  }

  return (
    <ParentPortalLayout>
      <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-emerald-50/50 via-slate-50 to-white">
        <main className="mx-auto max-w-7xl px-6 py-10 lg:px-8">
          {/* --- HERO HEADER --- */}
          <header className="mb-12 animate-in fade-in slide-in-from-left duration-500">
            <div className="flex items-center gap-2 mb-2">
              <span className="h-px w-8 bg-emerald-600"></span>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-600">
                Course Catalog
              </p>
            </div>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="text-4xl font-black tracking-tight text-slate-900 sm:text-5xl">
                  Available{' '}
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 to-teal-500">
                    Classes
                  </span>
                </h1>
                <p className="mt-4 max-w-2xl text-base font-medium text-slate-500 leading-relaxed">
                  Browse our current after-school programs and secure a spot for
                  your children. All classes are taught by certified
                  instructors.
                </p>
              </div>
            </div>
          </header>

          {/* --- CONTENT SECTION --- */}
          <section>
            {loading ? (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                <SkeletonClassCard />
                <SkeletonCard />
                <SkeletonClassCard />
              </div>
            ) : error ? (
              <div className="rounded-[2rem] border border-red-100 bg-red-50/50 p-8 text-center backdrop-blur-sm">
                <p className="text-sm font-bold text-red-600 uppercase tracking-widest mb-2">
                  Error Encountered
                </p>
                <p className="text-red-800 font-medium">{error}</p>
                <button
                  onClick={() => window.location.reload()}
                  className="mt-6 text-xs font-black uppercase tracking-widest text-red-600 hover:underline"
                >
                  Try Refreshing
                </button>
              </div>
            ) : classes.length === 0 ? (
              <div className="rounded-[3rem] border-2 border-dashed border-emerald-100 bg-white/50 p-20 text-center backdrop-blur-sm">
                <div className="inline-flex h-20 w-20 items-center justify-center rounded-[2rem] bg-emerald-50 text-emerald-600 mb-6">
                  <Search className="h-10 w-10" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900">
                  No classes found
                </h2>
                <p className="mt-2 text-slate-500 max-w-xs mx-auto font-medium">
                  We aren't currently accepting new registrations. Check back
                  soon for new semester listings!
                </p>
              </div>
            ) : (
              <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3 animate-in fade-in zoom-in-95 duration-500">
                {classes.map((classItem) => (
                  <div
                    key={classItem.id}
                    className="transition-transform duration-300 hover:-translate-y-2"
                  >
                    <ClassCard classItem={classItem} />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* --- FOOTER CTA --- */}
          {!loading && classes.length > 0 && (
            <div className="mt-16 rounded-[2.5rem] bg-slate-900 p-8 md:p-12 text-center relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl -mr-32 -mt-32 transition-transform group-hover:scale-110" />
              <Sparkles className="mx-auto h-8 w-8 text-emerald-400 mb-4" />
              <h3 className="text-2xl font-bold text-white mb-2">
                Ready to register?
              </h3>
              <p className="text-slate-400 text-sm max-w-md mx-auto mb-8">
                Make sure you have added your children to your parent profile
                before proceeding to checkout.
              </p>
              <Link
                to="/children"
                className="inline-flex items-center gap-2 bg-emerald-600 text-white px-8 py-4 rounded-2xl font-black text-xs uppercase tracking-[0.2em] hover:bg-emerald-500 transition-all shadow-xl shadow-emerald-900/20"
              >
                Manage My Children <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </main>
      </div>
    </ParentPortalLayout>
  )
}

// --- LOADING SKELETON ---

function SkeletonClassCard() {
  return (
    <div className="h-[420px] rounded-[2.5rem] bg-white border border-slate-100 p-8 animate-pulse flex flex-col">
      <div className="h-6 w-3/4 bg-slate-100 rounded-lg mb-4" />
      <div className="h-4 w-1/2 bg-slate-50 rounded-lg mb-8" />
      <div className="space-y-3 mt-auto">
        <div className="h-12 w-full bg-slate-50 rounded-2xl" />
        <div className="h-12 w-full bg-slate-50 rounded-2xl" />
      </div>
    </div>
  )
}

function SkeletonCard() {
  return (
    <div className="h-[420px] rounded-[2.5rem] bg-white/50 border border-slate-100 animate-pulse" />
  )
}

/* -------------------------------------------------------------------------- */
/* EXPORTS (Utility moved here as requested)                                  */
/* -------------------------------------------------------------------------- */

export async function getClassAvailability(classId: string) {
  const { data, error } = await supabase.rpc('get_class_availability', {
    p_class_id: classId,
  })
  if (error) throw error
  return data?.[0] ?? null
}
