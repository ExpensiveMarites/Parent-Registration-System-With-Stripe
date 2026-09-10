import { createFileRoute } from '@tanstack/react-router'

import { ClassDetailsPage } from '@/components/class-details/ClassDetailsPage'

export const Route = createFileRoute('/classes/$classId')({
  component: ClassDetailsPage,
})
