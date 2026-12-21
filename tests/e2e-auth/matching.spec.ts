import { expect, test } from "@playwright/test";

import { signIn, signOut, visibleMain } from "./helpers";

// Uses the deterministic fixture provider (local stack only), never the live API.
const JOB_1 = "/jobs/c0000000-0000-4000-8000-000000000001";

test("recruiter runs an explainable AI match; the stage is never changed", async ({ page }) => {
  await signIn(page, "recruiter@example.com", "/matching");
  let main = visibleMain(page);
  await expect(main.getByRole("complementary", { name: "How to use match scores" })).toBeVisible();
  const job = main.locator("[data-slot=card]").filter({ hasText: "Cleanroom Project Engineer" });
  await expect(job).toContainText("No approved requirements yet");
  await job.getByRole("link", { name: "Demo profile 01" }).click();

  // Without approved requirements there is nothing to match against.
  main = visibleMain(page);
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(
    "Demo profile 01 – Cleanroom Project Engineer",
  );
  await expect(main).toContainText("The vacancy has no approved requirements yet");
  await expect(main.getByRole("button", { name: "Run AI match" })).toHaveCount(0);
  const matchUrl = page.url();

  await page.goto(JOB_1);
  const req = page.getByRole("form", { name: "Add requirement" });
  await req.getByLabel("Requirement").fill("Cleanroom construction projects");
  await req.getByRole("button", { name: "Add" }).click();
  await expect(req.getByRole("status")).toHaveText("Requirement added.");

  await page.goto(matchUrl);
  main = visibleMain(page);
  await main.getByRole("button", { name: "Run AI match" }).click();
  await expect(
    page.getByRole("form", { name: "Run AI match assessment" }).getByRole("status"),
  ).toHaveText(
    "Assessment stored: score 60 (low confidence). Review the evidence before acting on it.",
  );

  // Score, confidence, coverage, versions and the evidence per criterion.
  await expect(main.getByText("60.0 / 100")).toBeVisible();
  await expect(main.getByText("low confidence", { exact: true })).toBeVisible();
  await expect(main).toContainText("evidence for 40% of the weighted criteria");
  await expect(main).toContainText("score match-score-v1 · model fixture-local-test");
  const criteria = main.getByRole("list", { name: "Criteria" });
  await expect(criteria.getByRole("listitem")).toHaveCount(6);
  await expect(
    criteria.getByRole("listitem").filter({ hasText: "Industry relevance" }),
  ).toContainText("Headline: Project engineer, cleanroom construction");
  // Missing data is unknown, not a mismatch.
  await expect(
    criteria.getByRole("listitem").filter({ hasText: "Relevant work experience" }),
  ).toContainText("Unknown");
  await expect(main.getByRole("list", { name: "Requirement coverage" })).toContainText(
    "Cleanroom construction projects",
  );
  await expect(main.getByRole("note")).toHaveCount(0);

  // The pipeline stage is untouched; the score shows up in the overview.
  await expect(main.getByText("To review").first()).toBeVisible();
  await page.goto("/matching");
  await expect(
    visibleMain(page).getByRole("list", {
      name: "Scored candidates for Cleanroom Project Engineer",
    }),
  ).toContainText("60.0 / 100");

  // A changed vacancy makes the assessment outdated.
  await page.goto(JOB_1);
  await page
    .getByRole("form", { name: "Add requirement" })
    .getByLabel("Requirement")
    .fill("ISO 14644");
  await page
    .getByRole("form", { name: "Add requirement" })
    .getByRole("button", { name: "Add" })
    .click();
  await expect(page.getByRole("form", { name: "Add requirement" }).getByRole("status")).toHaveText(
    "Requirement added.",
  );
  await page.goto(matchUrl);
  await expect(visibleMain(page).getByRole("note")).toContainText("changed since this assessment");

  await signOut(page);
});

test("viewer reads match assessments but cannot run them", async ({ page }) => {
  await signIn(page, "viewer@example.com", "/matching");
  await visibleMain(page).getByRole("link", { name: "Demo profile 01" }).first().click();
  await expect(page).toHaveURL(/\/matching\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: /^Demo profile 01 – / })).toBeVisible();
  const main = visibleMain(page);
  // The previous route stays mounted (hidden) inside <main>; only check what is shown.
  await expect(main.getByText("60.0 / 100").filter({ visible: true })).toBeVisible();
  await expect(main.getByRole("button").filter({ visible: true })).toHaveCount(0);
});

test("another organization cannot open a match assessment", async ({ page }) => {
  await signIn(page, "recruiter@example.com", "/matching");
  await visibleMain(page).getByRole("link", { name: "Demo profile 01" }).first().click();
  await expect(page).toHaveURL(/\/matching\/[0-9a-f-]{36}$/);
  const url = page.url();
  await signOut(page);
  await signIn(page, "other-admin@example.com", "/matching");
  await expect(visibleMain(page).getByRole("heading", { name: "Matching", level: 1 })).toBeVisible();
  await expect(visibleMain(page).getByRole("link", { name: "Demo profile 01" })).toHaveCount(0);
  await page.goto(url);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});
