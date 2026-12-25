import { Hono } from "hono";

import {
  getSupabase,
  getSupabaseAdmin,
  requireAuth,
  resolveOptionalUser,
} from "../middleware/auth.middleware.js";
import {
  forgotPasswordLimiter,
  generalIpLimiter,
  loginLimiter,
  signupLimiter,
} from "../middleware/rate-limiter.js";
import { type ErrorResponse, vJson } from "../middleware/validate.js";
import {
  type AuthSessionDto,
  type AuthUserDto,
  deleteAccountById,
  ForgotPasswordSchema,
  LoginSchema,
  type MessageResponse,
  type ProfileDto,
  RefreshSchema,
  SignupSchema,
  signOutSession,
  toAuthUserDto,
  toProfileDto,
  toSessionDto,
  UpdateProfileSchema,
} from "../services/auth.service.js";

export const authRoutes = new Hono();

authRoutes.use("*", generalIpLimiter);

authRoutes.post("/login", loginLimiter, vJson(LoginSchema), async (c) => {
  const { email, password } = c.req.valid("json");
  const { data, error } = await getSupabase(c).auth.signInWithPassword({ email, password });
  if (error) return c.json<ErrorResponse>({ error: error.message }, 400);

  return c.json<{ user: AuthUserDto; session: AuthSessionDto }>({
    user: toAuthUserDto(data.user),
    session: toSessionDto(data.session),
  });
});

authRoutes.post("/signup", signupLimiter, vJson(SignupSchema), async (c) => {
  const { email, password, name } = c.req.valid("json");
  const { data, error } = await getSupabase(c).auth.signUp({
    email,
    password,
    options: { data: { name, full_name: name } },
  });
  if (error) return c.json<ErrorResponse>({ error: error.message }, 400);

  return c.json<{ user: AuthUserDto | null; session: AuthSessionDto | null }>(
    {
      user: data.user ? toAuthUserDto(data.user, name) : null,
      session: data.session ? toSessionDto(data.session) : null,
    },
    201,
  );
});

authRoutes.post("/refresh", vJson(RefreshSchema), async (c) => {
  const { refresh_token } = c.req.valid("json");
  const { data, error } = await getSupabase(c).auth.refreshSession({ refresh_token });
  if (error) return c.json<ErrorResponse>({ error: error.message }, 401);

  return c.json<{ session: AuthSessionDto }>({ session: toSessionDto(data.session) });
});

authRoutes.get("/me", requireAuth, (c) => {
  c.header("Cache-Control", "private, max-age=60, stale-while-revalidate=30");
  return c.json<ProfileDto>(toProfileDto(c.get("user")));
});

authRoutes.patch("/profile", requireAuth, vJson(UpdateProfileSchema), async (c) => {
  const { name, avatar_url } = c.req.valid("json");
  const { data, error } = await getSupabase(c).auth.updateUser({
    data: {
      ...(name !== undefined && { name, full_name: name }),
      ...(avatar_url !== undefined && { avatar_url }),
    },
  });
  if (error) return c.json<ErrorResponse>({ error: error.message }, 400);

  return c.json<{ success: true; profile: ProfileDto }>({
    success: true,
    profile: toProfileDto(data.user),
  });
});

authRoutes.post(
  "/forgot-password",
  forgotPasswordLimiter,
  vJson(ForgotPasswordSchema),
  async (c) => {
    const { email } = c.req.valid("json");
    const { error } = await getSupabase(c).auth.resetPasswordForEmail(email);
    if (error) return c.json<ErrorResponse>({ error: error.message }, 400);

    return c.json<MessageResponse>({ success: true, message: "Password reset email sent" });
  },
);

authRoutes.post("/logout", async (c) => {
  const user = await resolveOptionalUser(c);
  if (user) {
    const err = await signOutSession(getSupabase(c), getSupabaseAdmin(), c.get("bearerToken"));
    if (err) return c.json<ErrorResponse>({ error: err }, 500);
  }
  return c.json<MessageResponse>({ success: true, message: "Logged out" });
});

authRoutes.delete("/delete-account", requireAuth, async (c) => {
  const err = await deleteAccountById(c.get("user").id, getSupabaseAdmin());
  if (err) return c.json<ErrorResponse>({ error: err }, 500);

  return c.json<MessageResponse>({ success: true, message: "Account permanently deleted" });
});
