# Phase 3 — Codeforces Verification PLAN (07-10-26)

**Date**: 07-10-26
**Complexity**: COMPLEX (standard — one execution stream: DB + external API + UI)
**Scope**: KERN roadmap Phase 3 — link a Codeforces handle to the KERN user and verify ownership via token-in-profile checked against `user.info`.

## Overview

Phase 2 gave every user a DB row. Phase 3 links their competitive-programming identity: user enters a CF handle, KERN issues a one-time token, user pastes it into their Codeforces `lastName` field, KERN reads it back via the public `user.info` API and flips `cf_verified`. No API keys needed — `user.info` is an anonymous GET.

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
- Migration `0002_cf_verify_token.sql`: `users.cf_verify_token text nullable` (pending token; NULL = none issued)
- `lib/codeforces/` client: typed `getUserInfo(handle)` wrapping `https://codeforces.com/api/user.info`, 10s timeout, graceful failure → `null`
- `/dashboard/verify` rewrite: three states — (1) enter handle, (2) token issued + instructions, (3) verified showing live rating/rank
- Server action `checkVerification()`: re-fetch `user.info`, compare `lastName === cf_verify_token`, set `cf_handle` + `cf_verified = true` on match, clear token
- Reuse existing `cf_handle` / `cf_verified` columns (already in table)

**Out-of-scope (later)**:
- Rating history charts (`user.rating`), submissions (`user.status`), contests endpoints
- Team aggregation, scheduled re-checks of verification, handle-change detection
- Storing rating snapshots in DB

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

### RFC-001: Token column + CF client
**What happens:** Apply migration adding `cf_verify_token`; add `lib/codeforces/client.ts` + `types.ts` with timeout and failure → `null`.
**Integration points:** Supabase Postgres; CF public API (no auth).
**Test:** `getUserInfo("tourist")` returns rating 3000+; bogus handle returns `null`, no throw; CF downtime returns `null`.
**Verify:** Column exists (`information_schema`); no app behavior change yet.
**Done when:** User confirms migration applied and client test output.

### RFC-002: Verify page flow
**What happens:** Rewrite `/dashboard/verify` — handle form → token display + instructions → check button → verified view with live rating/rank.
**Integration points:** Page → server actions → CF API + `users` row (RLS owner-only, same as Phase 2).
**Test:** Enter handle → token shown and stored; wrong/missing token → "not found yet" state, `cf_verified` stays false; correct token → verified view, DB row updated, token cleared.
**Verify:** `select cf_handle, cf_verified, cf_verify_token from users;` matches UI state at each step.
**Done when:** User completes a real verification with their own handle and confirms.

### Expected Outcome
- Users can link + verify a CF handle self-serve
- `cf_verified = true` only ever set after a live `user.info` match
- API failures and bogus handles degrade to messages, never crashes
- `tsc`, `eslint` (0 errors), `next build` green

## Phased Execution Workflow

This plan uses phase-by-phase execution with built-in verification gates. For each RFC:

- **Step 1: Pre-Phase Research** — Read the touched files, confirm CF API behavior, identify blockers, present findings to user. **STOP. Wait for approval. Do NOT bundle research + implementation into one step.**
- **Step 2: Detailed Planning** — Exact statements/files, success criteria, user approval.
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

- No API keys / authenticated CF requests — public endpoints only
- No background jobs or webhooks; verification is user-triggered via the Check button
- No rating persistence; rating/rank shown live from `user.info` each visit
- Token format: `KERN-` + 6 uppercase alphanumerics (e.g. `KERN-8F3A21`), crypto-random
- One pending token per user (single column, overwrite on re-issue)

## 3. Architecture Decisions (Final)

1. **Token lives in a `users` column, not a separate table.** Rationale: strictly 1:1 with user, no joins, cleaned by NULLing. Implication: re-issuing overwrites — acceptable, latest token wins.
2. **Token goes in CF `lastName`, not a bio.** Rationale: the CF `User` object has no bio field; `lastName` is user-editable and returned by `user.info`. Implication: instructions must name the exact CF profile field (Profile → Settings → Last name).
3. **Server Actions inside the verify page, not a separate route.** Rationale: form-shaped flow, no extra API surface, runs server-side with cookies. Implication: page becomes dynamic (like profile).
4. **CF client fails soft (`null`), callers render messages.** Rationale: external dependency must never crash our pages (defense in depth, same rule as Phase 2 login). Implication: every call site handles `null`.
5. **Clear the token on success.** Rationale: single-use proof; prevents replay confusion if the user changes their name later. Implication: re-verify requires re-issue (fine for MVP).

