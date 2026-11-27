# ORDER 120 — ONBOARDING & WORKSPACE SETUP V1 — REVIEW CLOSURE 03

**Execution Order:** 120  
**Work Item:** Onboarding & Workspace Setup v1 — Review Closure 03  
**Baseline / PR head:** `4a9397112b621f73f042f895787b9349a442dc8c`  
**Branch:** `order-120-onboarding`  
**PR:** `https://github.com/eucaiovinnicius/truvo/pull/1`  
**Expected Result:** `DONE` only after the four new review findings are fixed, re-review is clean, CI is green, required second-reviewer approval is present, and protected merge to `main` completes.

## Mission

Preserve all accepted Order 120 implementation and all fixes from Review Closure 02. Close only the **four new findings** opened by the Codex re-review on commit `4a939711...`. Do not start Order 130.

## 0. Preflight

```bash
git status
git rev-parse HEAD
git branch -vv
git remote -v
git fetch origin --prune
```

Expected branch/head:

```text
order-120-onboarding
4a9397112b621f73f042f895787b9349a442dc8c
```

Read every currently unresolved PR #1 thread before changing code. Do not return a HANDOFF after only reading review comments or running existing tests.

# PHASE A — RECOVER RADAR VALIDATION ON REPLAY

## Current defect

The first-Radar DB creation is transactional, but onboarding is marked complete before `RadarService.validate()` runs. If milestone persistence or validation fails after commit, retry sees `first_radar_id`, returns `replay=true`, and current code skips `validate()` forever. The first Radar may remain `draft` or `validating_data` while onboarding is completed.

## Required fix

Make replay inspect the existing Radar lifecycle and recover canonical validation safely.

Requirements:

- never create a second first Radar;
- replay checks the persisted Radar state;
- if validation is still required, call canonical `RadarService.validate()` again;
- if already in an expected final state, replay is a no-op;
- retry must be idempotent across existing Radar transitions;
- do not duplicate Radar validation logic in onboarding.

## Mandatory tests

Inject failures after transaction commit/before successful validation and around milestone persistence where relevant. Retry the same request and prove:

- Radar count = `1`;
- logical milestone count = `1` each;
- same `first_radar_id`;
- validation is retried;
- Radar reaches the canonical expected state (`insufficient_data`, `ready_to_train`, etc. for the fixture);
- no permanent `draft`/`validating_data` orphan;
- repeated replay remains idempotent.

# PHASE B — ZERO-FLASH WORKSPACE SWITCH ISOLATION

## Current defect

Abort/generation guards stop late async responses, but when `workspaceId` changes React can render once with workspace B selected while state from A is still present because reset happens in `useEffect`.

## Required fix

Ensure stale workspace state is impossible during render. Prefer:

- `key={workspaceId}` on `OnboardingFlow` to remount immediately; and/or
- tag loaded state with workspace ID and refuse to render a mismatched state.

Also keep connections/outcomes/error/busy and polling scoped to the current workspace and abort on unmount.

## Mandatory browser/component proof

1. render A with identifiable A progress;
2. switch to B;
3. before B network response resolves, assert A-specific data is not rendered under B;
4. show neutral loading/B state;
5. release delayed A response;
6. A still cannot appear;
7. then render B response normally.

Automated DOM assertions are required; screenshot-only evidence is insufficient.

# PHASE C — MEMBER-SAFE CONNECTOR DISCOVERY

## Current defect

Onboarding mutations permit `member`, but `GET /v1/workspaces/:id/connectors/connections` is owner/admin-only. The UI masks the resulting 403 as `[]`, so a valid member cannot select an existing connector for ecommerce/SaaS onboarding.

## Required semantics

Allow a member to discover only the safe connection summary needed by onboarding, without granting credential-management privileges.

Preferred solution: add a safe onboarding/source-discovery endpoint returning only fields such as:

- `id`
- `provider`
- `displayName`
- `lifecycleState`
- `credentialStatus` / safe health summary
- capabilities if needed

Alternatively, permit member on the existing list route only if its response is already proven secret-free and that policy is intentional.

Do not expose encrypted credential blobs, OAuth tokens/secrets, provider secret config or admin mutation operations. Create/credentials/OAuth/disconnect/sync/backfill can remain owner/admin.

## Mandatory tests

- owner list succeeds;
- admin list succeeds;
- member can safely discover existing connectors for onboarding;
- member cannot create/change credentials/disconnect because of this change;
- non-member denied;
- workspace A member cannot list B;
- response contains no credential material/secrets;
- member browser flow can select a healthy existing connector and progress.

# PHASE D — METADATA FAILURE MUST NOT LOOK LIKE EMPTY DATA

## Current defect

`OnboardingFlow.load()` catches connection/outcome request errors as `[]`. This makes live failures look like valid empty states.

## Required fix

Distinguish:

