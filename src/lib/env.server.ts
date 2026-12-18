import "server-only";

import { getPublicEnv, parseEnv, serverEnvSchema, type EnvParseResult, type ServerEnv } from "@/lib/env";

/** Server-only environment (secrets). Importing this from a client component fails the build. */
export function getServerEnv(): EnvParseResult<ServerEnv> {
  return parseEnv(serverEnvSchema, {
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
    ANTHROPIC_MODEL: process.env.ANTHROPIC_MODEL,
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  });
}

export { getPublicEnv };
