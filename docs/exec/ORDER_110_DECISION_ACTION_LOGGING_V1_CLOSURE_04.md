# ORDER 110 — DECISION & ACTION LOGGING V1 — CLOSURE 04

**Execution Order:** 110  
**Work Item:** Decision & Action Logging v1 — Closure 04  
**Baseline:** `2a91342e797f39e5c1938bff52c862350c330525`  
**Expected Result:** `DONE`

## Mission

Finish the remaining mandatory SPEC-12 acceptance gaps only.

Preserve all existing implementation, including:

- migration 0022 and Decision ledger schema;
- Decision service/API and idempotency;
- eligible actions and `do_nothing`;
- action executions/exposures/rewards;
- reward reconciliation + existing scheduler;
- Order 100 activation → per-customer Decisions;
- engagement→exposure correlation implementation;
- `learningRows` API shape;
- Revenue Opportunities Decision provenance UI;
- browser provenance regression already green;
- `pnpm test:decisions` baseline green;
- `pnpm test:opportunities` baseline green with 3 Playwright scenarios.

Do not redesign or restart these areas unless runtime proof exposes a concrete defect.

Do not start Order 120.

---

# 0. Preflight

Run:

```bash
git status
git rev-parse HEAD
git show --stat --oneline HEAD
git log -5 --oneline
```

Expected exact HEAD:

`2a91342e797f39e5c1938bff52c862350c330525`

If HEAD differs, stop and report exact mismatch.

Read `AGENTS.md`, this file and `docs/exec/HANDOFF_TEMPLATE.md`.

Ignore stale `ACTIVE_WORK_ITEM.md`.

Preserve unrelated immutable `docs/exec/ORDER_*.md`.

`apps/web/test-results/` may remain untracked if environment policy prevents safe removal. Never commit it.

---

# PHASE A — EXPOSURE RUNTIME ACCEPTANCE

The correlation implementation already exists. Prove it with real disposable PostgreSQL 16 and the actual engagement/canonical event write path.

Required scenarios:

1. `delivered` event correlates to exactly one exposure with correct workspace, Decision, execution, correlation/remote ID, canonical event reference and source event time.
2. current `received → sent` semantic maps correctly if implemented.
3. exact event replay leaves one logical exposure.
4. unrelated remote/correlation ID creates no exposure.
5. workspace B with identical-looking remote ID cannot attach to workspace A.
6. optional internal customer mismatch blocks correlation if that field is part of the implemented key.
7. successful execution with no engagement event returns `unknown/not_observed` and creates no fake exposure.
8. delivered + opened + clicked history preserves delivered while open/click remain separate engagement facts.
9. no email/phone-only correlation anywhere in the path.

If deterministic Klaviyo runtime harness exists, use it. Otherwise use the real deterministic Connector Framework adapter + canonical engagement path and document the equivalent correlation contract.

Add these scenarios to `pnpm test:decisions` or another root-invoked Order 110 focused suite.

All relevant tests: `0 fail / 0 skip`.

---

# PHASE B — RETRY / UNKNOWN / PER-CUSTOMER PARTIAL RESULT

Required real/deterministic runtime:

## B1. Timeout/unknown retry

1. create Decision D;
2. create logical execution E;
3. provider attempt 1 becomes timeout/ambiguous;
4. E enters safe unknown/reconciling state;
5. retry same logical idempotency;
6. no new Decision;
7. no duplicate logical remote operation;
8. attempt history remains traceable;
9. final state resolves safely.

No exposure while provider result is genuinely unknown.

If current schema lacks minimum attempt provenance required for this proof, make the smallest additive change. Prefer no new migration unless actually necessary.

## B2. Five-customer partial fixture

Use exactly five Decisions:

```text
requested          5
destination-ready  5
accepted/succeeded 3
provider rejected  1
retryable/unknown  1
```

Equivalent existing result taxonomy is acceptable if exact mapping is documented.

Prove:

- each Decision has truthful customer-level result;
- rejected/unknown customers are not exposed;
- shared remote provider operation/result is not duplicated five times unnecessarily.

## B3. Replay idempotency

Replay same logical activation:

- Decision batch/count unchanged;
- per-customer Decision count unchanged;
- remote logical execution not duplicated;
- no duplicate exposure/reward.

A genuinely new later activation with a new logical idempotency key creates a new Decision set.

---

# PHASE C — LEARNINGROWS POINT-IN-TIME ACCEPTANCE

Existing `learningRows` must be completed/proven, not replaced.

