import { Hono, type Context } from 'hono'
import { createClient } from '@supabase/supabase-js'
import { rateLimiter } from 'hono-rate-limiter'
import { getSupabase } from '../middleware/auth.middleware.js'

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  ''

const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY

// Admin client for privileged operations (e.g. account deletion)
const supabaseAdmin = SERVICE_KEY && SUPABASE_URL
  ? createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null

// -------------------------------------------------------------
// Rate Limiting (hono-rate-limiter)
// -------------------------------------------------------------
const getClientIp = (c: any): string => {
  const forwarded = c.req.header('x-forwarded-for')
  return forwarded ? forwarded.split(',')[0].trim() : '127.0.0.1'
}

// IP ceiling: 150 req / 15m (shared office/campus safe)
const generalIpLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 150,
  standardHeaders: 'draft-6',
  keyGenerator: (c) => `ip:${getClientIp(c)}`,
  message: { error: 'Too many requests. Please try again later.' },
})

// Login limiter: 5 attempts / 15m per email (locks target account, not whole IP)
const loginLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-6',
  keyGenerator: async (c) => {
    try {
      const body = (await c.req.raw.clone().json().catch(() => ({}))) as Record<string, unknown>
      if (typeof body.email === 'string' && body.email.trim()) {
        return `login:${body.email.trim().toLowerCase()}`
      }
    } catch {
      // fallback
    }
    return `login_ip:${getClientIp(c)}`
  },
  message: { error: 'Too many failed login attempts for this account. Please wait 15 minutes.' },
})

// Signup limiter: 5 per hour per device / IP
const signupLimiter = rateLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-6',
  keyGenerator: (c) => {
    const deviceId = c.req.header('x-device-id')
    return deviceId ? `signup_dev:${deviceId}` : `signup_ip:${getClientIp(c)}`
  },
  message: { error: 'Signup limit reached for this device/network. Try again in an hour.' },
})

// Password reset limiter: 3 requests / hour per email
const forgotPasswordLimiter = rateLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  standardHeaders: 'draft-6',
  keyGenerator: async (c) => {
    try {
      const body = (await c.req.raw.clone().json().catch(() => ({}))) as Record<string, unknown>
      if (typeof body.email === 'string' && body.email.trim()) {
        return `pwd_reset:${body.email.trim().toLowerCase()}`
      }
    } catch {
      // fallback
    }
    return `pwd_reset_ip:${getClientIp(c)}`
  },
  message: { error: 'Password reset request limit reached for this email. Check your inbox.' },
})

// -------------------------------------------------------------
// Bounded Profile Cache (60s TTL, LRU eviction)
// -------------------------------------------------------------
interface CacheEntry<T> {
  data: T
  expiresAt: number
}

const profileCache = new Map<string, CacheEntry<Record<string, unknown>>>()
const CACHE_TTL_MS = 60 * 1000
const MAX_PROFILE_CACHE_SIZE = 2000

function getCachedProfile(userId: string) {
  const entry = profileCache.get(userId)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) {
    profileCache.delete(userId)
    return null
  }
  return entry.data
}

function setCachedProfile(userId: string, data: Record<string, unknown>) {
  if (profileCache.size >= MAX_PROFILE_CACHE_SIZE) {
    const oldestKey = profileCache.keys().next().value
    if (oldestKey) profileCache.delete(oldestKey)
  }
  profileCache.set(userId, { data, expiresAt: Date.now() + CACHE_TTL_MS })
}

function evictCachedProfile(userId: string) {
  profileCache.delete(userId)
}

// Helper: get authenticated user from context-scoped Supabase client
async function getAuthUser(c: Context) {
  const supabase = getSupabase(c)
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) return null
  return { user, supabase }
}

export const authRoutes = new Hono()

// Apply general IP ceiling
authRoutes.use('*', generalIpLimiter)

// 1. POST /login
authRoutes.post('/login', loginLimiter, async (c) => {
  const { email, password } = await c.req.json()
  if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
    return c.json({ error: 'Valid email and password required' }, 400)
  }

  const supabase = getSupabase(c)
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  })

  if (error) return c.json({ error: error.message }, 400)

  return c.json({
    user: {
      id: data.user.id,
      email: data.user.email,
      name: data.user.user_metadata?.full_name || data.user.user_metadata?.name || '',
      avatar_url: data.user.user_metadata?.avatar_url || '',
    },
    session: {
      access_token: data.session?.access_token,
      refresh_token: data.session?.refresh_token,
      expires_at: data.session?.expires_at,
    },
  })
})

// 2. POST /signup
authRoutes.post('/signup', signupLimiter, async (c) => {
  const { email, password, name } = await c.req.json()
  if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
    return c.json({ error: 'Valid email and password required' }, 400)
  }

  const trimmedName = typeof name === 'string' ? name.trim() : ''

  const supabase = getSupabase(c)
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: {
        name: trimmedName,
        full_name: trimmedName,
      },
    },
  })

  if (error) return c.json({ error: error.message }, 400)

  // Ensure profiles table record exists
  if (data.user) {
    try {
      const client: any = supabaseAdmin || supabase
      await client.from('profiles').upsert({
        id: data.user.id,
        email: data.user.email,
        full_name: trimmedName,
        updated_at: new Date().toISOString(),
      })
    } catch {
      // ignore if profiles trigger already handles it
    }
  }

  return c.json(
    {
      user: data.user
        ? {
            id: data.user.id,
            email: data.user.email,
            name: trimmedName,
          }
        : null,
      session: data.session
        ? {
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
            expires_at: data.session.expires_at,
          }
        : null,
    },
    201
  )
})

