# Phase 4 — Team PLAN (07-10-26)

**Date**: 07-10-26
**Complexity**: COMPLEX (standard — one execution stream: DB + RLS + UI)
**Scope**: KERN roadmap Phase 4 — create team, invite-code join, members list,
leave. Single-team-per-user MVP on a multi-capable schema.

## Overview

Phases 1–3 are ✅ (auth, users, CF verification). Phase 4 adds the team
layer: `teams` + `team_members` tables with owner/member RLS, a team tab
with create/join/discover states, and invite codes. No Discord bot, no
multi-team UI, no roles UI beyond owner/member display.

**Status**: ⏳ PLANNED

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
- Migration `0003_teams.sql`: `teams` (id, name, owner_id → auth.users,
  invite_code unique, created_at) + `team_members` (team_id, user_id,
  role, joined_at; PK (team_id, user_id))
- RLS: owner full control; authenticated SELECT on teams (needed for
  join-by-code); members manage own membership rows; owner manages roster
- `lib/supabase/database.types.ts`: teams + team_members shapes
- `/dashboard/team` rewrite (server): no-team → create form + join-by-code
  form; in-team → roster (handle, CF rating, role, owner crown), invite
  code with copy, leave button; owner extras: regenerate code
- Single-team-per-user enforced in app logic (join/create blocked with a
  message when already in a team); schema stays multi-capable

**Out-of-scope (later)**:
- Multi-team UI, team switching, team dashboard analytics
- Role management UI (promote/demote/kick), team disband
- Discord bot `/team`, team CF aggregate charts (queued: multi-legend
  chart work noted in cf-showcase plan)
- Invite links/expiry, private teams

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

### RFC-001: Tables + RLS + types
**What happens:** Write/apply `0003_teams.sql`, extend `database.types.ts`.
**Integration points:** Supabase Postgres only.
**Test:** Tables + policies visible; owner/member/anon matrix verified by
SQL (anon sees nothing writable; member reads roster; outsider cannot
insert others).
**Verify:** `pg_policies` lists the new policies; trial queries per role.
**Done when:** User confirms migration output.

### RFC-002: Create + join
**What happens:** Team tab forms (server actions): create (name → owner +
member rows, fresh invite code), join (code → membership, single-team
guard, bad-code message).
**Integration points:** Team page → server actions → RLS-gated writes.
**Test:** Create team → 1 team + 1 owner member row; second account joins
by code; bad code → message, no write; join while in team → blocked.
**Verify:** `select * from teams; select * from team_members;` match UI.
**Done when:** User creates + joins with two accounts and confirms.

### RFC-003: Roster + leave + code
**What happens:** Members list (Discord name, CF handle/rating, role),
invite code display, leave button, owner regenerate-code button.
**Integration points:** Reads join `team_members` → `users` for display.
**Test:** Roster shows both accounts; leave removes row; owner
regenerates code (old code dies); last-member leave keeps team row
(documented, disband is future work).
**Verify:** DB rows match UI after each action.
**Done when:** User confirms full lifecycle.

### Expected Outcome
- Users can create a team, share a code, and team up
- Roster shows who + their CF identity; codes rotate; leaving works
- RLS proven by role-matrix tests; `tsc`/`eslint`/`build` green

## Phased Execution Workflow

This plan uses phase-by-phase execution with built-in verification gates.
For each RFC:

- **Step 1: Pre-Phase Research** — Read touched files, confirm dashboard
  SQL state, identify blockers, present findings. **STOP. Wait for
  approval. Do NOT bundle research + implementation.**
- **Step 2: Detailed Planning** — Exact statements/files, success criteria.
- **Step 3: Implementation** — Execute exactly as approved, no deviations.
- **Step 4: Testing & Verification** — Run test procedure, verify in DB.
- **Step 5: User Confirmation** — Post-stage summary (Functional / Tested /
  You-can-test / Ready-for). **Do NOT proceed until ✅ VERIFIED.**

