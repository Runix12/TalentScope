import { expect, test } from "@playwright/test";

import { LOCAL_AUTOMATION_SECRET } from "../../scripts/local-supabase.mjs";
import { ORG_A, signIn, signOut, visibleMain } from "./helpers";

// Runs after the other signed-in specs (file order), so vacancies with approved
// requirements and waiting matches exist. AI output comes from the local fixture provider.

test("admin controls the weekly automation; viewers only read it", async ({ page }) => {
  await signIn(page, "admin@example.com", "/settings");
  const form = page.getByRole("form", { name: "Automation settings" });
  await expect(form.getByLabel("Run every week")).not.toBeChecked();
  await form.getByLabel("Run every week").check();
  await form.getByLabel("Maximum AI assessments per run").fill("5");
  await form.getByRole("button", { name: "Save automation settings" }).click();
  await expect(form.getByRole("status")).toHaveText(
    "Automation settings saved. The weekly run is on.",
  );
  await signOut(page);

  await signIn(page, "viewer@example.com", "/settings");
  const main = visibleMain(page);
  await expect(main.getByRole("heading", { name: "Weekly automation" })).toBeVisible();
  await expect(page.getByRole("form", { name: "Automation settings" })).toHaveCount(0);
  await expect(main.getByText("Maximum per run")).toBeVisible();
  await page.goto("/sourcing");
  await expect(visibleMain(page).getByRole("heading", { name: "Weekly automation" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Run now" })).toHaveCount(0);
});

test("recruiter runs the automation by hand and sees a counts-only summary", async ({ page }) => {
  await signIn(page, "recruiter@example.com", "/sourcing");
  const main = visibleMain(page);
  await expect(main.getByRole("heading", { level: 1 })).toBeVisible();
  await main.getByRole("button", { name: "Run now" }).click();
  await expect(page.getByRole("form", { name: "Run now" }).getByRole("status")).toHaveText(
    "Run completed. The summary is in the run log.",
  );

  const log = main.getByRole("table", { name: "Automation runs" });
  const row = log.getByRole("row").filter({ hasText: "Manual run by Local Recruiter" });
  await expect(row).toContainText("Completed");
  await expect(row).toContainText(/\d+ new · \d+ assessed · \d+ to review/);
  const summary = main.getByRole("region", { name: "Latest run summary" });
  await expect(summary).toContainText("New candidate profiles");
  await expect(summary).toContainText("Target 10–25");
  await expect(summary).toContainText("No authorized API source is approved yet");
  // Counts only: no candidate names in the summary.
  await expect(summary).not.toContainText("Demo profile");

  await page.goto("/dashboard");
  const card = visibleMain(page).locator("[data-slot=card]").filter({ hasText: "Weekly summary" });
  await expect(card).toContainText("From the manual run of");
  await expect(card).toContainText("Awaiting recruiter review");
});

test("the n8n endpoint needs the secret and runs a week only once", async ({ request }) => {
  const unauthorized = await request.post("/api/automation/run");
  expect(unauthorized.status()).toBe(401);
  const wrong = await request.post("/api/automation/run", {
    headers: { Authorization: "Bearer wrong-secret-wrong-secret-wrong-secret" },
  });
  expect(wrong.status()).toBe(401);

  const headers = { Authorization: `Bearer ${LOCAL_AUTOMATION_SECRET}` };
  let body: {
    runKey: string;
    done: boolean;
    runs: { id: string; organization: string; status: string; lines: string[] }[];
  } = { runKey: "", done: false, runs: [] };
  for (let attempt = 0; attempt < 5 && !body.done; attempt++) {
    const response = await request.post("/api/automation/run", { headers });
    expect(response.status()).toBe(200);
    body = await response.json();
  }
  expect(body.done).toBe(true);
  expect(body.runKey).toMatch(/^weekly:\d{4}-W\d{2}$/);
  // Only organization A switched the weekly run on.
  expect(body.runs).toHaveLength(1);
  expect(body.runs[0].organization).toBe(ORG_A);
  expect(body.runs[0].status).toBe("completed");
  expect(body.runs[0].lines.join("\n")).toContain("New candidate profiles:");

  const again = await (await request.post("/api/automation/run", { headers })).json();
  expect(again.runs).toHaveLength(1);
  expect(again.runs[0].id).toBe(body.runs[0].id);
});

test("another organization sees none of these runs", async ({ page }) => {
  await signIn(page, "other-admin@example.com", "/sourcing");
  const main = visibleMain(page);
  await expect(main.getByRole("heading", { name: "Weekly automation" })).toBeVisible();
  await expect(main).toContainText("No automation runs yet.");
  await expect(main).toContainText("Paused.");
});
