import { createFileRoute, Outlet, useMatch } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { RotateCw, Search, SearchX, Sparkles, Users, X } from 'lucide-react'
import { ParentPortalLayout } from '@/components/layout/ParentPortalLayout'
import { ClassCard, schoolName } from '@/components/classes/ClassCard'
import type { ClassCardItem } from '@/components/classes/ClassCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button, ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Skeleton'
import { getOpenClasses } from '@/lib/classes'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/cn'

export const Route = createFileRoute('/classes')({
  head: () => ({ meta: [{ title: 'Classes · AfterSchool' }] }),
  component: ClassesPage,
})

const ALL = 'all'

function ClassesPage() {
  const [classes, setClasses] = useState<ClassCardItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [school, setSchool] = useState(ALL)
  const [reloadKey, setReloadKey] = useState(0)
  const [availability, setAvailability] = useState<Record<string, number>>({})

  const classDetailsMatch = useMatch({
    from: '/classes/$classId',
    shouldThrow: false,
  })

  useEffect(() => {
    let active = true
    async function loadClasses() {
      try {
        setLoading(true)
        setError('')
        const data = await getOpenClasses()
        if (active) setClasses(data)
        loadAvailability(data.map((c: ClassCardItem) => c.id))
      } catch {
        if (active) setError('Unable to load classes right now.')
      } finally {
        if (active) setLoading(false)
      }
    }
    // Seats left per class; cards fall back to "class size" if this fails.
    async function loadAvailability(ids: string[]) {
      const entries = await Promise.all(
        ids.map(async (id) => {
          try {
            const row = await getClassAvailability(id)
            return row ? ([id, Number(row.available_count)] as const) : null
          } catch {
            return null
          }
        }),
      )
      if (!active) return
      setAvailability(
        Object.fromEntries(
          entries.filter((e): e is readonly [string, number] => e !== null),
        ),
      )
    }
    loadClasses()
    return () => {
      active = false
    }
  }, [reloadKey])

  const schools = useMemo(
    () =>
      [...new Set(classes.map(schoolName).filter(Boolean) as string[])].sort(),
    [classes],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return classes.filter((c) => {
      if (school !== ALL && schoolName(c) !== school) return false
      if (!q) return true
      return [c.name, c.description, schoolName(c)]
        .filter(Boolean)
        .some((s) => s!.toLowerCase().includes(q))
    })
  }, [classes, query, school])

  if (classDetailsMatch) {
    return <Outlet />
  }

  const hasFilters = query.trim() !== '' || school !== ALL

  return (
    <ParentPortalLayout>
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Class catalog"
          title="Find the right class"
          description="Browse this term's after-school programs and save a spot for your children."
        />

        {/* Toolbar */}
        {!error && (
          <div className="mb-8 flex animate-in flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by class, school or topic"
                aria-label="Search classes"
                className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-[15px] shadow-soft placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15"
              />
            </div>
            {schools.length > 1 && (
              <div
                className="flex gap-2 overflow-x-auto pb-1 lg:pb-0"
                role="group"
                aria-label="Filter by school"
              >
                {[ALL, ...schools].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSchool(s)}
                    aria-pressed={school === s}
                    className={cn(
                      'h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors',
                      school === s
                        ? 'bg-ink text-white'
                        : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300',
                    )}
                  >
                    {s === ALL ? 'All schools' : s}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="overflow-hidden rounded-card border border-slate-200/70 bg-white"
              >
                <Skeleton className="h-24 rounded-none" />
                <div className="space-y-3 p-6">
                  <Skeleton className="h-5 w-2/3" />
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-4/5" />
                  <Skeleton className="mt-6 h-10 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <EmptyState
            icon={<RotateCw />}
            title="Something went wrong"
            description={error}
            action={
              <Button
                variant="secondary"
                onClick={() => setReloadKey((k) => k + 1)}
              >
                <RotateCw className="h-4 w-4" /> Try again
              </Button>
            }
          />
        ) : classes.length === 0 ? (
          <EmptyState
            icon={<Sparkles />}
            title="No classes open right now"
            description="Registration for next term hasn't opened yet. Check back soon!"
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<SearchX />}
            title="No matching classes"
            description="Try a different search or school."
            action={
              hasFilters && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setQuery('')
                    setSchool(ALL)
                  }}
                >
                  <X className="h-4 w-4" /> Clear filters
                </Button>
              )
            }
          />
        ) : (
          <>
            <p className="mb-4 text-sm text-slate-500" aria-live="polite">
              Showing {filtered.length} of {classes.length} class
              {classes.length === 1 ? '' : 'es'}
            </p>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((classItem, i) => (
                <div
                  key={classItem.id}
                  className="animate-in"
                  style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}
                >
                  <ClassCard
                    classItem={classItem}
                    availableCount={availability[classItem.id]}
                  />
                </div>
              ))}
            </div>
          </>
        )}

        {!loading && classes.length > 0 && (
          <section className="mt-16 flex flex-col items-start gap-6 rounded-2xl bg-ink p-8 text-white sm:flex-row sm:items-center sm:justify-between md:p-10">
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10">
                <Users className="h-6 w-6 text-brand-300" />
              </span>
              <div>
                <h3 className="text-xl font-bold">Ready to register?</h3>
                <p className="mt-1 text-sm text-slate-400">
                  Make sure each child has a profile before you check out.
                </p>
              </div>
            </div>
            <ButtonLink to="/children" className="shadow-none">
              Manage my children
            </ButtonLink>
          </section>
        )}
      </main>
    </ParentPortalLayout>
  )
}

/* Kept for existing imports. */
export async function getClassAvailability(classId: string) {
  const { data, error } = await supabase.rpc('get_class_availability', {
    p_class_id: classId,
  })
  if (error) throw error
  return data?.[0] ?? null
}
