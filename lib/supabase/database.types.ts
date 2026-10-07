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
                    updated_at?: string;
                };
                Relationships: [];
            };
        };
        Views: {
            [_ in never]: never;
        };
        Functions: {
            [_ in never]: never;
        };
    };
}
