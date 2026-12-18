import { z } from "zod";

import { regionSchema } from "@/lib/validation/common";

export const jobStatusSchema = z.enum(["draft", "open", "paused", "closed"]);
export type JobStatus = z.infer<typeof jobStatusSchema>;

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  draft: "Draft",
  open: "Open",
  paused: "Paused",
  closed: "Closed",
};

/** Function groups from blueprint §2.3. Editable taxonomy arrives later; these are the defaults. */
export const functionGroupSchema = z.enum([
  "engineering",
  "project_management",
  "installation_site",
  "commissioning_validation",
  "sales_business_development",
  "operations_production",
  "quality_compliance",
  "management_support",
]);
export type FunctionGroup = z.infer<typeof functionGroupSchema>;

export const FUNCTION_GROUP_LABELS: Record<FunctionGroup, string> = {
  engineering: "Engineering",
  project_management: "Project management",
  installation_site: "Installation & site",
  commissioning_validation: "Commissioning & validation",
  sales_business_development: "Sales & business development",
  operations_production: "Operations & production",
  quality_compliance: "Quality & compliance",
  management_support: "Management & support",
};

/** Input schema for creating a vacancy (used by server actions from Phase 3). */
export const jobInputSchema = z.object({
  title: z.string().trim().min(2).max(160),
  functionGroup: functionGroupSchema,
  department: z.string().trim().max(120).optional(),
  description: z.string().trim().max(20_000).optional(),
  country: z.literal("BE"),
  region: regionSchema.optional(),
  location: z.string().trim().max(120).optional(),
  status: jobStatusSchema.default("draft"),
});
export type JobInput = z.infer<typeof jobInputSchema>;
