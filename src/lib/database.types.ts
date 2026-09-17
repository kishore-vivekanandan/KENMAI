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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      affiliations: {
        Row: {
          created_at: string
          ended_on: string | null
          id: string
          organization_id: string
          profile_id: string
          role: string | null
          started_on: string | null
          verification_tier: string
        }
        Insert: {
          created_at?: string
          ended_on?: string | null
          id?: string
          organization_id: string
          profile_id: string
          role?: string | null
          started_on?: string | null
          verification_tier?: string
        }
        Update: {
          created_at?: string
          ended_on?: string | null
          id?: string
          organization_id?: string
          profile_id?: string
          role?: string | null
          started_on?: string | null
          verification_tier?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliations_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      app_config: {
        Row: {
          key: string
          value: string
        }
        Insert: {
          key: string
          value: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
      appeals: {
        Row: {
          created_at: string | null
          id: string
          profile_id: string | null
          reason: string
          requester_email: string
          resolved_at: string | null
          resolved_by: string | null
          status: string
          target_id: string
          target_type: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          profile_id?: string | null
          reason: string
          requester_email: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          target_id: string
          target_type: string
        }
        Update: {
          created_at?: string | null
          id?: string
          profile_id?: string | null
          reason?: string
          requester_email?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          target_id?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_appeals_profile"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      authjs_accounts: {
        Row: {
          access_token: string | null
          expires_at: number | null
          id: string
          id_token: string | null
          provider: string
          providerAccountId: string
          refresh_token: string | null
          scope: string | null
          session_state: string | null
          token_type: string | null
          type: string
          userId: string
        }
        Insert: {
          access_token?: string | null
          expires_at?: number | null
          id?: string
          id_token?: string | null
          provider: string
          providerAccountId: string
          refresh_token?: string | null
          scope?: string | null
          session_state?: string | null
          token_type?: string | null
          type: string
          userId: string
        }
        Update: {
          access_token?: string | null
          expires_at?: number | null
          id?: string
          id_token?: string | null
          provider?: string
          providerAccountId?: string
          refresh_token?: string | null
          scope?: string | null
          session_state?: string | null
          token_type?: string | null
          type?: string
          userId?: string
        }
        Relationships: [
          {
            foreignKeyName: "authjs_accounts_userId_fkey"
            columns: ["userId"]
            isOneToOne: false
            referencedRelation: "authjs_users"
            referencedColumns: ["id"]
          },
        ]
      }
      authjs_sessions: {
        Row: {
          expires: string
          id: string
          sessionToken: string
          userId: string
        }
        Insert: {
          expires: string
          id?: string
          sessionToken: string
          userId: string
        }
        Update: {
          expires?: string
          id?: string
          sessionToken?: string
          userId?: string
        }
        Relationships: [
          {
            foreignKeyName: "authjs_sessions_userId_fkey"
            columns: ["userId"]
            isOneToOne: false
            referencedRelation: "authjs_users"
            referencedColumns: ["id"]
          },
        ]
      }
      authjs_users: {
        Row: {
          email: string | null
          emailVerified: string | null
          id: string
          image: string | null
          name: string | null
        }
        Insert: {
          email?: string | null
          emailVerified?: string | null
          id?: string
          image?: string | null
          name?: string | null
        }
        Update: {
          email?: string | null
          emailVerified?: string | null
          id?: string
          image?: string | null
          name?: string | null
        }
        Relationships: []
      }
      authjs_verification_tokens: {
        Row: {
          expires: string
          identifier: string
          token: string
        }
        Insert: {
          expires: string
          identifier: string
          token: string
        }
        Update: {
          expires?: string
          identifier?: string
          token?: string
        }
        Relationships: []
      }
      blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
          id: string
        }
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
          id?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          post_id: string
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
        }
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          post_id: string
          removed_at?: string | null
          removed_by?: string | null
          removed_reason?: string | null
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          post_id?: string
          removed_at?: string | null
          removed_by?: string | null
          removed_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      connection_requests: {
        Row: {
          addressee_id: string
          created_at: string
          id: string
          note: string | null
          requester_id: string
          responded_at: string | null
          status: string
        }
        Insert: {
          addressee_id: string
          created_at?: string
          id?: string
          note?: string | null
          requester_id: string
          responded_at?: string | null
          status?: string
        }
        Update: {
          addressee_id?: string
          created_at?: string
          id?: string
          note?: string | null
          requester_id?: string
          responded_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "connection_requests_addressee_id_fkey"
            columns: ["addressee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "connection_requests_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          id: string
          last_message_at: string | null
          participant_a: string
          participant_b: string
        }
        Insert: {
          created_at?: string
          id?: string
          last_message_at?: string | null
          participant_a: string
          participant_b: string
        }
        Update: {
          created_at?: string
          id?: string
          last_message_at?: string | null
          participant_a?: string
          participant_b?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_participant_a_fkey"
            columns: ["participant_a"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_participant_b_fkey"
            columns: ["participant_b"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          followee_id: string
          follower_id: string
        }
        Insert: {
          created_at?: string
          followee_id: string
          follower_id: string
        }
        Update: {
          created_at?: string
          followee_id?: string
          follower_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_followee_id_fkey"
            columns: ["followee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      invites: {
        Row: {
          added_by: string | null
          created_at: string
          email: string
          id: string
        }
        Insert: {
          added_by?: string | null
          created_at?: string
          email: string
          id?: string
        }
        Update: {
          added_by?: string | null
          created_at?: string
          email?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invites_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          id: string
          sender_id: string
        }
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          id?: string
          sender_id: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      moderation_actions: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          detail: string | null
          id: string
          report_id: string | null
          target_id: string
          target_type: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          detail?: string | null
          id?: string
          report_id?: string | null
          target_id: string
          target_type: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          detail?: string | null
          id?: string
          report_id?: string | null
          target_id?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "moderation_actions_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moderation_actions_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          read_at: string | null
          recipient_id: string
          type: string
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          read_at?: string | null
          recipient_id: string
          type: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          read_at?: string | null
          recipient_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string
          id: string
          kind: string
          name: string
          slug: string
        }
        Insert: {
          created_at?: string
          id?: string
          kind: string
          name: string
          slug: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      post_topics: {
        Row: {
          post_id: string
          topic: string
          vattam_id: string
        }
        Insert: {
          post_id: string
          topic: string
          vattam_id: string
        }
        Update: {
          post_id?: string
          topic?: string
          vattam_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_topics_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_topics_vattam_id_fkey"
            columns: ["vattam_id"]
            isOneToOne: false
            referencedRelation: "vattams"
            referencedColumns: ["id"]
          },
        ]
      }
      post_vattams: {
        Row: {
          post_id: string
          vattam_id: string
        }
        Insert: {
          post_id: string
          vattam_id: string
        }
        Update: {
          post_id?: string
          vattam_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_vattams_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_vattams_vattam_id_fkey"
            columns: ["vattam_id"]
            isOneToOne: false
            referencedRelation: "vattams"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          intent: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
        }
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          intent?: string | null
          removed_at?: string | null
          removed_by?: string | null
          removed_reason?: string | null
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          intent?: string | null
          removed_at?: string | null
          removed_by?: string | null
          removed_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_skills: {
        Row: {
          interests: string[]
          profile_id: string
          skills: string[]
          updated_at: string
        }
        Insert: {
          interests?: string[]
          profile_id: string
          skills?: string[]
          updated_at?: string
        }
        Update: {
          interests?: string[]
          profile_id?: string
          skills?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_skills_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_status: string
          age_verified_at: string | null
          avatar_url: string | null
          bio: string | null
          can_vouch: boolean
          created_at: string
          deletion_requested_at: string | null
          display_name: string | null
          headline: string | null
          id: string
          is_verified: boolean
          last_active_at: string | null
          location: string | null
          notify_interactions: boolean
          notify_kalam: boolean
          notify_network: boolean
          onboarded_at: string | null
          presence_enabled: boolean
          profile_visibility: string
          scheduled_deletion_at: string | null
          updated_at: string
        }
        Insert: {
          account_status?: string
          age_verified_at?: string | null
          avatar_url?: string | null
          bio?: string | null
          can_vouch?: boolean
          created_at?: string
          deletion_requested_at?: string | null
          display_name?: string | null
          headline?: string | null
          id: string
          is_verified?: boolean
          last_active_at?: string | null
          location?: string | null
          notify_interactions?: boolean
          notify_kalam?: boolean
          notify_network?: boolean
          onboarded_at?: string | null
          presence_enabled?: boolean
          profile_visibility?: string
          scheduled_deletion_at?: string | null
          updated_at?: string
        }
        Update: {
          account_status?: string
          age_verified_at?: string | null
          avatar_url?: string | null
          bio?: string | null
          can_vouch?: boolean
          created_at?: string
          deletion_requested_at?: string | null
          display_name?: string | null
          headline?: string | null
          id?: string
          is_verified?: boolean
          last_active_at?: string | null
          location?: string | null
          notify_interactions?: boolean
          notify_kalam?: boolean
          notify_network?: boolean
          onboarded_at?: string | null
          presence_enabled?: boolean
          profile_visibility?: string
          scheduled_deletion_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          profile_id: string
          user_agent: string | null
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          profile_id: string
          user_agent?: string | null
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          profile_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reactions: {
        Row: {
          created_at: string
          id: string
          kind: string
          post_id: string
          profile_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          kind: string
          post_id: string
          profile_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          post_id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reactions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      recovery_requests: {
        Row: {
          admin_notes: string | null
          contact_email: string
          created_at: string | null
          full_name: string
          id: string
          proof_text: string
          requested_email: string
          status: string
        }
        Insert: {
          admin_notes?: string | null
          contact_email: string
          created_at?: string | null
          full_name: string
          id?: string
          proof_text: string
          requested_email: string
          status?: string
        }
        Update: {
          admin_notes?: string | null
          contact_email?: string
          created_at?: string | null
          full_name?: string
          id?: string
          proof_text?: string
          requested_email?: string
          status?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          reason: string
          reporter_id: string
          status: string
          target_id: string
          target_type: string
        }
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          reporter_id: string
          status?: string
          target_id: string
          target_type: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          reporter_id?: string
          status?: string
          target_id?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      vattam_members: {
        Row: {
          availability: string[]
          can_help_with: string[]
          here_to_learn: boolean
          id: string
          joined_at: string
          profile_id: string
          vattam_id: string
          want_to_learn: string
        }
        Insert: {
          availability?: string[]
          can_help_with?: string[]
          here_to_learn?: boolean
          id?: string
          joined_at?: string
          profile_id: string
          vattam_id: string
          want_to_learn?: string
        }
        Update: {
          availability?: string[]
          can_help_with?: string[]
          here_to_learn?: boolean
          id?: string
          joined_at?: string
          profile_id?: string
          vattam_id?: string
          want_to_learn?: string
        }
        Relationships: [
          {
            foreignKeyName: "vattam_members_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vattam_members_vattam_id_fkey"
            columns: ["vattam_id"]
            isOneToOne: false
            referencedRelation: "vattams"
            referencedColumns: ["id"]
          },
        ]
      }
      vattams: {
        Row: {
          created_at: string
          description: string | null
          disclaimer: string | null
          emoji: string | null
          id: string
          name: string
          slug: string
          topics: string[]
        }
        Insert: {
          created_at?: string
          description?: string | null
          disclaimer?: string | null
          emoji?: string | null
          id?: string
          name: string
          slug: string
          topics?: string[]
        }
        Update: {
          created_at?: string
          description?: string | null
          disclaimer?: string | null
          emoji?: string | null
          id?: string
          name?: string
          slug?: string
          topics?: string[]
        }
        Relationships: []
      }
      vouches: {
        Row: {
          counts: boolean
          created_at: string
          id: string
          organization_id: string
          subject_affiliation_id: string
          voucher_id: string
        }
        Insert: {
          counts?: boolean
          created_at?: string
          id?: string
          organization_id: string
          subject_affiliation_id: string
          voucher_id: string
        }
        Update: {
          counts?: boolean
          created_at?: string
          id?: string
          organization_id?: string
          subject_affiliation_id?: string
          voucher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vouches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vouches_subject_affiliation_id_fkey"
            columns: ["subject_affiliation_id"]
            isOneToOne: false
            referencedRelation: "affiliations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vouches_voucher_id_fkey"
            columns: ["voucher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      feed: {
        Args: { p_user_id: string }
        Returns: {
          author_avatar: string
          author_id: string
          author_is_verified: boolean
          author_name: string
          body: string
          comment_count: number
          created_at: string
          id: string
          intent: string
          my_reaction: string
          reaction_count: number
          vattam_tags: Json
        }[]
      }
      find_or_create_organization: {
        Args: { p_kind: string; p_name: string }
        Returns: string
      }
      get_or_create_conversation:
        | { Args: { p_other_id: string; p_user_id: string }; Returns: string }
        | {
            Args: { p_admin_id?: string; p_other_id: string; p_user_id: string }
            Returns: string
          }
      kalam_match_recipients: {
        Args: {
          p_author_id: string
          p_intent: string
          p_limit?: number
          p_vattam_id: string
        }
        Returns: {
          profile_id: string
        }[]
      }
      mark_conversation_read: {
        Args: { p_conversation_id: string; p_user_id: string }
        Returns: undefined
      }
      mark_notifications_read: {
        Args: { p_exclude_type?: string; p_user_id: string }
        Returns: undefined
      }
      mark_post_notifications_read: {
        Args: { p_post_id: string; p_user_id: string }
        Returns: undefined
      }
      merge_user_accounts: {
        Args: { p_new_user_id: string; p_old_user_id: string }
        Returns: boolean
      }
      network_counts: {
        Args: { p_user_id: string }
        Returns: {
          connection_count: number
          following_count: number
        }[]
      }
      people_with_shared_affiliations: {
        Args: { p_user_id: string }
        Returns: {
          avatar_url: string
          display_name: string
          headline: string
          last_active_at: string
          matching_skills: string[]
          matching_topics: string[]
          presence_enabled: boolean
          profile_id: string
          shared_count: number
          shared_org_names: string[]
          shared_vattam_names: string[]
          shared_vouches: number
          value_score: number
        }[]
      }
      process_scheduled_deletions: { Args: never; Returns: number }
      respond_to_connection_request: {
        Args: { p_request_id: string; p_status: string; p_user_id: string }
        Returns: undefined
      }
      search_org_members: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_org_id: string
          p_user_id: string
        }
        Returns: {
          avatar_url: string
          display_name: string
          headline: string
          profile_id: string
        }[]
      }
      search_orgs: {
        Args: { p_query?: string; p_user_id: string }
        Returns: {
          member_count: number
          organization_id: string
          organization_kind: string
          organization_name: string
        }[]
      }
      search_people: {
        Args: {
          p_org_name?: string
          p_org_type?: string
          p_query?: string
          p_sort?: string
          p_user_id: string
        }
        Returns: {
          avatar_url: string
          display_name: string
          headline: string
          is_verified: boolean
          last_active_at: string
          presence_enabled: boolean
          profile_id: string
          shared_count: number
          shared_org_names: string[]
        }[]
      }
      search_posts: {
        Args: { p_query?: string; p_user_id: string }
        Returns: {
          author_avatar: string
          author_id: string
          author_is_verified: boolean
          author_name: string
          body: string
          comment_count: number
          created_at: string
          id: string
          my_reaction: string
          reaction_count: number
          relevance_tier: number
        }[]
      }
      shared_affiliations: {
        Args: { p_user_id: string; target: string }
        Returns: {
          organization_id: string
          organization_kind: string
          organization_name: string
          overlapped_in_time: boolean
        }[]
      }
      slugify: { Args: { value: string }; Returns: string }
      vattam_feed: {
        Args: { p_user_id: string; p_vattam_id: string }
        Returns: {
          author_avatar: string
          author_id: string
          author_is_verified: boolean
          author_name: string
          author_shared_org_names: string[]
          body: string
          comment_count: number
          created_at: string
          id: string
          intent: string
          match_score: number
          my_reaction: string
          reaction_count: number
        }[]
      }
      vattam_member_counts: {
        Args: never
        Returns: {
          member_count: number
          vattam_id: string
        }[]
      }
      vattam_people: {
        Args: { p_user_id: string; p_vattam_id: string }
        Returns: {
          availability: string[]
          avatar_url: string
          can_help_with: string[]
          display_name: string
          headline: string
          here_to_learn: boolean
          is_verified: boolean
          last_active_at: string
          presence_enabled: boolean
          profile_id: string
          shared_count: number
          shared_org_names: string[]
          shared_vattam_names: string[]
          shared_vouches: number
          want_to_learn: string
        }[]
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
