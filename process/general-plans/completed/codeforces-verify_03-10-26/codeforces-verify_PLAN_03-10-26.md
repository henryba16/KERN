# codeforces-verify_PLAN_03-10-26

- **Date**: 03-10-26
- **Complexity**: SIMPLE (one-session: one page + two routes + one migration + one lib module)
- - **Status**: ? OBSOLETE (superseded by phase3-cf-verify_07-10-26 laptop implementation; audit 11-10-26)

> **Execution note (03-10-26):** plan said probe with `henryba16`, but that handle does not exist on Codeforces (API returns FAILED). Probed `tourist` instead — success shape confirmed (`organization` field present). Developer must use their real current CF handle in the manual test.

## Overview

Phase 3 of the KERN roadmap: link a Codeforces identity to the KERN user. The user enters their CF handle on a new `/dashboard/verify` page, KERN issues a one-time token, the user pastes it into their Codeforces **organization** field (free text returned by the public `user.info` API — CF has no bio field), and KERN checks it and flips `cf_verified`. Uses the `cf_handle` / `cf_verified` columns shipped dormant in Phase 2, plus one new `cf_verify_token` column.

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

**Phase 0 — `/dashboard/verify` page shell.** The sidebar links to `/dashboard/verify` but the page doesn't exist (404 today). Create `app/dashboard/verify/page.tsx`: server component showing current link status from the `users` row (handle, verified badge or "not linked") plus a client form island to enter a handle. Test: visit page signed in, see status. Verify: no 404, status matches DB. Done when: page renders with live status.

**Phase 1 — Token column migration.** New migration `supabase/migrations/<timestamp>_cf_verify_token.sql`: `ALTER TABLE public.users ADD COLUMN cf_verify_token text;` (nullable; null = no pending verification). Same local-only rules as Phase 2: versioned file in repo (gitignored), applied by hand in the dashboard SQL editor. Test: `\d users` shows the column. Verify: existing row unaffected. Done when: column exists, old row intact.