## C1. Required separation

Each learning row must expose distinct sections/equivalent fields for:

```text
decision-time context
post-decision execution
post-decision exposure
post-decision reward
```

Decision-time fields include exact Radar/definition, model, score batch/score, Opportunity provenance, policy, snapshot version, probability/band/signals, eligible/chosen action and selected historical context.

Post-decision facts must never be mixed into the historical context namespace.

## C2. Required filters

Add/prove allowlisted filters:

- Radar;
- model version;
- policy version;
- chosen action;
- execution status;
- exposure state;
- reward finality;
- decision time range.

No arbitrary SQL/field input.

## C3. Cursor

Prove bounded cursor pagination:

- stable ordering;
- no duplicate/missing rows;
- cross-workspace cursor rejected/not found;
- malformed/tampered cursor rejected safely.

## C4. Mandatory X→Y point-in-time proof

1. canonical customer context contains `X`;
2. create Decision;
3. mutate current context to `Y`;
4. query learningRows;
5. Decision-time snapshot still returns `X`;
6. current Customer Context returns `Y`.

This is the decisive acceptance test.

## C5. Reward state semantics

Prove:

Open reward:

```text
rewardFinal = false
```

Missing/open reward must not be treated as finalized zero.

Final zero-outcome reward:

```text
rewardFinal = true
outcomeCount = 0
```

## C6. Model preservation

Decision made under M1 remains M1 in learningRows after M2 is promoted.

## C7. Privacy

No raw provider secret/request body or unnecessary direct PII in the learning contract.

---

# PHASE D — ORDER 55 PRIVACY / ERASURE ACCEPTANCE

Use the real Order 55 subject lifecycle.

Do not create a parallel privacy system.

## D1. Lifecycle registration

Ensure Decision-domain persistence participates appropriately:

- Decisions;
- context snapshots;
- eligible-action snapshots if customer-derived;
- executions;
- exposures;
- rewards;
- Decision batch/group mapping;
- learning/export persistence if any.

Prefer internal IDs/non-PII references.

## D2. Real erasure test

On real Postgres:

1. create customer;
2. create Decision;
3. create execution;
4. create exposure;
5. create reward;
6. invoke the actual existing subject-erasure path;
7. verify forbidden PII removed/pseudonymized according to accepted lifecycle;
8. Decision/learning API cannot reveal erased identity;
9. allowed non-identifying audit/learning provenance remains valid if policy permits;
10. no broken FK/orphan runtime.

Report exact field behavior before/after.

## D3. Suppression-before-send

1. create Decision while action is eligible;
2. suppress customer after Decision;
3. attempt execution;
4. current privacy check excludes customer before provider send;
5. historical eligible-action snapshot remains immutable;
6. provider adapter receives no suppressed customer;
7. no exposure fabricated.

## D4. Tenant safety

Workspace A lifecycle action must not alter same-looking workspace B data.

---

# PHASE E — 10K / CONCURRENCY / REWARD RACE / SCHEDULER

Use real PostgreSQL 16.

## E1. 10k Decisions

Create exactly or at least 10,000 per-customer Decisions for one deterministic bulk activation/equivalent.

Assert final logical count.

Use bounded bulk/chunk insertion and document:

- chunk size;
- number of insert batches;
- shared execution/provider-operation strategy.

Do not make 10k external provider calls.

## E2. Query proof

Against 10k fixture:

- list first page;
- next page;
- representative filters;
- learningRows page.

No full 10k in-memory load for normal query.

Run `EXPLAIN`/equivalent for representative workspace/Radar/time and one status/finality query. Document useful index use; do not enforce brittle cost numbers.

## E3. Concurrent same-key Decision creation

Two concurrent real creates with identical idempotency:

- one logical Decision / same deterministic returned Decision;
- no duplicate context snapshot;
- no duplicate eligible actions.

Different keys create distinct Decisions.

Use DB constraints/transactions, not sleeps.

## E4. Reward race

Run canonical target outcome processing concurrently with scheduler reconciliation for the same Decision/outcome.

Expected:

- outcome count once;
- monetary value once;
- no duplicate reward observation;
- no duplicate finalization.

Use barriers/transaction control.

## E5. Scheduler boundedness

Seed enough open reward windows for more than one chunk.

Prove:

- bounded per-tick work;
- continuation on subsequent tick;
- retry idempotency;
- one workspace failure doesn't stop others;
- existing Redis leader lock prevents duplicate logical processing by competing replicas.

