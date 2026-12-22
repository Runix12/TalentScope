import { expect, test } from "@playwright/test";

import { signIn, visibleMain } from "./helpers";

test("members see their organization's live dashboard, not demo data", async ({ page }) => {
  await signIn(page, "recruiter@example.com", "/dashboard");
  const main = visibleMain(page);
  await expect(main.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await expect(main.getByText("This dashboard shows fictional demo data.")).toHaveCount(0);
  await expect(main.getByRole("heading", { name: "My open tasks" })).toBeVisible();
  await expect(main.getByRole("link", { name: "CQV / Validation Engineer" })).toBeVisible();
  await expect(main.getByRole("link", { name: "Demo profile 02" })).toBeVisible();
  await expect(main.getByText("Isolation check vacancy")).toHaveCount(0);
});

test("global search finds candidates and vacancies of the own organization only", async ({
  page,
}) => {
  await signIn(page, "recruiter@example.com", "/dashboard");
  const box = page.getByRole("searchbox", { name: "Search candidates, vacancies and activities" });
  await box.fill("Demo profile 02");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=Demo\+profile\+02/);
  const main = visibleMain(page);
  await expect(main.getByRole("list", { name: "Candidate results" })).toContainText(
    "Demo profile 02",
  );

  await page.goto("/search?q=Validation");
  await expect(visibleMain(page).getByRole("list", { name: "Vacancy results" })).toContainText(
    "CQV / Validation Engineer",
  );

  await page.goto("/search?q=x");
  await expect(visibleMain(page).getByText("Type at least two characters.")).toBeVisible();
});

test("search in another organization does not reveal these records", async ({ page }) => {
  await signIn(page, "other-admin@example.com", "/search?q=Demo profile");
  await expect(visibleMain(page).getByRole("status")).toHaveText(
    "Nothing found for “Demo profile”.",
  );
});
