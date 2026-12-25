import * as v from "valibot";

const NonEmptyString = v.pipe(v.string(), v.trim(), v.minLength(1));

const EnvSchema = v.object({
  supabaseUrl: v.pipe(NonEmptyString, v.url("SUPABASE_URL must be a valid URL")),
  supabaseKey: NonEmptyString,
  supabaseServiceRoleKey: v.nullable(NonEmptyString),
  webOrigin: v.nullable(NonEmptyString),
  port: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(65535)),
});

export type AppEnvConfig = v.InferOutput<typeof EnvSchema>;

function firstDefined(values: readonly (string | undefined)[]): string | undefined {
  for (const val of values) {
    if (val && val.trim().length > 0) return val.trim();
  }
  return undefined;
}

export function parseEnv(raw: NodeJS.ProcessEnv): AppEnvConfig {
  const rawPort = raw.PORT ? Number(raw.PORT) : 3000;
  return v.parse(EnvSchema, {
    supabaseUrl:
      firstDefined([raw.SUPABASE_URL, raw.VITE_SUPABASE_URL, raw.NEXT_PUBLIC_SUPABASE_URL]) ?? "",
    supabaseKey:
      firstDefined([
        raw.SUPABASE_ANON_KEY,
        raw.SUPABASE_PUBLISHABLE_KEY,
        raw.VITE_SUPABASE_PUBLISHABLE_KEY,
        raw.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      ]) ?? "",
    supabaseServiceRoleKey: firstDefined([raw.SUPABASE_SERVICE_ROLE_KEY]) ?? null,
    webOrigin: firstDefined([raw.WEB_ORIGIN]) ?? null,
    port: Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 3000,
  });
}

let cachedEnv: AppEnvConfig | null = null;

export function getEnv(): AppEnvConfig {
  cachedEnv ??= parseEnv(process.env);
  return cachedEnv;
}

export const bootPort = Number(process.env.PORT) || 3000;
export const bootWebOrigin = process.env.WEB_ORIGIN?.trim() || "";
