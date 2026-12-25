import { validator } from "hono/validator";
import * as v from "valibot";

export interface ErrorResponse {
  error: string;
}

/**
 * Validates JSON request bodies at the route boundary with Valibot.
 * Rejects malformed or invalid payloads with HTTP 400 before the handler runs.
 */
export function vJson<TSchema extends v.GenericSchema>(schema: TSchema) {
  return validator("json", (value, c): v.InferOutput<TSchema> | Response => {
    const parsed = v.safeParse(schema, value);
    if (!parsed.success) {
      const message = parsed.issues[0]?.message ?? "Invalid request payload";
      return c.json<ErrorResponse>({ error: message }, 400);
    }
    return parsed.output;
  });
}
