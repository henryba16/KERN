# CF Showcase Restructure — RESUME PLAN (07-10-26)

**Status**: ✅ COMPLETE 07-10-26 — `tsc` clean, `eslint` 0 errors, build green.
**Goal** (from user, 07-10-26): restructure CF display across tabs.

## Already done (committed to disk, verified)

1. `dashboard.module.css`: added `.identityText` (stacked name/pill column),
   `.hitArea` (transparent SVG hit circles), `.graphWrap`/tooltip classes.
2. `RatingGraph.tsx`: in-graph legend (blue square + handle) REMOVED;
   x-axis ticks deduped (min 70px gap, last tick wins) so close-together
   contests no longer print overlapping labels; hover hit-areas use the
   `.hitArea` class; `handle` prop removed (call site updated).
3. Verified view still works exactly as before (single Codeforces box).

## Still to do (in order)

### Step 1 — Pill under name
In `app/dashboard/verify/page.tsx` verified branch, wrap handle + pill:
```tsx
<div className={styles.identityRow}>
    <AvatarImage ... />
    <div className={styles.identityText}>
        <p className={styles.identityHandle}>{row.cf_handle}</p>
        <span className={styles.pill}>Verified</span>
    </div>
</div>
```

### Step 2 — New `CfShowcase.tsx` (server, in `app/dashboard/verify/`)
Props: `{ handle: string; avatarUrl: string | null }`.
Fetches `getUserInfo` + `getUserRating` + `getUserSubmissions` in parallel
and renders the FULL showcase card: stacked identity row (Step 1 markup),
hero rating, `RatingGraph`, `ActivityHeatmap`.
Move `RANK_CLASSES` map from `verify/page.tsx` into it (verify page keeps
only what its slim card needs).

### Step 3 — Slim the verify tab
Verified branch of `verify/page.tsx` becomes status-only: header
(Codeforces + Remove), stacked identity row, rating line, link
`https://codeforces.com/profile/{handle}` ("View on Codeforces"), link to
`/dashboard/profile` ("Full stats on your Profile"). Remove graph/activity
from this page (drop now-unused imports).

### Step 4 — Profile hosts the showcase
`app/dashboard/profile/page.tsx`: after the Discord box, if
`cf_verified && cf_handle` render
`<CfShowcase handle={...} avatarUrl={row.avatar_url} />`;
else render a box with a `Link` to `/dashboard/verify`
("Verify your Codeforces account").

### Step 5 — Verify (`tsc` + `eslint` + `build`), then manual check
Reload `/dashboard/verify` (slim card) and `/dashboard/profile`
(full showcase). Screenshot both for the user.

## Explicitly NOT in scope
Team tab multi-member chart (no teams data exists yet — Phase 4 work).
`graphLegendSwatch` / `graphLegendText` CSS is now unused; harmless,
clean up opportunistically.

## Resume handoff
1. Plan file: `process/general-plans/active/cf-showcase-restructure_07-10-26/cf-showcase-restructure_PLAN_07-10-26.md` (this file)
2. Last completed: graph fixes (legend removal, tick dedupe, hitArea)
3. Next step: Step 1 above, then 2 → 3 → 4 → 5
4. Context: Phase 3 plan at `process/general-plans/active/phase3-cf-verify_07-10-26/`