---

# PHASE F — BROWSER PROVENANCE STATUS

This area is already accepted from the previous commit:

```text
pnpm test:opportunities
3 Playwright scenarios passed
0 skip
```

Do not redesign browser/UI unless later changes break it.

Final regression must still rerun `pnpm test:opportunities`.

If final code changes affect activation Decision count/reference, keep the existing browser provenance assertion green.

---

# PHASE G — FINAL GATES INDIVIDUALLY

Do not concatenate them into one command because the environment previously timed out near 124 seconds.

After the **last implementation/test change**, run each command independently on the same exact tree:

```bash
pnpm install --frozen-lockfile
```

```bash
pnpm migration:validate
```

```bash
pnpm test:propensity
```

```bash
pnpm test:model-registry
```

```bash
pnpm test:opportunities
```

```bash
pnpm test:decisions
```

```bash
pnpm lint
```

```bash
pnpm typecheck
```

```bash
pnpm test
```

```bash
pnpm build
```

A package-level command may be used for diagnosis, but it does not replace the required root gate.

`DONE` requires a completed PASS result for every command above on the final tree.

All Order 110 relevant tests: `0 fail / 0 skip`.

Existing unrelated infrastructure-dependent baseline skips may remain only if exact names/counts are reported and unchanged.

A real root production build is mandatory.

---

# PHASE H — FINAL COMMIT

Before commit:

```bash
git diff --check
git diff
git status
```

Do not commit:

- `apps/web/test-results/`;
- Playwright reports;
- secrets;
- provider raw payload dumps;
- `.only`;
- `.skip`;
- unrelated Order 120 work.

Commit all relevant source/test/config changes.

Then:

```bash
git rev-parse HEAD
git status
```

Report full final SHA.

---

# Definition of Done

Return `DONE` only when all remaining gaps are proven:

### Exposure
- delivered runtime;
- replay dedupe;
- unrelated-event rejection;
- tenant isolation;
- no-exposure state;
- delivery/open/click preservation.

### Execution
- timeout/unknown retry;
- no duplicate Decision;
- no duplicate remote logical action;
- exact five-customer partial fixture;
- replay vs new activation semantics.

### Learning
- decision-time/post-decision separation;
- filters;
- cursor;
- X→Y point-in-time proof;
- open vs final reward;
- M1 preservation after M2.

### Privacy
- Order 55 Decision-domain lifecycle coverage;
- real erasure;
- suppression-before-send;
- tenant-safe privacy.

### Scale/reliability
- >=10k Decisions;
- bounded creation/query;
- query-plan evidence;
- concurrent idempotency;
- reward race no double count;
- bounded leader-safe scheduler.

### Browser
- existing Decision provenance E2E remains green.

### Gates
- frozen install PASS;
- migration validation PASS;
- propensity PASS;
- model registry PASS;
- opportunities PASS;
- decisions PASS;
- lint PASS;
- typecheck PASS;
- full test PASS;
- production build PASS;
- Order 110 relevant skips = 0;
- final implementation committed.

Do not start Order 120.

---

# Handoff requirements

Use `docs/exec/HANDOFF_TEMPLATE.md`.

Include:

| Area | Result | Evidence |
|---|---|---|
| Exposure runtime | PASS/PARTIAL | exact scenario counts |
| Retry/partial execution | PASS/PARTIAL | attempt + five-customer result |
| LearningRows | PASS/PARTIAL | filters/cursor/X→Y |
| Privacy/erasure | PASS/PARTIAL | actual lifecycle before/after |
| 10k/concurrency | PASS/PARTIAL | exact counts/query plan/races |
| Browser provenance | PASS/PARTIAL | opportunities E2E |
| Final gates | PASS/PARTIAL | individual commands |

Also report:

- full SHA before/after;
- changed files;
- any migration after 0022;
- exact exposure correlation keys/taxonomy;
- replay exposure count;
- retry status sequence;
- five-customer per-Decision results;
- learningRows filter/cursor contract;
- exact X→Y point-in-time result;
- exact erasure field behavior;
- suppression-before-send result;
- 10k count/chunk size;
- concurrent idempotency result;
- reward-race result;
- scheduler chunk/leader result;
- final individual gate pass/fail/skip counts;
- whether `apps/web/test-results/` still remains safely untracked.

Do not list experimentation, uplift, causal inference or NBA optimization as Order 110 defects.

End exactly:

`TRUVO_CODEX_HANDOFF_END`
