import { expect, test, type Page } from "@playwright/test";

import { localSupabaseEnv } from "../../scripts/local-supabase.mjs";

// Fictional users from supabase/seed.sql (local stack only).
const PASSWORD = "talentscope-local";
const ORG_A = "ABN Cleanroom Technology (local demo)";

async function signIn(page: Page, email: string, path = "/dashboard") {
  await page.goto(path);
  await expect(page).toHaveURL(/\/sign-in/);
  await page.getByLabel("E-mail", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in with password" }).click();
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "User menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
}

const visibleMain = (page: Page) => page.locator("main").filter({ visible: true });

test("visitors without a session are sent to sign-in and back after signing in", async ({ page }) => {
  await page.goto("/candidates");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fcandidates/);
  await expect(page.getByRole("button", { name: "Sign in with Microsoft" })).toBeVisible();

  await page.getByLabel("E-mail", { exact: true }).fill("recruiter@example.com");
  await page.getByLabel("Password", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "Sign in with password" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "incorrect" })).toBeVisible();

  await page.getByLabel("E-mail", { exact: true }).fill("recruiter@example.com");
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in with password" }).click();
  await expect(page).toHaveURL(/\/candidates$/);

  await page.getByRole("button", { name: "User menu" }).click();
  await expect(page.getByText(`Recruiter · ${ORG_A}`)).toBeVisible();
  await page.keyboard.press("Escape");
  await signOut(page);
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/sign-in/);
});

test("post-sign-in redirects never leave the site", async ({ page }) => {
  await page.goto("/sign-in?next=https://evil.example/");
  await page.getByLabel("E-mail", { exact: true }).fill("viewer@example.com");
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in with password" }).click();
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/dashboard$/);
});

test("non-admins see the team read-only", async ({ page }) => {
  await signIn(page, "recruiter@example.com", "/settings");
  await expect(page.getByRole("heading", { name: "Team" })).toBeVisible();
  await expect(page.getByText("Only admins can change roles or invite people.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Invitations" })).toHaveCount(0);
  await expect(visibleMain(page).locator("select")).toHaveCount(0);
});

test("organizations are isolated in the UI", async ({ page }) => {
  await signIn(page, "other-admin@example.com", "/settings");
  await expect(page.getByText("other-admin@example.com").first()).toBeVisible();
  await expect(page.getByText("recruiter@example.com")).toHaveCount(0);
  await expect(page.getByText("Isolation Test Organization").first()).toBeVisible();
});

test("admin invites, revokes and manages roles", async ({ page }) => {
  await signIn(page, "admin@example.com", "/settings");
  const invite = page.getByRole("form", { name: "Invite a member" });
  await invite.getByLabel("E-mail").fill("New.Colleague@Example.com");
  await invite.getByLabel("Role").selectOption("viewer");
  await invite.getByRole("button", { name: "Invite" }).click();
  await expect(invite.getByRole("status")).toContainText("new.colleague@example.com");

  await invite.getByLabel("E-mail").fill("new.colleague@example.com");
  await invite.getByRole("button", { name: "Invite" }).click();
  await expect(invite.getByRole("alert")).toContainText("already an open invitation");

  const pending = page.getByRole("list", { name: "Open invitations" });
  await pending.getByRole("button", { name: "Revoke" }).click();
  await expect(page.getByText("No open invitations.")).toBeVisible();

  const viewerRow = page.getByRole("row").filter({ hasText: "viewer@example.com" });
  await viewerRow.getByRole("combobox").selectOption("recruiter");
  await viewerRow.getByRole("button", { name: "Save" }).click();
  await expect(viewerRow.getByRole("status")).toHaveText("Role updated.");
  await expect(viewerRow.getByRole("combobox")).toHaveValue("recruiter");

  const selfRow = page.getByRole("row").filter({ hasText: "(you)" });
  await expect(selfRow.locator("select, button")).toHaveCount(0);
});