## 2. Non-Goals and Constraints

- No service-role key in app code; all writes run as the authenticated
  user under RLS (same rule as Phases 2–3)
- Invite code format: 8 uppercase alphanumerics (e.g. `XK7Q2M9P`),
  crypto-random, UNIQUE constraint; collisions retried in app code
- Team names: 1–40 chars, trimmed; no profanity filter (MVP)
- Single-team-per-user enforced in server actions, not a DB constraint
  (keeps schema multi-capable for later)
- CSS Modules only; reuse `.box`/`.boxWide`, token/mono patterns

## 3. Architecture Decisions (Final)

1. **UUID PKs (`gen_random_uuid()`), FK to `auth.users` with cascade.**
   Rationale: matches `users` pattern; deleting an auth user cleans up.
2. **Owner is a member too** (`team_members` row role=`owner` + `owner_id`
   on teams). Rationale: roster queries stay uniform; ownership checks use
   `teams.owner_id`. Implication: create writes 2 rows atomically.
3. **Authenticated users can SELECT teams.** Rationale: join-by-code needs
   code → team lookup; no anon access. Implication: team names/codes are
   visible to any logged-in user — acceptable MVP tradeoff, documented.
4. **Single-team-per-user in app logic.** Rationale: keeps team-tab UI to
   one state machine (no-team vs in-team). Implication: second-team joins
   blocked with a message until multi-team UI ships.
5. **Server actions in the team route** (verify-tab pattern). Rationale:
   proven shape: validation → RLS write → revalidate. Implication: page
   goes dynamic like profile/verify.

## 5. High-Level Data Flow

```
[create "CPP"] → insert teams(owner) + team_members(owner) → roster view
[join "XK7Q2M9P"] → lookup team → guard single-team → insert membership
[roster] → team_members ⨝ users (discord_name, cf_handle) + live CF rating
[leave] → delete own member row → no-team view
[regen code] → owner only → old code invalid immediately
```

## 6. Security Posture

- RLS ON both tables; anon: nothing
- teams: SELECT authenticated; INSERT with check `owner_id = auth.uid()`;
  UPDATE/DELETE owner-only (`owner_id = auth.uid()`)
- team_members: SELECT authenticated (roster readable by logged-in users
  — matches teams visibility tradeoff); INSERT own row only
  (`user_id = auth.uid()`); DELETE own row, or any row if team owner
  (kick path reserved — UI exposes leave only)
- Negative tests required: anon writes fail; user B inserts user A;
  non-owner updates team; join with bad code writes nothing

## 10. Database Schema

```sql
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  owner_id uuid not null references auth.users(id) on delete cascade,
  invite_code text not null unique,
  created_at timestamptz not null default now()
);

create table public.team_members (
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

alter table public.teams enable row level security;
alter table public.team_members enable row level security;

create policy "teams_select_auth" on public.teams
  for select to authenticated using (true);
create policy "teams_insert_own" on public.teams
  for insert to authenticated with check (auth.uid() = owner_id);
create policy "teams_owner_write" on public.teams
  for update to authenticated using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);
create policy "teams_owner_delete" on public.teams
  for delete to authenticated using (auth.uid() = owner_id);

create policy "members_select_auth" on public.team_members
  for select to authenticated using (true);
create policy "members_insert_own" on public.team_members
  for insert to authenticated with check (auth.uid() = user_id);
create policy "members_delete_own" on public.team_members
  for delete to authenticated using (auth.uid() = user_id);
create policy "members_owner_delete" on public.team_members
  for delete to authenticated using (
    exists (select 1 from public.teams t
            where t.id = team_id and t.owner_id = auth.uid())
  );
```

## 13. Phased Delivery Plan

