import { expect, test } from "@playwright/test";

import { signIn, visibleMain } from "./helpers";

test("recruiter adds a candidate with provenance, details and duplicate protection", async ({
  page,
}) => {
  await signIn(page, "recruiter@example.com", "/candidates/new");
  const form = page.getByRole("form", { name: "New candidate" });
  await form.getByLabel("Full name").fill("Test Person Alpha");
  await form.getByLabel("How did this profile reach you?").selectOption("referral");
  await form.getByLabel("Current employer").fill("Fictional Pharma NV");
  await form.getByLabel("E-mail").fill("Alpha.Person@Example.com");
  await form.getByLabel("Phone").fill("+32 470 00 00 01");
  await form.getByLabel("Region").selectOption("flanders");
  await form.getByLabel("Dutch").check();
  await form.getByRole("button", { name: "Create candidate" }).click();

  await expect(page).toHaveURL(/\/candidates\/[0-9a-f-]{36}$/);
  const main = visibleMain(page);
  await expect(main.getByRole("heading", { name: "Test Person Alpha", level: 1 })).toBeVisible();
  await expect(main.getByRole("list", { name: "Sources" })).toContainText("Referral");
  await expect(main.getByText("alpha.person@example.com")).toBeVisible();
  await expect(main.getByText("Unknown").first()).toBeVisible();
  const profileUrl = page.url();

  await main.getByRole("button", { name: "Add work experience" }).click();
  const exp = page.getByRole("form", { name: "Add work experience" });
  await exp.getByLabel("Employer").fill("Fictional Pharma NV");
  await exp.getByLabel("Job title").fill("Validation engineer");
  await exp.getByLabel("From").fill("2021-03-01");
  await exp.getByLabel(/Until/).fill("2020-01-01");
  await exp.getByRole("button", { name: "Save experience" }).click();
  await expect(exp.getByText("The end date is before the start date.")).toBeVisible();
  await exp.getByLabel(/Until/).fill("");
  await exp.getByRole("button", { name: "Save experience" }).click();
  await expect(main.getByRole("list", { name: "Work experience" })).toContainText(
    "Validation engineer · Fictional Pharma NV",
  );
  await expect(main.getByRole("list", { name: "Work experience" })).toContainText(
    "Entered by a recruiter",
  );

  const skill = page.getByRole("form", { name: "Add skill" });
  await skill.getByLabel("Skill").fill("GMP Annex 1");
  await skill.getByLabel(/Evidence/).fill("Mentioned in intake call");
  await skill.getByRole("button", { name: "Add skill" }).click();
  await expect(main.getByRole("list", { name: "Skills" })).toContainText("Unverified");

  // Same e-mail: blocked.
  await page.goto("/candidates/new");
  const again = visibleMain(page).getByRole("form", { name: "New candidate" });
  await again.getByLabel("Full name").fill("Someone Else");
  await again.getByLabel("How did this profile reach you?").selectOption("event");
  await again.getByLabel("E-mail").fill("alpha.person@example.com");
  await again.getByRole("button", { name: "Create candidate" }).click();
  await expect(again.getByRole("alert")).toContainText("already has this e-mail address");

  // Same name and employer: warning, then explicit confirmation.
  await again.getByLabel("E-mail").fill("");
  await again.getByLabel("Full name").fill("Test Person Álpha");
  await again.getByLabel("Current employer").fill("fictional pharma nv");
  await again.getByRole("button", { name: "Create candidate" }).click();
  await expect(again.getByRole("alert")).toContainText("same company already exists");
  await again.getByLabel(/This is a different person/).check();
  await again.getByRole("button", { name: "Create candidate" }).click();
  await expect(page).toHaveURL(/\/candidates\/[0-9a-f-]{36}$/);
  expect(page.url()).not.toBe(profileUrl);

  // Search finds both; deleting needs explicit confirmation.
  await page.goto("/candidates?q=Person");
  await expect(visibleMain(page).getByRole("link", { name: /Test Person/ })).toHaveCount(2);
  await page.goto(profileUrl);
  await visibleMain(page).getByRole("button", { name: "Delete candidate…" }).click();
  const del = page.getByRole("form", { name: "Delete candidate" });
  await del.getByRole("button", { name: "Delete permanently" }).click();
  await expect(del.getByText("Type delete to confirm.")).toBeVisible();
  await del.getByLabel(/Type "delete"/).fill("delete");
  await del.getByRole("button", { name: "Delete permanently" }).click();
  await expect(page).toHaveURL(/\/candidates\?deleted=1$/);
  await expect(
    visibleMain(page).getByRole("link", { name: "Test Person Alpha", exact: true }),
  ).toHaveCount(0);
});

test("viewers read candidate profiles without edit controls", async ({ page }) => {
  await signIn(page, "viewer@example.com", "/candidates");
  await expect(page.getByRole("link", { name: "New candidate" })).toHaveCount(0);
  await visibleMain(page).getByRole("link", { name: "Demo profile 01" }).click();
  const main = visibleMain(page);
  await expect(main.getByRole("list", { name: "Sources" })).toBeVisible();
  await expect(main.getByRole("link", { name: "Edit" })).toHaveCount(0);
  await expect(main.getByRole("button", { name: "Delete candidate…" })).toHaveCount(0);
  await expect(main.getByRole("form", { name: "Add skill" })).toHaveCount(0);
});