// 3. POST /refresh
authRoutes.post('/refresh', async (c) => {
  const { refresh_token } = await c.req.json()
  if (!refresh_token || typeof refresh_token !== 'string') {
    return c.json({ error: 'Refresh token required' }, 400)
  }

  const supabase = getSupabase(c)
  const { data, error } = await supabase.auth.refreshSession({
    refresh_token,
  })

  if (error) return c.json({ error: error.message }, 401)

  return c.json({
    session: {
      access_token: data.session?.access_token,
      refresh_token: data.session?.refresh_token,
      expires_at: data.session?.expires_at,
    },
  })
})

// 4. GET /me (Desktop profile fetch with 60s cache)
authRoutes.get('/me', async (c) => {
  const auth = await getAuthUser(c)
  if (!auth) return c.json({ error: 'Unauthorized' }, 401)

  const cached = getCachedProfile(auth.user.id)
  if (cached) {
    c.header('Cache-Control', 'private, max-age=60, stale-while-revalidate=30')
    c.header('X-Cache', 'HIT')
    return c.json(cached)
  }

  // Fetch from profiles table if present
  let dbFullName = ''
  let dbAvatarUrl = ''
  try {
    const { data: dbProfile } = await auth.supabase
      .from('profiles')
      .select('full_name, avatar_url')
      .eq('id', auth.user.id)
      .single()
    if (dbProfile) {
      dbFullName = dbProfile.full_name || ''
      dbAvatarUrl = dbProfile.avatar_url || ''
    }
  } catch {}

  const profile = {
    id: auth.user.id,
    email: auth.user.email,
    name: dbFullName || auth.user.user_metadata?.full_name || auth.user.user_metadata?.name || '',
    avatar_url: dbAvatarUrl || auth.user.user_metadata?.avatar_url || '',
    created_at: auth.user.created_at,
    updated_at: auth.user.updated_at,
  }

  setCachedProfile(auth.user.id, profile)
  c.header('Cache-Control', 'private, max-age=60, stale-while-revalidate=30')
  c.header('X-Cache', 'MISS')
  return c.json(profile)
})

// 5. PATCH /profile (Update name and avatar)
authRoutes.patch('/profile', async (c) => {
  const auth = await getAuthUser(c)
  if (!auth) return c.json({ error: 'Unauthorized' }, 401)

  const { name, avatar_url } = await c.req.json()

  const { data, error } = await auth.supabase.auth.updateUser({
    data: {
      ...(name !== undefined && { name, full_name: name }),
      ...(avatar_url !== undefined && { avatar_url }),
    },
  })

  if (error) return c.json({ error: error.message }, 400)

  // Sync to profiles table
  try {
    await auth.supabase
      .from('profiles')
      .update({
        ...(name !== undefined && { full_name: name }),
        ...(avatar_url !== undefined && { avatar_url }),
        updated_at: new Date().toISOString(),
      })
      .eq('id', auth.user.id)
  } catch {}

  evictCachedProfile(auth.user.id)

  const updatedProfile = {
    id: data.user.id,
    email: data.user.email,
    name: data.user.user_metadata?.name || '',
    avatar_url: data.user.user_metadata?.avatar_url || '',
    created_at: data.user.created_at,
    updated_at: data.user.updated_at,
  }

  setCachedProfile(auth.user.id, updatedProfile)
  return c.json({ success: true, profile: updatedProfile })
})

// 6. POST /forgot-password
authRoutes.post('/forgot-password', forgotPasswordLimiter, async (c) => {
  const { email } = await c.req.json()
  if (!email || typeof email !== 'string') return c.json({ error: 'Valid email required' }, 400)

  const supabase = getSupabase(c)
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim())
  if (error) return c.json({ error: error.message }, 400)

  return c.json({ success: true, message: 'Password reset email sent' })
})

// 7. POST /logout
authRoutes.post('/logout', async (c) => {
  const auth = await getAuthUser(c)
  if (auth) {
    evictCachedProfile(auth.user.id)
    await auth.supabase.auth.signOut()
  }
  return c.json({ success: true, message: 'Logged out' })
})

// 8. DELETE /delete-account
authRoutes.delete('/delete-account', async (c) => {
  const auth = await getAuthUser(c)
  if (!auth) return c.json({ error: 'Unauthorized' }, 401)

  evictCachedProfile(auth.user.id)

  if (supabaseAdmin) {
    const { error } = await supabaseAdmin.auth.admin.deleteUser(auth.user.id)
    if (error) return c.json({ error: error.message }, 500)
    return c.json({ success: true, message: 'Account permanently deleted' })
  }

  const { error: rpcError } = await auth.supabase.rpc('delete_user' as any)
  if (rpcError) {
    return c.json(
      { error: 'Account deletion requires SUPABASE_SERVICE_ROLE_KEY or delete_user RPC' },
      500
    )
  }

  return c.json({ success: true, message: 'Account permanently deleted' })
})
