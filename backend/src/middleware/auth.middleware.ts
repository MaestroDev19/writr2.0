import { createServerClient, parseCookieHeader } from '@supabase/ssr'
import type { Context, MiddlewareHandler } from 'hono'
import { setCookie } from 'hono/cookie'
import type { CookieOptions } from 'hono/utils/cookie'

import type { Database } from '../database.types.js'

export type AppSupabaseClient = ReturnType<typeof createServerClient<Database>>

declare module 'hono' {
  interface ContextVariableMap {
    supabase: AppSupabaseClient
  }
}

export const getSupabase = (c: Context): AppSupabaseClient => {
  return c.get('supabase')
}

export const supabaseMiddleware = (): MiddlewareHandler => {
  return async (c, next) => {
    const supabaseUrl =
      process.env.SUPABASE_URL ||
      process.env.VITE_SUPABASE_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL

    const supabaseKey =
      process.env.SUPABASE_ANON_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

    if (!supabaseUrl) {
      throw new Error('SUPABASE_URL is missing in environment variables!')
    }

    if (!supabaseKey) {
      throw new Error('SUPABASE_ANON_KEY / SUPABASE_PUBLISHABLE_KEY is missing in environment variables!')
    }

    const authHeader = c.req.header('Authorization')
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null

    const supabase = createServerClient<Database>(supabaseUrl, supabaseKey, {
      global: {
        headers: bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {},
      },
      cookies: {
        getAll() {
          return parseCookieHeader(c.req.header('Cookie') ?? '')
        },
        setAll(cookiesToSet, cacheHeaders) {
          cookiesToSet.forEach(({ name, value, options }) =>
            setCookie(c, name, value, options as CookieOptions)
          )
          Object.entries(cacheHeaders).forEach(([key, value]) => c.header(key, value))
        },
      },
    })

    c.set('supabase', supabase)
    await next()
  }
}
