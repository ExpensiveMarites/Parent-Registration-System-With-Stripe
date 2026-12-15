import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { ArrowRight, Lock, Mail, User } from 'lucide-react'
import { signUp } from '@/lib/auth'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Field } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Alert'
import { cn } from '@/lib/cn'

export const Route = createFileRoute('/signup')({
  head: () => ({ meta: [{ title: 'Create account · AfterSchool' }] }),
  component: SignupPage,
})

function passwordStrength(pw: string) {
  let score = 0
  if (pw.length >= 8) score++
  if (pw.length >= 12) score++
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score++
  return score // 0-4
}

const strengthLabel = ['Too short', 'Weak', 'Okay', 'Good', 'Strong']
const strengthColor = [
  'bg-slate-200',
  'bg-red-400',
  'bg-amber-400',
  'bg-brand-400',
  'bg-brand-600',
]

function SignupPage() {
  const navigate = useNavigate()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState('')

  const strength = password ? passwordStrength(password) : 0
  const mismatch =
    confirmPassword.length > 0 && password !== confirmPassword
      ? 'Passwords do not match.'
      : undefined

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (!fullName.trim() || !email.trim()) {
      setError('Please enter your name and email.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    try {
      setLoading(true)
      const data = await signUp(email.trim(), password, fullName.trim())
      if (!data.user) throw new Error('Account creation failed.')

      setSuccess('Account created! Taking you to your dashboard…')
      setTimeout(() => navigate({ to: '/dashboard' }), 1500)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="It takes less than a minute. Then add your children and pick a class."
      footer={
        <>
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-brand-700 underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <Field
          label="Full name"
          autoComplete="name"
          icon={<User />}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Jane Doe"
          required
        />
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          icon={<Mail />}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          required
        />
        <div className="space-y-2">
          <Field
            label="Password"
            type="password"
            autoComplete="new-password"
            icon={<Lock />}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            required
          />
          {password && (
            <div className="flex items-center gap-3" aria-live="polite">
              <div className="flex flex-1 gap-1">
                {[1, 2, 3, 4].map((i) => (
                  <span
                    key={i}
                    className={cn(
                      'h-1.5 flex-1 rounded-full transition-colors',
                      i <= strength ? strengthColor[strength] : 'bg-slate-200',
                    )}
                  />
                ))}
              </div>
              <span className="w-16 text-right text-xs font-medium text-slate-500">
                {strengthLabel[strength]}
              </span>
            </div>
          )}
        </div>
        <Field
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          icon={<Lock />}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Repeat your password"
          error={mismatch}
          required
        />

        {error && <Alert>{error}</Alert>}
        {success && <Alert variant="success">{success}</Alert>}

        <Button
          type="submit"
          size="lg"
          className="w-full"
          loading={loading}
          disabled={Boolean(success)}
        >
          {loading ? 'Creating account…' : 'Create account'}
          {!loading && <ArrowRight className="h-4 w-4" />}
        </Button>
      </form>
    </AuthLayout>
  )
}
