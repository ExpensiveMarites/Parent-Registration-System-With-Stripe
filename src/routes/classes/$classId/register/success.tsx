import { createFileRoute } from '@tanstack/react-router'
import {
  ArrowRight,
  CalendarCheck,
  Check,
  LayoutDashboard,
  Loader2,
  Mail,
} from 'lucide-react'
import { useEffect, useState } from 'react'

import { ParentPortalLayout } from '@/components/layout/ParentPortalLayout'
import { Alert } from '@/components/ui/Alert'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { getMyRegistrationByCheckoutSession } from '@/lib/classes'
import { ClassCalendarActions } from '@/components/calendar/ClassCalendarActions'

export const Route = createFileRoute('/classes/$classId/register/success')({
  validateSearch: (search) => ({
    session_id: typeof search.session_id === 'string' ? search.session_id : '',
  }),
  component: RegistrationSuccessPage,
})

function RegistrationSuccessPage() {
  const { classId } = Route.useParams()

  const search = Route.useSearch()

  const [loading, setLoading] = useState(true)
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')
  const [childIds, setChildIds] = useState<string[]>([])

  useEffect(() => {
    let isMounted = true

    async function verifyRegistration() {
      if (!search.session_id) {
        setError('Payment session was not found.')
        setLoading(false)
        return
      }

      try {
        const order = await getMyRegistrationByCheckoutSession(
          search.session_id,
        )

        if (!isMounted) return

        if (!order) {
          setError(
            'We could not confirm your registration yet. Please check your dashboard shortly.',
          )
          setLoading(false)
          return
        }

        const registrations = order.registrations

        setChildIds([
          ...new Set(
            registrations.map((registration) => registration.child_id),
          ),
        ])

        const allConfirmed =
          registrations.length > 0 &&
          registrations.every(
            (registration) => registration.status === 'confirmed',
          )

        if (allConfirmed) {
          setConfirmed(true)
          setLoading(false)
          return true
        } else if (order.status === 'paid' || order.status === 'confirmed') {
          setConfirmed(true)
          setLoading(false)
          return true
        } else {
          setError(
            'Your payment was received, but your registration is still being confirmed. Please check your dashboard shortly.',
          )
          setLoading(false)
          return false
        }
      } catch (err) {
        console.error('Failed to verify registration:', err)

        if (isMounted) {
          setError(
            'We could not verify your registration right now. Please check your dashboard shortly.',
          )
          setLoading(false)
        }
        return false
      }
    }

    async function pollRegistration() {
      setLoading(true)
      setError('')

      const maxAttempts = 5
      let attempts = 0

      while (attempts < maxAttempts) {
        attempts++
        const success = await verifyRegistration()

        if (success) break

        if (attempts < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 2000))
        } else {
          setLoading(false)
        }
      }
    }

    pollRegistration()

    return () => {
      isMounted = false
    }
  }, [search.session_id])

  return (
    <ParentPortalLayout>
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-xl items-center px-4 py-10 sm:px-6">
        <Card className="w-full animate-in p-6 text-center sm:p-10">
          {loading ? (
            <div aria-live="polite">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-brand-50 ring-8 ring-brand-50/50">
                <Loader2 className="h-9 w-9 animate-spin text-brand-600" />
              </div>

              <h1 className="mt-6 text-xl font-bold text-ink">
                Confirming your registration
              </h1>

              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-500">
                Your payment was received. We are confirming your registration.
              </p>
            </div>
          ) : confirmed ? (
            <>
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-brand-500 text-white shadow-lg shadow-emerald-500/30 ring-8 ring-emerald-50">
                <Check className="h-10 w-10" strokeWidth={3} />
              </div>

              <h1 className="mt-6 text-2xl font-bold text-ink">
                Congratulations!
              </h1>

              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-500">
                Your payment was successful and your child is now registered for
                this class.
              </p>

              <div className="mt-6 rounded-xl border border-slate-200/70 bg-slate-50/70 p-4 text-left">
                <p className="text-sm font-semibold text-ink">
                  What happens next
                </p>
                <ul className="mt-3 space-y-2.5 text-sm text-slate-600">
                  <li className="flex items-start gap-2.5">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                    You can see the registration on your dashboard at any time.
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CalendarCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                    The class appears in your dashboard schedule.
                  </li>
                  <li className="flex items-start gap-2.5">
                    <LayoutDashboard className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                    Track sessions and any schedule changes from your dashboard.
                  </li>
                </ul>
              </div>

              <ClassCalendarActions classId={classId} childIds={childIds} />

              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <ButtonLink to="/dashboard">
                  Go to dashboard <ArrowRight className="h-4 w-4" />
                </ButtonLink>

                <ButtonLink
                  to="/classes/$classId"
                  params={{ classId }}
                  variant="secondary"
                >
                  View class details
                </ButtonLink>
              </div>
            </>
          ) : (
            <>
              <h1 className="text-xl font-bold text-ink">Payment received</h1>

              <div className="mt-4 text-left">
                <Alert variant="error">{error}</Alert>
              </div>

              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <ButtonLink to="/dashboard">
                  Go to dashboard <ArrowRight className="h-4 w-4" />
                </ButtonLink>

                <ButtonLink to="/classes" variant="secondary">
                  Browse classes
                </ButtonLink>
              </div>
            </>
          )}
        </Card>
      </main>
    </ParentPortalLayout>
  )
}
