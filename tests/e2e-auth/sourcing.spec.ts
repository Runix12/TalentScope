import { expect, test, type Page } from "@playwright/test";

import { signIn, signOut, visibleMain } from "./helpers";

const CQV_JOB = "/jobs/c0000000-0000-4000-8000-000000000002";

// A Belgian Excel export: semicolons, Dutch headers, an ignored column.
const CSV = [
  "Voornaam;Achternaam;E-mail;Functie;Bedrijf;Regio;Talen;Skills;Geboortedatum",
  "Lotte;Wouters;lotte.wouters@example.test;Validation engineer;Example Pharma NV;Vlaanderen;Nederlands, Engels;GMP, CQV;1990-05-01",
  "Demo profile;02;;Validation engineer;;;;;",
  ";;nobody@example.test;Engineer;;;;;",
  "Lotte;Wouters;lotte.wouters@example.test;Validation engineer;Example Pharma NV;Vlaanderen;;;",
].join("\r\n");

async function importFile(page: Page) {
  const form = page.getByRole("form", { name: "Import candidates" });
  await expect(form.getByLabel("Vacancy")).toHaveValue("c0000000-0000-4000-8000-000000000002");
  await form
    .getByLabel("Where does this file come from?")
    .selectOption({ label: "Event or job-fair contact list shared with permission" });
  await form.getByLabel("Note (optional)").fill("Cleanroom event Ghent");
  await form.getByLabel("CSV file").setInputFiles({
    name: "event-ghent.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(CSV, "utf8"),
  });
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: "Import candidates" }).click();
}

test("recruiter imports a file: logged per row, deduplicated, never beyond Discovered", async ({
  page,
}) => {
  await signIn(page, "recruiter@example.com", CQV_JOB);
  await visibleMain(page).getByRole("link", { name: "Import candidates" }).click();
  await expect(page).toHaveURL(/\/sourcing\/new\?job=/);
  await importFile(page);

  await expect(page).toHaveURL(/\/sourcing\/[0-9a-f-]{36}$/);
  const runUrl = page.url();
  const main = visibleMain(page);
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("event-ghent.csv");
  await expect(main.getByText("Completed", { exact: true })).toBeVisible();
  const counts = main.getByLabel("Run counts");
  await expect(counts).toContainText("Rows read3");
  await expect(counts).toContainText("New profiles1");
  await expect(counts).toContainText("Known or to review2");

  const rows = main.getByRole("list", { name: "Row results" });
  await expect(rows.getByRole("listitem")).toHaveCount(4);
  await expect(rows.getByRole("listitem").filter({ hasText: "Needs review" })).toContainText(
    "Possible duplicate of Demo profile 02",
  );
  await expect(rows.getByRole("listitem").filter({ hasText: "No name." })).toContainText(
    "Not imported",
  );
  await expect(rows.getByRole("listitem").filter({ hasText: "Already known" })).toContainText(
    "Lotte Wouters",
  );
  await expect(main).toContainText("Columns read");
  await expect(main).not.toContainText("1990");

  // The new profile: provenance, pending privacy notice, stage Discovered.
  await rows.getByRole("listitem").getByRole("link", { name: "Lotte Wouters" }).first().click();
  const profile = visibleMain(page);
  await expect(profile.getByRole("heading", { level: 1 })).toHaveText("Lotte Wouters");
  await expect(profile.getByRole("list", { name: "Sources" })).toContainText(
    "Event or job-fair contact list shared with permission",
  );
  await expect(profile.getByRole("list", { name: "Privacy records" })).toContainText(
    "Privacy notice not sent yet",
  );
  await expect(profile.getByRole("list", { name: "Linked vacancies" })).toContainText(
    "CQV / Validation Engineer",
  );
  await expect(profile.getByRole("list", { name: "Linked vacancies" })).toContainText("Discovered");
  await expect(profile.getByRole("list", { name: "Skills" })).toContainText("GMP");

  // The same file again is recognised; nothing is imported twice.
  await page.goto(`/sourcing/new?job=c0000000-0000-4000-8000-000000000002`);
  await importFile(page);
  await expect(page).toHaveURL(`${runUrl}?already=1`);
  await expect(visibleMain(page).getByRole("status")).toContainText(
    "already imported for this vacancy",
  );
  await page.goto("/sourcing");
  await expect(
    visibleMain(page).getByRole("table", { name: "Sourcing runs" }).getByRole("row"),
  ).toHaveCount(2);

  await signOut(page);
});

test("a file without a name column fails with a clear log", async ({ page }) => {
  await signIn(page, "recruiter@example.com", "/sourcing/new");
  const form = page.getByRole("form", { name: "Import candidates" });
  await form.getByLabel("Vacancy").selectOption({ label: "Cleanroom Project Engineer" });
  await form
    .getByLabel("Where does this file come from?")
    .selectOption({ label: "Referral list from employees" });
  await form.getByLabel("CSV file").setInputFiles({
    name: "no-names.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Email\nsomeone@example.test\n", "utf8"),
  });
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: "Import candidates" }).click();
  await expect(page).toHaveURL(/\/sourcing\/[0-9a-f-]{36}$/);
  const main = visibleMain(page);
  await expect(main.getByText("Failed", { exact: true })).toBeVisible();
  await expect(main.getByRole("alert")).toContainText("The file needs a name column");
});

test("viewers read runs but cannot import; other organizations cannot see them", async ({
  page,
}) => {
  await signIn(page, "viewer@example.com", "/sourcing");
  const main = visibleMain(page);
  await expect(main.getByRole("link", { name: "Import candidates" })).toHaveCount(0);
  await main.getByRole("link", { name: "event-ghent.csv" }).click();
  await expect(page).toHaveURL(/\/sourcing\/[0-9a-f-]{36}$/);
  const runUrl = page.url();
  await page.goto("/sourcing/new");
  await expect(page).toHaveURL(/\/sourcing$/);
  await signOut(page);

  await signIn(page, "other-admin@example.com", "/sourcing");
  await expect(
    visibleMain(page).getByRole("heading", { name: "Sourcing", level: 1 }),
  ).toBeVisible();
  await expect(visibleMain(page).getByRole("link", { name: "event-ghent.csv" })).toHaveCount(0);
  await page.goto(runUrl);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});
