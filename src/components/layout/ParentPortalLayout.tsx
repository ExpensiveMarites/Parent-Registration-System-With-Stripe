import type { ReactNode } from 'react'
import { ParentShell } from '@/components/layout/AppHeader'

interface ParentPortalLayoutProps {
  children: ReactNode
}

export function ParentPortalLayout({ children }: ParentPortalLayoutProps) {
  return <ParentShell>{children}</ParentShell>
}