test("an uninvited user waits for an invitation, then gets in", async ({ page, request }) => {
  const email = `late-${Date.now()}@example.com`;
  const key = localSupabaseEnv().NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const signup = await request.post("http://127.0.0.1:54321/auth/v1/signup", {
    headers: { apikey: key, "content-type": "application/json" },
    data: { email, password: PASSWORD },
  });
  expect(signup.ok()).toBeTruthy();

  await signIn(page, email);
  await expect(page).toHaveURL(/\/access-pending/);
  await expect(page.getByText("has not been invited to TalentScope yet")).toBeVisible();
  await page.getByRole("button", { name: "Check again" }).click();
  await expect(page.getByRole("status").filter({ hasText: "No invitation found yet." })).toBeVisible();
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/access-pending/);

  // An admin invites them in another session.
  const admin = await page.context().browser()!.newContext();
  const adminPage = await admin.newPage();
  await signIn(adminPage, "admin@example.com", "/settings");
  const invite = adminPage.getByRole("form", { name: "Invite a member" });
  await invite.getByLabel("E-mail").fill(email);
  await invite.getByRole("button", { name: "Invite" }).click();
  await expect(invite.getByRole("status")).toBeVisible();
  await admin.close();

  await page.getByRole("button", { name: "Check again" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.getByRole("button", { name: "User menu" }).click();
  await expect(page.getByText(`Recruiter · ${ORG_A}`)).toBeVisible();
});

test("a deactivated member loses access", async ({ browser }) => {
  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  await signIn(admin, "admin@example.com", "/settings");
  const row = admin.getByRole("row").filter({ hasText: "recruiter@example.com" });
  await row.getByRole("button", { name: "Deactivate" }).click();
  await expect(row.getByRole("status")).toHaveText("Member deactivated.");

  const userContext = await browser.newContext();
  const user = await userContext.newPage();
  await signIn(user, "recruiter@example.com");
  await expect(user).toHaveURL(/\/access-pending/);
  await expect(visibleMain(user)).toContainText("has been deactivated");

  await row.getByRole("button", { name: "Reactivate" }).click();
  await expect(row.getByRole("status")).toHaveText("Member reactivated.");
  await user.goto("/dashboard");
  await expect(user).toHaveURL(/\/dashboard$/);
  await adminContext.close();
  await userContext.close();
});

test("retention period: 6 months by default, changeable by admins only", async ({ browser }) => {
  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  await signIn(admin, "admin@example.com", "/settings");
  const card = admin.locator("[data-slot=card]").filter({ has: admin.getByRole("heading", { name: "Data retention" }) });
  await expect(card).toContainText("6 months");
  await expect(card.getByText("Candidate profiles")).toBeVisible();

  const form = admin.getByRole("form", { name: "Retention period" });
  await form.getByLabel("Retention period (months)").fill("61");
  await form.getByRole("button", { name: "Save period" }).click();
  // The browser blocks out-of-range values before they reach the server (the server validates again).
  expect(await form.getByLabel("Retention period (months)").evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(false);
  await expect(form.getByRole("status")).toHaveCount(0);

  await form.getByLabel("Retention period (months)").fill("12");
  await form.getByRole("button", { name: "Save period" }).click();
  await expect(form.getByRole("status")).toHaveText("Retention period set to 12 months.");
  await expect(card).toContainText("12 months");
  await form.getByLabel("Retention period (months)").fill("6");
  await form.getByRole("button", { name: "Save period" }).click();
  await expect(card).toContainText("6 months");
  await adminContext.close();

  const viewerContext = await browser.newContext();
  const viewer = await viewerContext.newPage();
  await signIn(viewer, "viewer@example.com", "/settings");
  await expect(viewer.getByRole("heading", { name: "Data retention" })).toBeVisible();
  await expect(viewer.getByRole("form", { name: "Retention period" })).toHaveCount(0);
  await viewerContext.close();
});
