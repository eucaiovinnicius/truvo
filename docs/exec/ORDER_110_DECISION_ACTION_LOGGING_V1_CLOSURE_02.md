# ORDER 110 — DECISION & ACTION LOGGING V1 — CLOSURE 02

**Execution Order:** 110  
**Work Item:** Decision & Action Logging v1 — Closure 02  
**Baseline:** `20cec449fbe8a5a47c460258eba9402de5804814`  
**Expected Result:** `DONE`

## Mission

Finish only the remaining mandatory gaps of SPEC-12 on top of the existing Decision & Action Ledger implementation.

Do **not** rebuild the ledger already committed.

The previous implementation already includes:

- migration `0022` for Decisions, eligible actions, executions, exposures and rewards;
- Decision service/API;
- stable Decision identity/idempotency;
- first-class `do_nothing`;
- reward reconciliation;
- scheduler integration;
- Order 100 activation → per-customer Decision creation;
- real PostgreSQL 16/Redis runtime covering migration second run, idempotency, do_nothing, reward, identity merge and tenant isolation;
- focused `migration:validate`, `test:decisions`, lint, typecheck and build green before the final consolidated command timed out.

The remaining mandatory gaps are:

1. automatic engagement/provider event → `exposure_observations` correlation;
2. timeout/unknown retry and per-customer partial execution proof;
3. point-in-time learning dataset/query contract;
4. privacy/erasure operational proof;
5. >=10k Decision scale/concurrency proof;
6. minimal Opportunity activation UI/browser provenance where required;
7. exact final consolidated regression/build proof.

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

`20cec449fbe8a5a47c460258eba9402de5804814`

If it differs, stop and report the mismatch.

Read `AGENTS.md`, this file and the handoff template.

Do not use stale `ACTIVE_WORK_ITEM.md` as execution authority.

Preserve unrelated immutable `docs/exec/ORDER_*.md`.

---

# 1. Preserve current implementation

Audit before editing.

Do not replace/rewrite unless a real defect requires it:

- migration 0022;
- Decision schema;
- eligible-action snapshot;
- action execution schema/service;
- exposure schema;
- reward schema;
- Decision idempotency;
- `do_nothing`;
- reward reconciliation;
- scheduler integration;
- Opportunity activation → per-customer Decisions;
- existing focused runtime harness.

Prefer additive code/tests and, only if required, additive migration `0023_*`.

Do not invent experiment assignment, uplift, NBA policy or causality.

---

# PHASE A — AUTOMATIC EXPOSURE CORRELATION

## A1. Inspect canonical engagement/event flow

Identify existing canonical/provider event ingestion for the connectors currently capable of producing:

- sent;
- delivered;
- opened;
- clicked;
- impression;
- audience membership confirmation;
- equivalent delivery evidence.

Reuse Connector Framework/event normalization.

Do not create provider-specific Decision-domain event ingestion if canonical events already exist.

## A2. Correlation keys

Implement deterministic correlation from an ingested engagement/delivery event to:

```text
workspace
→ provider/destination
→ remote message/audience/event IDs and/or Truvo correlation ID
→ action execution
→ decision
```

Use `decision_id` directly when propagated and echoed.

Otherwise use the safe remote-ID/correlation mapping already persisted by execution/Connector Framework.

Never correlate only by email/phone.

## A3. Exposure taxonomy

Preserve a provider-neutral observed taxonomy.

At minimum support exact semantics available from current connectors:

- sent
- delivered
- audience_membership_confirmed
- opened/clicked as engagement observations if supported
- unknown/not_observed state in read model when there is no evidence

Do not fabricate an exposure row for unknown/no exposure.

Do not collapse click/open into causality.

## A4. Event time

Persist/use:

- source/canonical event time;
- ingested_at;
- associated execution/decision.

Historical sequence uses event time when trustworthy.

## A5. Duplicate protection

Replay of the same canonical/provider event must not create duplicate logical exposure.

Use canonical event/provider event ID or repository-standard idempotency.

## A6. Runtime proof

At minimum:

```text
Decision
→ execution
→ provider remote IDs/correlation
→ canonical delivered event
→ exposure row
```

Then replay delivered event and prove one logical exposure.

Also prove:

- unrelated event does not attach;
- same-looking remote ID in workspace B does not attach to A;
- successful execution with no event remains `not_observed/unknown`;
- click/open does not overwrite original delivery history.

SPEC-12 asks Decision→Klaviyo execution→engagement/outcome correlation. If the deterministic Klaviyo harness exists, exercise it. Otherwise use the real Connector Framework deterministic adapter with equivalent remote-ID/event correlation and clearly document the limitation.

---

# PHASE B — EXECUTION RETRY / UNKNOWN / PARTIAL FAILURE

## B1. Timeout/unknown retry

Create deterministic runtime:

1. Decision D created;
2. logical execution E created;
3. provider request reaches ambiguous timeout/unknown;
4. retry same logical request;
5. existing Connector idempotency/reconciliation prevents duplicate remote operation;
6. Decision remains D;
7. logical execution remains E or one execution group with attempt history;
8. attempt count/history is traceable;
9. final provider result resolves safely.

