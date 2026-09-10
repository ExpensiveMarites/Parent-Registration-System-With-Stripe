import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { signUp } from '@/lib/auth'
import {
  User,
  Mail,
  Lock,
  ArrowRight,
  Loader2,
  ShieldCheck,
} from 'lucide-react'

export const Route = createFileRoute('/signup')({
  component: SignupPage,
})

function SignupPage() {
  const navigate = useNavigate()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState('')

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (!fullName.trim() || !email.trim()) {
      setError('Please fill in all identity fields.')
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

      setSuccess('Account created! Redirecting...')
      setTimeout(() => navigate({ to: '/dashboard' }), 1500)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-emerald-100 via-slate-50 to-white flex items-center justify-center p-6 relative overflow-hidden">
      {/* 100% Emerald Background Decorative Blobs */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden -z-10">
        <div className="absolute top-[-5%] right-[-5%] w-[45%] h-[45%] rounded-full bg-emerald-200/40 blur-[120px]" />
        <div className="absolute bottom-[5%] left-[-5%] w-[35%] h-[35%] rounded-full bg-teal-200/30 blur-[100px]" />
      </div>

      <main className="w-full max-w-[480px] animate-in fade-in zoom-in duration-500">
        {/* Glassmorphism Card */}
        <div className="bg-white/80 backdrop-blur-2xl border border-white shadow-[0_32px_64px_-12px_rgba(16,185,129,0.1)] rounded-[2.5rem] p-8 md:p-10">
          {/* Brand Icon & Header */}
          <header className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-500 shadow-lg shadow-emerald-200 mb-6 group transition-transform hover:scale-105">
              <ShieldCheck className="w-7 h-7 text-white" />
            </div>
            <h1 className="text-3xl font-black tracking-tight text-slate-900 mb-2">
              Join the Portal
            </h1>
            <p className="text-slate-500 font-medium text-sm">
              Create a parent account to manage registrations
            </p>
          </header>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Full Name Field */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 ml-1">
                Legal Full Name
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <User className="h-4 w-4 text-slate-400 group-focus-within:text-emerald-500 transition-colors" />
                </div>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jane Parent"
                  className="block w-full pl-10 pr-4 py-3.5 bg-white/50 border border-slate-200 rounded-2xl text-slate-900 text-sm transition-all focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            {/* Email Field */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 ml-1">
                Email Address
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Mail className="h-4 w-4 text-slate-400 group-focus-within:text-emerald-500 transition-colors" />
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jane@example.com"
                  className="block w-full pl-10 pr-4 py-3.5 bg-white/50 border border-slate-200 rounded-2xl text-slate-900 text-sm transition-all focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            {/* Password Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 ml-1">
                  Password
                </label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Lock className="h-4 w-4 text-slate-400 group-focus-within:text-emerald-500 transition-colors" />
                  </div>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="8+ chars"
                    className="block w-full pl-10 pr-4 py-3.5 bg-white/50 border border-slate-200 rounded-2xl text-slate-900 text-sm transition-all focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 focus:outline-none"
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 ml-1">
                  Confirm
                </label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <ShieldCheck className="h-4 w-4 text-slate-400 group-focus-within:text-emerald-500 transition-colors" />
                  </div>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat"
                    className="block w-full pl-10 pr-4 py-3.5 bg-white/50 border border-slate-200 rounded-2xl text-slate-900 text-sm transition-all focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 focus:outline-none"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Status Messages */}
            {error && (
              <div className="bg-red-50 border border-red-100 rounded-2xl p-3 animate-in slide-in-from-top-2">
                <p className="text-[11px] font-bold text-red-600 flex items-center gap-2 uppercase tracking-wider">
                  <span className="w-1 h-1 rounded-full bg-red-600" />
                  {error}
                </p>
              </div>
            )}

            {success && (
              <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-3 animate-in slide-in-from-top-2">
                <p className="text-[11px] font-bold text-emerald-600 flex items-center gap-2 uppercase tracking-wider">
                  <span className="w-1 h-1 rounded-full bg-emerald-600" />
                  {success}
                </p>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="relative w-full group mt-4 h-[54px] rounded-2xl overflow-hidden shadow-xl shadow-emerald-200/50"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-600 to-teal-600 transition-all group-hover:scale-105 active:scale-95" />
              <div className="relative flex items-center justify-center gap-2 h-full text-sm font-bold text-white uppercase tracking-widest">
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    Create Account
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </div>
            </button>
          </form>

          {/* Footer Navigation */}
          <footer className="mt-8 text-center pt-6 border-t border-slate-100">
            <p className="text-sm font-medium text-slate-500">
              Already a member?{' '}
              <Link
                to="/login"
                className="text-emerald-600 font-bold hover:underline underline-offset-4"
              >
                Sign in here
              </Link>
            </p>
          </footer>
        </div>

        {/* Small Privacy Note */}
        <p className="text-center mt-6 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
          Secure Registration Portal • Encrypted Data
        </p>
      </main>
    </div>
  )
}
