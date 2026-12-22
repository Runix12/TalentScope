import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { JobStatus } from "@/lib/validation/job";
import type { ActivityType, LegalBasis, NoticeStatus, TaskStatus } from "@/lib/validation/crm";
import type { PipelineStage } from "@/lib/validation/pipeline";

export interface StageEvent {
  id: number;
  fromStage: PipelineStage | null;
  toStage: PipelineStage;
  actorName: string;
  createdAt: string;
}

export interface CandidateMatch {
  id: string;
  jobId: string;
  jobTitle: string;
  jobStatus: JobStatus;
  stage: PipelineStage;
  stageChangedAt: string;
  history: StageEvent[];
}

export interface ActivityItem {
  id: string;
  type: ActivityType;
  notes: string | null;
  occurredAt: string;
  authorName: string;
  jobTitle: string | null;
}

export interface TaskItem {
  id: string;
  candidateId: string;
  candidateName?: string;
  description: string;
  dueDate: string | null;
  status: TaskStatus;
  assigneeName: string | null;
  jobTitle: string | null;
}

export interface ConsentItem {
  id: string;
  purpose: string;
  legalBasis: LegalBasis;
  informationSource: string | null;
  noticeStatus: NoticeStatus;
  noticeSentAt: string | null;
  objectionAt: string | null;
  withdrawalAt: string | null;
  createdAt: string;
}

export interface CandidateCrm {
  matches: CandidateMatch[];
  activities: ActivityItem[];
  tasks: TaskItem[];
  consent: ConsentItem[];
  linkableJobs: { id: string; title: string }[];
}

type Client = NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>;

/** Display names of the organization's members (RLS limits profiles to the caller's org). */
async function memberNames(supabase: Client): Promise<Map<string, string>> {
  const { data } = await supabase.from("profiles").select("id, full_name, email");
  return new Map((data ?? []).map((p) => [p.id, p.full_name ?? p.email]));
}

const nameOf = (names: Map<string, string>, id: string | null, fallback: string) =>
  id ? (names.get(id) ?? "Former member") : fallback;

/** Everything CRM-related on a candidate profile, in one round of parallel queries. */
export async function getCandidateCrm(candidateId: string): Promise<CandidateCrm> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { matches: [], activities: [], tasks: [], consent: [], linkableJobs: [] };

  const [names, matches, activities, tasks, consent, jobs] = await Promise.all([
    memberNames(supabase),
    supabase
      .from("job_matches")
      .select(
        "id, job_id, stage, stage_changed_at, jobs(title, status), job_match_stage_events(id, from_stage, to_stage, actor_id, actor_type, created_at)",
      )
      .eq("candidate_id", candidateId)
      .order("stage_changed_at", { ascending: false }),
    supabase
      .from("activities")
      .select("id, activity_type, notes, occurred_at, user_id, job_match_id")
      .eq("candidate_id", candidateId)
      .order("occurred_at", { ascending: false })
      .limit(100),
    supabase
      .from("tasks")
      .select("id, candidate_id, description, due_date, status, assigned_user_id, job_match_id")
      .eq("candidate_id", candidateId)
      .order("status")
      .order("due_date", { ascending: true, nullsFirst: false }),
    supabase
      .from("consent_records")
      .select(
        "id, purpose, legal_basis, information_source, notice_status, notice_sent_at, objection_at, withdrawal_at, created_at",
      )
      .eq("candidate_id", candidateId)
      .order("created_at", { ascending: false }),
    supabase.from("jobs").select("id, title").neq("status", "closed").order("title"),
  ]);

  const matchRows = matches.data ?? [];
  const jobTitleByMatch = new Map(matchRows.map((m) => [m.id, m.jobs?.title ?? "Vacancy"]));
  const linked = new Set(matchRows.map((m) => m.job_id));

  return {
    matches: matchRows.map((m) => ({
      id: m.id,
      jobId: m.job_id,
      jobTitle: m.jobs?.title ?? "Vacancy",
      jobStatus: (m.jobs?.status ?? "closed") as JobStatus,
      stage: m.stage,
      stageChangedAt: m.stage_changed_at,
      history: [...(m.job_match_stage_events ?? [])]
        .sort((a, b) => b.id - a.id)
        .map((e) => ({
          id: e.id,
          fromStage: e.from_stage,
          toStage: e.to_stage,
          actorName:
            e.actor_type === "system" ? "Automation" : nameOf(names, e.actor_id, "Unknown"),
          createdAt: e.created_at,
        })),
    })),
    activities: (activities.data ?? []).map((a) => ({
      id: a.id,
      type: a.activity_type as ActivityType,
      notes: a.notes,
      occurredAt: a.occurred_at,
      authorName: nameOf(names, a.user_id, "Automation"),
      jobTitle: a.job_match_id ? (jobTitleByMatch.get(a.job_match_id) ?? null) : null,
    })),
    tasks: (tasks.data ?? []).map((t) => ({
      id: t.id,
      candidateId: t.candidate_id,
      description: t.description,
      dueDate: t.due_date,
      status: t.status,
      assigneeName: t.assigned_user_id ? nameOf(names, t.assigned_user_id, "") : null,
      jobTitle: t.job_match_id ? (jobTitleByMatch.get(t.job_match_id) ?? null) : null,
    })),
    consent: (consent.data ?? []).map((c) => ({
      id: c.id,
      purpose: c.purpose,
      legalBasis: c.legal_basis as LegalBasis,
      informationSource: c.information_source,
      noticeStatus: c.notice_status as NoticeStatus,
      noticeSentAt: c.notice_sent_at,
      objectionAt: c.objection_at,
      withdrawalAt: c.withdrawal_at,
      createdAt: c.created_at,
    })),
    linkableJobs: (jobs.data ?? []).filter((j) => !linked.has(j.id)),
  };
}

