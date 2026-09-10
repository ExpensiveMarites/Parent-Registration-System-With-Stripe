import { useState } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import { supabase } from '@/lib/supabase'
import logo from '@/image/logo.png'
import {
  Menu,
  X,
  LayoutDashboard,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Ban,
  ChevronRight,
  LogOut,
  ArrowLeft,
} from 'lucide-react'

const navigation = [
  { label: 'Dashboard', to: '/admin', icon: LayoutDashboard },
  { label: 'Classes', to: '/admin/classes', icon: BookOpen },
  { label: 'Sessions', to: '/admin/sessions', icon: CalendarDays },
  { label: 'Registrations', to: '/admin/registrations', icon: ClipboardList },
  { label: 'Cancellations', to: '/admin/cancellations', icon: Ban },
] as const

export function AdminHeader() {
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)

  const [loggingOut, setLoggingOut] = useState(false)

  async function handleLogout() {
    if (loggingOut) return

    try {
      setLoggingOut(true)
      const { error } = await supabase.auth.signOut()

      if (error) {
        console.error('Logout failed:', error)
        return
      }

      setMobileOpen(false)
      // Don't navigate here — the /admin route guard redirects to /login
      // automatically once isAuthenticated flips to false. Navigating here
      // too races with that guard and can trigger a render loop.
    } catch (error) {
      console.error('Logout failed:', error)
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/80 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6 lg:px-8">
        {/* LOGO */}
        <Link
          to="/admin"
          className="flex items-center gap-3 group"
          onClick={() => setMobileOpen(false)}
        >
          <img
            src={logo}
            alt="AfterSchool Logo"
            className="h-16 w-16 object-contain transition-transform group-hover:scale-105"
          />

          <div className="flex flex-col justify-center">
            <span className="text-xl font-black tracking-tighter text-slate-900 leading-none">
              AfterSchool
            </span>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-600 mt-1">
              Parent Portal
            </span>
          </div>
        </Link>

        {/* DESKTOP NAVIGATION */}
        <nav className="hidden items-center gap-2 lg:flex">
          {navigation.map((item) => {
            const isActive =
              location.pathname === item.to ||
              (item.to !== '/admin' &&
                location.pathname.startsWith(`${item.to}/`))
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <item.icon
                  className={`h-4 w-4 ${isActive ? 'text-emerald-600' : 'text-slate-400'}`}
                />
                {item.label}
              </Link>
            )
          })}
        </nav>

        {/* RIGHT SIDE */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="hidden items-center gap-2 rounded-xl border border-red-100 bg-white px-4 py-2 text-xs font-bold uppercase tracking-widest text-red-500 transition-all hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50 sm:flex"
          >
            <LogOut className="h-4 w-4" />
            {loggingOut ? 'Logging out...' : 'Logout'}
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 text-slate-600 transition-colors hover:bg-emerald-50 hover:text-emerald-600 lg:hidden"
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? (
              <X className="h-6 w-6" />
            ) : (
              <Menu className="h-6 w-6" />
            )}
          </button>
        </div>
      </div>

      {/* MOBILE NAVIGATION */}
      {mobileOpen && (
        <nav className="animate-in slide-in-from-top-4 border-t border-slate-100 bg-white px-6 py-8 lg:hidden">
          <div className="space-y-2">
            {navigation.map((item) => {
              const isActive =
                location.pathname === item.to ||
                (item.to !== '/admin' &&
                  location.pathname.startsWith(`${item.to}/`))
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-between rounded-2xl px-5 py-4 text-base font-bold transition-all ${
                    isActive
                      ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-100'
                      : 'bg-slate-50 text-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <item.icon className="h-5 w-5" />
                    {item.label}
                  </div>
                  <ChevronRight
                    className={`h-4 w-4 ${isActive ? 'text-white' : 'text-slate-300'}`}
                  />
                </Link>
              )
            })}

            <Link
              to="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-3 rounded-2xl px-5 py-4 text-base font-bold text-slate-600 bg-slate-50"
            >
              <ArrowLeft className="h-5 w-5" />
              Parent Portal
            </Link>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-100">
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="mt-3 flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold uppercase tracking-widest text-red-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <LogOut className="h-5 w-5" />
              {loggingOut ? 'Logging out...' : 'Logout'}
            </button>
          </div>
        </nav>
      )}
    </header>
  )
}
