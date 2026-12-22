import "server-only";

import { getPublicEnv, parseEnv, serverEnvSchema, type EnvParseResult, type ServerEnv } from "@/lib/env";

/** Server-only environment (secrets). Importing this from a client component fails the build. */
export function getServerEnv(): EnvParseResult<ServerEnv> {
  return parseEnv(serverEnvSchema, {
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
    ANTHROPIC_MODEL: process.env.ANTHROPIC_MODEL,
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
    AUTH_ALLOWED_EMAIL_DOMAINS: process.env.AUTH_ALLOWED_EMAIL_DOMAINS,
    TALENTSCOPE_DEV_PASSWORD_LOGIN: process.env.TALENTSCOPE_DEV_PASSWORD_LOGIN,
    TALENTSCOPE_EMAIL_LINK_SIGNIN: process.env.TALENTSCOPE_EMAIL_LINK_SIGNIN,
    TALENTSCOPE_AI_PROVIDER: process.env.TALENTSCOPE_AI_PROVIDER,
    TALENTSCOPE_AUTOMATION_SECRET: process.env.TALENTSCOPE_AUTOMATION_SECRET,
  });
}

export { getPublicEnv };