## 5. High-Level Data Flow

```
[enter handle] → store cf_handle (verified=false) + issue cf_verify_token
        → show token + "put this in CF lastName" instructions
[user sets lastName, clicks Check] → getUserInfo(handle)
        → lastName === token? → cf_verified=true, token=NULL → verified view
        → else → "token not found yet" state
[verified visit] → getUserInfo(handle) → show live rating/rank
```

## 6. Security Posture

- Token is proof-of-ownership, not a secret: 6-char entropy is fine; it is public on the CF profile by design
- `cf_verified` writable only via owner RLS (existing UPDATE-own policy covers the new column — no policy change needed)
- Handle input sanitized: trim, max 30 chars, CF handle charset `[A-Za-z0-9_-]`; rejected input re-renders form with message
- CF API responses never trusted for writes except the single `lastName` equality check

## 10. Database Schema

```sql
alter table public.users
  add column cf_verify_token text;
```

Full relevant shape after migration: `id`, `discord_id`, `discord_name`, `avatar_url`, `cf_handle` (nullable), `cf_verified` (bool default false), `cf_verify_token` (nullable), `created_at`, `updated_at`. No RLS change: existing owner-only policies already cover all columns.

## 13. Phased Delivery Plan

- **Current status**: Phase 2 ✅ VERIFIED. Phase 3 ⏳ PLANNED.
- RFC-001 ✅ VERIFIED → RFC-002 ✅ VERIFIED 07-10-26. Phase 3 complete.
- RFC-002 evidence: live screenshots of verified state (hewolynx, rating 866,
  newbie, graph, heatmap, tooltips); token issue/check/remove flow exercised
  across the session; `tsc`/`eslint`/`build` green at completion.
- Update 07-10-26: RFC-001 implemented (migration file + `lib/codeforces/` client). Real compiled client probed: tourist → data, bogus → null, 1ms timeout → null. `tsc` clean, `eslint` 0 errors. Awaiting user to apply migration + confirm.

## 15. RFCs

### RFC-001 — token column + CF client
- Title: Migration 0002 + `lib/codeforces/` client. Dependencies: none (Phase 2 ✅).
- Stage 0 (pre-research): live-probe `user.info?handles=tourist` to confirm response shape (`result[0].lastName`, `rating`, `rank`) and failure shape for bogus handle (`status: FAILED`); confirm dashboard SQL editor access.
- Stages: (1) write `supabase/migrations/0002_cf_verify_token.sql`; user applies via dashboard; (2) write `lib/codeforces/types.ts` (minimal `CFUser`: handle, rating?, rank?, maxRating?, firstName?, lastName?, organization?); (3) write `lib/codeforces/client.ts` (`getUserInfo` with `AbortSignal.timeout(10000)`, try/catch → `null`, `response.ok` + `status === "OK"` checks); (4) throwaway node probe proving tourist/bogus/timeout cases.
- Post-phase testing: probe script output for the three cases; column present via `information_schema`.
- Verification queries: `select column_name from information_schema.columns where table_name='users' and column_name='cf_verify_token';` → 1 row.
- Acceptance: column exists; client returns data / null correctly in all three probe cases.
- Implementation checklist: probe CF API → write migration → user applies → write types + client → run probe → record results → user confirms.

### RFC-002 — verify page flow
- Title: Three-state verify UI + server actions. Dependencies: RFC-001 ✅.
- Stage 0: read current `verify/page.tsx`, `.box` styles, server-action pattern fit.
- Stages: (1) page reads own row: if `cf_verified`, render verified view with live `getUserInfo(cf_handle)` rating/rank (API null → show handle without stats + message); (2) unverified + no token: handle form (server action validates charset, stores handle, issues `KERN-XXXXXX` token); (3) unverified + token: instructions view (exact CF settings path) + Check button (server action re-fetches, compares, updates); (4) styling with existing `.box`, no new CSS system.
- Post-phase testing: bogus handle → message, no crash; valid handle, no token set → "not found yet"; set lastName → Check → verified; DB matches UI each step; CF down (blocked request) → graceful message.
- Verification queries: `select cf_handle, cf_verified, cf_verify_token from public.users;` after each step.
- Acceptance: full self-serve verification with the user's real handle; all failure modes render messages.
- Implementation checklist: page rewrite → `tsc`+`eslint`+`build` → manual flow with real handle → DB compare per step → user confirms.

## Rules (for this project)

- CSS Modules only; existing `.box` styles, no new system
- External API failures render messages, never throw to error boundaries
- `cf_verified=true` only on live `user.info` match — no shortcuts, no manual flags
- Every RFC ends with user confirmation before the next begins