```text
successful empty result
successful non-empty result
request failure
```

for connections and outcome metadata.

Requirements:

- failure surfaces an actionable live error/degraded state;
- legitimate empty remains distinct;
- retry is available;
- AbortError/workspace cancellation is not shown as an error;
- no cached/demo metadata silently satisfies live onboarding;
- no `catch(() => [])` masking live metadata failures.

## Mandatory tests

Connections:

1. success + [] → legitimate empty-source UI;
2. 403/500/network failure → explicit error, not “Nenhuma fonte...”;
3. retry success restores selector.

Outcomes:

1. success + [] → explicit no-target-outcome state/remediation;
2. 500/network failure → explicit metadata error;
3. retry success populates outcomes and enables Radar flow.

# PHASE E — REVIEW REGRESSION SUITE

Extend the canonical `pnpm test:onboarding` gate to directly cover:

- replay after validation failure recovers Radar lifecycle;
- milestone/post-commit failure cannot permanently skip validation;
- zero synchronous A→B stale-data flash;
- member-safe connector discovery + tenant/security matrix;
- connection metadata failure vs true empty;
- outcome metadata failure vs true empty;
- retry recovery.

Preserve all existing Closure 02 scenarios.

Required:

```text
fail = 0
skip = 0
```

# PHASE F — FINAL GATES

After the **last source/config/test change**, run individually:

```bash
pnpm install --frozen-lockfile
pnpm migration:validate
pnpm test:onboarding
node scripts/test-radars-runtime.mjs
pnpm test:prebeta
pnpm test:opportunities
pnpm test:decisions
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

If a transient infrastructure readiness failure occurs, diagnose it. A clean deterministic retry may establish environment flakiness, but do not hide a reproducible product failure.

No new Order 120 skips.

# PHASE G — UPDATE EXISTING PR #1

Commit fixes to `order-120-onboarding`. Push normally; never force-push. Keep PR #1.

Verify PR head equals the new final SHA and remote CI succeeds on that exact SHA.

Then trigger/request a fresh re-review.

Do not claim review clean merely because old threads are resolved. After the final SHA:

- inspect all review threads;
- no unresolved P0/P1/P2 correctness/security thread may remain;
- confirm the newest automated review was performed on the final commit;
- if a new blocker appears, fix it before approval.

# PHASE H — APPROVAL & PROTECTED MERGE

Only after technical review is clean:

- obtain approval from an eligible reviewer other than the last pusher;
- do not weaken branch protection;
- do not use routine admin bypass;
- merge through the protected workflow.

If approval is the **only** remaining blocker after code, tests, re-review and CI are complete, return `PARTIAL`. Otherwise continue fixing technical blockers.

# PHASE I — POST-MERGE

After merge:

```bash
git fetch origin --prune
git checkout main
git pull --ff-only origin main
git rev-parse HEAD
git status
```

Report final branch SHA, merge/main SHA, CI run, approval state, review-thread state and confirmation that Order 130 was not started.

# Definition of Done

`DONE` requires:

- replay after post-commit/validation failure revalidates the existing first Radar and Radar count stays 1;
- no synchronous workspace-A data can render under workspace B;
- members can safely discover existing connectors needed by onboarding without gaining credential/admin access;
- metadata failure is never presented as a legitimate empty state;
- `pnpm test:onboarding` has 0 fail / 0 skip;
- all final gates pass;
- remote CI is green on final SHA;
- fresh re-review has no unresolved P0/P1/P2 correctness/security findings;
- eligible second reviewer approves;
- protected merge completes and `main` is verified;
- Order 130 is not started.

# Handoff requirements

Include:

| Area | Result | Evidence |
|---|---|---|
| Radar replay validation | PASS/PARTIAL | failure + retry lifecycle/count |
| Workspace zero-flash | PASS/PARTIAL | synchronous switch assertion |
| Member connector discovery | PASS/PARTIAL | auth/tenant/secret-safe proof |
| Metadata truthfulness | PASS/PARTIAL | empty vs failure/retry |
| Onboarding regression | PASS/PARTIAL | exact totals |
| Final gates | PASS/PARTIAL | command results |
| Re-review | PASS/PARTIAL | newest review/thread state |
| Remote CI | PASS/PARTIAL | final SHA/run |
| Protected merge | PASS/PARTIAL | approval/main SHA |

Also report:

- before SHA `4a9397112b621f73f042f895787b9349a442dc8c`;
- final branch SHA;
- final main SHA if merged;
- files changed;
- migrations if any;
- exact Radar recovery strategy;
- exact workspace remount/state-tag strategy;
- connector read permission/API shape;
- proof safe connector response contains no secrets;
- metadata error/retry behavior;
- status of all 4 new review threads;
- any further review findings;
- confirmation Order 130 not started.

End exactly:

`TRUVO_CODEX_HANDOFF_END`
