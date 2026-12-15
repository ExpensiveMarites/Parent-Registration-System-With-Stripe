import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { CalendarCheck, CreditCard, ShieldCheck } from 'lucide-react'
import { GoldCurves } from '@/components/ui/GoldCurves'
import { Logo } from '@/components/ui/Logo'

const highlights = [
  {
    icon: CalendarCheck,
    title: 'Every class in one place',
    text: 'Browse programs at your school and see live seat availability.',
  },
  {
    icon: CreditCard,
    title: 'Pay securely in seconds',
    text: 'Checkout is handled by Stripe. We never see your card details.',
  },
  {
    icon: ShieldCheck,
    title: 'Your family, protected',
    text: "Your children's profiles are private to your account.",
  },
]

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string
  subtitle: string
  children: ReactNode
  footer: ReactNode
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col">
        <GoldCurves fadeLeft />

        <Link to="/" className="relative">
          <Logo inverted />
        </Link>

        {/* Product preview */}
        <div aria-hidden className="relative mx-auto mt-12 w-full max-w-md">
          <div className="rounded-card bg-white p-4 text-ink shadow-lift">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 flex-col items-center justify-center rounded-lg bg-brand-500 text-white">
                <span className="text-[9px] font-bold uppercase">Next</span>
                <span className="font-display text-lg font-extrabold leading-none">
                  Tue
                </span>
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">
                  Junior Robotics Lab
                </p>
                <p className="text-xs text-slate-500">
                  Mia · 3:15 PM – 4:30 PM
                </p>
              </div>
              <span className="rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700">
                Confirmed
              </span>
            </div>
          </div>
        </div>

        <div className="relative mt-auto max-w-md pt-12">
          <h2 className="text-3xl font-extrabold leading-tight xl:text-4xl">
            After-school sign-ups,{' '}
            <span className="text-accent-400">without the paperwork.</span>
          </h2>
          <ul className="mt-8 space-y-5">
            {highlights.map(({ icon: Icon, title: heading, text }) => (
              <li key={heading} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
                  <Icon className="h-5 w-5 text-white" />
                </span>
                <div>
                  <p className="font-semibold">{heading}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-brand-100">
                    {text}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative mt-12 text-xs text-brand-100/70">
          © {new Date().getFullYear()} AfterSchool Parent Portal
        </p>
      </aside>

      {/* Form panel */}
      <main className="flex items-center justify-center bg-canvas px-5 py-12 sm:px-10">
        <div className="w-full max-w-[440px] animate-in rounded-card border border-slate-200/70 bg-white p-6 shadow-soft sm:p-10">
          <Link to="/" className="mb-10 inline-block lg:hidden">
            <Logo />
          </Link>
          <h1 className="text-2xl font-bold text-ink sm:text-3xl">{title}</h1>
          <p className="mt-2 text-slate-500">{subtitle}</p>

          <div className="mt-8">{children}</div>

          <div className="mt-8 border-t border-slate-200 pt-6 text-center text-sm text-slate-500">
            {footer}
          </div>
        </div>
      </main>
    </div>
  )
}
