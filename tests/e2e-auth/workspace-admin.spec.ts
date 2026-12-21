import { expect, test } from "@playwright/test";

import { signIn, signOut, visibleMain } from "./helpers";

// Runs last (file order): vacancies, matches, an import and automation runs exist.

test("analytics show yield, conversion, scores, sources and data quality", async ({ page }) => {
  await signIn(page, "viewer@example.com", "/analytics");
  const main = visibleMain(page);
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("Analytics");
  await expect(
    main.getByRole("list", { name: "New candidate profiles per week" }).getByRole("listitem"),
  ).toHaveCount(12);
  await expect(main).toContainText("Target 10–25");
  const funnel = main.getByRole("list", { name: "Matches that reached each stage" });
  await expect(funnel.getByRole("listitem")).toHaveCount(8);
  await expect(funnel.getByRole("listitem").first()).toContainText("100%");
  await expect(
    main.getByRole("list", { name: "Matches per score band" }).getByRole("listitem"),
  ).toHaveCount(5);
  await expect(main.getByRole("table", { name: "Source performance" })).toContainText(
    "Event or job-fair contact list shared with permission",
  );
  await expect(main.getByLabel("Data quality")).toContainText("With work experience");

  // Every chart has a table view.
  await main.getByText("Show as table").first().click();
  await expect(main.getByRole("table").filter({ hasText: "Profiles" }).first()).toBeVisible();
});

test("recruiters cannot export candidate data or open the audit log", async ({ page }) => {
  await signIn(page, "recruiter@example.com", "/candidates");
  const main = visibleMain(page);
  await main.getByRole("link", { name: "Demo profile 01" }).first().click();
  await expect(visibleMain(page).getByRole("heading", { level: 1 })).toHaveText("Demo profile 01");
  await expect(page.getByRole("link", { name: /Export all data/ })).toHaveCount(0);
  const id = page.url().split("/candidates/")[1];
  const response = await page.request.get(`/api/candidates/${id}/export`);
  expect(response.status()).toBe(403);
  await page.goto("/settings/audit");
  await expect(visibleMain(page)).toContainText("Only admins can read the audit log.");
});

test("admin exports a candidate's data and the export is audited", async ({ page }) => {
  await signIn(page, "admin@example.com", "/candidates");
  await visibleMain(page).getByRole("link", { name: "Demo profile 01" }).first().click();
  const main = visibleMain(page);
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("Demo profile 01");
  const link = main.getByRole("link", { name: /Export all data/ });
  const href = await link.getAttribute("href");
  expect(href).toMatch(/^\/api\/candidates\/[0-9a-f-]{36}\/export$/);

  const response = await page.request.get(href!);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-disposition"]).toContain("attachment");
  const body = await response.json();
  expect(body.candidate.full_name).toBe("Demo profile 01");
  expect(body).toHaveProperty("sources");
  expect(body).toHaveProperty("vacancyMatches");
  expect(body).toHaveProperty("consentAndPrivacyNotices");

  await page.goto("/settings");
  await visibleMain(page).getByRole("link", { name: "Open audit log" }).click();
  const audit = visibleMain(page);
  await expect(audit.getByRole("heading", { level: 1 })).toHaveText("Audit log");
  await audit.getByLabel("Action").selectOption("export");
  await audit.getByRole("button", { name: "Filter" }).click();
  await expect(page).toHaveURL(/action=export/);
  const rows = visibleMain(page).getByRole("table", { name: "Audit entries" }).getByRole("row");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(1)).toContainText("Data exported");
  await expect(rows.nth(1)).toContainText("Local Admin");
  await expect(rows.nth(1)).toContainText("purpose: data_subject_request");
  // Changed fields are listed by name, never with their values.
  await page.goto("/settings/audit?entity=candidates");
  const candidateEntries = visibleMain(page).getByRole("table", { name: "Audit entries" });
  await expect(candidateEntries).toContainText("Created");
  await expect(candidateEntries).not.toContainText("Demo profile");
  await signOut(page);

  await signIn(page, "other-admin@example.com", "/settings/audit?action=export");
  await expect(visibleMain(page)).toContainText("No audit entries match these filters.");
});

test("admin undoes an import: untouched profiles go, the run log stays", async ({ page }) => {
  await signIn(page, "admin@example.com", "/sourcing");
  await visibleMain(page).getByRole("link", { name: "event-ghent.csv" }).click();
  const main = visibleMain(page);
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("event-ghent.csv");
  const form = page.getByRole("form", { name: "Undo import" });
  await form.getByRole("button", { name: "Remove imported profiles" }).click();
  await expect(form.getByLabel("Type undo to confirm")).toBeFocused();
  await form.getByLabel("Type undo to confirm").fill("undo");
  await form.getByRole("button", { name: "Remove imported profiles" }).click();
  await expect(form.getByRole("status")).toHaveText(/^\d+ profiles? removed\./);
  await expect(main.getByRole("list", { name: "Row results" })).toContainText(
    "Profile removed when the import was undone.",
  );

  await page.goto("/candidates?q=Lotte");
  await expect(visibleMain(page).getByRole("link", { name: "Lotte Wouters" })).toHaveCount(0);
  await page.goto("/settings/audit?action=undo_import");
  await expect(visibleMain(page).getByRole("table", { name: "Audit entries" })).toContainText(
    "Import undone",
  );
});

test("health check and security headers", async ({ request }) => {
  const health = await request.get("/api/health");
  expect(health.status()).toBe(200);
  expect(await health.json()).toMatchObject({ status: "ok", database: "ok" });

  const page = await request.get("/sign-in");
  const headers = page.headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["content-security-policy"]).toContain("object-src 'none'");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["strict-transport-security"]).toContain("max-age=");
  expect(headers["x-powered-by"]).toBeUndefined();
});