Do not create a second Decision for a retry.

## B2. Safe unknown state

If provider result is genuinely unresolved:

- keep `unknown/reconciling` state if current Connector Framework supports it;
- do not mark success or failure arbitrarily;
- do not mark exposure.

## B3. Per-customer partial result

For bulk activation with multiple Decisions, simulate:

```text
requested = 5
deliverable = 5
provider accepted = 3
provider rejected/permanent failed = 1
retryable/unknown = 1
```

Prove per-customer Decision/execution linkage can distinguish outcomes without duplicating the large provider operation record.

Rejected/failed customers are not exposed.

## B4. Replay

Replay the same activation/logical request:

- same Decision batch;
- same per-customer logical Decisions;
- no duplicate remote operation;
- no duplicate exposures/rewards.

A deliberately new later activation creates new Decisions.

---

# PHASE C — POINT-IN-TIME LEARNING DATASET

## C1. Service/query contract

Implement a safe internal service/API/export contract that returns learning rows containing at least:

- decision_id;
- workspace;
- customer original/canonical reference according to privacy policy;
- Radar + Radar definition version;
- model version;
- score batch/customer score;
- Opportunity batch/row if applicable;
- policy version;
- context snapshot schema version;
- decision-time probability/band/signals;
- eligible actions;
- chosen action;
- execution state;
- exposure observations/normalized first exposure;
- reward window;
- reward outcome count/value/currency;
- reward final/open;
- timestamps.

Do not include secrets or raw provider payloads.

## C2. Point-in-time truth

Direct proof:

1. create Decision while a customer trait/state/context is X;
2. mutate current customer context to Y;
3. query Decision detail/learning row;
4. Decision-time snapshot remains X;
5. current Customer Context separately shows Y.

Never backfill current state into historical snapshot.

## C3. Leakage separation

Learning contract must clearly distinguish:

```text
decision_time_context
post_decision_execution
post_decision_exposure
post_decision_reward
```

Do not flatten post-decision observations into the feature/context namespace.

## C4. Open vs final reward

Support filtering/selection for:

- reward open/incomplete;
- reward final.

Open reward must not be treated as zero.

Future training consumers must be able to request `reward_final = true`.

## C5. Query filters/pagination

At minimum safe allowlisted filters:

- Radar;
- model version;
- policy version;
- chosen action;
- execution status;
- exposure state;
- reward finality;
- decision time range.

Use cursor pagination.

No arbitrary SQL/column selection.

## C6. Export if needed

If an export endpoint/script is part of the accepted design, reuse Order 100 CSV safety/privacy patterns.

A queryable internal dataset service is sufficient if export adds no product value.

Do not build a data warehouse.

---

# PHASE D — PRIVACY / ERASURE / RETENTION

## D1. Order 55 integration

Inspect actual privacy lifecycle table registration/erasure implementation.

Add all new Decision-domain persistence to the existing lifecycle as appropriate:

- Decision records;
- context snapshots;
- eligible actions if PII-bearing;
- executions;
- exposures;
- rewards;
- Decision batch/group mapping.

## D2. Minimize PII

Prefer stable internal references.

Do not store unnecessary:

- email;
- phone;
- name;
- raw provider request/response;
- address.

If provider identifiers must remain for correlation, apply existing retention/redaction rules.

## D3. Erasure runtime proof

Required real Postgres scenario:

1. create customer with Decision/execution/exposure/reward;
2. invoke actual Order 55 erasure/lifecycle path;
3. verify forbidden customer PII is gone/pseudonymized according to accepted policy;
4. Decision learning/audit provenance that is legally allowed remains non-identifying;
5. Decision list/detail/export cannot reveal erased identity;
6. no orphan FK/runtime corruption.

## D4. Suppression-before-execution

Prove:

1. Decision created while action eligible;
2. customer becomes suppressed before provider dispatch;
3. historical Decision and eligible-action snapshot remain;
4. current execution is blocked/excluded;
5. no outbound provider action for that customer;
6. no exposure fabricated.

## D5. Retention

Document exact retention ownership.

Do not invent indefinite PII retention.

New Decision data should inherit existing accepted derived/audit/Customer Context lifecycle categories.

---

# PHASE E — SCALE + CONCURRENCY

## E1. 10k bulk Decision creation

Use deterministic real Postgres fixture with >=10,000 per-customer Decisions linked to one bulk activation/Opportunity selection.

Prove:

- bounded/chunked inserts;
- no one-transaction-per-customer implementation if avoidable;
- exact 10k logical Decision count;
- shared execution/provider-operation metadata is not duplicated unnecessarily;
- per-customer provenance remains queryable.

## E2. Pagination/query plan

For 10k Decisions:

- first/next page cursor stable;
- common Radar/time/status filters bounded;
- inspect `EXPLAIN`/index usage where practical;
- no full dataset load for normal list/query.

No brittle millisecond SLA.

## E3. Concurrent idempotency

Two concurrent Decision-create requests with the same idempotency key:

- one logical Decision or deterministic same Decision result;
- no duplicate eligible actions/context snapshots.

Different keys:

