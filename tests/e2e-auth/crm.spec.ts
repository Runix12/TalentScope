import { expect, test } from "@playwright/test";

import { signIn, visibleMain } from "./helpers";

const PROFILE_03 = "/candidates/d0000000-0000-4000-8000-000000000003";
const CQV_JOB = "c0000000-0000-4000-8000-000000000002";

test("recruiter links, moves and follows up a candidate with a full history", async ({ page }) => {
  await signIn(page, "recruiter@example.com", PROFILE_03);
  const main = visibleMain(page);
  const linked = main.getByRole("list", { name: "Linked vacancies" });
  await expect(linked).toContainText("CQV / Validation Engineer");

  // Link to a second vacancy.
  await main.getByRole("button", { name: "Link to a vacancy" }).click();
  const link = page.getByRole("form", { name: "Link to a vacancy" });
  await link.getByLabel("Vacancy").selectOption({ label: "Cleanroom Project Engineer" });
  await link.getByRole("button", { name: "Link candidate" }).click();
  await expect(link.getByRole("status")).toContainText("Linked in stage To review");
  await expect(linked).toContainText("Cleanroom Project Engineer");

  // Move with a reason; the note and the history are kept.
  const move = page.getByRole("form", {
    name: "Change stage for Demo profile 03 – CQV / Validation Engineer",
  });
  await move.getByLabel("Move to stage").selectOption("shortlisted");
  await move.getByLabel(/Reason or note/).fill("Strong Annex 1 background");
  await move.getByRole("button", { name: "Move" }).click();
  await expect(move.getByRole("status")).toHaveText("Moved to Shortlisted.");
  await main
    .getByText(/Stage history/)
    .first()
    .click();
  await expect(
    main.getByRole("list", { name: "Stage history for CQV / Validation Engineer" }),
  ).toContainText("Discovered → Shortlisted · Local Recruiter");
  await expect(main.getByRole("list", { name: "Activities" })).toContainText(
    "Stage → Shortlisted: Strong Annex 1 background",
  );

  // Log a contact moment.
  await main.getByRole("button", { name: "Log activity" }).click();
  const activity = page.getByRole("form", { name: "Log activity" });
  await activity.getByLabel("Type").selectOption("call");
  await activity.getByLabel("Notes").fill("Intro call, open to a move in Q2");
  await activity.getByRole("button", { name: "Save activity" }).click();
  await expect(activity.getByRole("status")).toContainText("retention period restarts");
  await expect(main.getByRole("list", { name: "Activities" })).toContainText(
    "Intro call, open to a move in Q2",
  );

  // Task: create, complete.
  await main.getByRole("button", { name: "Add task" }).click();
  const task = page.getByRole("form", { name: "Add task" });
  await task.getByRole("button", { name: "Save task" }).click();
  await expect(task.getByText("Describe the task.")).toBeVisible();
  await task.getByLabel("Task").fill("Send job description");
  await task.getByLabel("Assigned to").selectOption({ label: "Local Recruiter" });
  await task.getByRole("button", { name: "Save task" }).click();
  const tasks = main.getByRole("list", { name: "Tasks" });
  await expect(tasks).toContainText("Send job description");
  await tasks.getByRole("button", { name: "Done: Send job description" }).click();
  await expect(tasks.getByRole("button", { name: "Reopen: Send job description" })).toBeVisible();

  // GDPR record: notice date required when "sent"; objection shows a warning.
  await main.getByRole("button", { name: "Record legal basis" }).click();
  const consent = page.getByRole("form", { name: "Record legal basis" });
  await consent.getByLabel("Purpose").fill("Recruitment for cleanroom engineering roles");
  await consent.getByLabel("Privacy notice").selectOption("sent");
  await consent.getByRole("button", { name: "Save record" }).click();
  await expect(consent.getByText("Enter when the notice was sent.")).toBeVisible();
  await consent.getByLabel("Notice sent on").fill("2026-12-01");
  await consent.getByRole("button", { name: "Save record" }).click();
  const records = main.getByRole("list", { name: "Privacy records" });
  await expect(records).toContainText("Legitimate interest · Privacy notice sent on 1 Dec 2026");
  await records.getByRole("button", { name: "Record objection" }).click();
  await expect(main.getByRole("note")).toContainText("objected or withdrew consent");

  // The board shows the candidate in the new column.
  await page.goto(`/pipeline/${CQV_JOB}`);
  const board = visibleMain(page);
  await expect(board.getByRole("list", { name: "Shortlisted candidates" })).toContainText(
    "Demo profile 03",
  );
  await expect(board.getByRole("list", { name: "Discovered candidates" })).toContainText(
    "Demo profile 02",
  );
  await page.goto("/pipeline");
  await expect(
    visibleMain(page).getByRole("table", { name: "Pipeline per vacancy" }),
  ).toContainText("CQV / Validation Engineer");
});

test("viewers see the pipeline and CRM history but cannot change it", async ({ page }) => {
  await signIn(page, "viewer@example.com", `/pipeline/${CQV_JOB}`);
  const board = visibleMain(page);
  await expect(board.getByRole("list", { name: "Discovered candidates" })).toContainText(
    "Demo profile 02",
  );
  await expect(board.getByRole("button", { name: "Move" })).toHaveCount(0);

  await page.goto(PROFILE_03);
  const main = visibleMain(page);
  await expect(main.getByRole("list", { name: "Linked vacancies" })).toBeVisible();
  await expect(main.getByRole("button", { name: "Link to a vacancy" })).toHaveCount(0);
  await expect(main.getByRole("button", { name: "Log activity" })).toHaveCount(0);
  await expect(main.getByRole("button", { name: "Add task" })).toHaveCount(0);
  await expect(main.getByRole("button", { name: "Record legal basis" })).toHaveCount(0);
});

test("another organization cannot open this pipeline", async ({ page }) => {
  await signIn(page, "other-admin@example.com", `/pipeline/${CQV_JOB}`);
  await expect(visibleMain(page).getByRole("heading", { name: /not found/i })).toBeVisible();
});