**Phase 2 — Codeforces API module.** New `lib/codeforces/user-info.ts`: `getCfUser(handle)` fetches `https://codeforces.com/api/user.info?handles=<handle>` (no key needed), returns `{ handle, rating, rank, organization }` or throws a typed error for `HANDLE_NOT_FOUND` / network failure. Pure function, no DB. Test: call with `henryba16` (developer's real handle per summary) — returns data. Verify: rating/rank match codeforces.com profile. Done when: real handle resolves, bad handle errors cleanly.

**Phase 3 — Token issue + verify routes.** Two Route Handlers using a **service-role** client (new `SUPABASE_SERVICE_ROLE_KEY` env, server-only, never `NEXT_PUBLIC_`):
- `POST /api/cf/start` `{ handle }` → validates handle via `getCfUser`, generates `KERN-XXXXXX` token (crypto random, 6 hex chars uppercase), stores `{ cf_handle, cf_verify_token, cf_verified: false }` on the caller's row, returns `{ token }`.
- `POST /api/cf/check` → re-fetches `user.info` for the stored handle, compares `organization === cf_verify_token`; on match sets `{ cf_verified: true, cf_verify_token: null }`, returns `{ verified: true, rating, rank }`; else `{ verified: false }`.
Service-role bypasses RLS so the owner-UPDATE `cf_verified` gap from Phase 2 stays closed. Test: full flow against the real handle. Verify: DB row flips. Done when: token→organization→verified round-trips.

**Phase 4 — Wire the UI.** `/verify` form: enter handle → Start → shows token + "paste into your Codeforces organization field" instructions → Check button → success state shows rating/rank, failure shows "token not found yet" (CF caches profile edits; allow retry, no lockout). Profile page shows CF handle + verified badge once linked. Test: full click-through. Verify: DB + UI agree. Done when: user confirms verified badge with real data.

**Expected Outcome**

- `/dashboard/verify` exists, no more 404.
- `cf_verify_token` column live; token issued per link attempt.
- Real CF handle verifies end-to-end; rating/rank displayed.
- `cf_verified` flippable only server-side (service role), never from client code.
- `npm run build` + `npm run lint` (touched files) green.

## Scope

**In:**
- `verify/page.tsx` + handle form island.
- `cf_verify_token` migration (local-only, hand-applied).
- `lib/codeforces/user-info.ts` CF API module.
- `/api/cf/start` + `/api/cf/check` service-role routes.
- Verified badge on profile page.

**Out:**
- Team system (Phase 4), Discord bot (Phase 5), AI (Phase 7).
- Rating history / analytics / contest automation.
- Editable handle change after verified (re-verify flow = later; changing handle resets to unverified — see risks).
- Test-runner setup (same strategy as Phase 2: build + manual + SQL).

## Assumptions and Constraints

- Codeforces `user.info` is public, keyless, and returns the `organization` free-text field (this is the verifiable surface; CF has no bio field).
- CF profile edits can take minutes to propagate through their cache — the Check button is retryable by design.
- Service-role key required: user adds `SUPABASE_SERVICE_ROLE_KEY` to `.env.local` (and Vercel env later); code fails closed with a clear server log if missing.
- Same git discipline: `/supabase/` stays gitignored (user decision 03-10-26); new migration file is local-only.
- No ORM, raw `supabase-js`, matching codebase style.

## Functional Requirements

- Entering a nonexistent CF handle errors before any token is issued.
- Token is single-use: cleared on successful verification.
- Changing `cf_handle` after verified resets `cf_verified` to false (enforced in start route).
- Check never throws to the client; always returns `{ verified: boolean }` (+ rating/rank on success).
- Service-role key never leaves the server (no `NEXT_PUBLIC_` prefix, no client import).

## Non-Functional Requirements

- CF API calls time out (10s) and fail closed — a CF outage must not break login or dashboard.
- Rate-limit friendly: Check is user-initiated only, no polling loops.
- RLS posture unchanged: client still can't write `cf_verified` (service role bypasses RLS by design).

## Acceptance Criteria

1. `/dashboard/verify` renders signed-in (no 404) with live link status.
2. Nonexistent handle → clean error, no token, no DB write.
3. Real handle → token `KERN-XXXXXX` stored in `cf_verify_token`, shown in UI.
4. Token pasted into CF organization → Check returns `verified: true` + rating/rank.
5. DB row shows `cf_handle` set, `cf_verified = true`, `cf_verify_token` null.
6. Check before editing CF profile returns `verified: false` without crashing.
7. Profile page shows handle + verified badge after linking.
8. `npm run build` + `npm run lint` (touched files) green.

## Implementation Checklist

- [ ] Create `app/dashboard/verify/page.tsx` (status from `users` row) + handle form client island
- [ ] Visit `/dashboard/verify` signed in — no 404, status matches DB
- [ ] Write `supabase/migrations/<timestamp>_cf_verify_token.sql`
- [ ] Apply in dashboard SQL editor + confirm column, old row intact
- [ ] Write `lib/codeforces/user-info.ts` with typed errors + 10s timeout
- [ ] Probe with real handle (`henryba16`) via a scratch script — rating/rank match CF site
- [ ] Add `SUPABASE_SERVICE_ROLE_KEY` to `.env.local` (user action) + service-role client helper
- [ ] Write `POST /api/cf/start` (validate → token → store, reset verified on handle change)
- [ ] Write `POST /api/cf/check` (compare organization → flip verified, clear token)
- [ ] Manual test: bad handle → error, no write
- [ ] Manual test: full flow with real CF account (user pastes token, clicks Check)
- [ ] Profile page shows handle + verified badge
- [ ] Run `npm run build` + `npm run lint` — green
- [ ] User visually confirms verified badge with real rating/rank

## Risks and Mitigations

| Risk | Mitigation |
|---|---|
| CF API down/slow blocks verify page | 10s timeout, fail closed; page renders status regardless |
| CF caches organization edits (Check too early fails) | Retryable Check button, "wait a few minutes" hint in UI |
| Service-role key leaks to client | Server-only module, no `NEXT_PUBLIC_` prefix, never imported by client components |
| User changes CF handle post-verify to impersonate | Start route resets `cf_verified=false` on any handle change |
| Token lying in DB indefinitely if user abandons flow | Nullable column, single active token, cleared on success; acceptable MVP |

## Integration Notes

- Depends on Phase 2 ✅ (users table, RLS, callback upsert).
- New env var `SUPABASE_SERVICE_ROLE_KEY` (user adds to `.env.local`; Vercel later).
- External dependency: `https://codeforces.com/api/user.info` (public, keyless).
- Context docs: `process/context/all-context.md` still absent (direct repo reads used); `process/context/tests/all-tests.md` absent, no test runner — Post-Phase Testing is build + manual flow + SQL queries, same as Phase 2.
- No new npm dependencies needed (`fetch` + `crypto.randomBytes`/`getRandomValues` suffice).

### Data Flow

```
User enters handle
       ↓
POST /api/cf/start → getCfUser(handle) → valid?
       ↓ no → error, no write
       ↓ yes → store { cf_handle, cf_verify_token, verified=false }
       ↓ return token KERN-XXXXXX
User pastes token into CF organization field
       ↓
POST /api/cf/check → getCfUser(handle) → organization === token?
       ↓ yes → { verified=true, clear token } → badge + rating/rank
       ↓ no  → { verified=false } → retry hint
```

## Touchpoints

| Path | Read / Change |
|---|---|
| `supabase/migrations/*_cf_verify_token.sql` | CREATE (gitignored, hand-applied) |
| `lib/codeforces/user-info.ts` | CREATE (new dir) |
| `app/api/cf/start/route.ts` | CREATE (service role) |
| `app/api/cf/check/route.ts` | CREATE (service role) |
| `lib/supabase/service-role.ts` (or inline) | CREATE (server-only client helper) |
| `app/dashboard/verify/page.tsx` | CREATE (status + form island) |
| `app/dashboard/profile/page.tsx` | CHANGE (verified badge) |
| `.env.local` | CHANGE (user adds service-role key, not committed) |

## Public Contracts

- `POST /api/cf/start { handle }` → `{ token }` | `{ error }`. Authenticated callers only (proxy already guards dashboard; routes double-check via server client).
- `POST /api/cf/check` → `{ verified: true, rating, rank }` | `{ verified: false, reason? }`.
- `users.cf_verify_token`: null = no pending attempt; non-null = awaiting Check.
- `users.cf_verified`: writable only via service-role routes, never client code.

## Blast Radius

- 3 new routes/files clusters + 1 page + 1 migration; no changes to login, proxy, header, or existing RLS policies.
- Risk class: LOW-MEDIUM. New external dependency (CF API) isolated behind timeout + fail-closed; new secret (service-role key) is the main sensitivity — server-only handling specified.

## Verification Evidence

| Gate / Scenario | Strategy | Proves SPEC criterion |
|---|---|---|
| `/dashboard/verify` renders, no 404 | Hybrid (manual visit) | Criterion 1 |
| Bad handle → error, `cf_verify_token` stays null (SQL) | Hybrid | Criterion 2 |
| Real handle → token stored + shown | Hybrid | Criterion 3 |
| Token in CF org → Check true + rating/rank | Hybrid (user edits CF profile) | Criterion 4 |
| Row shows handle set, verified true, token null | Hybrid (SQL) | Criterion 5 |
| Check before CF edit → false, no crash | Hybrid | Criterion 6 |
| Profile badge shows handle + verified | Hybrid (manual visit) | Criterion 7 |
| `npm run build` + `npm run lint` touched files | Fully-Automated | Criterion 8 |
| CF API unreachable (offline/blocked fetch probe) → page still renders | Agent-Probe (negative test) | Non-functional: CF outage never breaks dashboard |

## Test Infra Improvement Notes

(none identified yet)

## Resume and Execution Handoff

1. Selected plan file: `process/general-plans/active/codeforces-verify_03-10-26/codeforces-verify_PLAN_03-10-26.md`
2. Last completed step: PLAN written and validator-passed; nothing executed.
3. Validate-contract status: pending (vc-validate-agent writes it before EXECUTE).
4. Supporting context loaded: Phase 2 plan + repo source (`app/`, `lib/supabase/`, `proxy.ts`), CF `user.info` public API shape, KERN summary §17 (verification design).
5. Next step for a fresh agent: Phase 0 (verify page shell) — needs nothing external. STOP before Phase 1 apply and Phase 3 service key (both need the user: SQL editor + `.env.local` edit).

## Validate Contract

(placeholder — vc-validate-agent writes this section before EXECUTE)

## Cursor + RIPER-5 Guidance

- Cursor Plan mode: import the Implementation Checklist directly, top-to-bottom.
- RIPER-5: RESEARCH (CF API + repo) covered in-session; this file is the PLAN artifact. Say ENTER EXECUTE MODE to implement exactly as planned; check-in at ~50% (after CF module probed against the real handle).
- Do not start Phase 4 (teams) inside this execution — pause and re-plan.
- After each phase: STOP and run its Test/Verify/Done-when gates before proceeding.
