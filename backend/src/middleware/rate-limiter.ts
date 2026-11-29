import type { Context } from "hono";
import { rateLimiter } from "hono-rate-limiter";

export const getClientIp = (c: Context): string => {
  const forwarded = c.req.header("x-forwarded-for");
  return forwarded ? forwarded.split(",")[0].trim() : "127.0.0.1";
};

// IP ceiling: 150 req / 15m (shared office/campus safe)
export const generalIpLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 150,
  standardHeaders: "draft-6",
  keyGenerator: (c) => `ip:${getClientIp(c)}`,
  message: { error: "Too many requests. Please try again later." },
});

// Login limiter: 5 attempts / 15m per email (locks target account, not whole IP)
export const loginLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-6",
  keyGenerator: async (c) => {
    try {
      const body = (await c.req.raw
        .clone()
        .json()
        .catch(() => ({}))) as Record<string, unknown>;
      if (typeof body.email === "string" && body.email.trim()) {
        return `login:${body.email.trim().toLowerCase()}`;
      }
    } catch {
      // fallback
    }
    return `login_ip:${getClientIp(c)}`;
  },
  message: { error: "Too many failed login attempts for this account. Please wait 15 minutes." },
});

// Signup limiter: 5 per hour per device / IP
export const signupLimiter = rateLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-6",
  keyGenerator: (c) => {
    const deviceId = c.req.header("x-device-id");
    return deviceId ? `signup_dev:${deviceId}` : `signup_ip:${getClientIp(c)}`;
  },
  message: { error: "Signup limit reached for this device/network. Try again in an hour." },
});

// Password reset limiter: 3 requests / hour per email
export const forgotPasswordLimiter = rateLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  standardHeaders: "draft-6",
  keyGenerator: async (c) => {
    try {
      const body = (await c.req.raw
        .clone()
        .json()
        .catch(() => ({}))) as Record<string, unknown>;
      if (typeof body.email === "string" && body.email.trim()) {
        return `pwd_reset:${body.email.trim().toLowerCase()}`;
      }
    } catch {
      // fallback
    }
    return `pwd_reset_ip:${getClientIp(c)}`;
  },
  message: { error: "Password reset request limit reached for this email. Check your inbox." },
});