- **Current status**: Phases 1–3 ✅ VERIFIED. Phase 4 🧪 IN PROGRESS.
- RFC-001 ✅ VERIFIED → RFC-002 🔨 CODE DONE (join path UNTESTED) → RFC-003 🔨 CODE DONE (pending user gates), strict order.
- Update 07-10-26: RFC-001 implemented (`0003_teams.sql` + types), `tsc`
  clean. No collisions found in Stage 0. Awaiting user to apply migration
  + run matrix.
- Update 11-10-26 (autopilot): RFC-003 implemented — `leaveTeam` +
  `regenerateCode` actions, `TeamButtons` client, roster via new
  `team_profiles` view (`0004_team_profiles.sql` — DEVIATION: users RLS is
  owner-only, so teammates cannot read each other's rows; view exposes
  only id/discord_name/cf_handle/cf_verified to callers sharing a team,
  plus `REVOKE CREATE ON SCHEMA public` hardening). vc-predict simple
  review: CAUTION → 3 findings fixed (duplicate card heading, regen
  success feedback, schema CREATE hardening). Gates green: `tsc`,
  `eslint` (4 files), `npm run build`. **User gates pending: apply
  0004 in SQL editor; RFC-002 join test; RFC-003 lifecycle test.**

## 15. RFCs

### RFC-001 — teams schema + RLS + types
- Dependencies: none (Phase 3 ✅).
- Stage 0: confirm no `teams`/`team_members` tables exist (probe like
  Phase 2/3); confirm `pgcrypto`/`gen_random_uuid()` available.
- Stages: (1) write `supabase/migrations/0003_teams.sql`; user applies;
  (2) extend `database.types.ts` (Tables + Relationships entries);
  (3) role-matrix verification queries.
- Verification queries: `pg_policies` for both tables (expect 8 rows); anon INSERT fails;
  owner/member/outside SELECT behavior per policy.
- Acceptance: tables + 8 policies exist; matrix green.
- Checklist: probe → write SQL → user applies → types → matrix → confirm.

### RFC-002 — create + join UI
- Dependencies: RFC-001 ✅.
- Stage 0: read `team/page.tsx`, verify actions pattern, `.box` styles.
- Stages: (1) `team/actions.ts` (`createTeam`, `joinTeam` with
  validation, single-team guard, code retry on unique collision);
  (2) `team/TeamForms.tsx` client (useActionState, two forms);
  (3) page branches no-team vs in-team shell.
- Tests: create → rows; join (2nd account) → row; bad code → message;
  second-team join → blocked message; duplicate create → blocked.
- Verification queries: `select * from teams;` +
  `select team_id, user_id, role from team_members;` after each step.
- Acceptance: full create/join lifecycle with 2 accounts, all guards hit.

### RFC-003 — roster + leave + code
- Dependencies: RFC-002 ✅.
- Stages: (1) roster query (members ⨝ users + CF handle; live rating via
  existing `getUserInfo` per member, fail-soft); (2) invite code box;
  (3) leave action; (4) owner regenerate-code action.
- Tests: roster lists both accounts w/ CF data; leave removes; regen
  invalidates old code (join with old → message); owner crown shown.
- Verification: DB-vs-UI compare per action.
- Acceptance: lifecycle complete, owner flows proven.

## Rules (for this project)

- CSS Modules only; existing patterns (`.box`, mono, pills, tooltips)
- Never break login/dashboard on DB errors; team writes fail with messages
- Single-team guard message must name the current team
- Every RFC ends with user confirmation

## Verification (Comprehensive Review)

