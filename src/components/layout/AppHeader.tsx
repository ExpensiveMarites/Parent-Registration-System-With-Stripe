import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from '@tanstack/react-router'
import { useAuth } from '@/lib/AuthProvider'
import {
  Menu,
  X,
  ChevronRight,
  LayoutDashboard,
  BookOpen,
  Users,
  LogOut,
} from 'lucide-react'

const navigation = [
  {
    label: 'Dashboard',
    to: '/dashboard',
    icon: LayoutDashboard,
  },
  {
    label: 'Classes',
    to: '/classes',
    icon: BookOpen,
  },
  {
    label: 'My Children',
    to: '/children',
    icon: Users,
  },
] as const

export function AppHeader() {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  async function handleLogout() {
    if (!mountedRef.current) {
      return
    }

    setMobileOpen(false)

    try {
      await signOut()
      await navigate({ to: '/login' })
    } catch (error) {
      console.error('Logout failed:', error)
    }
  }

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-white/80 backdrop-blur-md shadow-sm border-b border-emerald-100'
          : 'bg-white border-b border-slate-100'
      }`}
    >
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6 lg:px-8">
        {/* LOGO SECTION */}
        <Link
          to="/dashboard"
          className="flex items-center  group"
          onClick={() => setMobileOpen(false)}
        >
          <img
            src="src/image/logo.png"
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
        <nav className="hidden items-center gap-2 md:flex">
          {navigation.map((item) => {
            const isActive =
              location.pathname === item.to ||
              location.pathname.startsWith(`${item.to}/`)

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

        {/* RIGHT SIDE ACTIONS */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleLogout}
              className="hidden items-center gap-2 rounded-xl border border-red-100 bg-white px-4 py-2 text-xs font-bold uppercase tracking-widest text-red-500 transition-all hover:border-red-200 hover:bg-red-50 hover:text-red-600 sm:flex"
            >
              <LogOut className="h-4 w-4" />
              Logout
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

          {/* MOBILE MENU BUTTON */}
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 text-slate-600 hover:bg-emerald-50 hover:text-emerald-600 md:hidden transition-colors"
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
        <nav className="animate-in slide-in-from-top-4 duration-300 border-t border-emerald-50 bg-white px-6 py-6 md:hidden">
          <div className="space-y-2">
            {navigation.map((item) => {
              const isActive =
                location.pathname === item.to ||
                location.pathname.startsWith(`${item.to}/`)

              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-between rounded-2xl px-4 py-4 text-base font-bold transition-all ${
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
          </div>

          <div className="mt-8 pt-6 border-t border-slate-100">
            <button
              type="button"
              onClick={handleLogout}
              className="mt-3 flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold uppercase tracking-widest text-red-500"
            >
              <LogOut className="h-5 w-5" />
              Logout
            </button>
          </div>
        </nav>
      )}
    </header>
  )
}
