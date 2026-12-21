export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      activities: {
        Row: {
          activity_type: string;
          candidate_id: string;
          created_at: string;
          id: string;
          job_match_id: string | null;
          notes: string | null;
          occurred_at: string;
          organization_id: string;
          updated_at: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          activity_type: string;
          candidate_id: string;
          created_at?: string;
          id?: string;
          job_match_id?: string | null;
          notes?: string | null;
          occurred_at?: string;
          organization_id?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          activity_type?: string;
          candidate_id?: string;
          created_at?: string;
          id?: string;
          job_match_id?: string | null;
          notes?: string | null;
          occurred_at?: string;
          organization_id?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "activities_candidate_id_organization_id_fkey";
            columns: ["candidate_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "candidate_retention";
            referencedColumns: ["candidate_id", "organization_id"];
          },
          {
            foreignKeyName: "activities_candidate_id_organization_id_fkey";
            columns: ["candidate_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "candidates";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "activities_job_match_id_organization_id_fkey";
            columns: ["job_match_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "job_matches";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "activities_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_assessments: {
        Row: {
          assessment_type: string;
          created_at: string;
          created_by: string | null;
          entity_id: string;
          entity_type: string;
          id: string;
          input_hash: string | null;
          model: string;
          organization_id: string;
          output: NonNullable<Json>;
          prompt_version: string;
          schema_version: string;
        };
        ComputedFields: never;
        Insert: {
          assessment_type: string;
          created_at?: string;
          created_by?: string | null;
          entity_id: string;
          entity_type: string;
          id?: string;
          input_hash?: string | null;
          model: string;
          organization_id: string;
          output: NonNullable<Json>;
          prompt_version: string;
          schema_version: string;
        };
        Update: {
          assessment_type?: string;
          created_at?: string;
          created_by?: string | null;
          entity_id?: string;
          entity_type?: string;
          id?: string;
          input_hash?: string | null;
          model?: string;
          organization_id?: string;
          output?: NonNullable<Json>;
          prompt_version?: string;
          schema_version?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ai_assessments_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_assessments_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_logs: {
        Row: {
          action: string;
          actor_id: string | null;
          actor_type: string;
          created_at: string;
          entity_id: string | null;
          entity_type: string;
          id: number;
          metadata: NonNullable<Json>;
          organization_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          actor_type: string;
          created_at?: string;
          entity_id?: string | null;
          entity_type: string;
          id?: never;
          metadata?: NonNullable<Json>;
          organization_id?: string | null;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          actor_type?: string;
          created_at?: string;
          entity_id?: string | null;
          entity_type?: string;
          id?: never;
          metadata?: NonNullable<Json>;
          organization_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "audit_logs_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      automation_runs: {
        Row: {
          completed_at: string | null;
          created_at: string;
          errors: NonNullable<Json>;
          heartbeat_at: string | null;
          id: string;
          organization_id: string;
          requested_by: string | null;
          run_key: string;
          started_at: string;
          state: NonNullable<Json>;
          status: string;
          summary: Json | null;
          trigger: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string | null;
          created_at?: string;
          errors?: NonNullable<Json>;
          heartbeat_at?: string | null;
          id?: string;
          organization_id: string;
          requested_by?: string | null;
          run_key: string;
          started_at?: string;
          state?: NonNullable<Json>;
          status?: string;
          summary?: Json | null;
          trigger: string;
          updated_at?: string;
        };
        Update: {
          completed_at?: string | null;
          created_at?: string;
          errors?: NonNullable<Json>;
          heartbeat_at?: string | null;
          id?: string;
          organization_id?: string;
          requested_by?: string | null;
          run_key?: string;
          started_at?: string;
          state?: NonNullable<Json>;
          status?: string;
          summary?: Json | null;
          trigger?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "automation_runs_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "automation_runs_requested_by_fkey";
            columns: ["requested_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      automation_settings: {
        Row: {
          ai_matching_enabled: boolean;
          created_at: string;
          id: string;
          max_assessments_per_run: number;
          organization_id: string;
          updated_at: string;
          updated_by: string | null;
          weekly_enabled: boolean;
        };
        ComputedFields: never;
        Insert: {
          ai_matching_enabled?: boolean;
          created_at?: string;
          id?: string;
          max_assessments_per_run?: number;
          organization_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          weekly_enabled?: boolean;
        };
        Update: {
          ai_matching_enabled?: boolean;
          created_at?: string;
          id?: string;
          max_assessments_per_run?: number;
          organization_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          weekly_enabled?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "automation_settings_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: true;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "automation_settings_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      candidate_education: {
        Row: {
          candidate_id: string;
          created_at: string;
          end_date: string | null;
          field: string | null;
          id: string;
          institution: string | null;
          organization_id: string;
          qualification: string | null;
          source_id: string | null;
          start_date: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          candidate_id: string;
          created_at?: string;
          end_date?: string | null;
          field?: string | null;
          id?: string;
          institution?: string | null;
          organization_id?: string;
          qualification?: string | null;
          source_id?: string | null;
          start_date?: string | null;
          updated_at?: string;
        };
        Update: {
          candidate_id?: string;
          created_at?: string;
          end_date?: string | null;
          field?: string | null;
          id?: string;
          institution?: string | null;
          organization_id?: string;
          qualification?: string | null;
          source_id?: string | null;
          start_date?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "candidate_education_candidate_id_organization_id_fkey";
            columns: ["candidate_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "candidate_retention";
            referencedColumns: ["candidate_id", "organization_id"];
          },
          {
            foreignKeyName: "candidate_education_candidate_id_organization_id_fkey";
            columns: ["candidate_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "candidates";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "candidate_education_source_id_organization_id_fkey";
            columns: ["source_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "candidate_sources";
            referencedColumns: ["id", "organization_id"];
          },
        ];
      };
      candidate_experience: {
        Row: {
          candidate_id: string;
          created_at: string;
          description: string | null;
          employer: string | null;
          end_date: string | null;
          id: string;
          organization_id: string;
          source_id: string | null;
          start_date: string | null;
          title: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          candidate_id: string;
          created_at?: string;
          description?: string | null;
          employer?: string | null;
          end_date?: string | null;
          id?: string;
          organization_id?: string;
          source_id?: string | null;
          start_date?: string | null;
          title?: string | null;
          updated_at?: string;
        };
        Update: {
          candidate_id?: string;
          created_at?: string;
          description?: string | null;
          employer?: string | null;
          end_date?: string | null;
          id?: string;
          organization_id?: string;
          source_id?: string | null;
          start_date?: string | null;
          title?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "candidate_experience_candidate_id_organization_id_fkey";
            columns: ["candidate_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "candidate_retention";
            referencedColumns: ["candidate_id", "organization_id"];
          },
          {
            foreignKeyName: "candidate_experience_candidate_id_organization_id_fkey";
            columns: ["candidate_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "candidates";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "candidate_experience_source_id_organization_id_fkey";
            columns: ["source_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "candidate_sources";
            referencedColumns: ["id", "organization_id"];
          },
        ];
      };
      candidate_skills: {
        Row: {
          candidate_id: string;
          confidence: number | null;
          created_at: string;
          evidence: string | null;
          id: string;
          organization_id: string;
          skill: string;
          source_id: string | null;
          updated_at: string;
          verification_state: Database["public"]["Enums"]["verification_state"];
        };
        ComputedFields: never;
        Insert: {
          candidate_id: string;
          confidence?: number | null;
          created_at?: string;
          evidence?: string | null;
          id?: string;
          organization_id?: string;
          skill: string;
          source_id?: string | null;
          updated_at?: string;
          verification_state?: Database["public"]["Enums"]["verification_state"];
        };
        Update: {
          candidate_id?: string;
          confidence?: number | null;
          created_at?: string;
          evidence?: string | null;
          id?: string;
          organization_id?: string;
          skill?: string;
          source_id?: string | null;
          updated_at?: string;
          verification_state?: Database["public"]["Enums"]["verification_state"];
        };
        Relationships: [
          {
            foreignKeyName: "candidate_skills_candidate_id_organization_id_fkey";
            columns: ["candidate_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "candidate_retention";
            referencedColumns: ["candidate_id", "organization_id"];
          },
          {
            foreignKeyName: "candidate_skills_candidate_id_organization_id_fkey";
            columns: ["candidate_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "candidates";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "candidate_skills_source_id_organization_id_fkey";
            columns: ["source_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "candidate_sources";
            referencedColumns: ["id", "organization_id"];
          },
        ];
      };
      candidate_sources: {
        Row: {
          candidate_id: string;
          collected_at: string;
          created_at: string;
          id: string;
          last_checked_at: string | null;
          organization_id: string;
          permitted_use: NonNullable<Json>;
          provider: string;
          source_reference: string;
          source_url: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          candidate_id: string;
          collected_at: string;
          created_at?: string;
          id?: string;
          last_checked_at?: string | null;
          organization_id?: string;
          permitted_use?: NonNullable<Json>;
          provider: string;
          source_reference: string;
          source_url?: string | null;
          updated_at?: string;
        };
        Update: {
          candidate_id?: string;
          collected_at?: string;
          created_at?: string;
          id?: string;
          last_checked_at?: string | null;
          organization_id?: string;
          permitted_use?: NonNullable<Json>;
          provider?: string;
          source_reference?: string;
          source_url?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "candidate_sources_candidate_id_organization_id_fkey";
            columns: ["candidate_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "candidate_retention";
            referencedColumns: ["candidate_id", "organization_id"];
          },
          {
            foreignKeyName: "candidate_sources_candidate_id_organization_id_fkey";
            columns: ["candidate_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "candidates";
            referencedColumns: ["id", "organization_id"];
          },
        ];
      };
      candidates: {
        Row: {
          country: string | null;
          created_at: string;
          created_by: string | null;
          current_company: string | null;
          email: string | null;
          full_name: string;
          headline: string | null;
          id: string;
          languages: string[];
          location: string | null;
          organization_id: string;
          phone: string | null;
          profile_summary: string | null;
          profile_url: string | null;
          region: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          country?: string | null;
          created_at?: string;
          created_by?: string | null;
          current_company?: string | null;
          email?: string | null;
          full_name: string;
          headline?: string | null;
          id?: string;
          languages?: string[];
          location?: string | null;
          organization_id?: string;
          phone?: string | null;
          profile_summary?: string | null;
          profile_url?: string | null;
          region?: string | null;
          updated_at?: string;
        };
        Update: {
          country?: string | null;
          created_at?: string;
          created_by?: string | null;
          current_company?: string | null;
          email?: string | null;
          full_name?: string;
          headline?: string | null;
          id?: string;
          languages?: string[];
          location?: string | null;
          organization_id?: string;
          phone?: string | null;
          profile_summary?: string | null;
          profile_url?: string | null;
          region?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "candidates_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "candidates_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      consent_records: {
        Row: {
          candidate_id: string;
          created_at: string;
          id: string;
          information_source: string | null;
          legal_basis: string;
          notice_sent_at: string | null;
          notice_status: string;
          objection_at: string | null;
          organization_id: string;
          purpose: string;
          updated_at: string;
          withdrawal_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          candidate_id: string;
          created_at?: string;
          id?: string;
          information_source?: string | null;
          legal_basis: string;
          notice_sent_at?: string | null;
          notice_status?: string;
          objection_at?: string | null;
          organization_id?: string;
          purpose: string;
          updated_at?: string;
          withdrawal_at?: string | null;
        };
        Update: {
          candidate_id?: string;
          created_at?: string;
          id?: string;
          information_source?: string | null;
          legal_basis?: string;
          notice_sent_at?: string | null;
          notice_status?: string;
          objection_at?: string | null;
          organization_id?: string;
          purpose?: string;
          updated_at?: string;
          withdrawal_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "consent_records_candidate_id_organization_id_fkey";
            columns: ["candidate_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "candidate_retention";
            referencedColumns: ["candidate_id", "organization_id"];
          },
          {
            foreignKeyName: "consent_records_candidate_id_organization_id_fkey";
            columns: ["candidate_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "candidates";
            referencedColumns: ["id", "organization_id"];
          },
        ];
      };
      invitations: {
        Row: {
          accepted_at: string | null;
          created_at: string;
          email: string;
          expires_at: string;
          id: string;
          invited_by: string | null;
          organization_id: string;
          revoked_at: string | null;
          role: Database["public"]["Enums"]["app_role"];
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          created_at?: string;
          email: string;
          expires_at?: string;
          id?: string;
          invited_by?: string | null;
          organization_id?: string;
          revoked_at?: string | null;
          role?: Database["public"]["Enums"]["app_role"];
        };
        Update: {
          accepted_at?: string | null;
          created_at?: string;
          email?: string;
          expires_at?: string;
          id?: string;
          invited_by?: string | null;
          organization_id?: string;
          revoked_at?: string | null;
          role?: Database["public"]["Enums"]["app_role"];
        };
        Relationships: [
          {
            foreignKeyName: "invitations_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invitations_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      job_match_stage_events: {
        Row: {
          actor_id: string | null;
          actor_type: string;
          created_at: string;
          from_stage: Database["public"]["Enums"]["pipeline_stage"] | null;
          id: number;
          job_match_id: string;
          organization_id: string;
          to_stage: Database["public"]["Enums"]["pipeline_stage"];
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          actor_type: string;
          created_at?: string;
          from_stage?: Database["public"]["Enums"]["pipeline_stage"] | null;
          id?: never;
          job_match_id: string;
          organization_id: string;
          to_stage: Database["public"]["Enums"]["pipeline_stage"];
        };
        Update: {
          actor_id?: string | null;
          actor_type?: string;
          created_at?: string;
          from_stage?: Database["public"]["Enums"]["pipeline_stage"] | null;
          id?: never;
          job_match_id?: string;
          organization_id?: string;
          to_stage?: Database["public"]["Enums"]["pipeline_stage"];
        };
        Relationships: [
          {
            foreignKeyName: "job_match_stage_events_job_match_id_organization_id_fkey";
            columns: ["job_match_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "job_matches";
            referencedColumns: ["id", "organization_id"];
          },
        ];
      };
      job_matches: {
        Row: {
          candidate_id: string;
          created_at: string;
          explanation: string | null;
          id: string;
          job_id: string;
          organization_id: string;
          owner_id: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          score: number | null;
          score_version: string | null;
          stage: Database["public"]["Enums"]["pipeline_stage"];
          stage_changed_at: string;
          stage_changed_by: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          candidate_id: string;
          created_at?: string;
          explanation?: string | null;
          id?: string;
          job_id: string;
          organization_id?: string;
          owner_id?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          score?: number | null;
          score_version?: string | null;
          stage?: Database["public"]["Enums"]["pipeline_stage"];
          stage_changed_at?: string;
          stage_changed_by?: string | null;
          updated_at?: string;
        };
        Update: {
          candidate_id?: string;
          created_at?: string;
          explanation?: string | null;
          id?: string;
          job_id?: string;
          organization_id?: string;
          owner_id?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          score?: number | null;
          score_version?: string | null;
          stage?: Database["public"]["Enums"]["pipeline_stage"];
          stage_changed_at?: string;
          stage_changed_by?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "job_matches_candidate_id_organization_id_fkey";
            columns: ["candidate_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "candidate_retention";
            referencedColumns: ["candidate_id", "organization_id"];
          },
          {
            foreignKeyName: "job_matches_candidate_id_organization_id_fkey";
            columns: ["candidate_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "candidates";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "job_matches_job_id_organization_id_fkey";
            columns: ["job_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "job_matches_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_matches_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_matches_stage_changed_by_fkey";
            columns: ["stage_changed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      job_requirements: {
        Row: {
          created_at: string;
          criterion: string;
          evidence_notes: string | null;
          id: string;
          job_id: string;
          organization_id: string;
          requirement_type: Database["public"]["Enums"]["requirement_type"];
          sort_order: number;
          updated_at: string;
          weight: number | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          criterion: string;
          evidence_notes?: string | null;
          id?: string;
          job_id: string;
          organization_id?: string;
          requirement_type?: Database["public"]["Enums"]["requirement_type"];
          sort_order?: number;
          updated_at?: string;
          weight?: number | null;
        };
        Update: {
          created_at?: string;
          criterion?: string;
          evidence_notes?: string | null;
          id?: string;
          job_id?: string;
          organization_id?: string;
          requirement_type?: Database["public"]["Enums"]["requirement_type"];
          sort_order?: number;
          updated_at?: string;
          weight?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "job_requirements_job_id_organization_id_fkey";
            columns: ["job_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id", "organization_id"];
          },
        ];
      };
      jobs: {
        Row: {
          country: string;
          created_at: string;
          created_by: string | null;
          department: string | null;
          description: string | null;
          function_group: string;
          id: string;
          languages: string[];
          location: string | null;
          organization_id: string;
          owner_id: string | null;
          region: string | null;
          sourcing_keywords: string[];
          sourcing_profile_approved_at: string | null;
          sourcing_profile_approved_by: string | null;
          status: Database["public"]["Enums"]["job_status"];
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          country?: string;
          created_at?: string;
          created_by?: string | null;
          department?: string | null;
          description?: string | null;
          function_group: string;
          id?: string;
          languages?: string[];
          location?: string | null;
          organization_id?: string;
          owner_id?: string | null;
          region?: string | null;
          sourcing_keywords?: string[];
          sourcing_profile_approved_at?: string | null;
          sourcing_profile_approved_by?: string | null;
          status?: Database["public"]["Enums"]["job_status"];
          title: string;
          updated_at?: string;
        };
        Update: {
          country?: string;
          created_at?: string;
          created_by?: string | null;
          department?: string | null;
          description?: string | null;
          function_group?: string;
          id?: string;
          languages?: string[];
          location?: string | null;
          organization_id?: string;
          owner_id?: string | null;
          region?: string | null;
          sourcing_keywords?: string[];
          sourcing_profile_approved_at?: string | null;
          sourcing_profile_approved_by?: string | null;
          status?: Database["public"]["Enums"]["job_status"];
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "jobs_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_sourcing_profile_approved_by_fkey";
            columns: ["sourcing_profile_approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      organizations: {
        Row: {
          candidate_retention_months: number;
          created_at: string;
          id: string;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          candidate_retention_months?: number;
          created_at?: string;
          id?: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          candidate_retention_months?: number;
          created_at?: string;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string;
          full_name: string | null;
          id: string;
          is_active: boolean;
          organization_id: string;
          role: Database["public"]["Enums"]["app_role"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email: string;
          full_name?: string | null;
          id: string;
          is_active?: boolean;
          organization_id: string;
          role?: Database["public"]["Enums"]["app_role"];
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          full_name?: string | null;
          id?: string;
          is_active?: boolean;
          organization_id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      sourcing_results: {
        Row: {
          candidate_id: string | null;
          created_at: string;
          id: string;
          organization_id: string;
          reason: string | null;
          result_status: string;
          row_number: number | null;
          sourcing_run_id: string;
        };
        ComputedFields: never;
        Insert: {
          candidate_id?: string | null;
          created_at?: string;
          id?: string;
          organization_id: string;
          reason?: string | null;
          result_status: string;
          row_number?: number | null;
          sourcing_run_id: string;
        };
        Update: {
          candidate_id?: string | null;
          created_at?: string;
          id?: string;
          organization_id?: string;
          reason?: string | null;
          result_status?: string;
          row_number?: number | null;
          sourcing_run_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sourcing_results_candidate_id_organization_id_fkey";
            columns: ["candidate_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "candidate_retention";
            referencedColumns: ["candidate_id", "organization_id"];
          },
          {
            foreignKeyName: "sourcing_results_candidate_id_organization_id_fkey";
            columns: ["candidate_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "candidates";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "sourcing_results_sourcing_run_id_organization_id_fkey";
            columns: ["sourcing_run_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "sourcing_runs";
            referencedColumns: ["id", "organization_id"];
          },
        ];
      };
      sourcing_runs: {
        Row: {
          completed_at: string | null;
          created_at: string;
          created_by: string | null;
          duplicates_skipped: number;
          errors: NonNullable<Json>;
          id: string;
          idempotency_key: string | null;
          job_id: string;
          new_profiles: number;
          organization_id: string;
          profiles_found: number;
          query_config: NonNullable<Json>;
          source: string;
          started_at: string | null;
          status: Database["public"]["Enums"]["sourcing_run_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          duplicates_skipped?: number;
          errors?: NonNullable<Json>;
          id?: string;
          idempotency_key?: string | null;
          job_id: string;
          new_profiles?: number;
          organization_id?: string;
          profiles_found?: number;
          query_config?: NonNullable<Json>;
          source: string;
          started_at?: string | null;
          status?: Database["public"]["Enums"]["sourcing_run_status"];
          updated_at?: string;
        };
        Update: {
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          duplicates_skipped?: number;
          errors?: NonNullable<Json>;
          id?: string;
          idempotency_key?: string | null;
          job_id?: string;
          new_profiles?: number;
          organization_id?: string;
          profiles_found?: number;
          query_config?: NonNullable<Json>;
          source?: string;
          started_at?: string | null;
          status?: Database["public"]["Enums"]["sourcing_run_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sourcing_runs_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sourcing_runs_job_id_organization_id_fkey";
            columns: ["job_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id", "organization_id"];
          },
        ];
      };
      tasks: {
        Row: {
          assigned_user_id: string | null;
          candidate_id: string;
          created_at: string;
          created_by: string | null;
          description: string;
          due_date: string | null;
          id: string;
          job_match_id: string | null;
          organization_id: string;
          status: Database["public"]["Enums"]["task_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          assigned_user_id?: string | null;
          candidate_id: string;
          created_at?: string;
          created_by?: string | null;
          description: string;
          due_date?: string | null;
          id?: string;
          job_match_id?: string | null;
          organization_id?: string;
          status?: Database["public"]["Enums"]["task_status"];
          updated_at?: string;
        };
        Update: {
          assigned_user_id?: string | null;
          candidate_id?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          due_date?: string | null;
          id?: string;
          job_match_id?: string | null;
          organization_id?: string;
          status?: Database["public"]["Enums"]["task_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tasks_assigned_user_id_fkey";
            columns: ["assigned_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_candidate_id_organization_id_fkey";
            columns: ["candidate_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "candidate_retention";
            referencedColumns: ["candidate_id", "organization_id"];
          },
          {
            foreignKeyName: "tasks_candidate_id_organization_id_fkey";
            columns: ["candidate_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "candidates";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "tasks_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_job_match_id_organization_id_fkey";
            columns: ["job_match_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "job_matches";
            referencedColumns: ["id", "organization_id"];
          },
        ];
      };
    };
    Views: {
      candidate_retention: {
        Row: {
          candidate_id: string;
          last_contact_at: string | null;
          organization_id: string;
          retention_expired: boolean | null;
          retention_expires_at: string | null;
          retention_months: number;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "candidates_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      claim_invitation: { Args: Record<PropertyKey, never>; Returns: string };
      record_data_export: { Args: { p_candidate_id: string }; Returns: undefined };
      undo_import: { Args: { p_run_id: string }; Returns: Json };
    };
    Enums: {
      app_role: "admin" | "recruiter" | "viewer";
      job_status: "draft" | "open" | "paused" | "closed";
      pipeline_stage:
        | "discovered"
        | "to_review"
        | "shortlisted"
        | "approved_for_contact"
        | "contacted"
        | "responded"
        | "interview"
        | "hired"
        | "not_interested"
        | "archived";
      requirement_type: "must" | "nice";
      sourcing_run_status: "queued" | "running" | "completed" | "failed" | "cancelled";
      task_status: "open" | "done" | "cancelled";
      verification_state: "unverified" | "source_verified" | "recruiter_verified";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_role: ["admin", "recruiter", "viewer"],
      job_status: ["draft", "open", "paused", "closed"],
      pipeline_stage: [
        "discovered",
        "to_review",
        "shortlisted",
        "approved_for_contact",
        "contacted",
        "responded",
        "interview",
        "hired",
        "not_interested",
        "archived",
      ],
      requirement_type: ["must", "nice"],
      sourcing_run_status: ["queued", "running", "completed", "failed", "cancelled"],
      task_status: ["open", "done", "cancelled"],
      verification_state: ["unverified", "source_verified", "recruiter_verified"],
    },
  },
} as const;
