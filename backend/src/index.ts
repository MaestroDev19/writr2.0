import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { csrf } from "hono/csrf";
import { secureHeaders } from "hono/secure-headers";

import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";

import { bootPort, bootWebOrigin } from "./env.js";
import { getSupabase, supabaseMiddleware } from "./middleware/auth.middleware.js";
import { requestLogger } from "./middleware/logger.middleware.js";
import { authRoutes } from "./routes/auth.routes.js";
import { reader } from "./routes/beta-reader.routes.js";
import { BETA_READER_CSS } from "./services/beta_reader.service.js";

const app = new Hono();

app.use("*", requestLogger());
app.use(
  "*",
  secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
    },
  }),
);

app.notFound((c) => c.json({ error: "Not found" }, 404));

app.onError((err, c) => {
  console.error(`[ERROR] ${c.req.method} ${c.req.path}:`, err);
  return c.json({ error: "Internal server error" }, 500);
});

const ALLOWED_ORIGINS = new Set(
  [
    "tauri://localhost", // macOS, Linux
    "http://tauri.localhost", // Windows default
    "https://tauri.localhost", // Windows with useHttpsScheme, Android
    "http://localhost:1420", // dev server: match your devUrl
    bootWebOrigin,
  ].filter(Boolean),
);

const isAllowed = (o?: string) => !!o && ALLOWED_ORIGINS.has(o);

app.use(
  "*",
  cors({
    origin: (o) => (isAllowed(o) ? o : null),
    allowHeaders: ["Content-Type", "Authorization", "X-Device-Id"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    credentials: true,
  }),
);

app.use("*", csrf({ origin: (o) => !o || isAllowed(o) }));
app.use(
  "*",
  bodyLimit({
    maxSize: 512 * 1024,
    onError: (c) => c.json({ error: "Payload too large" }, 413),
  }),
);

app.use("*", supabaseMiddleware());

// Serve beta-reader stylesheet directly so serverless deployments (e.g. Vercel) never 404
app.get("/static/typeset.css", (c) => {
  return c.text(BETA_READER_CSS, 200, {
    "Content-Type": "text/css; charset=utf-8",
    "Cache-Control": "public, max-age=3600",
  });
});

// Serve static assets (e.g. /static/typeset.css)
app.use(
  "/static/*",
  serveStatic({
    root: "./public",
    rewriteRequestPath: (path) => path.replace(/^\/static/, ""),
  }),
);

// Mount desktop auth routes
app.route("/api/auth", authRoutes);
app.route("/auth", authRoutes);
app.route("/api/beta-reader", reader);
app.route("/beta-reader", reader);
app.get("/", (c) => {
  return c.json({
    status: "ok",
    message: "Writr API is running",
  });
});

app.get("/api/user", async (c) => {
  const supabase = getSupabase(c);
  const { data, error } = await supabase.auth.getClaims();

  if (error) console.error("Auth error:", error);

  if (!data?.claims) {
    return c.json({
      message: "You are not logged in.",
    });
  }

  return c.json({
    message: "You are logged in!",
    userId: data.claims.sub,
  });
});

app.post("/api/signout", async (c) => {
  const supabase = getSupabase(c);
  await supabase.auth.signOut();
  return c.json({ success: true, message: "Signed out" });
});

const port = bootPort;
console.log(`Server running on http://localhost:${port}`);

serve({
  fetch: app.fetch,
  port,
});

export default app;
