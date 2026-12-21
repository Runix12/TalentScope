import type { Metadata } from "next";
import { Suspense } from "react";
import { BriefcaseBusiness, ClipboardCheck, Info, UserPlus, Users } from "lucide-react";

import { DemoBadge } from "@/components/common/demo-badge";
import { PageHeader } from "@/components/common/page-header";
import { StatCard } from "@/components/common/stat-card";
import { Skeleton } from "@/components/ui/skeleton";
import { listOpenTasksFor } from "@/features/crm/queries.server";
import { WeeklySummaryCard } from "@/features/automation/components/weekly-summary-card";
import { MyTasks } from "@/features/dashboard/components/my-tasks";
import { RecentDiscoveries } from "@/features/dashboard/components/recent-discoveries";
import { SourcingActivity } from "@/features/dashboard/components/sourcing-activity";
import { VacancyOverview } from "@/features/dashboard/components/vacancy-overview";
import { computeDashboardMetrics, startOfIsoWeek } from "@/features/dashboard/metrics";
import { getDashboardData } from "@/features/dashboard/queries";
import { getAuthContext } from "@/lib/auth/session.server";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard" };

async function DashboardContent() {
  const [data, auth] = await Promise.all([getDashboardData(), getAuthContext()]);
  const tasks = auth.status === "member" ? await listOpenTasksFor(auth.profile.id) : null;
  const metrics = computeDashboardMetrics(data);
  const weekStart = formatDate(startOfIsoWeek(data.referenceDate).toISOString().slice(0, 10));

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`Recruitment overview for the week of ${weekStart}.`}
        meta={data.isDemo ? <DemoBadge /> : null}
      />

      {data.isDemo ? (
        <div
          role="note"
          className="flex items-start gap-3 rounded-lg border border-abn-teal/30 bg-abn-light-cyan/25 p-4 text-sm"
        >
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-abn-navy" />
          <p className="font-light">
            <span className="font-normal text-abn-navy">
              This dashboard shows fictional demo data.
            </span>{" "}
            Nothing is stored in this mode. Profiles are anonymous
            placeholders, not real candidates. Signed-in members see their own organization&apos;s
            data here.
          </p>
        </div>
      ) : null}

      <section aria-label="Key figures" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Active vacancies"
          value={metrics.activeVacancies}
          hint="Status: open"
          icon={BriefcaseBusiness}
        />
        <StatCard
          label="Candidate profiles"
          value={metrics.totalCandidateProfiles}
          hint="In the talent database"
          icon={Users}
        />
        <StatCard
          label="New this week"
          value={metrics.newCandidatesThisWeek}
          hint="Weekly target: 10–25 profiles"
          icon={UserPlus}
        />
        <StatCard
          label="Awaiting review"
          value={metrics.candidatesAwaitingReview}
          hint="Discovered or to review"
          icon={ClipboardCheck}
        />
      </section>

      <VacancyOverview rows={metrics.vacancyOverview} live={!data.isDemo} />

      {auth.status === "member" ? <WeeklySummaryCard /> : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        {tasks ? <MyTasks tasks={tasks} /> : null}
        <RecentDiscoveries candidates={metrics.recentDiscoveries} vacancies={data.vacancies} />
        <SourcingActivity runs={metrics.recentSourcingRuns} vacancies={data.vacancies} />
      </div>
    </>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <DashboardContent />
    </Suspense>
  );
}
