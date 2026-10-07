-- Phase 3: pending Codeforces verification token (NULL = none issued).
alter table public.users
  add column cf_verify_token text;
