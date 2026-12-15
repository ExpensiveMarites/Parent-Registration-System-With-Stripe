import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Clock3,
  Lightbulb,
  Sparkles,
  Users,
} from 'lucide-react'
import type { Child } from '@/lib/types'
import { getOpenClasses } from '@/lib/classes'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { ClassImage } from '@/components/classes/ClassImage'
import { cn } from '@/lib/cn'
import { GoldCurves } from '@/components/ui/GoldCurves'
import { formatCurrency, formatDayOfWeek, formatTime } from '@/lib/format'

const TONES = {
  blue: 'bg-brand-700',
  green: 'bg-brand-500',
  amber: 'bg-accent-500',
  pink: 'bg-brand-900',
} as const

function activeOf(child: Child) {
  return child.registrations.filter((r) => r.status !== 'cancelled')
}

export function familyStats(children: Child[]) {
  const active = children.flatMap(activeOf)
  return {
    children: children.length,
    enrolled: active.filter((r) => r.status === 'confirmed').length,
    pending: active.filter((r) => r.status === 'pending').length,
    requests: active.filter((r) =>
      (r.cancellation_requests ?? []).some((c) => c.status === 'pending'),
    ).length,
  }
}

function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  label: string
  value: number
  hint: string
  icon: typeof Users
  tone: keyof typeof TONES
}) {
  return (
    <Card className="flex items-center gap-4 p-4">
      <span
        className={cn(
          'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-soft',
          TONES[tone],
        )}
      >
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="font-display text-2xl font-extrabold leading-none text-ink">
          {value}
        </p>
        <p className="mt-1 text-sm font-medium leading-tight text-slate-600 sm:truncate">
          {label}
        </p>
        <p className="hidden truncate text-xs text-slate-400 sm:block">
          {hint}
        </p>
      </div>
    </Card>
  )
}

export function FamilyStats({ children }: { children: Child[] }) {
  const s = familyStats(children)
  return (
    <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
      <StatTile
        label="Children"
        value={s.children}
        hint="Profiles on your account"
        icon={Users}
        tone="blue"
      />
      <StatTile
        label="Enrolled classes"
        value={s.enrolled}
        hint="Paid and confirmed"
        icon={BookOpen}
        tone="green"
      />
      <StatTile
        label="Awaiting payment"
        value={s.pending}
        hint={s.pending ? 'Finish checkout' : 'All paid up'}
        icon={Clock3}
        tone="amber"
      />
      <StatTile
        label="Cancel requests"
        value={s.requests}
        hint={s.requests ? 'Being reviewed' : 'None open'}
        icon={CalendarClock}
        tone="pink"
      />
    </div>
  )
}

interface SuggestedClass {
  id: string
  name: string
  image_url?: string | null
  price_cents: number
  currency?: string | null
  day_of_week: number
  start_time: string
  schools?: { name?: string } | null
}

export function SuggestedClasses({ children }: { children: Child[] }) {
  const [classes, setClasses] = useState<SuggestedClass[] | null>(null)

  useEffect(() => {
    let cancelled = false
    getOpenClasses()
      .then((rows) => {
        if (!cancelled) setClasses((rows as SuggestedClass[]).slice(0, 50))
      })
      .catch(() => {
        if (!cancelled) setClasses([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Prefer classes nobody in the family is in yet.
  const taken = new Set(children.flatMap(activeOf).map((r) => r.class_id))
  const list = (classes ?? [])
    .slice()
    .sort((a, b) => Number(taken.has(a.id)) - Number(taken.has(b.id)))
    .slice(0, 3)

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-base font-bold text-ink">
          <Sparkles className="h-4 w-4 text-amber-500" />
          Suggested classes
        </h2>
        <Link
          to="/classes"
          className="text-sm font-semibold text-brand-600 hover:text-brand-700"
        >
          See all
        </Link>
      </div>

      {classes === null ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">
          No open classes right now. Check back soon.
        </p>
      ) : (
        <ul className="space-y-3">
          {list.map((c) => (
            <li key={c.id}>
              <Link
                to="/classes/$classId"
                params={{ classId: c.id }}
                className="group flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-slate-50"
              >
                <ClassImage
                  name={c.name}
                  imageUrl={c.image_url}
                  className="h-14 w-16 shrink-0 rounded-lg"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink group-hover:text-brand-700">
                    {c.name}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {formatDayOfWeek(c.day_of_week)}s ·{' '}
                    {formatTime(c.start_time)}
                  </p>
                  <p className="text-xs font-semibold text-brand-600">
                    {formatCurrency(c.price_cents, c.currency ?? 'usd')}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export function FamilyTips() {
  const tips = [
    'Add each child once, then register them for as many classes as you like.',
    'A spot is held for 30 minutes while you complete payment.',
    'Need to drop a class? Use "Request cancellation" on the class row.',
  ]
  return (
    <Card className="overflow-hidden">
      <div className="relative p-5 text-white">
        <GoldCurves variant="corner" />
        <Lightbulb className="relative h-6 w-6 text-accent-300" />
        <h2 className="relative mt-2 font-display text-lg font-semibold">
          Good to know
        </h2>
      </div>
      <ul className="space-y-3 p-5">
        {tips.map((tip, i) => (
          <li key={tip} className="flex gap-3 text-sm text-slate-600">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">
              {i + 1}
            </span>
            {tip}
          </li>
        ))}
      </ul>
    </Card>
  )
}
