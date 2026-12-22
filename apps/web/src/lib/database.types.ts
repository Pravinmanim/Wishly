export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '17.2';
  };
  public: {
    Tables: {
      ai_generations: {
        Row: {
          created_at: string;
          id: string;
          input_tokens: number | null;
          language: string;
          model: string | null;
          output_tokens: number | null;
          status: string;
          style: string;
          surprise_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          input_tokens?: number | null;
          language: string;
          model?: string | null;
          output_tokens?: number | null;
          status?: string;
          style: string;
          surprise_id?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          input_tokens?: number | null;
          language?: string;
          model?: string | null;
          output_tokens?: number | null;
          status?: string;
          style?: string;
          surprise_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'ai_generations_surprise_id_fkey';
            columns: ['surprise_id'];
            isOneToOne: false;
            referencedRelation: 'surprises';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'ai_generations_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      analytics_events: {
        Row: {
          anon_id: string | null;
          created_at: string;
          event_name: string;
          id: number;
          properties: NonNullable<Json>;
          surprise_id: string | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          anon_id?: string | null;
          created_at?: string;
          event_name: string;
          id?: never;
          properties?: NonNullable<Json>;
          surprise_id?: string | null;
          user_id?: string | null;
        };
        Update: {
          anon_id?: string | null;
          created_at?: string;
          event_name?: string;
          id?: never;
          properties?: NonNullable<Json>;
          surprise_id?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'analytics_events_surprise_id_fkey';
            columns: ['surprise_id'];
            isOneToOne: false;
            referencedRelation: 'surprises';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'analytics_events_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      app_settings: {
        Row: {
          ai_global_daily_cap: number | null;
          ai_max_attempts_per_day: number;
          draft_retention_days: number;
          early_program_cap: number;
          early_program_open: boolean;
          early_supporter_granted_count: number;
          id: boolean;
        };
        ComputedFields: never;
        Insert: {
          ai_global_daily_cap?: number | null;
          ai_max_attempts_per_day?: number;
          draft_retention_days?: number;
          early_program_cap?: number;
          early_program_open?: boolean;
          early_supporter_granted_count?: number;
          id?: boolean;
        };
        Update: {
          ai_global_daily_cap?: number | null;
          ai_max_attempts_per_day?: number;
          draft_retention_days?: number;
          early_program_cap?: number;
          early_program_open?: boolean;
          early_supporter_granted_count?: number;
          id?: boolean;
        };
        Relationships: [];
      };
      music_tracks: {
        Row: {
          id: string;
          is_active: boolean;
          licence_note: string;
          slug: string;
          storage_path: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          is_active?: boolean;
          licence_note: string;
          slug: string;
          storage_path: string;
          title: string;
        };
        Update: {
          id?: string;
          is_active?: boolean;
          licence_note?: string;
          slug?: string;
          storage_path?: string;
          title?: string;
        };
        Relationships: [];
      };
      occasions: {
        Row: {
          id: string;
          is_active: boolean;
          label: string;
          slug: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          is_active?: boolean;
          label: string;
          slug: string;
          sort_order?: number;
        };
        Update: {
          id?: string;
          is_active?: boolean;
          label?: string;
          slug?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      plan_limits: {
        Row: {
          ai_per_day: number;
          link_expiry_days: number;
          max_photos: number;
          plan: string;
          show_footer: boolean;
          surprises_per_day: number;
        };
        ComputedFields: never;
        Insert: {
          ai_per_day: number;
          link_expiry_days: number;
          max_photos: number;
          plan: string;
          show_footer?: boolean;
          surprises_per_day: number;
        };
        Update: {
          ai_per_day?: number;
          link_expiry_days?: number;
          max_photos?: number;
          plan?: string;
          show_footer?: boolean;
          surprises_per_day?: number;
        };
        Relationships: [];
      };
      premium_interest: {
        Row: {
          created_at: string;
          feature_key: string;
          source: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          feature_key: string;
          source?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          feature_key?: string;
          source?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'premium_interest_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string;
          early_supporter_at: string | null;
          id: string;
          is_admin: boolean;
          is_internal: boolean;
          plan: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name?: string;
          early_supporter_at?: string | null;
          id: string;
          is_admin?: boolean;
          is_internal?: boolean;
          plan?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          display_name?: string;
          early_supporter_at?: string | null;
          id?: string;
          is_admin?: boolean;
          is_internal?: boolean;
          plan?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'profiles_plan_fkey';
            columns: ['plan'];
            isOneToOne: false;
            referencedRelation: 'plan_limits';
            referencedColumns: ['plan'];
          },
        ];
      };
      relationships: {
        Row: {
          id: string;
          is_active: boolean;
          label: string;
          slug: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          is_active?: boolean;
          label: string;
          slug: string;
          sort_order?: number;
        };
        Update: {
          id?: string;
          is_active?: boolean;
          label?: string;
          slug?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      reports: {
        Row: {
          created_at: string;
          details: string;
          id: string;
          reason: string;
          status: string;
          surprise_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          details?: string;
          id?: string;
          reason: string;
          status?: string;
          surprise_id: string;
        };
        Update: {
          created_at?: string;
          details?: string;
          id?: string;
          reason?: string;
          status?: string;
          surprise_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'reports_surprise_id_fkey';
            columns: ['surprise_id'];
            isOneToOne: false;
            referencedRelation: 'surprises';
            referencedColumns: ['id'];
          },
        ];
      };
      surprise_links: {
        Row: {
          created_at: string;
          id: string;
          revoked_at: string | null;
          surprise_id: string;
          token_hash: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          revoked_at?: string | null;
          surprise_id: string;
          token_hash: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          revoked_at?: string | null;
          surprise_id?: string;
          token_hash?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'surprise_links_surprise_id_fkey';
            columns: ['surprise_id'];
            isOneToOne: false;
            referencedRelation: 'surprises';
            referencedColumns: ['id'];
          },
        ];
      };
      surprise_media: {
        Row: {
          alt_text: string;
          caption: string;
          created_at: string;
          id: string;
          mime_type: string;
          owner_id: string;
          size_bytes: number;
          sort_order: number;
          storage_path: string;
          surprise_id: string;
        };
        ComputedFields: never;
        Insert: {
          alt_text?: string;
          caption?: string;
          created_at?: string;
          id?: string;
          mime_type: string;
          owner_id?: string;
          size_bytes: number;
          sort_order?: number;
          storage_path: string;
          surprise_id: string;
        };
        Update: {
          alt_text?: string;
          caption?: string;
          created_at?: string;
          id?: string;
          mime_type?: string;
          owner_id?: string;
          size_bytes?: number;
          sort_order?: number;
          storage_path?: string;
          surprise_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'surprise_media_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'surprise_media_surprise_id_fkey';
            columns: ['surprise_id'];
            isOneToOne: false;
            referencedRelation: 'surprises';
            referencedColumns: ['id'];
          },
        ];
      };
      surprises: {
        Row: {
          closing_message: string;
          created_at: string;
          expires_at: string | null;
          id: string;
          language: string;
          letter_text: string;
          music_track_id: string | null;
          occasion_id: string;
          owner_id: string;
          published_at: string | null;
          recipient_name: string;
          relationship_id: string;
          sender_name: string;
          status: string;
          template_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          closing_message?: string;
          created_at?: string;
          expires_at?: string | null;
          id?: string;
          language?: string;
          letter_text?: string;
          music_track_id?: string | null;
          occasion_id: string;
          owner_id?: string;
          published_at?: string | null;
          recipient_name: string;
          relationship_id: string;
          sender_name: string;
          status?: string;
          template_id: string;
          updated_at?: string;
        };
        Update: {
          closing_message?: string;
          created_at?: string;
          expires_at?: string | null;
          id?: string;
          language?: string;
          letter_text?: string;
          music_track_id?: string | null;
          occasion_id?: string;
          owner_id?: string;
          published_at?: string | null;
          recipient_name?: string;
          relationship_id?: string;
          sender_name?: string;
          status?: string;
          template_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'surprises_music_track_id_fkey';
            columns: ['music_track_id'];
            isOneToOne: false;
            referencedRelation: 'music_tracks';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'surprises_occasion_id_fkey';
            columns: ['occasion_id'];
            isOneToOne: false;
            referencedRelation: 'occasions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'surprises_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'surprises_relationship_id_fkey';
            columns: ['relationship_id'];
            isOneToOne: false;
            referencedRelation: 'relationships';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'surprises_template_id_fkey';
            columns: ['template_id'];
            isOneToOne: false;
            referencedRelation: 'templates';
            referencedColumns: ['id'];
          },
        ];
      };
      templates: {
        Row: {
          config: NonNullable<Json>;
          id: string;
          is_active: boolean;
          name: string;
          slug: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          config: NonNullable<Json>;
          id?: string;
          is_active?: boolean;
          name: string;
          slug: string;
          sort_order?: number;
        };
        Update: {
          config?: NonNullable<Json>;
          id?: string;
          is_active?: boolean;
          name?: string;
          slug?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      usage_daily: {
        Row: {
          day: string;
          surprises_created: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          day: string;
          surprises_created?: number;
          user_id: string;
        };
        Update: {
          day?: string;
          surprises_created?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'usage_daily_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      v_catalogue_usage: {
        Row: {
          occasion: string | null;
          published: number | null;
          relationship: string | null;
          surprises: number | null;
          template: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      v_external_funnel: {
        Row: {
          creators: number | null;
          landing_visitors: number | null;
          publishers: number | null;
          signups: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      v_monetisation_checkpoint: {
        Row: {
          external_interest_users: number | null;
          external_published: number | null;
          external_publishers: number | null;
          external_surprises_created: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      v_weekly_usage: {
        Row: {
          ai_failed_7d: number | null;
          ai_in_tokens_7d: number | null;
          ai_out_tokens_7d: number | null;
          ai_success_7d: number | null;
          open_reports: number | null;
          photos_7d: number | null;
          storage_bytes_total: number | null;
          surprises_7d: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
    };
    Functions: {
      delete_stale_surprise_if_unchanged: {
        Args: { p_surprise_id: string };
        Returns: boolean;
      };
      expire_old_surprises: {
        Args: Record<PropertyKey, never>;
        Returns: {
          storage_paths: string[];
          surprise_id: string;
        }[];
      };
      get_public_surprise: {
        Args: { p_anon_id?: string; p_token_hash: string };
        Returns: Json;
      };
      ist_day_start: { Args: Record<PropertyKey, never>; Returns: string };
      limits_for: {
        Args: { p_user_id: string };
        Returns: {
          ai_per_day: number;
          link_expiry_days: number;
          max_photos: number;
          plan: string;
          show_footer: boolean;
          surprises_per_day: number;
        };
        SetofOptions: {
          from: '*';
          to: 'plan_limits';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      my_usage: { Args: Record<PropertyKey, never>; Returns: Json };
      publish_surprise: {
        Args: {
          p_owner_id: string;
          p_surprise_id: string;
          p_token_hash: string;
        };
        Returns: Json;
      };
      record_premium_interest: {
        Args: { p_feature_key: string; p_source?: string };
        Returns: Json;
      };
      stale_surprises: {
        Args: Record<PropertyKey, never>;
        Returns: {
          storage_paths: string[];
          surprise_id: string;
        }[];
      };
      unpublish_surprise: { Args: { p_surprise_id: string }; Returns: Json };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  'public'
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] &
        DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] &
        DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
