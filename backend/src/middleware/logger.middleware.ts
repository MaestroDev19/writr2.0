import type { MiddlewareHandler } from "hono";

export const requestLogger = (): MiddlewareHandler => {
  return async (c, next) => {
    const start = performance.now();
    await next();
    const durationMs = Math.round(performance.now() - start);
    const status = c.res.status;
    const line = `[${new Date().toISOString()}] ${c.req.method} ${c.req.path} ${status} ${durationMs}ms`;

    if (status >= 400) {
      console.error(line);
    } else {
      console.info(line);
    }
  };
};
