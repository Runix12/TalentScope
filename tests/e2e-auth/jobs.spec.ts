import { expect, test } from "@playwright/test";

import { signIn, visibleMain } from "./helpers";

test("recruiter creates, edits, opens and closes a vacancy with requirements", async ({ page }) => {
  await signIn(page, "recruiter@example.com", "/jobs");
  await expect(page.getByRole("link", { name: "Cleanroom Project Engineer" })).toBeVisible();
  await page.getByRole("link", { name: "New vacancy" }).click();

  const form = page.getByRole("form", { name: "New vacancy" });
  await form.getByRole("button", { name: /Create vacancy/ }).click();
  // Browser validation keeps the empty form from submitting.
  await expect(page).toHaveURL(/\/jobs\/new$/);

  await form.getByLabel("Job title").fill("HVAC Commissioning Engineer");
  await form.getByLabel("Function group").selectOption("commissioning_validation");
  await form.getByLabel("Region").selectOption("flanders");
  await form.getByLabel("Location").fill("Ghent area");
  await form.getByLabel("Dutch").check();
  await form.getByLabel("English").check();
  await form.getByRole("button", { name: /Create vacancy/ }).click();

  await expect(page).toHaveURL(/\/jobs\/[0-9a-f-]{36}$/);
  const main = visibleMain(page);
  await expect(main.getByRole("heading", { name: "HVAC Commissioning Engineer", level: 1 })).toBeVisible();
  await expect(main.locator("h1 ~ [data-slot=badge]")).toHaveText("Draft");
  await expect(main.getByText("Dutch, English")).toBeVisible();

  const req = page.getByRole("form", { name: "Add requirement" });
  await req.getByLabel("Requirement").fill("Commissioning of cleanroom HVAC systems");
  await req.getByRole("button", { name: "Add" }).click();
  await expect(page.getByRole("list", { name: "Requirements" })).toContainText("Commissioning of cleanroom HVAC systems");
  await req.getByLabel("Requirement").fill("French");
  await req.getByLabel("Type").selectOption("nice");
  await req.getByRole("button", { name: "Add" }).click();
  await expect(page.getByRole("list", { name: "Requirements" })).toContainText("Nice-to-have");

  const statusBadge = main.locator("h1 ~ [data-slot=badge]");
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await expect(statusBadge).toHaveText("Open");
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(statusBadge).toHaveText("Paused");

  await page.getByRole("link", { name: "Edit" }).click();
  const edit = page.getByRole("form", { name: "Edit vacancy" });
  await edit.getByRole("textbox", { name: /Job title/ }).fill("HVAC Commissioning Engineer (pharma)");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(main.getByRole("heading", { name: "HVAC Commissioning Engineer (pharma)", level: 1 })).toBeVisible();

  await page.goto("/jobs?status=paused");
  await expect(page.getByRole("link", { name: "HVAC Commissioning Engineer (pharma)" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Cleanroom Project Engineer" })).toHaveCount(0);
});

test("viewers can read vacancies but not change them", async ({ page }) => {
  await signIn(page, "viewer@example.com", "/jobs");
  await expect(page.getByRole("link", { name: "New vacancy" })).toHaveCount(0);
  await page.getByRole("link", { name: "Cleanroom Project Engineer" }).click();
  await expect(visibleMain(page).getByText("Unknown").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit" })).toHaveCount(0);
  await expect(page.getByRole("form", { name: "Add requirement" })).toHaveCount(0);
  await page.goto("/jobs/new");
  await expect(page).toHaveURL(/\/jobs$/);
});

test("another organization's vacancy is not found", async ({ page }) => {
  await signIn(page, "other-admin@example.com", "/jobs");
  await expect(page.getByRole("link", { name: "Isolation check vacancy (fictional)" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Cleanroom Project Engineer" })).toHaveCount(0);
  await page.goto("/jobs/c0000000-0000-4000-8000-000000000001");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});