- Gap analysis: no test runner; gates are manual + compiler + SQL (same
  as Phases 2–3, accepted). Two-account testing needs a second Discord
  login (user's job — flag early).
- Quality risks: `gen_random_uuid()` needs pgcrypto (verify in Stage 0);
  invite-code collisions handled by retry loop (cap 5, then error).

## Change Management

- DB changes require re-running RFC-001 matrix; scope adds (kick,
  disband, multi-team UI) need explicit approval + plan edit.

## Ops Runbook

1. SQL editor → paste `0003_teams.sql` → Run.
2. `select policyname from pg_policies where tablename in
   ('teams','team_members');` → expect 8 rows.
3. Rollback: `drop table public.team_members; drop table public.teams;`

## Acceptance Criteria (versioned — v1)

1. Both tables exist with RLS on and the 8 policies
2. Role matrix green (anon/member/outsider/owner cases)
3. Create team works; owner + member rows written
4. Join by code works (2nd account); bad code and double-team blocked
5. Roster shows members + CF identity; leave works; regen kills old code
6. `tsc`, `eslint` (0 errors), `next build` green
7. User confirms each RFC in chat

## Future Work

Multi-team UI, kick/disband, team CF aggregates + multi-legend chart,
Discord bot — all out of this plan.

## Touchpoints

- Read/apply: SQL editor, `public.teams`, `public.team_members`
- Write: `supabase/migrations/0003_teams.sql` (new),
  `app/dashboard/team/actions.ts` (new),
  `app/dashboard/team/TeamForms.tsx` (new)
- Modify: `app/dashboard/team/page.tsx` (rewrite),
  `lib/supabase/database.types.ts` (extend)
- Untouched: auth flow, proxy, profile, verify, layout, CSS (additive
  only if needed)

## Public Contracts

- DB: `teams`/`team_members` shapes + RLS behavior — Phase 5+ (bot,
  aggregates) will build on them
- UI: `/dashboard/team` no-team vs in-team states (same route)
- Single-team guard message contract: names current team

## Blast Radius

- Small-medium: 3 new files, 2 modified files, 2 new tables. Risk class:
  auth-adjacent writes (RLS-gated, user-scoped). No changes to login,
  session, or existing tabs.

## Verification Evidence

| Gate / Scenario | Strategy | Proves SPEC criterion |
|---|---|---|
| `tsc --noEmit` clean | Fully-Automated | No type regressions (AC-6) |
| `eslint` 0 errors | Fully-Automated | Lint gate (AC-6) |
| `next build` green | Fully-Automated | Shippable artifact (AC-6) |
| `pg_policies` = 8 rows | Hybrid (SQL editor) | AC-1 |
| Role matrix (anon/outsider/member/owner) | Hybrid | AC-2 |
| Create → 2 rows written | Hybrid (2nd-account login + SQL) | AC-3 |
| Join / bad-code / double-team | Hybrid | AC-4 |
| Roster/leave/regen vs DB | Agent-Probe (compare page vs query) | AC-5 |
| User confirms each RFC | Manual | AC-7 |

## Test Infra Improvement Notes

(none identified yet) — no test runner in repo; revisit `vitest` no
earlier than Phase 5.

## Resume and Execution Handoff

1. Selected plan file: `process/general-plans/active/phase4-team_07-10-26/phase4-team_PLAN_07-10-26.md`
2. Last completed step: PLAN written, ⏳ PLANNED — no RFC started
3. Validate-contract status: pending (placeholder below)
4. Supporting context loaded: `team/page.tsx` placeholder, verify-tab
   server-action pattern (`actions.ts` + `useActionState`), `database.types.ts`
   shape requirements (`Relationships`/`Views`/`Functions` — see Phase 2
   lesson), `process/context/all-context.md` does not exist (bootstrap gap)
5. Next step for a fresh agent: RFC-001 Stage 0 (probe for existing
   tables + `gen_random_uuid()` availability), present findings, STOP

## Validate Contract

(placeholder — vc-validate-agent writes this section before EXECUTE)

## Cursor + RIPER-5 Guidance

- Cursor Plan mode: import the RFC checklists directly; execute strictly
  RFC-001 → 002 → 003.
- RIPER-5: PLAN is done (this file, approved on user sign-off) → say
  ENTER EXECUTE MODE to begin RFC-001 Stage 0. Never skip the
  research-then-STOP gate per RFC.
- After each RFC: STOP and run its verification checklist. Each RFC
  requires user verification before the next.
