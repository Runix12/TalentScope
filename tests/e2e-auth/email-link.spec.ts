import { expect, test } from "@playwright/test";

import { ORG_A, latestSignInLink } from "./helpers";

// The e2e server runs with TALENTSCOPE_EMAIL_LINK_SIGNIN=true and AUTH_ALLOWED_EMAIL_DOMAINS=example.com.

test("e-mail link sign-in refuses addresses outside the allowed domains", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Work e-mail").fill("someone@elsewhere.test");
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "not allowed" })).toBeVisible();
});

test("an invited member signs in with an e-mail link", async ({ page }) => {
  const requested = new Date(Date.now() - 2000);
  await page.goto("/sign-in?next=%2Fjobs");
  await page.getByLabel("Work e-mail").fill("admin@example.com");
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "sign-in link is on its way" }),
  ).toBeVisible();

  await page.goto(await latestSignInLink("admin@example.com", requested));
  await expect(page).toHaveURL(/\/jobs$/);
  await page.getByRole("button", { name: "User menu" }).click();
  await expect(page.getByText(`Admin · ${ORG_A}`)).toBeVisible();
});

test("an e-mail link gives no access without an invitation", async ({ page }) => {
  const requested = new Date(Date.now() - 2000);
  await page.goto("/sign-in");
  await page.getByLabel("Work e-mail").fill("not-invited@example.com");
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "sign-in link is on its way" }),
  ).toBeVisible();

  await page.goto(await latestSignInLink("not-invited@example.com", requested));
  await expect(page).toHaveURL(/\/access-pending/);
  await page.goto("/candidates");
  await expect(page).toHaveURL(/\/access-pending/);
});
