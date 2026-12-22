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

// Local Supabase sends auth e-mail to Mailpit (supabase/config.jsonc → local_smtp).
const MAILPIT_URL = "http://127.0.0.1:54324";

type MailpitList = { messages?: { ID: string; To?: { Address: string }[] }[] };

/** Waits for the newest sign-in link e-mailed to `email` and returns it. */
export async function latestSignInLink(email: string, after: Date): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const list = (await (await fetch(`${MAILPIT_URL}/api/v1/messages`)).json()) as MailpitList;
    for (const message of list.messages ?? []) {
      if (!message.To?.some((to) => to.Address.toLowerCase() === email.toLowerCase())) continue;
      const detail = (await (await fetch(`${MAILPIT_URL}/api/v1/message/${message.ID}`)).json()) as {
        Created?: string;
        HTML?: string;
      };
      if (detail.Created && new Date(detail.Created) < after) continue;
      const match = detail.HTML?.match(/href="([^"]*\/auth\/v1\/verify[^"]*)"/);
      if (match) return match[1].replaceAll("&amp;", "&");
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`No sign-in e-mail for ${email}`);
}
