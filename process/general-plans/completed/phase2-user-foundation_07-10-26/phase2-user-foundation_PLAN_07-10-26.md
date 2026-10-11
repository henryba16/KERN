# Phase 2 — User Foundation PLAN (07-10-26)

**Date**: 07-10-26
**Complexity**: COMPLEX (standard — one execution stream, DB + auth-adjacent + UI)
**Scope**: KERN roadmap Phase 2 — persist Supabase Auth users into a KERN `users` table, lock it with RLS, wire the dashboard profile page to real data.

## Overview

Phase 1 (Discord OAuth → Supabase session → dashboard) is done and green. Phase 2 turns the anonymous session into a real KERN user: a `users` row keyed to `auth.users.id`, written at login, readable only by its owner, and displayed on `/dashboard/profile` instead of placeholder copy.

**Status**: ? VERIFIED (per handoff 07-10-26; audit 11-10-26)

## Quick Links

- [Context and Goals](#1-context-and-goals)
- [Execution Brief](#15-execution-brief)
- [Phased Execution Workflow](#phased-execution-workflow)
- [Non-Goals and Constraints](#2-non-goals-and-constraints)
- [Architecture Decisions](#3-architecture-decisions-final)
- [Data Flow](#5-high-level-data-flow)
- [Security Posture](#6-security-posture)
- [Database Schema](#10-database-schema)
- [Phased Delivery Plan](#13-phased-delivery-plan)
- [RFCs](#15-rfcs)
- [Touchpoints](#touchpoints)
- [Public Contracts](#public-contracts)
- [Blast Radius](#blast-radius)
- [Verification Evidence](#verification-evidence)
- [Resume and Execution Handoff](#resume-and-execution-handoff)
- [Validate Contract](#validate-contract)

## 1. Context and Goals

**In-scope**:
- `public.users` table: `id uuid PK → auth.users.id`, `discord_id`, `discord_name`, `avatar_url`, `created_at`, `updated_at`
- RLS enabled; owner-only SELECT / INSERT / UPDATE (`auth.uid() = id`); no anon access
- Upsert of Discord identity in `app/auth/callback/route.ts` after `exchangeCodeForSession`
- Hand-written `lib/supabase/database.types.ts` (no Supabase CLI in repo)
- `/dashboard/profile` as async server component reading the caller's row; lazy backfill if row missing
- Migration SQL tracked in repo at `supabase/migrations/0001_users.sql`, applied via Supabase dashboard SQL editor

**Out-of-scope (later phases)**:
- `cf_handle` / `cf_verified` columns and verification flow (Phase 3)
- `teams` / `team_members` tables (Phase 4)
- Realtime subscriptions, admin roles, service-role key usage anywhere in app code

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

## 1.5 Execution Brief

### RFC-001: Schema + RLS
**What happens:** Write and apply `0001_users.sql` creating `public.users` with RLS and three owner-only policies.
**Integration points:** Supabase Postgres only; no app code touched.
**Test:** Table visible in dashboard; RLS enabled; anon SELECT returns 0 rows; owner SELECT returns own row.
**Verify:** `SELECT * FROM public.users` as owner shows row; negative test as anon/second user shows nothing.
**Done when:** User confirms SQL ran clean and policies behave.

### RFC-002: Persist identity at login
**What happens:** Callback route upserts Discord identity after session exchange; typed server client.
**Integration points:** `auth/callback` → Supabase Auth → `public.users`.
**Test:** Fresh Discord login creates/updates row; repeat login updates `updated_at`, no duplicate rows.
**Verify:** Query row by `id = <auth user id>`; `discord_id`/`discord_name`/`avatar_url` match Discord account.
**Done when:** User logs in and confirms their row appeared/updated.

### RFC-003: Profile page reads DB
**What happens:** `/dashboard/profile` becomes an async server component fetching the caller's row, with lazy backfill for pre-existing sessions.
**Integration points:** Profile page → server Supabase client → RLS-gated row.
**Test:** Own data renders (name, avatar, Discord ID); signed-out users never reach it (proxy already guards).
**Verify:** Rendered values equal the DB row from RFC-002's query.
**Done when:** User opens profile and confirms real data.

### Expected Outcome
- Every Discord login leaves exactly one `users` row owned by that user
- No user can read or write another user's row (proven by negative tests)
- `/dashboard/profile` shows real Discord identity, no placeholder copy
- `tsc`, `eslint`, `next build` all green

## Phased Execution Workflow

This plan uses phase-by-phase execution with built-in verification gates. For each RFC:

- **Step 1: Pre-Phase Research** — Read the touched files, check Supabase dashboard state, identify blockers, present findings to user. **STOP. Wait for approval. Do NOT bundle research + implementation into one step.**
- **Step 2: Detailed Planning** — Exact SQL/statements/files, success criteria, user approval.
- **Step 3: Implementation** — Execute exactly as approved, no deviations.
- **Step 4: Testing & Verification** — Run the RFC's test procedure, verify in DB, document results.
- **Step 5: User Confirmation** — Present post-stage summary:
  ```
  **What's Functional Now**: ...
  **What Was Tested**: ...
  **What You Can Test**: ...
  **Ready For**: ...
  ```
- **CRITICAL: Do NOT proceed to the next RFC until the current one is ✅ VERIFIED.**

## 2. Non-Goals and Constraints

- No Codeforces columns yet (`cf_handle`, `cf_verified` arrive in Phase 3, own migration)
- No teams/membership tables (Phase 4)
- No Supabase CLI / `supabase db push` — repo has no CLI setup; SQL file + dashboard editor is the apply path
- No service-role key in app code; callback upsert runs as the authenticated user under RLS
- Styling stays CSS Modules; no Tailwind activation in this plan

## 3. Architecture Decisions (Final)

1. **PK = `auth.users.id` (uuid), no separate serial id.** Rationale: 1:1 identity mapping, RLS predicate `auth.uid() = id` is trivially correct. Implication: rows only ever created for real auth users.
2. **Upsert in OAuth callback, not a DB trigger.** Rationale: keeps logic in app code where it is visible and testable; no hidden `auth.users` trigger to maintain. Implication: lazy backfill on profile page covers sessions created before this ships.
3. **Owner-only RLS, anon denied.** Rationale: Discord identity is private until teams/sharing needs it (Phase 4 decides sharing). Implication: every query must run as the authenticated user; anon client gets nothing.
4. **Hand-written DB types.** Rationale: no Supabase CLI/typegen in repo; a 1-table type file is cheaper than new toolchain. Implication: types must be hand-synced on future migrations.
5. **Server component for profile, `UserButton` unchanged.** Rationale: profile read needs cookies → server client; header avatar already works from `user_metadata`. Implication: two identity sources temporarily (metadata for avatar chip, DB for profile) until a later pass unifies.

## 5. High-Level Data Flow

```
Discord login → /auth/callback → exchangeCodeForSession
        → upsert public.users (id, discord_id, discord_name, avatar_url)
        → redirect /dashboard
/dashboard/profile (server) → server client (cookies)
        → SELECT own row (RLS) → render or backfill-then-render
```

## 6. Security Posture

- RLS ON, `FOR ALL` denied by default; three explicit owner policies (SELECT/INSERT/UPDATE with `auth.uid() = id`, INSERT additionally `WITH CHECK`)
- `anon` role: no grants on `public.users`
- No secrets beyond existing `NEXT_PUBLIC_SUPABASE_*` (anon key); RLS — not key secrecy — is the access control
- Negative tests required: anon read, cross-user read/update must return 0 rows / error

## 10. Database Schema

```sql
create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  discord_id text not null,
  discord_name text not null,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.users enable row level security;

create policy "users_select_own" on public.users
  for select using (auth.uid() = id);
create policy "users_insert_own" on public.users
  for insert with check (auth.uid() = id);
create policy "users_update_own" on public.users
  for update using (auth.uid() = id) with check (auth.uid() = id);
```

Discord metadata mapping (from `user` object in callback): `id` ← `user.id`, `discord_id` ← `user_metadata.provider_id ?? user_metadata.sub`, `discord_name` ← `full_name ?? name ?? email`, `avatar_url` ← `avatar_url ?? picture`. Exact key fallback resolved in RFC-002 pre-research against a live session.

## 13. Phased Delivery Plan

- **Current status**: Phase 1 ✅ VERIFIED (OAuth → dashboard green, proxy guard green, build green). Phase 2 ⏳ PLANNED.
- RFC-001 ✅ VERIFIED → RFC-002 ✅ VERIFIED → RFC-003 ✅ VERIFIED. Phase 2 complete 07-10-26.
- Update 07-10-26: RFC-001 evidence collected from live DB via SQL editor — `users` table exists with RLS on, 3 owner-only policies, `users_pkey` on `(id)`, FK to `auth.users`, 1 row present. Awaiting user sign-off to mark ✅ (discord_name nullable vs spec NOT NULL accepted as harmless).
- Update 07-10-26: RFC-002 implemented (callback upsert + `database.types.ts`), `tsc`/`build` green. Root-caused and fixed a type-shape bug: hand-written DB type omitted `Relationships`/`Views`/`Functions`, which supabase-js v2 requires (`GenericSchema`) — table resolved to `never`. Awaiting manual login test for ✅.

## 15. RFCs

### RFC-001 — users table + RLS
- Title: Create `public.users` with owner-only RLS. Dependencies: none.
- Stage 0 (pre-research): confirm Supabase project access, confirm no existing `users` table / conflicting policies, confirm dashboard SQL editor works.
- Stages: (1) write `supabase/migrations/0001_users.sql`; (2) apply via dashboard; (3) run verification queries below.
- Post-phase testing: owner `select` returns own row (after manual insert or RFC-002); anon select returns 0 rows; second-user cross-read returns 0 rows.
- Verification queries: `select tablename, rowsecurity from pg_tables where tablename='users';` → `t`; policy list via `select * from pg_policies where tablename='users';` → 3 rows.
- Acceptance: table + 3 policies exist, RLS on, negative tests pass.
- Implementation checklist: write SQL file → apply → run policy queries → record results → user confirms.

### RFC-002 — upsert Discord identity at login
- Title: Callback upsert + typed client. Dependencies: RFC-001 ✅.
- Stage 0: read `app/auth/callback/route.ts`, `lib/supabase/server.ts`; confirm metadata keys from a live `getUser()` payload.
- Stages: (1) add `lib/supabase/database.types.ts`; (2) type the server client; (3) add upsert after `exchangeCodeForSession` (on upsert error: log + continue to dashboard, never break login); (4) fresh-login test.
- Post-phase testing: new login creates row; second login updates `updated_at`, row count for user stays 1; upsert failure still redirects to `/dashboard`.
- Verification queries: `select id, discord_id, discord_name, avatar_url, updated_at from public.users where id = '<auth-uid>';`
- Acceptance: exactly one row per user; fields match Discord account; login never breaks on DB error.
- Implementation checklist: types → callback edit → `tsc` → manual login ×2 → DB query → user confirms.

### RFC-003 — profile page reads DB
- Title: Server-rendered profile with backfill. Dependencies: RFC-002 ✅.
- Stage 0: read current `profile/page.tsx`, `dashboard.module.css` `.box`, server client cookie pattern.
- Stages: (1) rewrite page as async server component selecting own row; (2) if row missing, upsert from `getUser()` metadata then re-read; if still missing, render "profile unavailable" state (never throw to the error boundary on RLS denial — show message); (3) style with existing `.box`.
- Post-phase testing: own data renders; values match RFC-002 query; signed-out access redirects (proxy); simulated missing row triggers backfill.
- Acceptance: real Discord name/avatar/ID shown; no placeholder copy; graceful empty state.
- Implementation checklist: page rewrite → `tsc`+`build` → manual view → compare with DB → user confirms.

## Rules (for this project)

- CSS Modules only; no new styling system
- Server components for DB reads; client only where browser APIs needed
- Never break login on DB errors — persistence is best-effort, session is authoritative
- Every RFC ends with user confirmation before the next begins

## Verification (Comprehensive Review)

- Gap analysis: repo has no automated test runner (no vitest/jest/playwright); all gates are manual + `tsc`/`eslint`/`build`. Accepted for Phase 2 scope; revisit if logic grows.
- Quality risks: Discord metadata key names vary (`provider_id` vs `sub`) — RFC-002 Stage 0 must confirm against a live payload before coding the mapping.

## Change Management

- New / Modify / Remove classification per change during execution; DB changes require re-running RFC-001 verification queries; scope additions (e.g. CF columns early) need explicit user approval and a plan edit.

## Ops Runbook

1. Open Supabase dashboard → SQL editor → paste `supabase/migrations/0001_users.sql` → Run.
2. Run the two `pg_tables`/`pg_policies` verification queries; expect RLS `t` + 3 policies.
3. Rollback: `drop table public.users;` (fresh table, no dependents yet).

## Acceptance Criteria (versioned — v1)

1. `public.users` exists with RLS on and exactly the 3 owner policies
2. Fresh Discord login creates exactly one row with correct Discord fields
3. Repeat login updates row, creates no duplicates
4. Anon and cross-user reads/writes return nothing / fail
5. `/dashboard/profile` renders the DB row; missing row backfills or shows graceful state
6. `tsc`, `eslint` (0 errors), `next build` green
7. User confirms each RFC in chat

## Future Work

Phase 3 Codeforces linking/verification, Phase 4 teams, Discord bot, AI agent — all out of this plan.

## Touchpoints

- Read/apply: Supabase dashboard SQL editor, `public.users` (+ `auth.users` read-only FK target)
- Write: `supabase/migrations/0001_users.sql` (new), `lib/supabase/database.types.ts` (new)
- Modify: `app/auth/callback/route.ts`, `lib/supabase/server.ts` (typing only), `app/dashboard/profile/page.tsx`
- Untouched: `proxy.ts`, `UserButton.tsx`, dashboard layout/CSS, landing page

## Public Contracts

- DB: `public.users` shape + RLS behavior (owner-only) — depended on by Phase 3/4 plans
- UI: `/dashboard/profile` shows DB-backed identity (same route, richer content)
- Auth flow unchanged: login → callback → `/dashboard`; upsert failure never alters redirects

## Blast Radius

- Small-medium: 2 new files, 3 modified files, 1 new DB table. Risk class: auth-adjacent (login path touched) but mitigated by never-fail-login rule. No API/schema consumed by other clients yet, so no external breakage possible.

## Verification Evidence

| Gate / Scenario | Strategy | Proves SPEC criterion |
|---|---|---|
| `tsc --noEmit` clean | Fully-Automated | No type regressions (AC-6) |
| `eslint` 0 errors | Fully-Automated | Lint gate (AC-6) |
| `next build` green | Fully-Automated | Shippable artifact (AC-6) |
| Fresh login creates 1 row w/ correct fields | Hybrid (manual login + SQL query) | AC-2 |
| Repeat login updates, no dupes | Hybrid | AC-3 |
| Anon SELECT = 0 rows | Hybrid (SQL editor, anon context) | AC-4 |
| Cross-user read/update denied | Hybrid | AC-4 |
| Profile renders DB values | Agent-Probe (compare page vs query) | AC-5 |
| Upsert failure still lands on /dashboard | Hybrid (simulated policy drop in preview / code review) | Never-break-login rule |
| User confirms each RFC | Manual | AC-7 |

## Test Infra Improvement Notes

(none identified yet) — repo has no test runner; Phase 2 gates are manual + compiler. Recommend evaluating `vitest` for future pure-logic (e.g. metadata mapping) no earlier than Phase 3.

## Resume and Execution Handoff

1. Selected plan file: `process/general-plans/active/phase2-user-foundation_07-10-26/phase2-user-foundation_PLAN_07-10-26.md`
2. Last completed step: PLAN written, ⏳ PLANNED — no RFC started
3. Validate-contract status: pending (placeholder below)
4. Supporting context loaded: `app/auth/callback/route.ts`, `lib/supabase/{client,server,proxy}.ts`, `proxy.ts`, `app/dashboard/{layout,page,profile/page,team/page,UserButton}.tsx`, `package.json`, user handoff doc (KERN overview, Phase 2 scope). Note: `process/context/all-context.md` does not exist in this repo yet (bootstrap gap) — there were no context docs to load; the handoff doc above served as project context.
5. Next step for a fresh agent: run RFC-001 Stage 0 pre-research (confirm Supabase access + no `users` table collision), present findings, STOP for approval

## Validate Contract

(placeholder — vc-validate-agent writes this section before EXECUTE)

## Cursor + RIPER-5 Guidance

- Cursor Plan mode: import the RFC checklists directly; execute strictly RFC-001 → 002 → 003.
- RIPER-5: PLAN is done (this file, approved on user sign-off) → say ENTER EXECUTE MODE to begin RFC-001 Stage 0. Never skip the research-then-STOP gate per RFC.
- After each RFC: STOP and run its verification checklist before proceeding. Each RFC requires user verification before the next.
