import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { checkAutomationAuth } from "@/lib/automation/auth";
import {
  summaryLines,
  targetStatus,
  weeklySummarySchema,
  type WeeklySummary,
} from "@/lib/automation/summary";
import { isoWeekKey, manualRunKey, weeklyRunKey } from "@/lib/automation/week";

const SECRET = "s".repeat(40);

describe("automation week keys", () => {
  it("uses ISO weeks", () => {
    expect(isoWeekKey(new Date("2026-12-21T12:00:00Z"))).toBe("2026-W52");
    expect(isoWeekKey(new Date("2026-01-01T12:00:00Z"))).toBe("2026-W01");
    // 1 January 2027 is a Friday: it belongs to the last week of 2026.
    expect(isoWeekKey(new Date("2027-01-01T12:00:00Z"))).toBe("2026-W53");
    expect(isoWeekKey(new Date("2021-01-03T12:00:00Z"))).toBe("2020-W53");
  });

  it("uses Brussels time, not the server's", () => {
    // Sunday 23:30 UTC is already Monday 00:30 in Brussels (winter time).
    expect(isoWeekKey(new Date("2026-12-27T23:30:00Z"))).toBe("2026-W53");
    expect(isoWeekKey(new Date("2026-12-27T23:30:00Z"), "UTC")).toBe("2026-W52");
  });

  it("builds run keys in the format the database accepts", () => {
    expect(weeklyRunKey(new Date("2026-12-21T06:00:00Z"))).toMatch(/^weekly:[0-9]{4}-W[0-9]{2}$/);
    expect(manualRunKey("2b0c3f2e-0001-4c1a-9f00-000000000001")).toBe(
      "manual:2b0c3f2e-0001-4c1a-9f00-000000000001",
    );
  });
});

describe("automation endpoint authentication", () => {
  it("is switched off without a usable secret", () => {
    expect(checkAutomationAuth(`Bearer ${SECRET}`, undefined)).toBe("not_configured");
    expect(checkAutomationAuth("Bearer short", "short")).toBe("not_configured");
  });

  it("accepts only the exact bearer secret", () => {
    expect(checkAutomationAuth(`Bearer ${SECRET}`, SECRET)).toBe("ok");
    expect(checkAutomationAuth(`bearer ${SECRET}`, SECRET)).toBe("ok");
    expect(checkAutomationAuth(null, SECRET)).toBe("unauthorized");
    expect(checkAutomationAuth(SECRET, SECRET)).toBe("unauthorized");
    expect(checkAutomationAuth(`Bearer ${SECRET}x`, SECRET)).toBe("unauthorized");
    expect(checkAutomationAuth(`Basic ${SECRET}`, SECRET)).toBe("unauthorized");
    expect(checkAutomationAuth("Bearer ", SECRET)).toBe("unauthorized");
  });
});

const summary: WeeklySummary = {
  periodStart: "2026-12-14T06:00:00.000Z",
  periodEnd: "2026-12-21T06:00:00.000Z",
  newCandidates: 12,
  newCandidatesByProvider: [{ provider: "Referral list", count: 12 }],
  target: { min: 10, max: 25 },
  awaitingReview: 1,
  importRowsNeedingReview: 2,
  privacyNoticesPending: 12,
  privacyNoticesOverdue: 0,
  retentionExpired: 0,
  overdueTasks: 3,
  openVacancies: 2,
  lowFlowVacancies: [{ title: "Cleanroom Validation Engineer", newMatches: 0 }],
  assessments: { enabled: true, assessed: 4, failed: 1 },
  sources: { apiAdapters: 0, note: "No authorized API source is approved yet." },
};

describe("weekly summary", () => {
  it("compares new profiles with the 10–25 target", () => {
    expect(targetStatus(9)).toBe("below");
    expect(targetStatus(10)).toBe("within");
    expect(targetStatus(25)).toBe("within");
    expect(targetStatus(26)).toBe("above");
  });

  it("writes a counts-only message", () => {
    expect(weeklySummarySchema.parse(summary)).toEqual(summary);
    const text = summaryLines(summary).join("\n");
    expect(text).toContain("New candidate profiles: 12 (target 10–25: within)");
    expect(text).toContain("Waiting for recruiter review: 1 match");
    expect(text).toContain("4 stored, 1 failed");
    expect(text).toContain("Cleanroom Validation Engineer: 0");
    expect(text).toContain("Every decision stays with a recruiter.");
  });

  it("refuses summaries with unexpected shapes", () => {
    expect(weeklySummarySchema.safeParse({ ...summary, newCandidates: -1 }).success).toBe(false);
  });
});

describe("n8n workflow export", () => {
  const file = path.join(process.cwd(), "workflows/n8n/weekly-automation.json");
  const raw = readFileSync(file, "utf8");
  const workflow = JSON.parse(raw) as {
    nodes: {
      name: string;
      type: string;
      parameters: Record<string, unknown>;
      credentials?: Record<string, { id: string }>;
    }[];
    connections: Record<string, { main: { node: string }[][] }>;
    settings: { timezone: string };
  };

  it("runs on Monday 07:00 in Brussels time", () => {
    expect(workflow.settings.timezone).toBe("Europe/Brussels");
    const trigger = workflow.nodes.find((n) => n.type === "n8n-nodes-base.scheduleTrigger");
    expect(JSON.stringify(trigger?.parameters)).toContain('"triggerAtDay":[1]');
    expect(JSON.stringify(trigger?.parameters)).toContain('"triggerAtHour":7');
  });

  it("calls the automation endpoint with a header credential", () => {
    const http = workflow.nodes.find((n) => n.type === "n8n-nodes-base.httpRequest");
    expect(http?.parameters.url).toMatch(/\/api\/automation\/run$/);
    expect(http?.parameters.method).toBe("POST");
    expect(http?.credentials?.httpHeaderAuth?.id).toBe("");
  });

  it("only connects nodes that exist", () => {
    const names = new Set(workflow.nodes.map((n) => n.name));
    for (const [from, outputs] of Object.entries(workflow.connections)) {
      expect(names.has(from)).toBe(true);
      for (const target of outputs.main.flat()) expect(names.has(target.node)).toBe(true);
    }
  });

  it("contains no secrets", () => {
    expect(raw).not.toMatch(/Bearer\s+[A-Za-z0-9+/=_-]{16,}/);
    expect(raw).not.toMatch(/sb_secret_|sk-ant-|service_role|eyJhbGci/);
  });
});
