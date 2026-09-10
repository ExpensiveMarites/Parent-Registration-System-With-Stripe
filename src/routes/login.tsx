import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { signIn } from '@/lib/auth'
import { isAdmin } from '@/lib/admin'
import { Mail, Lock, ArrowRight, Loader2, ShieldCheck } from 'lucide-react'

export const Route = createFileRoute('/login')({
  component: LoginPage,
})

function LoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (!email.trim() || !password) {
      setError('Please fill in all fields.')
      return
    }

    try {
      setLoading(true)
      await signIn(email.trim(), password)

      const admin = await isAdmin()

      await navigate({ to: admin ? '/admin' : '/dashboard' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid credentials.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-emerald-100 via-slate-50 to-white flex items-center justify-center p-6 relative overflow-hidden">
      {/* 100% Emerald Background Blobs */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden -z-10">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-emerald-200/30 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-teal-200/20 blur-[120px]" />
      </div>

      <main className="w-full max-w-[440px] animate-in fade-in zoom-in duration-500">
        {/* Card Container with Glassmorphism */}
        <div className="bg-white/80 backdrop-blur-xl border border-white shadow-[0_20px_50px_rgba(16,185,129,0.1)] rounded-[2.5rem] p-8 md:p-12">
          {/* Header */}
          <header className="text-center mb-10">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-3xl bg-gradient-to-br from-emerald-600 to-teal-500 shadow-xl shadow-emerald-200 mb-6 group transition-transform hover:scale-105">
              <ShieldCheck className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl font-black tracking-tight text-slate-900 mb-2">
              Welcome Back
            </h1>
            <p className="text-slate-500 font-medium">
              Access your parent dashboard
            </p>
          </header>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email Field */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-[0.15em] text-slate-400 ml-1">
                Email Address
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-slate-400 group-focus-within:text-emerald-600 transition-colors" />
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jane@example.com"
                  className="block w-full pl-11 pr-4 py-4 bg-white border border-slate-200 rounded-2xl text-slate-900 text-sm transition-all focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 focus:outline-none placeholder:text-slate-300"
                  required
                />
              </div>
            </div>

            {/* Password Field */}
            <div className="space-y-2">
              <div className="flex justify-between items-center ml-1">
                <label className="text-[11px] font-bold uppercase tracking-[0.15em] text-slate-400">
                  Password
                </label>
                <Link
                  to="/"
                  className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 hover:text-emerald-700"
                >
                  Forgot?
                </Link>
              </div>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-slate-400 group-focus-within:text-emerald-600 transition-colors" />
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="block w-full pl-11 pr-4 py-4 bg-white border border-slate-200 rounded-2xl text-slate-900 text-sm transition-all focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 focus:outline-none placeholder:text-slate-300"
                  required
                />
              </div>
            </div>

            {/* Error Alert */}
            {error && (
              <div className="bg-red-50 border border-red-100 rounded-2xl p-4">
                <p className="text-xs font-bold text-red-600 flex items-center gap-2">
                  <span className="w-1 h-1 rounded-full bg-red-600" />
                  {error}
                </p>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="relative w-full group overflow-hidden rounded-2xl"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-600 to-teal-600 transition-all group-hover:scale-105 active:scale-95" />
              <div className="relative flex items-center justify-center gap-2 py-4 px-4 text-sm font-bold text-white transition-all uppercase tracking-widest">
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    Sign In
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </div>
            </button>
          </form>

          {/* Footer */}
          <footer className="mt-10 text-center">
            <p className="text-sm font-medium text-slate-500">
              New to our system?{' '}
              <Link
                to="/signup"
                className="text-emerald-600 font-bold hover:underline underline-offset-4"
              >
                Create an account
              </Link>
            </p>
          </footer>
        </div>

        {/* Support Link */}
        <p className="text-center mt-8 text-xs font-bold uppercase tracking-widest text-slate-400 hover:text-emerald-600 cursor-help transition-colors">
          Need help accessing your account?
        </p>
      </main>
    </div>
  )
}
