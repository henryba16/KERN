# users-table_PLAN_03-10-26

- **Date**: 03-10-26
- **Complexity**: SIMPLE (one-session: one table + RLS + two small code touches)
- **Status**: ✅ VERIFIED (all phases user-confirmed 03-10-26)

> **Execution deviation (03-10-26):** the plan shipped with SELECT + UPDATE policies only, but the callback upsert runs as the authenticated user, so `INSERT` needs its own policy — added `"Users can create own profile" ... FOR INSERT WITH CHECK (auth.uid() = id)` to the migration. Without it the upsert would fail RLS (caught, login unaffected, but no row). Schema section below updated to match.

## Overview

Phase 2 of the KERN roadmap: persist the Discord-authenticated user into a KERN-owned `users` table in Supabase PostgreSQL (instead of relying only on `auth.users` + `user_metadata`), protect it with Row Level Security, and switch the profile page to read from it. This is the foundation Phase 3 (Codeforces linking) builds on — `cf_handle` / `cf_verified` columns ship now, stay null/false until then.

## Quick Links

- [Execution Brief](#execution-brief) · [Scope](#scope) · [Acceptance Criteria](#acceptance-criteria) · [Implementation Checklist](#implementation-checklist) · [Touchpoints](#touchpoints) · [Public Contracts](#public-contracts) · [Blast Radius](#blast-radius) · [Verification Evidence](#verification-evidence) · [Resume and Execution Handoff](#resume-and-execution-handoff) · [Validate Contract](#validate-contract)

## Phase Completion Rules

A phase is NOT complete until:

1. **Integration Test** - Works with other system pieces
2. **Manual Test** - User can perform the action
3. **Data Verification** - Database/state changes confirmed
4. **Error Handling** - Failure cases handled gracefully
5. **User Confirmation** - User says "it works"

Status meanings:
- ⏳ PLANNED - Not started
- 🔨 CODE DONE - Written but not E2E tested
- 🧪 TESTING - Currently being tested
- ✅ VERIFIED - Tested AND confirmed working
- 🚧 BLOCKED - Has issues

After each phase, document:
- [ ] What was tested manually
- [ ] Data verified in DB (show query + result)
- [ ] Errors encountered and fixed
- [ ] User confirmation received

## Execution Brief

**Phase 0 — Unblock the build (pre-req).** `app/dashboard/team/page.tsx` is an empty 0-line file that fails `tsc` ("is not a module") and blocks `npm run build`. Give it a minimal stub component so the build is green before any DB work. Test: `npm run build` compiles. Verify: no new errors. Done when: build reaches type-check stage.

**Phase 1 — Create the `users` table.** New versioned migration file `supabase/migrations/<timestamp>_create_users.sql` (repo has no `supabase/` dir yet; this starts it). Table keyed by `auth.users.id` (uuid PK/FK), `discord_id` unique, `discord_name`, `avatar_url`, `cf_handle` nullable, `cf_verified` default false, `created_at`/`updated_at`. Applied by pasting into the Supabase dashboard SQL editor (no linked CLI project yet). Test: run `\d users` equivalent in the SQL editor. Verify: `SELECT * FROM users;` returns empty set, no error. Done when: table exists with the exact columns below.

**Phase 2 — RLS policies.** `ENABLE ROW LEVEL SECURITY`; policy 1: owner can `SELECT` own row (`auth.uid() = id`); policy 2: owner can `UPDATE` own row. `cf_verified` flips are reserved for a future service-role route (Phase 3) — app code must never set it client-side. Test: logged-in query returns exactly 1 row; logged-out query returns 0 rows / 401. Verify: policies listed in `pg_policies`. Done when: owner-read + owner-update work, cross-user reads return nothing.

**Phase 3 — Upsert on login.** `app/auth/callback/route.ts` upserts the `users` row (from `user.user_metadata`: discord id/name/avatar) right after `exchangeCodeForSession`, using the route's server client. This also backfills the developer's own row on next Discord login (their account predates the table). Test: log out, log in via Discord, check row exists. Verify: `SELECT discord_id, discord_name FROM users;` shows the row. Done when: one row per login, re-login updates instead of duplicating.

**Phase 4 — Profile reads from the table.** `app/dashboard/profile/page.tsx` and the header greeting/avatar in `app/dashboard/layout.tsx` read `discord_name`/`avatar_url` from `users` (single query by `auth` user id), falling back to `user_metadata` when the row is missing. Test: profile page shows DB name/avatar; rename row in SQL editor, reload, see it change. Verify: displayed values match a direct `SELECT`. Done when: user confirms the profile page and header show DB-backed data.

**Expected Outcome**

- `supabase/migrations/` exists with one applied, versioned migration.
- `users` table live with RLS (owner read/update only).
- Every Discord login guarantees exactly one `users` row (create-or-update).
- Profile page + header render from the `users` row, with metadata fallback.
- `npm run build` passes type-check (team stub included).

## Scope

**In:**
- `users` table + RLS policies + versioned migration file.
- Upsert-on-login in the OAuth callback route.
- Profile page + header reading from `users`.
- Minimal `team/page.tsx` stub (build unblocker only).

**Out:**
- Codeforces handle input / verification flow (Phase 3).
- Team creation / joining / members (Phase 4).
- Editable profile UI (no update form; SQL editor is the write path for now).
- Supabase CLI linking / CI-applied migrations.
- `/auth` dead-redirect fix and `/dashboard/verify` 404 (known issues, separate small tasks).
- Any test-runner setup (repo has none; verification is build + manual + SQL).

## Assumptions and Constraints

- Developer has Supabase dashboard access and can run SQL (service-role not needed for this plan; anon key + RLS suffices).
- `.env.local` already contains working Supabase URL + publishable key.
- Discord OAuth continues to provide `avatar_url`, `full_name`/`user_name` in `user_metadata` (observed working).
- No ORM: raw SQL migration + `supabase-js` queries, matching current codebase style.
- `process/` is gitignored (local-only); per user decision 03-10-26 the migration file is ALSO gitignored (`/supabase/` in `.gitignore`) — it lives only on this machine and is applied by hand in the dashboard SQL editor. Do not expect it in fresh clones.

## Functional Requirements

- One `users` row per Discord identity; re-login never duplicates.
- Logged-out requests cannot read any `users` row.
- A user cannot read or modify another user's row.
- Profile page and header show DB values when the row exists, metadata values when it doesn't.
- Build passes `tsc` (implies team stub lands in this plan).

## Non-Functional Requirements

- Callback upsert must not break login if the DB write fails (log error, still redirect to dashboard).
- RLS deny-by-default: no permissive `USING (true)` policies.

## Acceptance Criteria

1. `supabase/migrations/*_create_users.sql` exists in the repo and its contents match the live table.
2. `SELECT * FROM users` as owner returns exactly the owner's row.
3. Cross-user read (spoofed/second account) returns zero rows.
4. Fresh Discord login creates a row; second login updates it (row count unchanged).
5. Profile page renders `discord_name` + avatar from the DB row.
6. Header greeting + avatar button render from the DB row.
7. With the row deleted, both fall back to `user_metadata` without crashing.
8. `npm run build` passes TypeScript checking.
9. `npm run lint` introduces no new warnings in touched files.

## Implementation Checklist

- [ ] Stub `app/dashboard/team/page.tsx` with a minimal component + run `npm run build` (pre-req, unblocks everything)
- [ ] Write `supabase/migrations/<timestamp>_create_users.sql` (table per schema below)
- [ ] Append RLS `ENABLE` + two policies to the same migration file
- [ ] Apply the migration in the Supabase SQL editor + confirm table + policies exist
- [ ] Add upsert-on-login to `app/auth/callback/route.ts` (wrap in try/catch, never block redirect)
- [ ] Manual test: log out → Discord login → confirm new row in `users`
- [ ] Manual test: log in again → confirm row count unchanged, `updated_at` bumped
- [ ] Switch `app/dashboard/profile/page.tsx` to read the `users` row with metadata fallback
- [ ] Switch `app/dashboard/layout.tsx` greeting/avatar to read the `users` row with metadata fallback
- [ ] Manual test: edit `discord_name` in SQL editor → reload → header + profile reflect it
- [ ] Manual test: delete own row → reload → fallback renders, no crash
- [ ] Run `npm run build` + `npm run lint` — green (except known pre-existing issues, if any remain)
- [ ] User visually confirms profile page + header in the browser

## Risks and Mitigations

| Risk | Mitigation |
|---|---|
| Migration applied in dashboard but file drifts from live schema | Single migration file is the source of truth; verify with `\d users` before closing |
| Callback upsert failure locks user out | try/catch around upsert; always redirect to dashboard regardless |
| Owner-UPDATE policy technically permits `cf_verified` writes | Accepted MVP gap: app code never writes it; Phase 3 moves verification to a service-role route; noted in code comment |
| Developer's own pre-table account has no row | Next Discord login backfills via callback upsert (explicit test step) |

## Integration Notes

- Supabase project (dashboard SQL editor) is the apply target; no CLI, no `db push`.
- Depends on working Discord OAuth + `/auth/callback` (already verified in production flow).
- Header/layout and profile page both query `users` per request (server components, cookie session via existing server client).
- Env: no new variables needed.
- Context docs: `process/context/all-context.md` does not exist yet (harness never bootstrapped via vc-setup), so context was gathered by direct repo reads (`app/`, `lib/supabase/`, `proxy.ts`, `next.config.ts`, Next 16 docs).
- Testing context: `process/context/tests/all-tests.md` does not exist and the repo has no test runner (scripts are `dev`/`build`/`start`/`lint` only). Post-Phase Testing for every phase below is therefore build + manual browser flow + direct SQL verification queries, per the Verification Evidence table.

### Database Schema

```sql
create table public.users (
    id uuid primary key references auth.users (id) on delete cascade,
    discord_id text unique not null,
    discord_name text,
    avatar_url text,
    cf_handle text,
    cf_verified boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

alter table public.users enable row level security;

-- INSERT policy required: the login callback upserts as the authenticated user.
create policy "Users can create own profile"
    on public.users for insert
    with check (auth.uid() = id);

create policy "Users can view own profile"
    on public.users for select
    using (auth.uid() = id);

create policy "Users can update own profile"
    on public.users for update
    using (auth.uid() = id)
    with check (auth.uid() = id);
```

## Touchpoints

| Path | Read / Change |
|---|---|
| `supabase/migrations/*_create_users.sql` | CREATE (new dir + file) |
| Supabase dashboard SQL editor | APPLY migration, run verification queries (external) |
| `app/auth/callback/route.ts` | CHANGE (add upsert after session exchange) |
| `app/dashboard/profile/page.tsx` | CHANGE (read from `users`, metadata fallback) |
| `app/dashboard/layout.tsx` | CHANGE (greeting/avatar from `users`, metadata fallback) |
| `app/dashboard/team/page.tsx` | CHANGE (stub component, build unblocker) |

## Public Contracts

- `public.users` table shape (columns above) — consumed by Phases 3–4; column renames after this plan require a new migration.
- RLS guarantee: a row is visible/writable only to its owner (`auth.uid() = id`).
- Login guarantee: completing Discord OAuth leaves exactly one `users` row for that identity.
- No new HTTP routes, no changed URLs, no component prop changes.

## Blast Radius

- 4 small files changed + 1 new migration file; no new dependencies, no schema/auth-surface redesign, no API contract changes.
- Risk class: LOW-MEDIUM. Touches the login callback (critical path) — mitigated by non-blocking try/catch. Touches RLS (security surface) — mitigated by deny-by-default + explicit cross-user test.

## Verification Evidence

| Gate / Scenario | Strategy | Proves SPEC criterion |
|---|---|---|
| `npm run build` passes type-check | Fully-Automated | Criteria 8 (team stub + no type regressions) |
| `npm run lint` on touched files | Fully-Automated | Criterion 9 (no new warnings) |
| Fresh login creates exactly 1 row (`SELECT count(*)`) | Hybrid (manual login + SQL query) | Criterion 4 |
| Re-login keeps row count, bumps `updated_at` | Hybrid | Criterion 4 |
| Owner `SELECT` returns own row; second account sees nothing | Hybrid | Criteria 2, 3 |
| Profile page shows DB name/avatar; SQL edit reflects on reload | Hybrid | Criterion 5 |
| Header greeting/avatar reflect DB edit on reload | Hybrid | Criterion 6 |
| Deleted row → metadata fallback, no crash | Hybrid | Criterion 7 |
| Upsert throws (e.g., table dropped) → login still redirects | Agent-Probe (temporary negative test, then restore) | Non-functional: login never blocked |

## Test Infra Improvement Notes

(none identified yet)

## Resume and Execution Handoff

1. Selected plan file: `process/general-plans/active/users-table_03-10-26/users-table_PLAN_03-10-26.md`
2. Last completed step: PLAN written and validator-passed; nothing executed.
3. Validate-contract status: pending (vc-validate-agent writes it before EXECUTE).
4. Supporting context loaded: this repo's source (`app/`, `lib/supabase/`, `proxy.ts`, `next.config.ts`), Next 16 proxy/image docs, KERN summary (Phase 2 scope).
5. Next step for a fresh agent: run Phase 0 (team stub + build), then Phase 1 (write + apply migration). Needs Supabase dashboard access for all DB steps — stop and ask the user before any step requiring it.

## Validate Contract

(placeholder — vc-validate-agent writes this section before EXECUTE)

## Cursor + RIPER-5 Guidance

- Cursor Plan mode: import the Implementation Checklist above directly; execute top-to-bottom, one checkbox at a time.
- RIPER-5: RESEARCH → INNOVATE already covered by the KERN summary + repo reads in this session; this file is the PLAN artifact. Say ENTER EXECUTE MODE to implement exactly as planned; mid-run check-in at ~50% (after Phase 2 RLS applied).
- Do not start Phase 3 (Codeforces UI) or Phase 4 (teams) inside this execution — pause and re-plan.
- After each phase: STOP and run its Test/Verify/Done-when gates before proceeding.
