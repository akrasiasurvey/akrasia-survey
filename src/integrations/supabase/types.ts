export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      research_drafts: {
        Row: {
          current_step: string
          participant_id: string
          payload: NonNullable<Json>
          resume_code_hash: string
          started_at: string
          submitted_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          current_step?: string
          participant_id: string
          payload: NonNullable<Json>
          resume_code_hash: string
          started_at?: string
          submitted_at?: string | null
          updated_at?: string
        }
        Update: {
          current_step?: string
          participant_id?: string
          payload?: NonNullable<Json>
          resume_code_hash?: string
          started_at?: string
          submitted_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      research_sessions: {
        Row: {
          context: string
          context_custom: string
          created_at: string
          ended_at: string
          id: string
          participant_id: string
          payload: NonNullable<Json>
          started_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          context: string
          context_custom?: string
          created_at?: string
          ended_at: string
          id?: string
          participant_id: string
          payload: NonNullable<Json>
          started_at: string
          updated_at?: string
        }
        Update: {
          context?: string
          context_custom?: string
          created_at?: string
          ended_at?: string
          id?: string
          participant_id?: string
          payload?: NonNullable<Json>
          started_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      researcher_credentials: {
        Row: {
          created_at: string
          id: boolean
          password_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: boolean
          password_hash: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: boolean
          password_hash?: string
          updated_at?: string
        }
        Relationships: []
      }
      researcher_session_materials: {
        Row: {
          created_at: string
          participant_id: string
          payload: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          participant_id: string
          payload: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          participant_id?: string
          payload?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "researcher_session_materials_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: true
            referencedRelation: "research_sessions"
            referencedColumns: ["participant_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      research_participant_id_available: {
        Args: { p_participant_id: string; p_resume_code?: string }
        Returns: boolean
      }
      research_resume_draft: {
        Args: { p_participant_id: string; p_resume_code: string }
        Returns: {
          current_step: string
          payload: Json
          updated_at: string
        }[]
      }
      research_save_draft: {
        Args: {
          p_current_step: string
          p_participant_id: string
          p_payload: Json
          p_resume_code: string
        }
        Returns: string
      }
      research_submit_session: {
        Args: {
          p_context: string
          p_context_custom: string
          p_ended_at: string
          p_participant_id: string
          p_payload: Json
          p_resume_code: string
          p_started_at: string
        }
        Returns: boolean
      }
      researcher_delete_session: {
        Args: { p_participant_id: string; p_password: string }
        Returns: number
      }
      researcher_list_session_materials: {
        Args: { p_password: string }
        Returns: {
          participant_id: string
          payload: Json
          updated_at: string
        }[]
      }
      researcher_list_sessions: {
        Args: { p_password: string }
        Returns: {
          context: string
          context_custom: string
          ended_at: string
          participant_id: string
          payload: Json
          started_at: string
        }[]
      }
      researcher_save_session_material: {
        Args: { p_participant_id: string; p_password: string; p_payload: Json }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
