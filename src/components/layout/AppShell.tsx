import { useEffect, useState } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import { Bell, LogOut, Menu, X } from 'lucide-react'
import { Logo } from '@/components/ui/Logo'
import { cn } from '@/lib/cn'

export type NavItem = {
  label: string
  to: string
  icon: ComponentType<{ className?: string }>
  /** Only match this exact path (e.g. a section's index route). */
  exact?: boolean
}

type AppShellProps = {
  homeTo: string
  subtitle?: string
  /** Heading shown above the nav list in the sidebar. */
  sectionLabel?: string
  navigation: readonly NavItem[]
  userEmail?: string | null
  userRole?: string
  onLogout: () => Promise<void> | void
  loggingOut?: boolean
  /** Extra link shown under the main nav (e.g. back to portal). */
  secondaryLink?: NavItem
  children: ReactNode
}

function initials(email?: string | null) {
  if (!email) return '?'
  const name = email.split('@')[0]
  const parts = name.split(/[._-]+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?'
}

/**
 * Admin-template style layout: fixed left sidebar on desktop, slide-in
 * drawer on mobile, and a slim top bar with the current user.
 */
export function AppShell({
  homeTo,
  subtitle,
  sectionLabel = 'Main menu',
  navigation,
  userEmail,
  userRole = 'Parent',
  onLogout,
  loggingOut = false,
  secondaryLink,
  children,
}: AppShellProps) {
  const { pathname } = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const isActive = (item: NavItem) =>
    pathname === item.to || (!item.exact && pathname.startsWith(`${item.to}/`))
  const current = [...navigation, ...(secondaryLink ? [secondaryLink] : [])]
    .filter(isActive)
    .sort((a, b) => b.to.length - a.to.length)
    .at(0)

  useEffect(() => setDrawerOpen(false), [pathname])
  useEffect(() => {
    if (!drawerOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false)
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [drawerOpen])

  const navList = (
    <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-5">
      <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
        {sectionLabel}
      </p>
      <ul className="space-y-1">
        {navigation.map((item) => (
          <SidebarLink key={item.to} item={item} active={isActive(item)} />
        ))}
      </ul>
      {secondaryLink && (
        <>
          <p className="mb-2 mt-8 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            Switch
          </p>
          <ul>
            <SidebarLink
              item={secondaryLink}
              active={isActive(secondaryLink)}
            />
          </ul>
        </>
      )}
    </nav>
  )

  const sidebarFooter = (
    <div className="border-t border-slate-100 p-3">
      <button
        type="button"
        onClick={() => onLogout()}
        disabled={loggingOut}
        className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
      >
        <LogOut className="h-[18px] w-[18px]" />
        {loggingOut ? 'Signing out…' : 'Sign out'}
      </button>
    </div>
  )

  return (
    <div className="min-h-screen bg-canvas">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200/80 bg-white lg:flex">
        <Link
          to={homeTo}
          className="flex h-16 items-center border-b border-slate-100 px-5"
        >
          <Logo subtitle={subtitle} />
        </Link>
        {navList}
        {sidebarFooter}
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside
            id="mobile-nav"
            className="drawer-in absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col bg-white shadow-lift"
          >
            <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
              <Logo subtitle={subtitle} />
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setDrawerOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {navList}
            {sidebarFooter}
          </aside>
        </div>
      )}

      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button
            type="button"
            aria-label="Open menu"
            aria-expanded={drawerOpen}
            aria-controls="mobile-nav"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 lg:hidden"
            onClick={() => setDrawerOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-slate-400">
              <Link to={homeTo} className="hover:text-brand-600">
                {subtitle ?? 'Parent Portal'}
              </Link>
              {current && current.to !== homeTo && (
                <>
                  <span className="mx-1.5">/</span>
                  <span className="font-medium text-slate-700">
                    {current.label}
                  </span>
                </>
              )}
            </p>
          </div>

          <span
            className="relative hidden h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-500 sm:flex"
            title="Notifications coming soon"
          >
            <Bell className="h-[18px] w-[18px]" />
          </span>

          <div className="flex items-center gap-3 border-l border-slate-200 pl-4">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white"
              aria-hidden
            >
              {initials(userEmail)}
            </span>
            <div className="hidden min-w-0 leading-tight md:block">
              <p className="max-w-[180px] truncate text-sm font-semibold text-ink">
                {userEmail}
              </p>
              <p className="text-xs text-slate-400">{userRole}</p>
            </div>
          </div>
        </header>

        <div className="flex-1">{children}</div>

        <footer className="border-t border-slate-200/70 px-4 py-5 text-center text-xs text-slate-400 sm:px-6 lg:px-8 lg:text-left">
          © {new Date().getFullYear()} AfterSchool · Payments secured by Stripe
        </footer>
      </div>
    </div>
  )
}

function SidebarLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <li>
      <Link
        to={item.to}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
          active
            ? 'bg-brand-600 text-white shadow-brand'
            : 'text-slate-600 hover:bg-brand-50 hover:text-brand-700',
        )}
      >
        <item.icon
          className={cn(
            'h-[18px] w-[18px]',
            active ? 'text-white' : 'text-slate-400',
          )}
        />
        {item.label}
      </Link>
    </li>
  )
}
