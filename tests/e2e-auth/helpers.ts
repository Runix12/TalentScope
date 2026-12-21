import { expect, type Page } from "@playwright/test";

// Fictional users from supabase/seed.sql (local stack only).
export const PASSWORD = "talentscope-local";
export const ORG_A = "ABN Cleanroom Technology (local demo)";

export async function signIn(page: Page, email: string, path = "/dashboard") {
  await page.goto(path);
  await expect(page).toHaveURL(/\/sign-in/);
  await page.getByLabel("E-mail", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in with password" }).click();
}

export async function signOut(page: Page) {
  await page.getByRole("button", { name: "User menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
}

export const visibleMain = (page: Page) => page.locator("main").filter({ visible: true });
