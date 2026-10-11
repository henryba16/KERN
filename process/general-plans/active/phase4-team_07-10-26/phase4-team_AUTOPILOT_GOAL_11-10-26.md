# AUTOPILOT GOAL — phase4-team RFC-003 (11-10-26)

Emitted: 2026-10-11 (session continuation). Provisional block.

```
SESSION GOAL: Finish KERN Phase 4 RFC-003 (roster + leave + regenerate code) to code-done with every automated gate green, run a vc-predict review of the RFC-003 changes, update plan/status artifacts, and hand back a precise user-gate checklist. Do not start RFC work beyond RFC-003.
ENTRY PHASE: EXECUTE — RFC-003 already approved and implemented this session; tsc + eslint green on touched files; build gate outstanding.
REMAINING PHASES:
[x] RFC-003 Stage 0 research → approval (approved verbatim)
[x] RFC-003 implementation (actions leaveTeam/regenerateCode, TeamButtons, roster in team page, migration 0004 + types)
[ ] vc-predict simple review of RFC-003 diff — fix findings that stay inside approved scope
[ ] npm run build green
[ ] Update phase4-team plan statuses (RFC-002 join-test pending, RFC-003 code-done with user gates)
[ ] Final report with user-gate checklist → STOP for user
CLARIFICATIONS LOCKED: Owner cannot leave team (blocked with message, disband is future work). Regenerate code is owner-only with 23505 retry. Roster shows Discord name, CF handle, role; no per-member rating fetches (scope cut approved in Stage 0). Roster reads go through new team_profiles SECURITY view (only id/discord_name/cf_handle/cf_verified, teammates-only) because users table RLS is owner-only — deviation flagged, minimal exposure. CSS Modules only, no inline styles/SVG fills (Dark Reader rule). Server actions pattern: validate → RLS write as authenticated user → revalidatePath. No service-role key in app code.
EXECUTE CONSENT: standing-granted — continue autonomously through all phases above without per-step approval; HARD STOPS still bind.
DECISION POLICY: Follow the approved RFC-003 proposal and phase4-team plan exactly. Fix any predict/build finding that fits approved scope without asking. Anything touching DB apply, browser verification, git commits, new RFCs, env/secrets, or schema beyond migration 0004 = hard stop and report.
HARD STOPS: (1) Applying migrations — no linked Supabase CLI; Henry applies SQL by hand in dashboard editor (0004_team_profiles.sql pending). (2) Browser/manual tests — RFC-002 join test (second Discord account, code S8C2K76M, bad-code ZZZZZZZZ, already-in-team guard) and RFC-003 lifecycle are both untested; require Henry. (3) Git commits — handoff rule: Henry asks for commits explicitly; leave worktree uncommitted. (4) No RFC beyond RFC-003; no Phase 5 work. (5) No .env/secrets changes; no service-role key.
TEST GATES: npx tsc --noEmit (clean on app|lib|proxy); npx eslint <touched files> (0 errors); npm run build (Compiled successfully + type check passes)
START: Run vc-predict simple review on the RFC-003 changes, then npm run build; fix in-scope findings; update phase4-team plan statuses; emit final report with the exact user-gate checklist (apply 0004 → run RFC-002 join test → RFC-003 lifecycle test → confirm → commit/push).
```
