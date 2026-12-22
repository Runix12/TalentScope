import { describe, expect, it } from "vitest";

import {
  isDevPasswordLoginEnabled,
  isEmailDomainAllowed,
  isEmailLinkSignInEnabled,
  isPublicPath,
  parseAllowedDomains,
  safeNextPath,
  signInErrorMessage,
} from "@/lib/auth/rules";

describe("safeNextPath", () => {
  it.each([
    ["/candidates", "/candidates"],
    ["/jobs?status=open", "/jobs?status=open"],
  ])("keeps same-origin path %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });

  it.each([
    "https://evil.example/phish",
    "//evil.example",
    "/\\evil.example",
    "javascript:alert(1)",
    "candidates",
    "",
    null,
    undefined,
    ["/jobs"],
    "/sign-in",
    "/auth/callback?code=x",
    "/access-pending",
    "/jobs\n",
    `/${"a".repeat(600)}`,
  ])("falls back to the dashboard for %j", (input) => {
    expect(safeNextPath(input)).toBe("/dashboard");
  });
});

describe("public paths", () => {
  it("only sign-in, the OAuth callback, the health check and the secret-protected automation API are public", () => {
    expect(isPublicPath("/api/health")).toBe(true);
    expect(isPublicPath("/api/candidates/x/export")).toBe(false);
    expect(isPublicPath("/sign-in")).toBe(true);
    expect(isPublicPath("/auth/callback")).toBe(true);
    expect(isPublicPath("/api/automation/run")).toBe(true);
    expect(isPublicPath("/api/automationx")).toBe(false);
    expect(isPublicPath("/api/other")).toBe(false);
    expect(isPublicPath("/dashboard")).toBe(false);
    expect(isPublicPath("/sign-inx")).toBe(false);
    expect(isPublicPath("/access-pending")).toBe(false);
  });
});

describe("e-mail domain allow-list", () => {
  const domains = parseAllowedDomains(" Example.com, @abn.example ,, ");

  it("parses and normalizes domains", () => {
    expect(domains).toEqual(["example.com", "abn.example"]);
  });

  it("allows listed domains case-insensitively", () => {
    expect(isEmailDomainAllowed("Someone@EXAMPLE.com", domains)).toBe(true);
    expect(isEmailDomainAllowed("a@abn.example", domains)).toBe(true);
  });

  it("rejects other domains, subdomain tricks and missing e-mail", () => {
    expect(isEmailDomainAllowed("a@other.com", domains)).toBe(false);
    expect(isEmailDomainAllowed("a@example.com.evil.io", domains)).toBe(false);
    expect(isEmailDomainAllowed("a@sub.example.com", domains)).toBe(false);
    expect(isEmailDomainAllowed(null, domains)).toBe(false);
    expect(isEmailDomainAllowed("@example.com", domains)).toBe(false);
  });

  it("an empty list leaves the decision to the identity provider", () => {
    expect(isEmailDomainAllowed("a@any.org", [])).toBe(true);
  });
});

describe("dev password login", () => {
  it("needs the flag and a local Supabase URL", () => {
    expect(isDevPasswordLoginEnabled("true", "http://127.0.0.1:54321")).toBe(true);
    expect(isDevPasswordLoginEnabled("true", "http://localhost:54321")).toBe(true);
  });

  it("is never enabled for hosted projects or without the flag", () => {
    expect(isDevPasswordLoginEnabled("true", "https://abc.supabase.co")).toBe(false);
    expect(isDevPasswordLoginEnabled("true", "http://127.0.0.1.evil.io")).toBe(false);
    expect(isDevPasswordLoginEnabled("1", "http://127.0.0.1:54321")).toBe(false);
    expect(isDevPasswordLoginEnabled(undefined, "http://127.0.0.1:54321")).toBe(false);
    expect(isDevPasswordLoginEnabled("true", undefined)).toBe(false);
    expect(isDevPasswordLoginEnabled("true", "not a url")).toBe(false);
  });
});

describe("sign-in errors", () => {
  it("maps known codes and ignores others", () => {
    expect(signInErrorMessage("domain")).toMatch(/not allowed/);
    expect(signInErrorMessage("<script>")).toBeNull();
    expect(signInErrorMessage("toString")).toBeNull();
  });
});

describe("e-mail link sign-in", () => {
  it("needs the flag and a domain allow-list", () => {
    expect(isEmailLinkSignInEnabled("true", ["abn-cleanroomtechnology.com"])).toBe(true);
    expect(isEmailLinkSignInEnabled("true", [])).toBe(false);
    expect(isEmailLinkSignInEnabled(undefined, ["abn-cleanroomtechnology.com"])).toBe(false);
    expect(isEmailLinkSignInEnabled("1", ["abn-cleanroomtechnology.com"])).toBe(false);
  });

  it("has user-facing messages for its errors", () => {
    expect(signInErrorMessage("email")).toMatch(/valid e-mail/);
    expect(signInErrorMessage("email_link")).toMatch(/could not be sent/);
  });
});
