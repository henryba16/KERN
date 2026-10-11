// Hand-written Supabase DB types (no CLI typegen in repo).
// Keep in sync with supabase/migrations/*.sql — see Phase 2 plan.
export interface Database {
    public: {
        Tables: {
            users: {
                Row: {
                    id: string;
                    discord_id: string;
                    discord_name: string | null;
                    avatar_url: string | null;
                    cf_handle: string | null;
                    cf_verified: boolean;
                    cf_verify_token: string | null;
                    cf_last_seen_rating_at: string | null;
                    created_at: string;
                    updated_at: string;
                };
                Insert: {
                    id: string;
                    discord_id: string;
                    discord_name?: string | null;
                    avatar_url?: string | null;
                    cf_handle?: string | null;
                    cf_verified?: boolean;
                    cf_verify_token?: string | null;
                    cf_last_seen_rating_at?: string | null;
                    created_at?: string;
                    updated_at?: string;
                };
                Update: {
                    discord_id?: string;
                    discord_name?: string | null;
                    avatar_url?: string | null;
                    cf_handle?: string | null;
                    cf_verified?: boolean;
                    cf_verify_token?: string | null;
                    cf_last_seen_rating_at?: string | null;
                    updated_at?: string;
                };
                Relationships: [];
            };
            teams: {
                Row: {
                    id: string;
                    name: string;
                    owner_id: string;
                    invite_code: string;
                    created_at: string;
                };
                Insert: {
                    id?: string;
                    name: string;
                    owner_id: string;
                    invite_code: string;
                    created_at?: string;
                };
                Update: {
                    name?: string;
                    invite_code?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: string;
                        columns: ["owner_id"];
                        isOneToOne: false;
                        referencedRelation: "users";
                        referencedColumns: ["id"];
                    },
                ];
            };
            team_members: {
                Row: {
                    team_id: string;
                    user_id: string;
                    role: string;
                    joined_at: string;
                };
                Insert: {
                    team_id: string;
                    user_id: string;
                    role?: string;
                    joined_at?: string;
                };
                Update: {
                    role?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: string;
                        columns: ["team_id"];
                        isOneToOne: false;
                        referencedRelation: "teams";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: string;
                        columns: ["user_id"];
                        isOneToOne: false;
                        referencedRelation: "users";
                        referencedColumns: ["id"];
                    },
                ];
            };
        };
        Views: {
            team_profiles: {
                Row: {
                    id: string;
                    discord_name: string | null;
                    cf_handle: string | null;
                    cf_verified: boolean;
                };
                Relationships: [];
            };
            team_member_handles: {
                Row: {
                    team_id: string;
                    user_id: string;
                    cf_handle: string | null;
                    cf_verified: boolean;
                };
                Relationships: [];
            };
        };
        Functions: {
            [_ in never]: never;
        };
    };
}