- distinct Decisions.

Use DB uniqueness/transaction semantics.

## E4. Reward race

Run event-driven reward update concurrently with scheduler reconciliation.

Expected:

- target event counted once;
- no duplicate reward observation/finality;
- deterministic final value.

No sleep-based race testing.

## E5. Scheduler boundedness

With large open reward set:

- bounded chunk;
- one workspace does not starve all others;
- competing scheduler replicas remain leader-safe;
- repeated tick is idempotent.

---

# PHASE F — MINIMAL UI / BROWSER PROVENANCE

This phase is intentionally small. Do not create a large Decision analytics product.

## F1. Order 100 activation result

Revenue Opportunities activation response/UI should expose safe Decision provenance such as:

- Decision batch/group ref;
- per-customer Decision count;
- correlation/execution status.

Do not expose raw snapshots/secrets.

## F2. Browser proof

Extend the existing Opportunity browser E2E so a real activation:

1. selects Opportunities;
2. previews activation;
3. submits;
4. backend creates per-customer Decisions;
5. UI/result shows Decision count/reference;
6. replay does not create duplicate Decisions.

If reward/exposure cannot reasonably complete inside browser flow, those remain covered by real backend runtime.

## F3. Language

Use observational language:

- `Decision recorded`
- `Action sent`
- `Delivery observed`
- `Outcome observed`

Never causal language.

## F4. Optional Decision detail

Only add a small internal/detail surface if existing shell patterns make it low cost.

Not mandatory if the safe Decision detail API + Opportunity provenance UI satisfies operational visibility.

---

# PHASE G — FINAL EXACT-TREE GATES

The previous session timed out during the final consolidated gate. This closure must obtain final evidence after the **last source/config/test change**.

Run individually first if useful to isolate runtime, then the required final gates.

Mandatory:

```bash
pnpm install --frozen-lockfile
pnpm migration:validate
pnpm test:propensity
pnpm test:model-registry
pnpm test:opportunities
pnpm test:decisions
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

If one combined shell command would exceed an environment 124s wrapper, run these as separate commands. The acceptance requirement is that **each exact gate completes successfully on the same final tree**, not that they be concatenated into one process.

Do not weaken tests or skip suites to fit a timeout.

Also run/report:

- Decision exposure tests;
- retry/partial execution tests;
- learning dataset tests;
- privacy/erasure tests;
- 10k/concurrency tests;
- web/browser Opportunity Decision provenance tests.

Every Order 110 relevant test:

```text
failed = 0
skipped = 0
```

Existing unrelated baseline integration skips may remain only if exact counts/names are reported and unchanged.

A real production `pnpm build` exit code 0 is mandatory.

---

# Final regression integrity

Order 110 closure must preserve:

- Order 90 propensity;
- Order 95 registry;
- Order 100 Opportunities;
- Connector Framework;
- Order 55 privacy lifecycle;
- scheduler behavior.

No experimentation/uplift/NBA work.

---

# Definition of Done

Return `DONE` only if:

- automatic canonical/provider event → exposure correlation works;
- exposure duplicate protection and no-exposure semantics work;
- timeout/unknown retry is proven without duplicate Decision/remote operation;
- per-customer partial execution result is proven;
- point-in-time learning dataset exists;
- current context mutation cannot alter Decision-time context;
- open vs finalized reward is explicit;
- privacy/erasure lifecycle includes Decision-domain data and is runtime-proven;
- suppression-before-send works;
- 10k bulk Decision creation/query is proven;
- concurrent Decision idempotency is proven;
- reward event/scheduler race cannot double-count;
- Opportunity activation UI/browser exposes Decision provenance and replay idempotency;
- migrations/focused/regression/full test/build all pass on the final exact tree;
- all Order 110 relevant tests have 0 skip;
- implementation is committed.

If any mandatory item above remains unproven, return `PARTIAL` and identify the exact gap.

Do not start Order 120.

---

# Handoff

Use `/docs/exec/HANDOFF_TEMPLATE.md`.

Include a closure table:

| Area | Result | Evidence |
|---|---|---|
| Exposure correlation | PASS/PARTIAL | exact tests |
| Retry/partial execution | PASS/PARTIAL | exact counts |
| Learning dataset | PASS/PARTIAL | point-in-time proof |
| Privacy/erasure | PASS/PARTIAL | lifecycle proof |
| 10k/concurrency | PASS/PARTIAL | fixture/query proof |
| UI/browser provenance | PASS/PARTIAL | scenario/counts |
| Final gates | PASS/PARTIAL | exact commands |

Also report:

- full SHA before/after;
- any additive migration after 0022;
- exact exposure correlation keys/path;
- exact timeout/retry state sequence;
- exact partial audience counts;
- learning dataset schema and leakage separation;
- erasure/suppression results;
- exact 10k Decision counts/chunking/query-plan evidence;
- browser Decision provenance behavior;
- exact propensity/registry/opportunities/decisions/full pass/fail/skip totals;
- genuine residual limitations only.

Do not list experimentation, uplift or NBA optimization as Order 110 defects.

End exactly:

`TRUVO_CODEX_HANDOFF_END`
