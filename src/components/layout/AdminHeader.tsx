import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowLeft,
  Ban,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  LayoutDashboard,
  TicketPercent,
} from 'lucide-react'
import { useAuth } from '@/lib/AuthProvider'
import { AppShell } from '@/components/layout/AppShell'
import type { NavItem } from '@/components/layout/AppShell'

const navigation: readonly NavItem[] = [
  { label: 'Overview', to: '/admin', icon: LayoutDashboard, exact: true },
  { label: 'Classes', to: '/admin/classes', icon: BookOpen },
  { label: 'Sessions', to: '/admin/sessions', icon: CalendarDays },
  { label: 'Registrations', to: '/admin/registrations', icon: ClipboardList },
  { label: 'Cancellations', to: '/admin/cancellations', icon: Ban },
  { label: 'Attendance', to: '/admin/attendance', icon: ClipboardCheck },
  { label: 'Discounts', to: '/admin/discounts', icon: TicketPercent },
]

const portalLink: NavItem = {
  label: 'Parent view',
  to: '/dashboard',
  icon: ArrowLeft,
}

/** Sidebar + top bar shell for the admin console. */
export function AdminShell({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth()
  const [loggingOut, setLoggingOut] = useState(false)

  async function handleLogout() {
    if (loggingOut) return
    try {
      setLoggingOut(true)
      // Don't navigate here — the /admin route guard redirects to /login
      // once isAuthenticated flips to false. Navigating too would race it.
      await signOut()
    } catch (error) {
      console.error('Logout failed:', error)
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <AppShell
      homeTo="/admin"
      subtitle="Admin Console"
      sectionLabel="Manage"
      navigation={navigation}
      userEmail={user?.email}
      userRole="Administrator"
      onLogout={handleLogout}
      loggingOut={loggingOut}
      secondaryLink={portalLink}
    >
      {children}
    </AppShell>
  )
}
