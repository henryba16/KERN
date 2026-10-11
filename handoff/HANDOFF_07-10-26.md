# KERN — Laptop Transfer Handoff (07-10-26)

**Read this first if you are an agent picking up KERN on a new machine.**
State below is exact as of commit at time of writing, 07-10-26 ~23:40 +07.

## 1. Bootstrap on the new laptop

1. `git clone https://github.com/henryba16/KERN.git && cd KERN`
2. `npm install`
3. Create `.env.local` (gitignored, does NOT transfer — copy from the old
   laptop or ask Henry for the two values):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
4. Run `vc-setup` if `process/context/all-context.md` is missing (it is
   currently missing everywhere — known bootstrap gap; the AGENTS.md guard
   requires setup before tasks).
5. `npm run dev` — dev server uses Turbopack. If CSS looks stale after a
   change: `Ctrl+Shift+R` or restart `next dev`.

## 2. Product / phase status

| Phase | Scope | Status |
|---|---|---|
| 1 | auth | ✅ VERIFIED |
| 2 | users foundation | ✅ VERIFIED |
| 3 | CF verification + showcase | ✅ VERIFIED |
| 4 | **teams — IN PROGRESS** | see §3 |
| 5+ | Discord bot, team analytics | not started |

## 3. Phase 4 exact resume point

Plan: `process/general-plans/active/phase4-team_07-10-26/phase4-team_PLAN_07-10-26.md`
(validate-contract section is still a placeholder — vc-validate-agent has
NOT run yet; the user drove execution directly via explicit approvals).

- **RFC-001 (tables + RLS + types) ✅ VERIFIED.** `supabase/migrations/0003_teams.sql`
  applied in the Supabase SQL editor; 8 policies confirmed via `pg_policies`.
  `lib/supabase/database.types.ts` extended; `tsc` clean.
- **RFC-002 (create/join UI) 🔨 CODE DONE — join path UNTESTED.**
  Files: `app/dashboard/team/actions.ts` (createTeam/joinTeam server
  actions), `app/dashboard/team/TeamForms.tsx`, `app/dashboard/team/page.tsx`
  (branches no-team forms vs in-team shell that shows the invite code).
  Create path proven by SQL: 1 team + 1 owner row.
  **Next action: with the second Discord account, join using code
  `S8C2K76M`, plus bad-code (`ZZZZZZZZ`) and already-in-team guard tests.
  Expect `team_members` = 2 rows (owner + member). Then mark ✅.**
- **RFC-003 (roster + leave + regenerate code) ⏳ NOT STARTED.** Stage 0 =
  re-read team files, then STOP for approval per plan workflow.

Live DB state (Supabase cloud, survives the laptop move):
- team `e95165e0-7668-4c52-bc92-c29039bb953b`, name
  "Lò Đào Tạo Thi Bổ Sung Ctin", invite `S8C2K76M`, owner
  `75909695-350a-4d9f-a261-e5ec5562455a`.

## 4. Recent completed work (all committed)

- CF showcase restructure: shared `app/dashboard/verify/CfShowcase.tsx`
  (identity + RatingGraph + ActivityHeatmap) on profile tab; slim verify tab.
- Pill-alignment root cause fixed: card typography selectors use
  `:is(.box, .boxWide)` — the `.boxWide` variant previously leaked global
  `p` margins (24px) and dragged the Verified pill down. Commit
  `b03da45`.

## 5. Project rules agents must not break

- **Dark Reader extension is active in Henry's browser: NEVER use inline
  styles or SVG fill/stroke attributes — all colors go in CSS Module
  classes** (`.band0-9`, `.heatL0-4`, etc.) or hydration breaks.
- CSS Modules only; existing `.box`/`.boxWide` patterns.
- Server actions pattern: validate → RLS write as authenticated user →
  `revalidatePath`. No service-role key in app code.
- Plan workflow: each RFC does Stage 0 research → STOP → approval →
  implement → user confirms ✅ before the next RFC.
- Commit at natural checkpoints; Henry asks for commits explicitly.

## 6. Known gotchas

- No test runner in repo (revisit vitest no earlier than Phase 5); gates
  are `npx tsc --noEmit`, `npx eslint app lib proxy.ts`, `npm run build`,
  plus manual/SQL verification.
- `.gitignore` was changed for this transfer: `/process/` un-ignored
  (plans/context now tracked) and a stray `/supabase/*` line removed
  (migrations 0001–0003 must be tracked). Harness dirs `/.claude/`,
  `/.codex/`, `/.agents/` remain ignored — re-run `vc-setup`/`vc-update`
  on the new laptop to reinstall them.
- `.env.local` and secrets never go to git.