## Verification (Comprehensive Review)

- Gap analysis: no test runner in repo; gates are manual + compiler + SQL. Accepted for Phase 3 scope.
- Quality risks: CF API shape drift (field names) — RFC-001 Stage 0 live-probe pins the actual shape before coding; client reads defensively.

## Change Management

- New / Modify / Remove per change during execution; DB changes require re-running the RFC-001 verification query; adding rating persistence or re-check jobs needs explicit approval + plan edit.

## Ops Runbook

1. Dashboard SQL editor → paste `supabase/migrations/0002_cf_verify_token.sql` → Run.
2. Run the `information_schema` verification query; expect 1 row.
3. Rollback: `alter table public.users drop column cf_verify_token;`

## Acceptance Criteria (versioned — v1)

1. `cf_verify_token` column exists, nullable, no RLS change needed
2. `getUserInfo` returns data for real handles, `null` for bogus/timeout, never throws
3. Entering a handle stores it and issues a token shown with exact CF instructions
4. Check with unset token → "not found yet", `cf_verified` stays false
5. Check with matching token → verified view, `cf_verified=true`, token cleared
6. Verified visits show live rating/rank; API failure degrades gracefully
7. `tsc`, `eslint` (0 errors), `next build` green
8. User confirms each RFC in chat

## Future Work

Phase 4 teams, rating history, Discord bot — all out of this plan.

## Touchpoints

- Read/apply: Supabase dashboard SQL editor, `public.users` (new nullable column)
- Write: `supabase/migrations/0002_cf_verify_token.sql` (new), `lib/codeforces/types.ts` (new), `lib/codeforces/client.ts` (new)
- Modify: `app/dashboard/verify/page.tsx` (rewrite)
- Untouched: everything else (auth flow, proxy, profile, layout, CSS)

## Public Contracts

- DB: `users.cf_verify_token` nullable pending-proof token — consumed only by the verify page; Phase 4 must not depend on it
- UI: `/dashboard/verify` three-state flow (same route, richer behavior)
- External: CF `user.info` anonymous GET — no keys, no callback changes

## Blast Radius

- Small: 3 new files, 1 rewritten page, 1 nullable column. Risk class: external-API-adjacent, mitigated by fail-soft client. No auth-flow changes; login path untouched.

## Verification Evidence

| Gate / Scenario | Strategy | Proves SPEC criterion |
|---|---|---|
| `tsc --noEmit` clean | Fully-Automated | No type regressions (AC-7) |
| `eslint` 0 errors | Fully-Automated | Lint gate (AC-7) |
| `next build` green | Fully-Automated | Shippable artifact (AC-7) |
| Probe: tourist / bogus / timeout | Fully-Automated (node script) | AC-2 |
| Column present via information_schema | Hybrid (SQL editor) | AC-1 |
| Bogus handle → message, no crash | Hybrid | AC-4 (negative path) |
| Full real-handle verification flow | Hybrid (manual + SQL per step) | AC-3, AC-5 |
| Verified visit shows live rating | Agent-Probe (compare page vs API) | AC-6 |
| User confirms each RFC | Manual | AC-8 |

## Test Infra Improvement Notes

(none identified yet) — no test runner in repo; the RFC-001 probe script is a throwaway, not infra. Revisit `vitest` no earlier than Phase 4.

## Resume and Execution Handoff

1. Selected plan file: `process/general-plans/active/phase3-cf-verify_07-10-26/phase3-cf-verify_PLAN_07-10-26.md`
2. Last completed step: PLAN written, ⏳ PLANNED — no RFC started
3. Validate-contract status: pending (placeholder below)
4. Supporting context loaded: CF API methods doc (user-supplied, `user.info`/`user.rating`/`user.status` shapes), Phase 2 plan + `users` table live state (RLS on, 3 owner policies, PK/FK confirmed), `verify/page.tsx` placeholder, `process/context/all-context.md` does not exist (bootstrap gap — no context docs to load)
5. Next step for a fresh agent: run RFC-001 Stage 0 pre-research (live-probe `user.info`, confirm SQL editor access), present findings, STOP for approval

## Validate Contract

(placeholder — vc-validate-agent writes this section before EXECUTE)

## Cursor + RIPER-5 Guidance

- Cursor Plan mode: import the RFC checklists directly; execute strictly RFC-001 → 002.
- RIPER-5: PLAN is done (this file, approved on user sign-off) → say ENTER EXECUTE MODE to begin RFC-001 Stage 0. Never skip the research-then-STOP gate per RFC.
- After each RFC: STOP and run its verification checklist before proceeding. Each RFC requires user verification before the next.
