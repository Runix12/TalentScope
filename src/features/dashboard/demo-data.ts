import type { DashboardData } from "@/features/dashboard/types";

/**
 * DEMO DATA — clearly fictional, shown with a visible "Demo data" badge.
 *
 * - Candidates are anonymous placeholders ("Demo profile 01"); no real or
 *   realistic personal names, employers or contact details.
 * - The source is a fictional demo import; no integration produced these rows.
 * - Metrics are computed against a fixed reference date so the demo is stable.
 *
 * Replaced by Supabase queries in Phase 3.
 */
const DEMO_SOURCE = "Demo import (no live source)";

export const DEMO_DASHBOARD_DATA: DashboardData = {
  isDemo: true,
  referenceDate: "2026-12-16",
  vacancies: [
    { id: "demo-job-1", title: "Cleanroom Project Engineer", functionGroup: "project_management", region: "flanders", location: "Antwerp area", status: "open", openedOn: "2026-11-03" },
    { id: "demo-job-2", title: "CQV / Validation Engineer", functionGroup: "commissioning_validation", region: "flanders", location: "Ghent area", status: "open", openedOn: "2026-11-17" },
    { id: "demo-job-3", title: "HVAC Engineer — Controlled Environments", functionGroup: "engineering", region: "brussels", location: "Brussels", status: "open", openedOn: "2026-12-01" },
    { id: "demo-job-4", title: "Field Service Technician", functionGroup: "installation_site", region: "wallonia", location: "Liège area", status: "open", openedOn: "2026-12-08" },
    { id: "demo-job-5", title: "Sales Engineer Cleanroom Solutions", functionGroup: "sales_business_development", region: "flanders", location: "Leuven area", status: "paused", openedOn: "2026-10-20" },
    { id: "demo-job-6", title: "QA Specialist (GMP)", functionGroup: "quality_compliance", region: "wallonia", location: "Charleroi area", status: "closed", openedOn: "2026-09-15" },
  ],
  candidates: [
    { id: "demo-cand-01", label: "Demo profile 01", headline: "Project engineer, cleanroom construction (fictional)", functionGroup: "project_management", region: "flanders", vacancyId: "demo-job-1", stage: "to_review", sourceLabel: DEMO_SOURCE, discoveredOn: "2026-12-15" },
    { id: "demo-cand-02", label: "Demo profile 02", headline: "Validation engineer, pharmaceutical facilities (fictional)", functionGroup: "commissioning_validation", region: "flanders", vacancyId: "demo-job-2", stage: "discovered", sourceLabel: DEMO_SOURCE, discoveredOn: "2026-12-15" },
    { id: "demo-cand-03", label: "Demo profile 03", headline: "Qualification engineer (fictional)", functionGroup: "commissioning_validation", region: "unknown", vacancyId: "demo-job-2", stage: "discovered", sourceLabel: DEMO_SOURCE, discoveredOn: "2026-12-14" },
    { id: "demo-cand-04", label: "Demo profile 04", headline: "HVAC design engineer (fictional)", functionGroup: "engineering", region: "brussels", vacancyId: "demo-job-3", stage: "to_review", sourceLabel: DEMO_SOURCE, discoveredOn: "2026-12-14" },
    { id: "demo-cand-05", label: "Demo profile 05", headline: "Field service engineer, air handling (fictional)", functionGroup: "installation_site", region: "wallonia", vacancyId: "demo-job-4", stage: "discovered", sourceLabel: DEMO_SOURCE, discoveredOn: "2026-12-16" },
    { id: "demo-cand-06", label: "Demo profile 06", headline: "Construction project manager (fictional)", functionGroup: "project_management", region: "flanders", vacancyId: "demo-job-1", stage: "shortlisted", sourceLabel: DEMO_SOURCE, discoveredOn: "2026-12-09" },
    { id: "demo-cand-07", label: "Demo profile 07", headline: "CQV engineer (fictional)", functionGroup: "commissioning_validation", region: "flanders", vacancyId: "demo-job-2", stage: "contacted", sourceLabel: DEMO_SOURCE, discoveredOn: "2026-12-02" },
    { id: "demo-cand-08", label: "Demo profile 08", headline: "Mechanical engineer, HVAC (fictional)", functionGroup: "engineering", region: "brussels", vacancyId: "demo-job-3", stage: "to_review", sourceLabel: DEMO_SOURCE, discoveredOn: "2026-12-10" },
    { id: "demo-cand-09", label: "Demo profile 09", headline: "Technical project engineer (fictional)", functionGroup: "project_management", region: "flanders", vacancyId: "demo-job-1", stage: "interview", sourceLabel: DEMO_SOURCE, discoveredOn: "2026-11-24" },
    { id: "demo-cand-10", label: "Demo profile 10", headline: "Sales engineer, controlled environments (fictional)", functionGroup: "sales_business_development", region: "flanders", vacancyId: "demo-job-5", stage: "responded", sourceLabel: DEMO_SOURCE, discoveredOn: "2026-11-12" },
    { id: "demo-cand-11", label: "Demo profile 11", headline: "QA specialist, GMP (fictional)", functionGroup: "quality_compliance", region: "wallonia", vacancyId: "demo-job-6", stage: "hired", sourceLabel: DEMO_SOURCE, discoveredOn: "2026-10-01" },
    { id: "demo-cand-12", label: "Demo profile 12", headline: "Validation specialist (fictional)", functionGroup: "commissioning_validation", region: "unknown", vacancyId: "demo-job-2", stage: "not_interested", sourceLabel: DEMO_SOURCE, discoveredOn: "2026-11-20" },
  ],
  sourcingRuns: [
    { id: "demo-run-5", vacancyId: "demo-job-4", sourceLabel: DEMO_SOURCE, status: "completed", startedAt: "2026-12-16T07:00:00+01:00", profilesFound: 3, newProfiles: 1, duplicatesSkipped: 2 },
    { id: "demo-run-4", vacancyId: "demo-job-2", sourceLabel: DEMO_SOURCE, status: "completed", startedAt: "2026-12-15T07:00:00+01:00", profilesFound: 6, newProfiles: 2, duplicatesSkipped: 4 },
    { id: "demo-run-3", vacancyId: "demo-job-1", sourceLabel: DEMO_SOURCE, status: "completed", startedAt: "2026-12-15T07:00:00+01:00", profilesFound: 4, newProfiles: 1, duplicatesSkipped: 3 },
    { id: "demo-run-2", vacancyId: "demo-job-3", sourceLabel: DEMO_SOURCE, status: "failed", startedAt: "2026-12-14T07:00:00+01:00", profilesFound: 0, newProfiles: 0, duplicatesSkipped: 0 },
    { id: "demo-run-1", vacancyId: "demo-job-3", sourceLabel: DEMO_SOURCE, status: "completed", startedAt: "2026-12-08T07:00:00+01:00", profilesFound: 5, newProfiles: 2, duplicatesSkipped: 3 },
  ],
};
