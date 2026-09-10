import { createFileRoute, Navigate, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/AuthProvider'
import { getMyProfile, getMyChildren } from '@/lib/profile'
import { ParentPortalLayout } from '@/components/layout/ParentPortalLayout'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import {
  Users,
  Search,
  UserCircle,
  ArrowRight,
  PlusCircle,
  GraduationCap,
  Settings,
  Mail,
  Loader2,
} from 'lucide-react'

export const Route = createFileRoute('/dashboard')({
  component: DashboardPage,
})

function DashboardPage() {
  const { user, loading: authLoading, isAuthenticated } = useAuth()

  const [profile, setProfile] = useState<any>(null)
  const [children, setChildren] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false)
      return
    }

    async function loadParentData() {
      try {
        setLoading(true)
        const [profileResult, childrenResult] = await Promise.all([
          getMyProfile(),
          getMyChildren(),
        ])
        setProfile(profileResult)
        setChildren(childrenResult ?? [])
      } catch (err) {
        console.error('Failed to load dashboard data:', err)
      } finally {
        setLoading(false)
      }
    }

    loadParentData()
  }, [isAuthenticated])

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    )
  }

  if (!isAuthenticated) return <Navigate to="/login" />

  const displayName =
    profile?.full_name || user?.email?.split('@')[0] || 'Parent'

  return (
    <ParentPortalLayout>
      <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-emerald-50/50 via-slate-50 to-white">
        <main className="mx-auto max-w-7xl px-6 py-10 lg:px-8">
          {/* --- HERO HEADER (Updated with Logout Button) --- */}
          <header className="mb-10 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between animate-in fade-in slide-in-from-left duration-500">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="h-px w-8 bg-emerald-500"></span>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-700">
                  Parent Command Center
                </p>
              </div>
              <h1 className="text-4xl font-black tracking-tight text-slate-900 sm:text-5xl">
                Welcome,{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 to-emerald-400">
                  {displayName}
                </span>
              </h1>
              <p className="mt-4 max-w-2xl text-base font-medium text-slate-500 leading-relaxed">
                Manage your family's educational journey. Browse classes, track
                enrollments, and update student profiles in one place.
              </p>
            </div>
          </header>

          {/* --- STATS OVERVIEW --- */}
          <section className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 mb-10">
            <StatCard
              label="Children Registered"
              value={loading ? '...' : children.length}
              icon={<Users className="w-5 h-5" />}
              link="/children"
              linkText="Manage family"
              color="bg-emerald-500"
            />
            <StatCard
              label="Class Discovery"
              value="Browse"
              icon={<Search className="w-5 h-5" />}
              link="/classes"
              linkText="Explore catalog"
              color="bg-emerald-500"
            />
            <StatCard
              label="Active Account"
              value={user?.email?.split('@')[0]}
              icon={<UserCircle className="w-5 h-5" />}
              linkText={user?.email}
              color="bg-slate-800"
              isStatic
            />
          </section>

          <div className="grid gap-8 lg:grid-cols-3">
            {/* --- LEFT COLUMN: QUICK ACTIONS & CHILDREN --- */}
            <div className="lg:col-span-2 space-y-8">
              {/* QUICK ACTIONS */}
              <section>
                <div className="flex items-center gap-3 mb-6">
                  <h2 className="text-xl font-bold text-slate-900">
                    Quick Actions
                  </h2>
                  <div className="h-px flex-1 bg-slate-100"></div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <ActionCard
                    title="Register a Child"
                    desc="Enroll your children in upcoming after-school programs."
                    icon={<PlusCircle className="w-6 h-6 text-emerald-600" />}
                    link="/classes"
                    btnText="Find a Class"
                  />
                  <ActionCard
                    title="Add Family Member"
                    desc="Add a new student profile to your parent account."
                    icon={<Users className="w-6 h-6 text-emerald-600" />}
                    link="/children"
                    btnText="Add Child"
                  />
                </div>
              </section>

              {/* CHILDREN LISTING */}
              <section>
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-bold text-slate-900">
                    Family Members
                  </h2>
                  <Link
                    to="/children"
                    className="text-xs font-bold uppercase tracking-wider text-emerald-600 hover:text-emerald-500"
                  >
                    View All
                  </Link>
                </div>

                {loading ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="h-32 rounded-3xl bg-white animate-pulse border border-slate-100" />
                    <div className="h-32 rounded-3xl bg-white animate-pulse border border-slate-100" />
                  </div>
                ) : children.length === 0 ? (
                  <div className="rounded-[2rem] border-2 border-dashed border-slate-200 p-12 text-center bg-white/50">
                    <Users className="mx-auto h-10 w-10 text-slate-300 mb-4" />
                    <h3 className="text-lg font-bold text-slate-900">
                      No children added
                    </h3>
                    <p className="mt-2 text-sm text-slate-500 max-w-xs mx-auto">
                      Start by adding your children to your profile to begin
                      registration.
                    </p>
                    <Link to="/children" className="mt-6 inline-block">
                      <Button className="rounded-full px-8 bg-emerald-600 text-white">
                        Add First Child
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {children.slice(0, 4).map((child) => (
                      <div
                        key={child.id}
                        className="group relative overflow-hidden bg-white border border-slate-100 rounded-3xl p-6 shadow-sm transition-all hover:shadow-md hover:-translate-y-1"
                      >
                        <div className="flex items-center gap-4">
                          <div className="h-12 w-12 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-emerald-50 group-hover:text-emerald-600 transition-colors">
                            <GraduationCap className="w-6 h-6" />
                          </div>
                          <div>
                            <h3 className="font-bold text-slate-900">
                              {child.first_name} {child.last_name}
                            </h3>
                            <p className="text-xs text-slate-500 font-medium">
                              Student Profile
                            </p>
                          </div>
                        </div>
                        <Link
                          to="/children"
                          className="mt-4 flex items-center text-xs font-bold text-emerald-600 uppercase tracking-widest gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          Manage <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* --- RIGHT COLUMN: PROFILE & INFO --- */}
            <div className="space-y-8">
              <section>
                <div className="flex items-center gap-3 mb-6">
                  <h2 className="text-xl font-bold text-slate-900">
                    Your Profile
                  </h2>
                  <div className="h-px flex-1 bg-slate-100"></div>
                </div>
                <Card className="rounded-[2rem] p-8 border-none shadow-[0_20px_50px_rgba(0,0,0,0.04)] bg-white/80 backdrop-blur-md">
                  <div className="space-y-6">
                    <ProfileItem
                      label="Full Name"
                      value={profile?.full_name}
                      icon={<UserCircle className="w-4 h-4 text-emerald-600" />}
                    />
                    <ProfileItem
                      label="Email Address"
                      value={profile?.email}
                      icon={<Mail className="w-4 h-4 text-emerald-600" />}
                    />
                    <ProfileItem
                      label="Account Role"
                      value={profile?.role}
                      icon={<Settings className="w-4 h-4 text-emerald-600" />}
                      capitalize
                    />
                  </div>
                  <Button
                    variant="secondary"
                    className="w-full mt-8 rounded-2xl bg-emerald-50 text-emerald-700 border-none hover:bg-emerald-100 font-bold"
                  >
                    Edit Profile
                  </Button>
                </Card>
              </section>
            </div>
          </div>
        </main>
      </div>
    </ParentPortalLayout>
  )
}

// --- SUB-COMPONENTS (Keep these at the bottom) ---

function StatCard({
  label,
  value,
  icon,
  link,
  linkText,
  color,
  isStatic,
}: any) {
  const Content = (
    <Card className="group relative overflow-hidden p-6 border-none shadow-sm bg-white rounded-[2rem] transition-all hover:shadow-xl hover:shadow-emerald-500/5">
      <div className="flex items-center justify-between relative z-10">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400 mb-1">
            {label}
          </p>
          <h3 className="text-3xl font-black text-slate-900 tracking-tight">
            {value}
          </h3>
        </div>
        <div
          className={`h-12 w-12 rounded-2xl ${color} text-white flex items-center justify-center shadow-lg transition-transform group-hover:scale-110`}
        >
          {icon}
        </div>
      </div>
      <div className="mt-4 pt-4 border-t border-slate-50 flex items-center justify-between">
        <span className="text-xs font-bold text-slate-400 truncate max-w-[150px]">
          {linkText}
        </span>
        {!isStatic && (
          <ArrowRight className="w-4 h-4 text-emerald-600 transition-transform group-hover:translate-x-1" />
        )}
      </div>
    </Card>
  )

  return link ? <Link to={link}>{Content}</Link> : Content
}

function ActionCard({ title, desc, icon, link, btnText }: any) {
  return (
    <Card className="p-8 rounded-[2rem] border-slate-100 shadow-sm bg-white hover:border-emerald-100 transition-colors">
      <div className="mb-4">{icon}</div>
      <h3 className="text-lg font-bold text-slate-900 mb-2">{title}</h3>
      <p className="text-sm text-slate-500 leading-relaxed mb-6">{desc}</p>
      <Link to={link}>
        <Button className="rounded-full px-6 font-bold uppercase tracking-widest text-[10px] bg-emerald-600 text-white">
          {btnText}
        </Button>
      </Link>
    </Card>
  )
}

function ProfileItem({ label, value, icon, capitalize }: any) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-1">
        <span className="text-slate-400">{icon}</span>
        <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
          {label}
        </label>
      </div>
      <p
        className={`text-sm font-bold text-slate-800 ${capitalize ? 'capitalize' : ''}`}
      >
        {value || 'Not set'}
      </p>
    </div>
  )
}
