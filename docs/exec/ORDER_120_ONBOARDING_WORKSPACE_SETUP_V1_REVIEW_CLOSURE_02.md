# ORDER 120 — ONBOARDING & WORKSPACE SETUP V1 — REVIEW CLOSURE 02

**Execution Order:** 120  
**Work Item:** Onboarding & Workspace Setup v1 — Review Closure 02  
**Baseline / PR head:** `bad3f6ba82a81a4db7dc621b45e1e477f884e810`  
**Branch:** `order-120-onboarding`  
**PR:** `https://github.com/eucaiovinnicius/truvo/pull/1`  
**Expected Result:** `DONE` only after the four unresolved review findings are fixed/proven, remote CI is green on the final SHA, the PR is approved by an eligible second reviewer, and protected merge to `main` completes.

## Mission

Do **not** rebuild Order 120.

Preserve all accepted implementation from `bad3f6b`, including durable workspace-scoped onboarding progress/milestones, migration 0024, real Connector Framework/readiness/Radar reuse, TTFV telemetry, privacy lifecycle, `pnpm test:onboarding`, existing browser/runtime coverage and all previously green regression gates.

Close only the four unresolved correctness/security review findings plus protected publication/merge.

Do not start Order 130.

## 0. Preflight

Run:

```bash
git status
git rev-parse HEAD
git branch -vv
git remote -v
git log -5 --oneline
```

Expected exact HEAD:

`bad3f6ba82a81a4db7dc621b45e1e477f884e810`

Expected branch:

`order-120-onboarding`

Fetch remote before any push:

```bash
git fetch origin --prune
```

Confirm PR #1 still targets `main` and head matches the local branch. Read all unresolved PR #1 review threads before implementation.

# PHASE A — ATOMIC FIRST-RADAR CREATION

## Problem

`OnboardingService.createFirstRadar()` opens an onboarding transaction/advisory lock but calls `RadarService.create()`, `validate()` and `get()` through the injected service using its own DB connection/transaction. A failure after Radar persistence but before onboarding progress commit can roll back the onboarding idempotency claim while leaving the Radar persisted. Retrying can create another Radar.

## Required fix

Use the smallest architecture-consistent change. Prefer, in order:

1. allow Radar operations needed by onboarding to execute on the caller transaction/database handle;
2. introduce a canonical transaction-aware Radar creation seam;
3. if transaction propagation is structurally impossible, persist a durable atomic creation claim/reference before external Radar creation and make retries recover the already-created Radar safely.

Do not duplicate Radar persistence inside onboarding and do not create a second Radar implementation.

## Mandatory runtime proof

With real PostgreSQL:

1. workspace is ready for first Radar;
2. start first-Radar creation with stable idempotency key;
3. deterministically inject a failure **after Radar persistence would normally occur** but before onboarding completion;
4. retry exact same logical request;
5. final logical Radar count for the workspace is exactly `1`;
6. final `first_radar_created` milestone count is exactly `1`;
7. progress points to that exact Radar;
8. no orphan Radar exists from the failed attempt;
9. 8 concurrent same-key submits still resolve to exactly one Radar;
10. a different key after first Radar exists does not create a second “first” Radar.

No sleeps as the concurrency mechanism. If RadarService transaction support changes, add regression tests proving normal non-onboarding Radar creation remains unchanged.

# PHASE B — PRESERVE EXPLICIT DEMO MODE WITHOUT CALLING LIVE ONBOARDING

## Problem

`handleLoginSuccess(..., 'demo')` routes to `onboarding`, while the new `OnboardingFlow` unconditionally calls authenticated live `/v1/onboarding`. Demo mode has no live token/workspace and can remain in permanent loading/error behavior.

## Required semantics

Preserve the product distinction:

```text
LIVE onboarding
→ real auth
→ real API
→ real workspace/connectors/readiness/Radar

DEMO
→ explicit deterministic demo experience
→ never presented as live data
→ never calls live onboarding as if authenticated
```

