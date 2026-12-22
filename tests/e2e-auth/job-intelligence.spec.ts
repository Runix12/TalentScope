import { expect, test } from "@playwright/test";

import { signIn, signOut, visibleMain } from "./helpers";

// Uses the deterministic fixture provider (local stack only), never the live API.
const JOB = "/jobs/c0000000-0000-4000-8000-000000000003";

const DESCRIPTION = [
  "We are looking for a field service technician for our cleanroom installations in Wallonia.",
  "You have at least 3 years of experience with HVAC maintenance.",
  "Experience with GMP cleanrooms is required.",
  "Knowledge of building management systems is a plus.",
  "You speak French fluently; Dutch is a plus.",
].join("\n");

test("recruiter analyses a vacancy and approves only selected proposals", async ({ page }) => {
  await signIn(page, "recruiter@example.com", JOB);
  const main = visibleMain(page);
  const card = main.locator("[data-slot=card]").filter({ hasText: "Job Intelligence" });

  // No description yet: the analysis is blocked, nothing is invented.
  await expect(card).toContainText("Add a description of at least 80 characters");
  await expect(card.getByRole("button", { name: "Analyse vacancy with AI" })).toHaveCount(0);

  await main.getByRole("link", { name: "Edit" }).click();
  await visibleMain(page).getByLabel("Description").fill(DESCRIPTION);
  await visibleMain(page).getByRole("button", { name: /Save/ }).click();
  await expect(page).toHaveURL(new RegExp(`${JOB}$`));

  await card.getByRole("button", { name: "Analyse vacancy with AI" }).click();
  await expect(
    page.getByRole("form", { name: "Analyse vacancy with AI" }).getByRole("status"),
  ).toContainText("Nothing is applied until you approve it");
  await expect(card).toContainText("model fixture-local-test");

  const proposals = card.getByRole("list", { name: "Proposed requirements" });
  await expect(proposals.getByRole("checkbox")).toHaveCount(4);
  await expect(proposals).toContainText("Experience with GMP cleanrooms is required.");
  // Nothing was applied yet.
  await expect(main.getByRole("list", { name: "Requirements", exact: true })).toHaveCount(0);
  await expect(main.getByText("None approved")).toBeVisible();

  // Approve two requirements and one title variant only.
  for (const box of await proposals.getByRole("checkbox").all()) await box.uncheck();
  await proposals.getByRole("checkbox", { name: /GMP cleanrooms/ }).check();
  await proposals.getByRole("checkbox", { name: /3 years/ }).check();
  const terms = card.getByRole("group", { name: "Sourcing terms" });
  for (const box of await terms.getByRole("checkbox").all()) await box.uncheck();
  await terms.getByRole("checkbox", { name: "Field Service Technician", exact: true }).check();
  await card.getByRole("button", { name: "Apply selection" }).click();
  await expect(
    page.getByRole("form", { name: "Approve AI proposals" }).getByRole("status"),
  ).toHaveText("2 requirements added and 1 sourcing keyword approved.");

  const requirements = main.getByRole("list", { name: "Requirements", exact: true });
  await expect(requirements.getByRole("listitem")).toHaveCount(2);
  await expect(requirements).toContainText("Experience with GMP cleanrooms is required.");
  await expect(main.getByLabel("Approved sourcing keywords")).toHaveText(
    "Field Service Technician",
  );
  await expect(main.getByText(/Approved .* by Local Recruiter/)).toBeVisible();
  // Applied proposals are marked and cannot be added twice.
  await expect(proposals.getByRole("checkbox", { name: /GMP cleanrooms/ })).toBeDisabled();

  // Changing the vacancy marks the analysis as outdated.
  await main.getByRole("link", { name: "Edit" }).click();
  await visibleMain(page)
    .getByLabel("Description")
    .fill(`${DESCRIPTION}\nOn-call duty one week per month.`);
  await visibleMain(page).getByRole("button", { name: /Save/ }).click();
  await expect(page).toHaveURL(new RegExp(`${JOB}$`));
  await expect(card).toContainText("The vacancy changed since this analysis");

  await signOut(page);
});

test("viewer sees the analysis but cannot run or apply it", async ({ page }) => {
  await signIn(page, "viewer@example.com", JOB);
  const card = visibleMain(page)
    .locator("[data-slot=card]")
    .filter({ hasText: "Job Intelligence" });
  await expect(card).toContainText("model fixture-local-test");
  await expect(card.getByRole("button")).toHaveCount(0);
  await expect(card.getByRole("checkbox").first()).toBeDisabled();
});
