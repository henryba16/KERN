# dashboard-intel_PLAN_11-10-26

- **Date**: 11-10-26
- **Complexity**: SIMPLE (one migration + one lib addition + three UI surfaces, all read-mostly)
- **Status**: 🔨 CODE DONE (all code phases written 11-10-26 autopilot run; DB apply + browser verification pending user)

> **Execution note (11-10-26):** implemented per plan with two small expansions, both in spirit of approved scope: (1) `getUserInfo`/`getUserRating` gained Next fetch-cache hints (1h/5min) instead of a separate `unstable_cache` wrapper — same contract, less code; (2) team page leaderboard reuses the standings grid classes rather than adding a third near-identical row style. `team_member_handles` standings query caps distinct rated handles at 60 to bound CF fan-out.

## Overview

Dashboard intelligence pass (user-requested 11-10-26, scope locked via clarify round): (1) rating-change notifications surfaced as a dashboard card + header unread badge, (2) upcoming-contests card from the CF public API, (3) team ranking — member leaderboard sorted by CF rating plus team-vs-team standings. Builds on Phase 4 (teams) and the existing fail-soft CF client.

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

## Execution Brief

**Phase 0 — Migration 0005 (read-state + ranking view).** New `supabase/migrations/0005_dashboard_intel.sql`, hand-applied in the dashboard SQL editor (no CLI, stays local-only per standing rule): (a) `alter table public.users add column cf_last_seen_rating_at timestamptz;` (null = never opened notifications); (b) security-definer view `public.team_member_handles (team_id, user_id, cf_handle, cf_verified)` — handles only, no Discord names — because `users` RLS is owner-only and team-vs-team needs other teams' handles. Test: `\d users` shows column, `select * from team_member_handles` returns rows. Done when: applied + `0005` tracked in git (needs `git add -f` or `.gitignore` tweak — `/supabase` is still ignored; see Risks).

**Phase 1 — CF contests module.** Add `getUpcomingContests()` to `lib/codeforces/client.ts`: fetch `contest.list?gym=false`, keep `phase === "BEFORE"`, sort by `startTimeSeconds`, take top 5. Fail-soft `null` contract like existing functions. Add types to `lib/codeforces/types.ts`. Probe real API (proven live 11-10-26: returns WorldQuant Round 1 etc.). Done when: real data returns, outage returns null.

**Phase 2 — Upcoming-contests card.** `app/dashboard/page.tsx` becomes an async server component: fetch upcoming contests (Next `fetch` cache, `next: { revalidate: 3600 }`), render list (name, start time localized + relative, duration) in the existing "Recent Contests" box (renamed "Upcoming Contests"); CF-down state renders "unavailable" copy, page never crashes. No DB. Done when: live contests render on `/dashboard`.

**Phase 3 — Rating-change notifications.** (a) unread computation: fetch `getUserRating(cf_handle)`, treat entries newer than `users.cf_last_seen_rating_at` as unread; (b) "What's new" card on `/dashboard` listing recent rating changes (contest name, ±delta colored via existing `.deltaUp`/`.deltaDown`, rank); (c) "Mark all read" server action sets `cf_last_seen_rating_at = now()` (owner-UPDATE RLS already permits; validate → write → `revalidatePath`); (d) header badge in `app/dashboard/layout.tsx`: small unread-count dot/pill next to the UserButton, computed server-side (0 = hidden). No CF handle → card shows "Verify your Codeforces to get ratings" link. Done when: new contest rated → badge appears → mark read → badge clears.

**Phase 4 — Team ranking.** (a) member leaderboard on `/dashboard/team`: fetch `team_member_handles` for own team, `getUserInfo` per unique handle (small teams; wrap with `unstable_cache` 1h keyed by handle set), sort by rating desc, render rows reusing `.rosterRow`/`.token`/`.pill` patterns with rank colors (`.rank-*` classes exist); (b) team-vs-team standings box: fetch all `teams` (RLS select-all) + all `team_member_handles`, aggregate avg rating + member count per team, sort desc, highlight own team. Handles unverifiable/unreachable excluded from averages. Done when: two-team standings render; own team highlighted.

**Expected Outcome**
- `/dashboard` shows Upcoming Contests + What's New cards; header shows unread badge.
- Mark-all-read clears badge and persists across reloads.
- `/dashboard/team` shows members sorted by rating and a team-vs-team table.
- CF outage breaks nothing (fail-soft everywhere); `tsc`/`eslint`/`build` green.

## Scope

