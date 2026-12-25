import { createServerClient, parseCookieHeader } from "@supabase/ssr";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import type { Context, MiddlewareHandler } from "hono";
import { setCookie } from "hono/cookie";
import type { CookieOptions } from "hono/utils/cookie";

import type { Database } from "../database.types.js";
import { getEnv } from "../env.js";
import type { ErrorResponse } from "./validate.js";

export type AppSupabaseClient = ReturnType<typeof createServerClient<Database>>;

declare module "hono" {
  interface ContextVariableMap {
    supabase: AppSupabaseClient;
    bearerToken: string | null;
    user: User;
  }
}

export const getSupabase = (c: Context): AppSupabaseClient => c.get("supabase");

let cachedAdmin: SupabaseClient<Database> | null | undefined;

export function getSupabaseAdmin(): SupabaseClient<Database> | null {
  if (cachedAdmin !== undefined) return cachedAdmin;
  const { supabaseUrl, supabaseServiceRoleKey } = getEnv();
  cachedAdmin = supabaseServiceRoleKey
    ? createClient<Database>(supabaseUrl, supabaseServiceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;
  return cachedAdmin;
}

export const supabaseMiddleware = (): MiddlewareHandler => {
  return async (c, next) => {
    const { supabaseUrl, supabaseKey } = getEnv();
    const authHeader = c.req.header("Authorization");
    const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;

    const supabase = createServerClient<Database>(supabaseUrl, supabaseKey, {
      global: {
        headers: bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {},
      },
      cookies: {
        getAll() {
          return parseCookieHeader(c.req.header("Cookie") ?? "");
        },
        setAll(cookiesToSet, cacheHeaders) {
          for (const { name, value, options } of cookiesToSet) {
            setCookie(c, name, value, options as CookieOptions);
          }
          for (const [key, value] of Object.entries(cacheHeaders)) {
            c.header(key, value);
          }
        },
      },
    });

    c.set("supabase", supabase);
    c.set("bearerToken", bearerToken);
    await next();
  };
};

export async function resolveOptionalUser(c: Context): Promise<User | null> {
  const supabase = getSupabase(c);
  const bearerToken = c.get("bearerToken");
  const { data, error } = bearerToken
    ? await supabase.auth.getUser(bearerToken)
    : await supabase.auth.getUser();
  if (error || !data.user) {
    return null;
  }
  return data.user;
}

export const requireAuth: MiddlewareHandler = async (c, next) => {
  const user = await resolveOptionalUser(c);
  if (!user) {
    return c.json<ErrorResponse>({ error: "Unauthorized" }, 401);
  }
  c.set("user", user);
  await next();
};
