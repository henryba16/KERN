# AUTOPILOT GOAL — dashboard-intel (11-10-26)

Emitted: 2026-10-11. Provisional block.

```
SESSION GOAL: Execute dashboard-intel_PLAN_11-10-26 exactly as written — upcoming-contests card, rating-change notifications with header badge + mark-all-read, and team ranking (member leaderboard + team-vs-team standings) — through all code phases with automated gates green, then hand back a user-gate checklist. Do not start Phase 5 (Discord push) or touch Phase 4's pending user gates.
ENTRY PHASE: EXECUTE — plan written and validator-clean (0F/0W) this session; nothing implemented yet.
REMAINING PHASES:
[ ] Phase 0: write supabase/migrations/0005_dashboard_intel.sql (cf_last_seen_rating_at column + team_member_handles view) — user applies by hand
[ ] Phase 1: getUpcomingContests() in lib/codeforces/client.ts + contest types; live probe
[ ] Phase 2: async /dashboard with Upcoming Contests card (cached 1h, fail-soft)
[ ] Phase 3: What's New card + mark-read server action + header unread badge
[ ] Phase 4: team leaderboard by rating + team-vs-team standings with own team highlighted
[ ] Gates: tsc / eslint touched files / npm run build — all green
[ ] Final report + user-gate checklist → STOP for Henry
CLARIFICATIONS LOCKED: Scope = all three features. Notifications surface = dashboard card + header unread badge. Computed-on-load unread state (no pushes — Phase 5). Dark Reader rule: CSS Modules only, no inline styles or SVG fills. Server-actions pattern: validate → RLS write as authenticated user → revalidatePath. No service-role key. Fail-soft CF fetches everywhere (null → friendly copy, never 500). Ratings always live from CF API, cached ≤1h, never stored. team_member_handles view exposes handles only, no Discord names. /supabase gitignore issue noted — flag, do not fix .gitignore without asking.
EXECUTE CONSENT: standing-granted — run all remaining phases without per-step approval; HARD STOPS still bind.
DECISION POLICY: Follow plan phases in order; reuse existing CSS classes/patterns (.box/.boxWide/.token/.pill/.rosterRow/.rank-*/.deltaUp/.deltaDown); fix in-scope findings without asking (predict-review style, note them in report). Anything touching git commits, SQL application, browser verification, .env, Phase 5, or schema beyond migration 0005 = hard stop and report.
HARD STOPS: (1) Applying migrations — Henry applies 0005 (and pending 0004) in dashboard SQL editor. (2) Browser/manual verification — all functional criteria need Henry. (3) Git commits — Henry asks explicitly; leave worktree uncommitted. (4) No Discord-bot/push plumbing, no Phase 5, no new RFCs. (5) No .env/secrets changes, no new npm deps.
TEST GATES: npx tsc --noEmit (clean on app|lib|proxy); npx eslint <touched files> (0 errors); npm run build (Compiled successfully + type check passes)
START: Phase 0 — write migration 0005, then Phases 1–4 implementation in order, running gates after each phase; finish with plan-status update + report with the exact user-gate checklist.
```