**In:** migration 0005; `getUpcomingContests` + types; dashboard cards (upcoming, what's-new); mark-read action; header badge; team leaderboard + standings.
**Out:** Discord-bot push notifications (Phase 5); push/email; per-contest detailed standings pages; contest calendar/ICS; rating prediction; caching infra beyond Next fetch cache; editing stored ratings in DB (always live from CF API, cached ≤1h).

## Assumptions and Constraints

- CF `contest.list` and `user.rating` are public/keyless (both probed live 11-10-26).
- Dark Reader rule: CSS Modules only, no inline styles/SVG fills.
- Server-actions pattern: validate → RLS write as authenticated user → `revalidatePath`; no service-role key.
- `users` RLS stays owner-only; the new view exposes handles only, gated by team membership semantics as documented in migration.
- Rating "notifications" are computed-on-load unread state, not pushes — honest MVP, documented in UI copy.
- CF caches profile updates a few minutes; badges may lag — acceptable.

## Functional Requirements

- Upcoming contests: top 5 future rated contests, sorted by start time; show name, start (local + relative), duration.
- Notifications: unread = rating changes strictly newer than `cf_last_seen_rating_at` (null column = last 5 entries unread on first view); mark-all-read sets current timestamp.
- Header badge count matches unread count; hidden when 0 or no CF handle.
- Team leaderboard: own-team members sorted by current rating desc; unrated/unreachable members last, labeled.
- Team standings: all teams with ≥1 rated member, sorted by avg rating desc; own team visually highlighted; teams with no rated members shown in a separate "unranked" note or omitted with count.
- All CF fetches fail-soft (null → friendly message, no crash, no 500).

## Non-Functional Requirements

- CF API calls ≤ 1 per member per cache window; dashboard load makes ≤ 3 CF calls (contests, self rating, self info) + standings ≤ 1 call per distinct handle cached 1h.
- No client-side CF fetching — all server-side; bundle unchanged for visitors.
- `revalidatePath` only on mark-read; contest/rating data uses time-based cache.

## Acceptance Criteria

1. `/dashboard` renders Upcoming Contests with ≥1 live contest (or friendly empty state).
2. `/dashboard` renders What's New listing recent rating changes with colored deltas.
3. Header badge shows unread count > 0 for a user with unseen rating changes; hidden after mark-all-read; state persists across reloads.
4. User without CF handle sees link to verify instead of broken cards; no errors.
5. `/dashboard/team` leaderboard shows members sorted by rating desc.
6. Team-vs-team standings render with own team highlighted (with ≥2 teams having rated members).
7. CF outage simulation (bad handle / timeout) → friendly states, no 500s.
8. `npx tsc --noEmit`, `npx eslint <touched files>`, `npm run build` green.

## Implementation Checklist

- [ ] Write `supabase/migrations/0005_dashboard_intel.sql` (column + view)
- [ ] User applies 0005 in SQL editor; confirm `\d users` + view rows
- [ ] Add `getUpcomingContests` + types to `lib/codeforces/`; probe live
- [ ] Upcoming-contests card on `/dashboard` (cached fetch, fail-soft)
- [ ] Unread computation + What's-new card + mark-read action
- [ ] Header unread badge in dashboard layout
- [ ] Team leaderboard rows on `/dashboard/team`
- [ ] Team-vs-team standings box (teams + handles aggregation, 1h cache)
- [ ] Gates: tsc / eslint touched / build
- [ ] User browser pass: all 7 functional criteria + CF-outage check

## Risks and Mitigations

| Risk | Mitigation |
|---|---|
| `/supabase` still in `.gitignore` — 0005 would be untracked like 0001–0003 were before | `git add -f` at commit time, or remove the stale ignore line (handoff already says 0001–0003 must be tracked; unify here) |
| Many members → fan-out of CF calls on team page | `unstable_cache` 1h per handle; teams are small (MVP); cap leaderboard at 20 members |
| `contest.list` is a large payload (~300 contests) | Filter server-side, cache 1h; only top 5 leave the server |
| First-load badge shows last-5 as unread for never-seen users (null column) | By design; copy says "recent"; mark-read normalizes from then on |
| team-vs-team standings expose team names/handles to all authed users | Already the case for names (RLS select-all); view adds handles only; documented, revisit in hardening pass |
| `unstable_cache` API drift in Next 16 | Fallback: `fetch` `next.revalidate` only — decide at implementation, both acceptable |

## Integration Notes

- Depends on Phase 4 tables (`teams`, `team_members`) — exist; `team_profiles` view (0004) — exists.
- New env: none. New npm deps: none (all helpers exist).
- Context: `process/context/all-context.md` still absent; verification = build + manual + SQL (no test runner, per handoff §6). Post-phase testing gates per phase: `npx tsc --noEmit` (clean on app|lib|proxy), `npx eslint <touched files>`, `npm run build`, then manual browser + SQL checks as listed in Verification Evidence.
- CF endpoints probed live 11-10-26 (contest.list returned WorldQuant Round 1 / Educational 195; user.rating returned ±deltas for tourist).

### Data Flow

```
/dashboard load (server)
  ├─ getUpcomingContests() ──────────────► CF contest.list  (cached 1h)
  ├─ getUserRating(own cf_handle) ───────► CF user.rating   (cached ≤5min)
  │     └─ diff vs cf_last_seen_rating_at ► unread list + badge count
  └─ mark-read action ──► users.cf_last_seen_rating_at = now() (owner-UPDATE RLS)

/dashboard/team load (server)
  ├─ team_member_handles (own team) ──► leaderboard sorted by getUserInfo rating
  └─ teams + team_member_handles (all) ► avg-rating standings, own team highlighted
```

## Touchpoints

| Path | Read / Change |
|---|---|
| `supabase/migrations/0005_dashboard_intel.sql` | CREATE (hand-applied) |
| `lib/codeforces/types.ts` | CHANGE (+contest types) |
| `lib/codeforces/client.ts` | CHANGE (+getUpcomingContests) |
| `lib/supabase/database.types.ts` | CHANGE (users column + view) |
| `app/dashboard/page.tsx` | CHANGE (async + two cards) |
| `app/dashboard/actions.ts` | CREATE (markNotificationsRead) |
| `app/dashboard/layout.tsx` | CHANGE (unread badge) |
| `app/dashboard/team/page.tsx` | CHANGE (leaderboard + standings) |
| `app/dashboard/dashboard.module.css` | CHANGE (new classes only) |

## Public Contracts

- `getUpcomingContests(limit=5): Promise<CFContest[] | null>` — fail-soft.
- `users.cf_last_seen_rating_at`: null = never read; set only by mark-read action.
- `team_member_handles` view: `(team_id, user_id, cf_handle, cf_verified)`; select granted to `authenticated`; exposes no Discord identity fields.

## Blast Radius

- No changes to auth, proxy, RLS policies on existing tables, login, or CF verification flow.
- One new column (nullable, no default impact) + one new view.
- Risk class: LOW. Read-mostly UI; single new write path is the mark-read timestamp (owner-own row).

## Verification Evidence

| Gate / Scenario | Strategy | Proves criterion |
|---|---|---|
| Upcoming card shows live contests | Hybrid (manual visit) | 1 |
| What's-new lists real ±deltas | Hybrid | 2 |
| Badge >0 → mark read → hidden → reload stays hidden | Hybrid | 3 |
| Second account without handle sees verify link | Hybrid (2nd Discord acct already needed for RFC-002 test) | 4 |
| Leaderboard order matches CF profiles page | Hybrid | 5 |
| Standings highlight own team | Hybrid | 6 |
| Temporarily point client at bad host in scratch probe → null paths render | Agent-Probe (negative) | 7 |
| `tsc` / `eslint` / `build` | Fully-Automated | 8 |

## Test Infra Improvement Notes

(none identified yet — no test runner by project decision until ≥Phase 5)

## Resume and Execution Handoff

1. Selected plan file: `process/general-plans/active/dashboard-intel_11-10-26/dashboard-intel_PLAN_11-10-26.md`
2. Last completed step: PLAN written; validator pass pending at author time.
3. Validate-contract status: pending (vc-validate-agent writes it before EXECUTE).
4. Supporting context: phase4-team plan + 0004 migration; CF client module; APIs probed live 11-10-26.
5. Next step for a fresh agent: Phase 0 (write migration). STOP before the apply step — Henry applies SQL by hand. Independent of the pending Phase 4 user gates, but landing 0004 + 0005 in one SQL session is convenient.

## Validate Contract

(placeholder — vc-validate-agent writes this section before EXECUTE)

## Cursor + RIPER-5 Guidance

- Cursor Plan mode: import the Implementation Checklist directly, top-to-bottom.
- RIPER-5: this file is the PLAN artifact. Say ENTER EXECUTE MODE to implement exactly as planned; check-in at ~50% (after upcoming-contests card renders live).
- Do not start Discord-bot notification plumbing (Phase 5) inside this execution — pause and re-plan.
- After each phase: STOP and run its gates before proceeding.
