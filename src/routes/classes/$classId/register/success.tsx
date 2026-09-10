import { Link, createFileRoute } from '@tanstack/react-router'
import { CheckCircle2 } from 'lucide-react'
import { useEffect, useState } from 'react'

import { ParentPortalLayout } from '@/components/layout/ParentPortalLayout'
import { Card } from '@/components/ui/Card'
import { getMyRegistrationByCheckoutSession } from '@/lib/classes'

export const Route = createFileRoute('/classes/$classId/register/success')({
  validateSearch: (search) => ({
    session_id: typeof search.session_id === 'string' ? search.session_id : '',
  }),
  component: RegistrationSuccessPage,
})

function RegistrationSuccessPage() {
  const { classId } = Route.useParams()
  const { session_id } = Route.useSearch()

  console.log('SUCCESS PAGE:', {
    classId,
    session_id,
  })

  const search = Route.useSearch()

  const [loading, setLoading] = useState(true)
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')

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
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-2xl items-center px-4 py-12 sm:px-6">
        <Card className="w-full p-8 text-center sm:p-12">
          {loading ? (
            <>
              <div className="mx-auto h-16 w-16 animate-pulse rounded-full bg-slate-100" />

              <h1 className="mt-6 text-2xl font-bold text-slate-900">
                Confirming your registration
              </h1>

              <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-slate-600">
                Your payment was received. We are confirming your registration.
              </p>
            </>
          ) : confirmed ? (
            <>
              <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-600" />

              <h1 className="mt-6 text-3xl font-bold tracking-tight text-slate-900">
                Congratulations!
              </h1>

              <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-slate-600">
                Your payment was successful and your child is now registered for
                this class.
              </p>

              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <Link
                  to="/dashboard"
                  className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
                >
                  Go to dashboard
                </Link>

                <Link
                  to="/classes/$classId"
                  params={{ classId }}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
                >
                  View class details
                </Link>
              </div>
            </>
          ) : (
            <>
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-100">
                <span className="text-2xl font-bold text-amber-700">!</span>
              </div>

              <h1 className="mt-6 text-2xl font-bold text-slate-900">
                Payment received
              </h1>

              <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-slate-600">
                {error}
              </p>

              <div className="mt-8">
                <Link
                  to="/dashboard"
                  className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
                >
                  Go to dashboard
                </Link>
              </div>
            </>
          )}
        </Card>
      </main>
    </ParentPortalLayout>
  )
}
