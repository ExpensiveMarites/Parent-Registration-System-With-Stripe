/**
 * Auth for admin-only server routes. The browser sends the Supabase access
 * token as `Authorization: Bearer <token>`; we verify it and check the role.
 */
import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient, User } from '@supabase/supabase-js'

import { supabaseServer } from '@/lib/server/supabase'

export type AdminAuth =
  | { ok: true; user: User; accessToken: string }
  | { ok: false; response: Response }

const deny = (error: string, status: number): AdminAuth => ({
  ok: false,
  response: Response.json({ error }, { status }),
})

export async function requireAdmin(request: Request): Promise<AdminAuth> {
  const authorization = request.headers.get('Authorization')
  const accessToken = authorization?.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length).trim()
    : ''

  if (!accessToken) return deny('You must be signed in.', 401)

  const {
    data: { user },
    error: userError,
  } = await supabaseServer.auth.getUser(accessToken)

  if (userError || !user) {
    if (userError) console.error('Failed to verify admin user:', userError)
    return deny('Unable to verify your account.', 401)
  }

  const { data: profile, error: profileError } = await supabaseServer
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (profileError) {
    console.error('Failed to load admin profile:', profileError)
    return deny('Unable to verify your account.', 500)
  }

  if (profile?.role !== 'admin') {
    return deny('You do not have permission to do this.', 403)
  }

  return { ok: true, user, accessToken }
}

/**
 * A Supabase client that acts as the signed-in user, so RLS and RPCs that
 * check auth.uid() / is_admin() see them.
 */
export function supabaseAsUser(accessToken: string): SupabaseClient {
  const url = process.env.VITE_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) {
    throw new Error(
      'VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY are not configured.',
    )
  }
  return createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  })
}