Acceptable fixes:

- route demo login to a dedicated existing demo-safe destination instead of live onboarding; or
- preserve/create an explicitly demo-only onboarding presentation that is visibly demo and never satisfies live Order 120 acceptance.

Do not restore old fake live pixel/OAuth behavior. Do not create fake backend success.

## Mandatory browser proof

1. log in/select demo mode;
2. no authenticated `/v1/onboarding` live call is required to render a usable demo state;
3. no permanent loading screen;
4. UI visibly identifies demo/synthetic context according to existing product convention;
5. live mode still uses only the real onboarding API;
6. demo state cannot be confused with persisted workspace completion/readiness.

# PHASE C — WORKSPACE SWITCH RACE / STALE RESPONSE ISOLATION

## Problem

`OnboardingFlow` keeps workspace-specific state while async requests are in flight. A slow workspace-A request can resolve after selecting workspace B and overwrite the B screen with A progress.

## Required fix

Every async onboarding load/action must be associated with the workspace/session context that initiated it.

At minimum:

- clear workspace-specific UI state immediately when workspace changes;
- abort or logically invalidate old requests;
- ignore any response whose originating workspace/session generation no longer matches the current workspace;
- reset connection/outcome state appropriately;
- polling timer must be scoped to the current workspace;
- unmount cancels/invalidates pending updates.

Prefer `AbortController` if the API layer supports signals; otherwise use a monotonically increasing request/workspace generation guard.

## Mandatory browser/component proof

Deterministic race:

1. render onboarding on workspace A;
2. delay A `/v1/onboarding` response;
3. switch to workspace B;
4. B returns first;
5. release A response afterward;
6. visible state remains B;
7. no A connection/outcome/progress appears in B;
8. polling continues only for B;
9. a failed B load cannot leave stale A data visible.

Also prove normal same-workspace reload/resume remains green.

# PHASE D — WORKSPACE RENAME AUTHORIZATION

## Problem

`POST /v1/onboarding/start` allows roles `owner`, `admin`, and `member`. If `workspaceName` is present, `OnboardingService.start()` calls `WorkspacesService.update()`, creating a path where a member can rename the workspace even though the canonical workspace update route is owner/admin-only.

## Required semantics

A member may participate in onboarding if intended, but may **not** gain broader workspace mutation authority via onboarding.

Preferred behavior:

- owner/admin + `workspaceName` → allowed;
- member + no rename → onboarding start allowed;
- member + `workspaceName` → explicit `403`/authorization failure.

Do not weaken the canonical workspace update permission.

## Mandatory API/runtime proof

Using real auth/workspace guards or the accepted Order 115 production-auth harness:

1. owner can start + rename;
2. admin can start + rename;
3. member can start onboarding without rename;
4. member cannot rename through `/v1/onboarding/start`;
5. workspace name remains unchanged after forbidden member attempt;
6. unauthorized/non-member cannot start;
7. workspace B cannot be renamed from workspace A credentials/context.

# PHASE E — REVIEW REGRESSION

Add focused tests for all four findings to the canonical Order 120 gate.

`pnpm test:onboarding` must directly prove:

- Radar rollback/retry atomicity;
- demo/live separation;
- workspace-switch stale-response rejection;
- member rename denial.

Order 120 relevant:

```text
fail = 0
skip = 0
```

No `.skip`, `.only`, or weakening of previous assertions. Keep all previous Order 120 acceptance scenarios green.

# PHASE F — FINAL LOCAL GATES

After the **last source/config/test change**, run individually:

