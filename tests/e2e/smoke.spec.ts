import { expect, test } from "@playwright/test";

const MODULES = [
  { title: "Jobs", path: "/jobs" },
  { title: "Candidates", path: "/candidates" },
  { title: "Sourcing", path: "/sourcing" },
  { title: "Matching", path: "/matching" },
  { title: "Pipeline", path: "/pipeline" },
  { title: "Analytics", path: "/analytics" },
  { title: "Settings", path: "/settings" },
];

test("root redirects to the dashboard", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
});

test("dashboard shows key figures and labels demo data", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByText("Demo data").first()).toBeVisible();
  await expect(page.getByText("This dashboard shows fictional demo data.").filter({ visible: true })).toBeVisible();
  const figures = page.getByRole("region", { name: "Key figures" });
  for (const label of ["Active vacancies", "Candidate profiles", "New this week", "Awaiting review"]) {
    await expect(figures.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(page.getByRole("heading", { name: "Recent sourcing activity" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recent candidate discoveries" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Active vacancy overview" })).toBeVisible();
});

test("top bar shows workspace, search, notifications and user menu", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByText("ABN Cleanroom Technology", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Notifications/ })).toBeVisible();
  await page.getByRole("button", { name: "User menu" }).click();
  await expect(page.getByText(/No Supabase project is connected/)).toBeVisible();
});

test("sidebar navigates to every module", async ({ page, isMobile }) => {
  await page.goto("/dashboard");
  for (const item of MODULES) {
    if (isMobile) await page.getByRole("button", { name: "Toggle navigation" }).click();
    const nav = page.locator('[data-slot="sidebar"]').filter({ visible: true });
    await nav.getByRole("link", { name: item.title, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${item.path}$`));
    await expect(page.getByRole("heading", { level: 1, name: item.title })).toBeVisible();
    if (!isMobile) {
      // The mobile sheet closes after navigation, so the active state is checked on desktop.
      await expect(nav.getByRole("link", { name: item.title, exact: true })).toHaveAttribute("aria-current", "page");
    }
  }
});

test("module pages explain scope and planned phase", async ({ page }) => {
  await page.goto("/analytics");
  await expect(page.getByText("Weekly sourcing yield against the 10–25 profiles target")).toBeVisible();
  await page.goto("/sourcing");
  await expect(page.getByText("Connect a workspace to use this module")).toBeVisible();
  await expect(page.getByText(/no LinkedIn scraping/)).toBeVisible();
});

test("settings shows integrations as not configured without credentials", async ({ page }) => {
  await page.goto("/settings");
  // Filter to visible matches: a previously shown route can stay in the DOM, hidden.
  await expect(page.getByText("Supabase (database & auth)").filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Not configured").filter({ visible: true }).first()).toBeVisible();
});

test("layout has no horizontal overflow", async ({ page }) => {
  for (const path of ["/dashboard", "/jobs", "/settings", "/pipeline"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test("desktop sidebar collapses to icons", async ({ page, isMobile }) => {
  test.skip(isMobile, "desktop only");
  await page.goto("/dashboard");
  const sidebar = page.locator('[data-slot="sidebar"][data-state]');
  await expect(sidebar).toHaveAttribute("data-state", "expanded");
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await expect(sidebar).toHaveAttribute("data-state", "collapsed");
});

test("unknown routes return 404", async ({ page }) => {
  const response = await page.goto("/does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("keyboard users can skip to the main content", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard navigation is checked on desktop");
  await page.goto("/dashboard");
  // Keys pressed within milliseconds of load (before hydration) can be swallowed; real users are slower.
  await page.waitForLoadState("networkidle");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
});
