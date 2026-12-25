import type { Session, SupabaseClient, User } from "@supabase/supabase-js";
import * as v from "valibot";

import type { AppSupabaseClient } from "../middleware/auth.middleware.js";

const EmailField = v.pipe(
  v.string("Valid email required"),
  v.trim(),
  v.email("Valid email required"),
);
const PasswordField = v.pipe(v.string("Password required"), v.minLength(1, "Password required"));

export const LoginSchema = v.object({
  email: EmailField,
  password: PasswordField,
});

export const SignupSchema = v.object({
  email: EmailField,
  password: PasswordField,
  name: v.optional(v.pipe(v.string(), v.trim()), ""),
});

export const RefreshSchema = v.object({
  refresh_token: v.pipe(
    v.string("Refresh token required"),
    v.trim(),
    v.minLength(1, "Refresh token required"),
  ),
});

export const UpdateProfileSchema = v.object({
  name: v.optional(v.pipe(v.string(), v.trim())),
  avatar_url: v.optional(v.pipe(v.string(), v.trim())),
});

export const ForgotPasswordSchema = v.object({
  email: EmailField,
});

export interface AuthUserDto {
  id: string;
  email: string;
  name: string;
  avatar_url: string;
}

export interface ProfileDto extends AuthUserDto {
  created_at: string;
  updated_at: string | undefined;
}

export interface AuthSessionDto {
  access_token: string | undefined;
  refresh_token: string | undefined;
  expires_at: number | undefined;
}

export interface MessageResponse {
  success: true;
  message: string;
}

function readMetaString(meta: Record<string, unknown> | undefined, key: string): string {
  const val = meta?.[key];
  return typeof val === "string" ? val : "";
}

export function toAuthUserDto(user: User, fallbackName = ""): AuthUserDto {
  const meta = user.user_metadata;
  const name =
    readMetaString(meta, "full_name") || readMetaString(meta, "name") || fallbackName;
  return {
    id: user.id,
    email: user.email ?? "",
    name,
    avatar_url: readMetaString(meta, "avatar_url"),
  };
}

export function toProfileDto(user: User): ProfileDto {
  return {
    ...toAuthUserDto(user),
    created_at: user.created_at,
    updated_at: user.updated_at,
  };
}

export function toSessionDto(session: Session | null): AuthSessionDto {
  return {
    access_token: session?.access_token,
    refresh_token: session?.refresh_token,
    expires_at: session?.expires_at,
  };
}

export async function signOutSession(
  supabase: AppSupabaseClient,
  admin: SupabaseClient | null,
  bearerToken: string | null,
): Promise<string | null> {
  const { error } =
    bearerToken && admin
      ? await admin.auth.admin.signOut(bearerToken)
      : await supabase.auth.signOut();
  return error ? error.message : null;
}

export async function deleteAccountById(
  userId: string,
  admin: SupabaseClient | null,
): Promise<string | null> {
  if (!admin) {
    return "Account deletion requires SUPABASE_SERVICE_ROLE_KEY";
  }
  const { error } = await admin.auth.admin.deleteUser(userId);
  return error ? error.message : null;
}
