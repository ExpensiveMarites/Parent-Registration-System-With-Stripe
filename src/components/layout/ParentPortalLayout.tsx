import type { ReactNode } from 'react'
import { AppHeader } from '@/components/layout/AppHeader'

interface ParentPortalLayoutProps {
  children: ReactNode
}

export function ParentPortalLayout({ children }: ParentPortalLayoutProps) {
  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader />
      <div>{children}</div>
    </div>
  )
}
