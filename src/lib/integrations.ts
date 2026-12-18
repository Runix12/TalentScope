/**
 * Integration status model shared by server code and presentation components.
 * Status is derived from configuration only: "configured" means credentials are
 * present and well-formed, NOT that a connection has been verified.
 */
export type IntegrationState = "configured" | "not_configured" | "invalid";

export interface IntegrationStatus {
  id: "supabase" | "claude" | "sourcing" | "n8n";
  name: string;
  state: IntegrationState;
  detail: string;
  phase: number;
}
