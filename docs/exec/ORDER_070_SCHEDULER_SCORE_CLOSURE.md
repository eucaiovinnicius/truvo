# ORDER 070 — SCHEDULER + SCORE CLOSURE

**Execution Order:** 70
**Goal:** close the final two strict acceptance gaps only.

## Current state

Order 70 is implemented through:

`f15628d9b9496969573db2bf5eb82f024b12346c`

Already proven and **not to be rebuilt**:

- provider-neutral Event + Context Quality Engine
- `quality_issues` + `quality_evaluations`
- migration `0012_flashy_maximus.sql`
- protected summary/issues/evaluate/readiness API
- populated Postgres 16 runtime fixture matrix
- issue lifecycle/resolution
- stale checkpoint detection
- rate-limit backoff suppression
- disconnected/reconnect semantics
- exact identity coverage fixture `1 / 2 = 0.5`
- tenant isolation
- repeated evaluation idempotency
- privacy-suppression behavior
- readiness reasons including `insufficient_outcome_history`
- duplicate replay pressure from `connector_sync_runs`
- canonical uniqueness protection via existing natural unique indexes
- migration clean bootstrap + second-run no-op
- full repo gates green

Named `ORDER_*.md` files are authoritative. Ignore stale `ACTIVE_WORK_ITEM.md`.

Do not start Order 80.

## Why this closure remains open

The prior handoff correctly remained `PARTIAL` for only two reasons:

1. Order 70's hourly reevaluation path was not directly exercised with a live Redis-backed leader-lock scenario;
2. the populated runtime suite did not assert the exact numeric derivation of the Data Health / Context Coverage score and blocker override behavior.

Do not reopen duplicate logic, issue persistence, API design, coverage model or migration 0012 unless these proofs expose a real defect.

## 1. Redis-backed scheduler proof

Use the actual `SchedulerService` path used by Order 70.

Required infrastructure:

- disposable Postgres 16 with the existing populated quality fixture or equivalent;
- disposable Redis 7;
- real scheduler/leader-lock implementation;
- real `EventContextQualityService`.

Do not replace the leader-election/lock layer with an in-memory boolean.

### Required scenario A — competing scheduler instances

Create two scheduler/service instances representing two application replicas against the same Postgres + Redis.

Trigger the Order 70 quality reevaluation tick concurrently.

Prove:

1. both instances attempt the same scheduled quality job;
2. the shared Redis leader-lock/lease semantics allow only one effective execution for the same scheduled window;
3. a workspace is not harmful-double-evaluated because of competing replicas;
4. `quality_issues` does not explode/duplicate;
5. `quality_evaluations` follows the existing intended scheduled semantics;
6. canonical event/customer/context data remains unchanged.

If the generic scheduler architecture intentionally permits duplicate entry but relies on idempotent evaluation downstream, prove the actual production contract precisely rather than forcing a "one function call only" assertion. The acceptance requirement is **one effective/harm-free scheduled result**, not a fictional lock semantic.

### Required scenario B — repeated tick

Run the same scheduler path again after the previous job/lock completes.

Prove:

- next legitimate tick can execute;
- lock is released/renewed correctly;
- no dead/stuck lock;
- repeated evaluation remains idempotent;
- unresolved issues update according to normal lifecycle rather than creating duplicates.

### Required scenario C — lock-holder failure

Where the existing scheduler/leader abstraction supports expiry/lease recovery, directly prove or reuse an existing real-Redis contract test that proves a crashed/stale leader does not permanently block future reevaluation.

Do not redesign the scheduler if this is already a proven shared invariant. If reusing an existing generic scheduler test, explicitly connect that evidence to the Order 70 job and still run one real Order 70 scheduler integration scenario.

### Teardown

The test process must exit cleanly.

Close Redis clients, Postgres pools, scheduler timers/intervals and app/service handles created by the test.

Do not use forced `process.exit()` to hide leaked handles.

## 2. Exact score derivation

Inspect the current implementation and document the v1 scoring formula actually used.

Do not invent a new formula merely for this closure.

The score must remain deterministic, explainable, stable, derived from known dimensions/issues, and free of random/ML behavior.

### Required exact assertions

Using the populated Postgres runtime fixture, assert the **exact expected value** for every exposed numeric aggregate intended as a product score.

At minimum, if currently exposed:

- Data Health score;
- Context Coverage score.

For each score report/assert:

- contributing dimensions;
- exact component values;
- weights or rule contribution;
- missing-dimension behavior;
- cap/floor behavior;
- final numeric score.

