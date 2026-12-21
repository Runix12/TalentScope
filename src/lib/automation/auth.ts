import { createHash, timingSafeEqual } from "node:crypto";

/** Shortest accepted automation secret. */
export const MIN_AUTOMATION_SECRET_LENGTH = 32;

export type AutomationAuthResult = "ok" | "unauthorized" | "not_configured";

export function isUsableAutomationSecret(secret: string | undefined): secret is string {
  return typeof secret === "string" && secret.length >= MIN_AUTOMATION_SECRET_LENGTH;
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

/**
 * Checks an "Authorization: Bearer <secret>" header against the configured
 * secret in constant time. Without a usable secret the endpoint is disabled.
 */
export function checkAutomationAuth(
  authorization: string | null | undefined,
  secret: string | undefined,
): AutomationAuthResult {
  if (!isUsableAutomationSecret(secret)) return "not_configured";
  if (!authorization) return "unauthorized";
  const match = /^Bearer\s+(\S+)\s*$/i.exec(authorization);
  if (!match) return "unauthorized";
  // Comparing fixed-length digests keeps the comparison constant-time for any input length.
  return timingSafeEqual(digest(match[1]), digest(secret)) ? "ok" : "unauthorized";
}