export interface PipelineCard {
  matchId: string;
  candidateId: string;
  candidateName: string;
  currentCompany: string | null;
  stage: PipelineStage;
  stageChangedAt: string;
  openTasks: number;
  score: number | null;
}

export interface JobPipeline {
  job: { id: string; title: string; status: JobStatus };
  cards: PipelineCard[];
}

export async function getJobPipeline(jobId: string): Promise<JobPipeline | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const [{ data: job }, { data: matches }] = await Promise.all([
    supabase.from("jobs").select("id, title, status").eq("id", jobId).maybeSingle(),
    supabase
      .from("job_matches")
      .select(
        "id, stage, stage_changed_at, score, candidate_id, candidates(full_name, current_company), tasks(status)",
      )
      .eq("job_id", jobId)
      .order("stage_changed_at", { ascending: false }),
  ]);
  if (!job) return null;
  return {
    job: { id: job.id, title: job.title, status: job.status },
    cards: (matches ?? []).map((m) => ({
      matchId: m.id,
      candidateId: m.candidate_id,
      candidateName: m.candidates?.full_name ?? "Candidate",
      currentCompany: m.candidates?.current_company ?? null,
      stage: m.stage,
      stageChangedAt: m.stage_changed_at,
      openTasks: (m.tasks ?? []).filter((t) => t.status === "open").length,
      score: m.score === null ? null : Number(m.score),
    })),
  };
}

export interface PipelineJobSummary {
  id: string;
  title: string;
  status: JobStatus;
  counts: Partial<Record<PipelineStage, number>>;
  total: number;
}

/** Vacancies with the number of linked candidates per stage. */
export async function listPipelineJobs(includeClosed = false): Promise<PipelineJobSummary[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  let query = supabase
    .from("jobs")
    .select("id, title, status, job_matches(stage)")
    .order("created_at", { ascending: false });
  if (!includeClosed) query = query.neq("status", "closed");
  const { data } = await query;
  return (data ?? []).map((j) => {
    const counts: Partial<Record<PipelineStage, number>> = {};
    for (const m of j.job_matches ?? []) counts[m.stage] = (counts[m.stage] ?? 0) + 1;
    return {
      id: j.id,
      title: j.title,
      status: j.status,
      counts,
      total: j.job_matches?.length ?? 0,
    };
  });
}

/** Open tasks assigned to a user, soonest due first (dashboard). */
export async function listOpenTasksFor(userId: string, limit = 8): Promise<TaskItem[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("tasks")
    .select("id, candidate_id, description, due_date, status, candidates(full_name)")
    .eq("assigned_user_id", userId)
    .eq("status", "open")
    .order("due_date", { ascending: true, nullsFirst: false })
    .limit(limit);
  return (data ?? []).map((t) => ({
    id: t.id,
    candidateId: t.candidate_id,
    candidateName: t.candidates?.full_name ?? "Candidate",
    description: t.description,
    dueDate: t.due_date,
    status: t.status,
    assigneeName: null,
    jobTitle: null,
  }));
}