```bash
pnpm install --frozen-lockfile
pnpm migration:validate
pnpm test:onboarding
pnpm test:prebeta
pnpm test:opportunities
pnpm test:decisions
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

If RadarService transaction support changes, also run any existing Radar-focused package test that directly exercises the modified domain.

Do not treat prior `bad3f6b` CI as evidence for the new tree. All mandatory gates must pass on the final SHA.

# PHASE G — UPDATE PR #1, REVIEW THREADS & REMOTE CI

Commit the fixes to the existing branch `order-120-onboarding`.

Do not open a duplicate PR unless PR #1 is unusable for a concrete reason. Push normally; never force-push.

Verify PR #1 head equals the new final SHA. Wait for/verify remote CI on the new SHA with conclusion `success`.

Review all four existing threads. For each thread:

- confirm the code/test actually addresses it;
- reply/address if repository workflow expects it;
- resolve the thread when authorized and objectively fixed.

Do not mark a thread resolved without a real fix.

Check for **new** review findings after the new commit. Any new P0/P1/P2 correctness/security finding blocks `DONE` until addressed.

# PHASE H — PROTECTED APPROVAL & MERGE

The repository intentionally requires approval from someone other than the last pusher.

Do not weaken branch protection. Do not self-bypass/admin-bypass merely to close the Order.

Required final state:

- final PR head CI green;
- all blocking technical review findings fixed;
- required review approval from an eligible second reviewer;
- PR merge through protected repository workflow;
- remote `main` contains the accepted final implementation.

If second-reviewer approval is the **only** remaining blocker after all technical fixes, return `PARTIAL` with exact PR URL, final SHA and required human action.

Do not return `PARTIAL` before completing all technical work simply because approval will eventually be required.

# PHASE I — POST-MERGE VERIFICATION

After merge:

```bash
git fetch origin --prune
git checkout main
git pull --ff-only origin main
git rev-parse HEAD
git status
```

Verify remote `main` contains the final Order 120 changes and that the merge did not publish generated `apps/web/test-results/`, secrets/tokens, or unrelated Order 130 code.

Record final main SHA. A protected merge commit/squash SHA may differ from the branch head; report both.

# Definition of Done

Return `DONE` only when all are true:

- first-Radar creation is failure-atomic/idempotent;
- demo mode no longer enters authenticated live onboarding incorrectly;
- workspace switch cannot be overwritten by stale prior-workspace responses;
- member cannot rename workspace through onboarding;
- deterministic tests prove each finding fixed;
- `pnpm test:onboarding`: 0 fail / 0 skip;
- prebeta/opportunities/decisions/lint/typecheck/full test/build are green;
- fixes are committed to PR #1;
- remote CI is green on final head SHA;
- blocking review threads are resolved by real fixes;
- no new blocking review findings exist;
- eligible second reviewer approves;
- protected merge completes;
- remote main is verified;
- Order 130 was not started.

# Handoff requirements

Use `docs/exec/HANDOFF_TEMPLATE.md`.

Include:

| Area | Result | Evidence |
|---|---|---|
| First-Radar atomicity | PASS/PARTIAL | injected failure + final Radar/milestone counts |
| Demo/live separation | PASS/PARTIAL | browser/network evidence |
| Workspace switch race | PASS/PARTIAL | delayed-A/B deterministic scenario |
| Rename authorization | PASS/PARTIAL | owner/admin/member matrix |
| Onboarding regression | PASS/PARTIAL | exact test:onboarding counts |
| Final gates | PASS/PARTIAL | individual commands |
| PR review | PASS/PARTIAL | thread disposition/new findings |
| Remote CI | PASS/PARTIAL | final SHA/run/conclusion |
| Protected merge | PASS/PARTIAL | approval + main SHA |

Also report:

- before SHA `bad3f6ba82a81a4db7dc621b45e1e477f884e810`;
- final branch head SHA;
- final main SHA if merged;
- files changed;
- whether a new migration was necessary;
- exact transaction/atomicity strategy;
- failure injection point;
- final Radar count after failure/retry;
- demo routing/state strategy;
- stale-request cancellation/generation strategy;
- member rename HTTP/result;
- all local gate totals;
- remote CI run;
- status of each original review thread;
- any new review findings;
- reviewer approval state;
- confirmation Order 130 was not started.

End exactly:

`TRUVO_CODEX_HANDOFF_END`