Avoid broad assertions such as `score > 0`; use exact deterministic values.

### Blocker override

Create/evolve a fixture so a true blocking quality issue exists.

Prove the existing intended override semantics exactly.

Do not assume which behavior should happen; inspect the implemented contract and assert it exactly.

Then resolve the blocker through persisted state and reevaluate.

Assert:

- blocker count falls;
- status/readiness changes accordingly;
- numeric score changes to the exact expected value;
- issue lifecycle is reused rather than generating a replacement issue.

## 3. Context Coverage exactness

The previous closure proved identity coverage exactly.

Now ensure at least one non-identity context dimension also has an exact numeric assertion against real persisted canonical data.

Use an existing defensible dimension such as Commerce, Billing or Engagement.

Assert:

- eligible denominator;
- usable numerator;
- exact coverage rate;
- its exact contribution to Context Coverage score if the score uses it.

Do not invent precision for CRM if the current canonical model cannot provide a customer-level denominator.

## 4. Missing optional dimension behavior

Directly prove the v1 score/readiness rule that an irrelevant/unconfigured optional context dimension does not globally penalize or block the workspace.

If aggregate scoring excludes unavailable/non-applicable dimensions, assert denominator/weight normalization exactly.

## 5. Score persistence/readback

If `quality_evaluations` persists score/summary values:

1. evaluate through the real service;
2. assert exact persisted score values;
3. read the current summary through the normal service/API path;
4. assert returned score equals persisted deterministic result;
5. reevaluate unchanged data and prove stable value.

Do not compute one formula in memory and persist a different one.

## 6. No hidden score mutation

Assert quality evaluation remains read-only against canonical business state.

During score/scheduler tests verify no unintended mutation to representative rows in customers, customer identifiers, canonical outcomes, commerce/billing/engagement data, or connector checkpoints except legitimate scheduler/quality-owned metadata.

Quality may persist `quality_issues` and `quality_evaluations`; it must not "fix" business data.

## 7. Focused test organization

Add the smallest maintainable coverage.

Prefer extending `event-context-quality.runtime.test.ts` or adding one focused `event-context-quality.scheduler.test.ts`.

Do not duplicate the entire fixture matrix.

If a reusable Redis-backed scheduler test harness already exists, reuse it.

Ensure `test:data-quality` or a clear focused Order 70 script actually includes the new closure tests.

## 8. Final exact-tree gate

After the **last** code/test change, run on the exact final tree:

```bash
pnpm install --frozen-lockfile
pnpm migration:validate
pnpm lint
pnpm typecheck
pnpm --filter @truvo/api test:data-quality
pnpm --filter @truvo/api test:data-quality:runtime
pnpm test
pnpm build
```

If a new scheduler-focused script is added, run/report it separately too.

Report exact scheduler Redis test counts, score assertion test counts, focused data-quality totals, full monorepo totals, and exact skip names/reasons.

Every Order 70 relevant test must have **0 skip**.

## 9. Commit gate

If closure changes code/tests:

- inspect final `git diff`;
- commit the closure;
- report exact before and after commit hashes;
- report final `git status`.

Do not return `DONE` with relevant changes uncommitted.

## Definition of Done

Return `DONE` only when all are true:

- Order 70 reevaluation is directly exercised through the real SchedulerService path with Redis;
- competing scheduler replicas/ticks are proven harm-free under the existing leader-lock contract;
- lock lifecycle does not permanently block future evaluation;
- exact Data Health numeric derivation is asserted if exposed;
- exact Context Coverage numeric derivation is asserted if exposed;
- at least one non-identity coverage dimension has exact numerator/denominator/rate proof;
- blocker override behavior is asserted exactly;
- optional/unrequired dimensions do not create false blockers/score penalties;
- persisted/read score is deterministic across unchanged reevaluation;
- quality evaluation does not mutate canonical business data;
- all final gates pass after the last change;
- all Order 70 relevant tests have 0 skip;
- closure is committed.

Do not start Order 80.

## Handoff

Use `/docs/exec/HANDOFF_TEMPLATE.md`.

Include:

- scheduler/Redis topology used
- competing-instance proof
- repeated-tick/lock-release proof
- lock recovery evidence
- exact score formula as implemented
- exact fixture component values
- exact Data Health result
- exact Context Coverage result
- blocker override proof
- optional-dimension behavior
- persisted/readback determinism
- canonical read-only evidence
- exact focused/full test counts and skips
- final commit hash

End with:

`TRUVO_CODEX_HANDOFF_END`
