import { useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { BookOpen, LayoutDashboard, Users } from 'lucide-react'
import { useAuth } from '@/lib/AuthProvider'
import { AppShell } from '@/components/layout/AppShell'
import type { NavItem } from '@/components/layout/AppShell'

const navigation: readonly NavItem[] = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Classes', to: '/classes', icon: BookOpen },
  { label: 'My Children', to: '/children', icon: Users },
]

/** Sidebar + top bar shell for the parent portal. */
export function ParentShell({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [loggingOut, setLoggingOut] = useState(false)

  async function handleLogout() {
    if (loggingOut) return
    try {
      setLoggingOut(true)
      await signOut()
      await navigate({ to: '/login' })
    } catch (error) {
      console.error('Logout failed:', error)
      setLoggingOut(false)
    }
  }

  return (
    <AppShell
      homeTo="/dashboard"
      navigation={navigation}
      userEmail={user?.email}
      userRole="Parent"
      onLogout={handleLogout}
      loggingOut={loggingOut}
    >
      {children}
    </AppShell>
  )
}
