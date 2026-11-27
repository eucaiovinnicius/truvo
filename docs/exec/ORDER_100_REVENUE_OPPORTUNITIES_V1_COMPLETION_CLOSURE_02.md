# ORDER 100 — REVENUE OPPORTUNITIES V1 — COMPLETION CLOSURE 02

**Execution Order:** 100  
**Work Item:** Revenue Opportunities v1 — Completion Closure 02  
**Expected Result:** `DONE`  
**Baseline:** `7a449824bce889026b7e6f19540fddb2ec5aefb2`

---

# 0. Execution rule

Continue Order 100 from the existing partial implementation.

Do not restart the domain.

Do not stop after one local correctness fix.

Proceed through the phases below in order and continue automatically until:

1. every mandatory Order 100 acceptance criterion is complete; or
2. a true external/architectural blocker prevents progress; or
3. the execution environment/tool usage limit terminates the session.

A large amount of remaining work is expected. `PARTIAL` is acceptable only when the handoff names the exact unfinished mandatory phases.

Do not start Order 110.

---

# 1. Preflight

Run:

```bash
git status
git rev-parse HEAD
git show --stat --oneline HEAD
git log -5 --oneline
```

Expected exact HEAD:

`7a449824bce889026b7e6f19540fddb2ec5aefb2`

If it differs, stop and report the mismatch.

Preserve unrelated immutable `docs/exec/ORDER_*.md` files.

Ignore stale `ACTIVE_WORK_ITEM.md`.

---

# 2. What is already complete

Preserve and reuse:

- migration `0020_perfect_whistler.sql`;
- `opportunity_batches`;
- opportunity rows;
- model/score/cutoff/band provenance;
- authenticated summary/list/detail Opportunity APIs;
- current eligibility exclusion for merged/unidentified/suppressed identities;
- centralized score-band thresholds;
- partial unique current-batch invariant;
- corrected current-batch promotion ordering committed in baseline;
- Order 90 propensity pipeline;
- Order 95 model registry/lifecycle;
- Customer Context;
- Identity Graph;
- Connector Framework;
- scheduler leader lock;
- AuditService.

Do not re-score in Opportunity APIs.

Do not load model artifacts on normal Opportunity reads.

Do not call providers live during Opportunity page load.

---

# 3. Required phase order

Execute in this exact macro order:

```text
PHASE A — DB integrity + real Postgres runtime
PHASE B — Economics + Expected Revenue
PHASE C — Ranking + compound cursor + filters
PHASE D — Reconciliation + backfill + scheduler
PHASE E — Export
PHASE F — Activation
PHASE G — UI
PHASE H — Browser E2E
PHASE I — Scale + privacy + failure drills
PHASE J — Full regression + production build
PHASE K — Commit + handoff
```

Do not jump to UI before backend/current-batch semantics are runtime-green.

Do not spend the whole run polishing one phase if its mandatory criteria are already satisfied.

---

# PHASE A — DB INTEGRITY + REAL POSTGRES RUNTIME

## A1. Provenance foreign keys

Audit `packages/db/src/schema/opportunities.ts` and migration 0020.

The previous handoff identified missing explicit FKs.

Add an additive migration `0021_*` if required.

Protect references to:

- workspace;
- Radar;
- Radar definition;
- model version;
- score batch;
- customer/canonical identity;
- Opportunity batch → Opportunity row.

Do not destructively modify Order 90/95 data.

Choose `ON DELETE` behavior deliberately.

Historical Opportunity provenance must not disappear just because a model is retired or a Radar is archived.

Privacy/customer lifecycle remains authoritative.

## A2. Durable current-batch invariant

DB must enforce:

**at most one current completed Opportunity batch per workspace + Radar.**

Keep the existing invariant if correct.

The current switch must remain transactional:

```text
new non-current batch
→ materialize rows
→ validate
→ deactivate old current
→ activate new current
→ commit
```

No partially materialized batch can become current.

## A3. Real atomicity proof

Use disposable PostgreSQL 16.

Test:

```text
A current
B starts
reads still return A
B commits
reads return only B
```

Failure variant:

```text
A current
B fails before switch
A remains current
partial B invisible
```

## A4. Concurrent materialization

Run two competing materializers for same:

```text
workspace + Radar + model + score batch + Opportunity policy
```

Assert:

- one logical current result;
- no raw unique DB error leaks;
- no duplicate current batch;
- no mixed partial rows;
- deterministic retry/idempotent result.

Use barriers/transactions, not arbitrary sleeps.

## A5. Corrupt score protection

Reject/quarantine:

- probability < 0;
- probability > 1;
- missing model provenance;
- missing score-batch provenance;
- duplicate authoritative customer score in same logical batch where Order 90 contract forbids it.

Never clamp corrupt probabilities.

## A6. Migration runtime

Prove:

- clean Postgres 16 zero → latest;
- 0020 + any 0021 applied;
- expected FKs/indexes;
- current-batch invariant;
- second run no-op/current;
- existing Order 90/95 fixture remains valid.

Do not require retraining after migration.

Do not proceed to final DONE without this phase green.

---

# PHASE B — ECONOMICS + EXPECTED REVENUE

# B1. Semantic boundary

Allowed:

```text
propensity probability
expected outcome value
expected revenue
```

Never claim:

```text
incremental revenue
uplift
causal lift
revenue caused by Truvo
guaranteed revenue
```

Formula:

```text
Expected Revenue = propensity × expected outcome value
```

# B2. Central estimator policy

Implement one versioned policy:

```text
estimator version: historical-value-v1
lookback: 365 days
customer minimum valued outcomes: 3
workspace/Radar cohort minimum valued outcomes: 30
```

Centralize config.

No magic copies.

# B3. Customer estimator

For a purchase-like monetary target:

If customer has at least 3 valid, comparable historical target outcomes in lookback:

- use robust customer-level historical estimate.

# B4. Cohort fallback

If customer has insufficient history:

Use workspace + Radar target cohort only if:

- same workspace;
- same target semantics;
- same currency;
- at least 30 valid valued positives.

No cross-workspace economic pooling.

No unrelated target pooling.

# B5. Robust outlier handling

Use one deterministic robust policy.

Preferred:

- winsorized mean; or
- bounded trimmed mean.

Fixture:

```text
10
11
12
13
1000000
```

prove the outlier cannot dominate unboundedly.

Document exact formula in handoff.

# B6. Zero/negative/refund semantics

Use canonical commerce/outcome truth.

Explicitly handle:

- missing value;
- zero value;
- negative value;
- refund/reversal;
- non-finite value;
- missing currency;
- mixed currency.

Do not add provider-specific Shopify/Stripe refund logic.

Do not use `abs()` on negatives.

# B7. Currency

Currency comes from canonical monetary context.

Never infer from workspace locale.

No FX conversion in MVP.

If customer/candidate history has multiple currencies:

- do not average across them.

# B8. Exact expected revenue

Persist/calculation uses appropriate decimal/numeric money semantics.

Exact fixture:

```text
p = 0.80
expected outcome value = 125.00 BRL
expected revenue = 100.00 BRL
```

Also test precision:

```text
0.333333 × 10.01
```

Round only in UI.

# B9. Value provenance

For monetary Opportunity retain:

- estimator version;
- estimate source: customer/cohort;
- sample count;
- lookback;
- currency;
- estimate timestamp.

Do not copy full historical outcome events.

# B10. Value quality

Return secondary value quality:

```text
high
medium
low
unavailable
```

based on deterministic sample/fallback/freshness quality.

Do not invent statistical confidence intervals.

# B11. No-money state

A valid Opportunity without monetary history remains actionable.

Return:

```text
expectedOutcomeValue = null
expectedRevenue = null
currency = null
reason = insufficient_monetary_history
```

Probability/ranking remain usable.

# B12. Mixed currency summary

Never sum BRL + USD + EUR.

If one comparable currency:

- aggregate Expected Revenue.

If mixed:

- return grouped totals or explicit mixed state;
- no fake global total;
- global expected-revenue sort requires one currency filter/context.

# B13. Summary coverage

Return:

- Opportunity count;
- monetary Opportunity count;
- monetary coverage ratio;
- Expected Revenue total only where comparable.

Missing value is not zero.

Add exact runtime tests before moving on.

---

# PHASE C — RANKING + CURSOR + FILTERS

# C1. Default ranking

Single comparable currency:

Rows with valid Expected Revenue:

```text
expected revenue DESC
probability DESC
stable id ASC/DESC as chosen
```

Rows without value:

```text
after valued rows
probability DESC
stable tiebreaker
```

Do not treat missing value as zero.

Mixed currency / no comparable monetary ranking:

```text
probability DESC
stable tiebreaker
```

# C2. Sort allowlist

Support safe server-side:

- expectedRevenue;
- probability;
- recentActivity if materialized/supported.

No arbitrary client DB field.

If mixed currency:

`expectedRevenue` sort without a currency filter must fail deterministically.

# C3. Filter allowlist

Support:

- score band;
- probability min/max;
- monetary/non-monetary;
- currency;
- Expected Revenue min/max within comparable context;
- approved canonical traits;
- recent activity where available.

Reuse safe trait metadata/grammar.

No SQL/arbitrary JSON path.

Bound filter complexity.

# C4. Compound cursor

Replace the current ID-only cursor.

Cursor binds to:

- opportunity batch;
- sort key;
- direction;
- last sort value;
- stable tiebreaker ID;
- relevant normalized filter/query revision if needed.

Page:

```text
default 50
max 200
```

Cursor is opaque/tamper-safe.

# C5. Cursor runtime matrix

Seed tied values.

Prove:

- no duplicate between pages;
- no missing row;
- deterministic ties;
- stale batch invalidates old cursor;
- tampered cursor rejected;
- workspace B cursor rejected in A;
- expected-revenue cursor works;
- probability cursor works.

Machine-readable:

`stale_cursor`

or repository equivalent.

# C6. API truthfulness

Summary/list/detail response must identify:

- Radar;
- Radar definition;
- model version;
- score batch;
- Opportunity batch;
- score cutoff;
- materializedAt;
- prediction window;
- freshness.

Never return an unversioned ranked list.

---

# PHASE D — RECONCILIATION + BACKFILL + SCHEDULER

# D1. Reconciliation service

Formalize one deterministic state resolver:

```text
ready
needs_materialization
waiting_for_scores
stale_model
stale_identity
eligibility_refresh_due
materialization_failed
no_active_model
```

It reads model registry health; it does not mutate model lifecycle.

Repeated no-change reconciliation must not create batches.

# D2. Active model switch

Scenario:

```text
A active + A opportunities
B promoted
B scores absent
```

Return:

`waiting_for_scores` / `refreshing`

Do not show A as B.

When B score/materialization exists, switch coherently.

# D3. Same-model new score batch

If same model gets new scoring batch:

- new Opportunity batch;
- old cursor/selection stale;
- atomic switch;
- historical provenance preserved.

# D4. Existing-score backfill

Discover pre-Order-100 Radars with:

- active model;
- completed compatible scores;
- no Opportunity batch.

Materialize without:

- retrain;
- re-score;
- artifact load.

Backfill must be:

- idempotent;
- resumable;
- throttled;
- tenant scoped.

Add explicit pre-Order-100 fixture.

# D5. Scheduler

Reuse existing leader-locked scheduler.

Recommended Opportunity refresh:

`daily`

Scheduler handles:

- missing materialization;
- due eligibility/value refresh;
- backfill;
- recovery of failed retryable materialization.

Do not create a new scheduler.

# D6. Competing replica proof

With two scheduler replicas:

- one effective logical refresh per due Radar;
- repeated tick doesn't duplicate;
- lock recovery works;
- one workspace failure doesn't block others.

# D7. Chunking

Use bounded materialization chunks.

Recommended default:

`1000 rows`

or evidence-based repo value.

Test 999/1000/1001 if easy.

Avoid N+1 queries.

Bulk aggregate economic history and canonical context.

---

# PHASE E — EXPORT

# E1. Export modes

Support:

- selected rows;
- all rows matching current filters.

Bind export to:

- workspace;
- Radar;
- Opportunity batch;
- model version;
- normalized selection/filter snapshot;
- correlation ID.

If batch changes before execution:

- stale selection;
- no silent re-evaluation against new batch.

# E2. Bounded export

Do not load huge result into memory.

Use:

- streaming CSV for bounded small exports;
- async durable export job if existing infrastructure supports/needs it.

Centralize sync/async threshold.

# E3. Async file storage if used

If generating durable CSV artifact:

- private storage;
- export-specific namespace;
- authenticated download;
- signed URL only on demand;
- signed URL not persisted as identity;
- short retention.

Recommended:

`24 hours`

or repo standard.

# E4. Stable CSV schema

Columns equivalent to:

- customer allowed display/identifier;
- probability;
- band;
- expected outcome value;
- expected revenue;
- currency;
- prediction horizon;
- signals;
- Radar;
- model version safe ref;
- scoredAt;
- materializedAt/batch provenance.

Optional monetary cells blank/null.

# E5. CSV security

Protect string cells beginning:

```text
=
+
-
@
```

Fixtures:

```text
=HYPERLINK(...)
+cmd
-1+2
@SUM(...)
```

Do not break typed negative numeric values.

Test:

- comma;
- quotes;
- CR/LF;
- Unicode/Portuguese accents.

# E6. Export audit

Persist/reuse:

- actor;
- workspace;
- Radar;
- model;
- Opportunity batch;
- filters/selection;
- correlation ID;
- row count;
- status;
- timestamps;
- private file ref where applicable.

No raw CSV in logs.

# E7. Export tenant/privacy

Cross-workspace export forbidden.

Privacy-suppressed customer excluded according to current export policy.

No new PII exposure beyond existing Customer/export rules.

---

# PHASE F — ACTIVATION

# F1. Strict boundary

Activation is user-triggered audience handoff.

Do not implement:

- decision;
- decision_id;
- action execution ledger;
- exposure;
- reward;
- NBA;
- policy;
- experiment.

# F2. Preview

Server-side preview before provider write:

- requested count;
- currently eligible;
- suppressed;
- missing destination identifier;
- duplicates collapsed after identity resolution;
- deliverable count;
- exclusions/reasons.

No provider mutation.

# F3. Selection snapshot

Bind activation to exact:

- Opportunity batch;
- normalized selection;
- model version;
- destination;
- correlation/logical request.

Do not re-evaluate against a newer batch.

# F4. Connector Framework

Use real provider-neutral Connector Framework.

Require:

- same workspace;
- activation capability;
- required identifiers;
- no provider secrets in Opportunity payload.

No new provider integration required.

Use deterministic test adapter if necessary, but it must implement the real Connector Framework contract.

# F5. Idempotency

Retry of same logical activation must not duplicate uncontrolled remote action.

Differentiate:

```text
retry
```

from:

```text
new_activation
```

# F6. Partial failure

Represent:

- requested;
- deliverable;
- attempted;
- accepted;
- excluded;
- provider rejected;
- retryable failures;
- permanent failures.

No false full-success state.

# F7. Destination disconnected

List remains usable.

CSV remains usable.

Activation clearly unavailable.

Do not mark model/data insufficient.

# F8. Suppression before send

Re-check privacy/suppression immediately before actual dispatch.

A customer suppressed after preview/selection must not be sent.

# F9. Correlation provenance

Retain:

- workspace;
- Radar;
- Radar definition;
- model;
- Opportunity batch;
- destination;
- correlation ID;
- provider remote audience/list ID where safe;
- timestamps/status.

No `decision_id`.

# F10. Activation runtime matrix

Prove:

- success;
- preview;
- replay/idempotency;
- disconnected;
- capability mismatch;
- cross-workspace;
- provider failure;
- partial success;
- suppression-before-send.

All 0 skip.

---

# PHASE G — UI

# G1. Main page

Add Revenue Opportunities to existing app shell.

Main view:

- Radar selector;
- freshness/model state;
- summary cards;
- filters;
- sort;
- cursor-paginated table;
- selection;
- Export CSV;
- Send audience.

Recommended table:

- Customer;
- Probability;
- Band;
- Expected Revenue;
- Prediction Window;
- Signals;
- Recent Activity;
- Freshness/status.

No ML-debug UI.

# G2. Economic disclosure

Expected Revenue helper copy equivalent:

`Probability × estimated outcome value. Not incremental revenue.`

No-money:

`Expected revenue unavailable — insufficient consistent monetary history.`

Mixed:

`Multiple currencies`

# G3. States

Explicit UI for:

- loading;
- no active model;
- waiting for scores;
- no opportunities;
- current;
- refreshing;
- stale model;
- materialization failed;
- no-money;
- mixed currency;
- destination disconnected;
- export pending/success/failure;
- activation preview/in-progress/partial/success/failure;
- stale cursor/batch refresh.

# G4. Detail

Opportunity detail shows:

- customer summary;
- Radar target;
- probability/band;
- horizon;
- signals;
- value/revenue/value quality;
- recent canonical context;
- scoredAt/materializedAt;
- model/version secondary provenance;
- eligibility/freshness;
- actions.

Signals remain non-causal.

Unknown signal codes render safely.

# G5. Server-side filters/sort

Do not fetch all opportunities into browser and filter locally.

# G6. Bulk selection

Support:

- individual;
- current page;
- all matching filters if backend supports immutable selection.

Selection is batch-bound.

If batch refreshes:

- require refresh/reselection.

# G7. Stale cursor UX

On stale cursor:

- reload page 1;
- preserve valid filters/sort;
- show small refresh notice.

No generic crash.

---

# PHASE H — BROWSER E2E

# H1. Primary happy path

Required browser flow:

1. active Radar/model/scores;
2. open Revenue Opportunities;
3. select Radar;
4. summary;
5. deterministic ranking;
6. open detail;
7. exact probability/horizon/signals;
8. exact Expected Revenue;
9. filter High;
10. paginate;
11. export;
12. activation preview;
13. activation through deterministic Connector Framework path;
14. success/provenance.

Use real API/Postgres where current e2e infrastructure permits.

Do not mock the entire business contract only in React.

# H2. No-money

Required browser flow:

- valid scores;
- insufficient monetary history;
- ranking still usable;
- Expected Revenue unavailable;
- no false error.

# H3. Mixed currency

Browser or strong UI integration + real backend runtime:

- BRL + USD;
- no combined fake total;
- global Expected Revenue sort guarded;
- currency filter permits comparable sorting.

# H4. Model refresh

Browser or real API/Postgres + focused UI:

- A current;
- B promoted;
- no B scores;
- waiting/refreshing;
- no A-as-B lie;
- B batch completes;
- atomic UI switch.

# H5. Destination disconnected

Browser/integration:

- list works;
- CSV works;
- activation unavailable;
- no data/model error.

No Order 100 e2e skip.

---

# PHASE I — SCALE + PRIVACY + FAILURE DRILLS

# I1. 10k scale fixture

Mandatory Postgres fixture:

`>= 10,000 opportunity rows`

Include tied values.

Prove:

- first page bounded;
- next cursor stable;
- relevant index/query plan;
- tenant filtering;
- no full table load;
- materialization chunking.

Do not use brittle millisecond SLA.

# I2. Query plan

Inspect key current list path using `EXPLAIN` or equivalent.

Ensure useful indexes for:

- current batch;
- probability;
- expected revenue/currency;
- cursor tiebreaker;
- customer detail;
- provenance.

# I3. Identity merge

Real runtime:

- pre-merge aliases;
- merge;
- no duplicate actionable person;
- no fabricated/averaged probability;
- history unchanged;
- rescore can restore clean canonical current opportunity.

# I4. Privacy

Suppression/erasure after scoring:

- current actionable list excludes;
- activation excludes;
- copied PII follows Order 55 lifecycle;
- historical references handled according to existing policy.

# I5. Failure drill: batch transaction

Force B switch failure.

A remains current.

# I6. Failure drill: scheduler/retry

Interrupted/repeated materialization recovers idempotently.

# I7. Failure drill: connector outage

Opportunity reads unaffected.

CSV unaffected.

Activation isolated.

# I8. Redis unavailable

Postgres-backed Opportunity reads remain available.

Scheduler may degrade safely.

Redis never becomes Opportunity source of truth.

---

# PHASE J — FINAL REGRESSION + BUILD

After **last implementation/test change**, run exact final tree:

```bash
pnpm install --frozen-lockfile
pnpm migration:validate
pnpm test:propensity
pnpm test:model-registry
pnpm test:opportunities
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Also report:

- Opportunity unit/domain;
- Opportunity Postgres runtime;
- economics;
- cursor;
- backfill/scheduler;
- export;
- activation;
- tenant/privacy;
- web;
- browser e2e.

Every Order 100 relevant test:

```text
failed = 0
skipped = 0
```

Existing unrelated baseline skips may remain only if exact names/counts are enumerated and unchanged.

A real production root `pnpm build` must exit 0.

No dev-server substitute.

---

# PHASE K — COMMIT + HANDOFF

Before commit:

```bash
git diff --check
git diff
git status
```

Remove/avoid:

- Playwright test-results;
- generated CSVs;
- secrets;
- real `.env`;
- debug files;
- `.only`;
- `.skip`;
- Order 110 code.

Commit all relevant changes.

Then:

```bash
git rev-parse HEAD
git status
```

No relevant uncommitted changes for `DONE`.

---

# Definition of Done

`DONE` requires all of the following:

## Data/runtime

- current batch atomicity real-PG proven;
- concurrent materialization safe;
- explicit provenance FKs/integrity;
- migrations clean/no-op;
- corrupt score protection.

## Economics

- historical-value-v1 implemented;
- customer/cohort fallback;
- robust outlier handling;
- zero/negative/refund/currency semantics;
- exact Expected Revenue;
- no-money state;
- mixed-currency truth;
- value provenance/quality.

## Query

- deterministic ranking;
- compound cursor;
- stale cursor;
- safe filters/sorts;
- tenant isolation.

## Operations

- reconciliation;
- active-model waiting-for-scores;
- same-model score refresh;
- existing-score backfill;
- leader-safe scheduler;
- bounded chunking.

## Export

- selected/all-filter export;
- bounded/streaming or async;
- CSV formula/Unicode/quote safety;
- provenance/audit;
- privacy/tenant authorization.

## Activation

- preview;
- destination readiness;
- Connector Framework;
- idempotency/retry;
- partial failures;
- suppression-before-send;
- correlation provenance;
- no Order 110 ledger.

## Product

- main UI;
- detail;
- filters/sort;
- bulk selection;
- money/no-money/mixed/stale/destination states;
- browser e2e.

## Reliability

- 10k/index proof;
- failure drills;
- identity merge;
- privacy.

## Final gates

- propensity regression green;
- model registry regression green;
- opportunities green;
- full lint/typecheck/test/build green;
- relevant skips = 0;
- implementation committed.

If a mandatory phase remains incomplete, return `PARTIAL` and explicitly identify the unfinished phase(s).

Do not start Order 110.

---

# Handoff

Use `/docs/exec/HANDOFF_TEMPLATE.md`.

Include a phase completion table:

| Phase | Result | Evidence |
|---|---|---|
| A DB/runtime | PASS/PARTIAL | ... |
| B Economics | PASS/PARTIAL | ... |
| C Cursor/query | PASS/PARTIAL | ... |
| D Reconciliation/backfill | PASS/PARTIAL | ... |
| E Export | PASS/PARTIAL | ... |
| F Activation | PASS/PARTIAL | ... |
| G UI | PASS/PARTIAL | ... |
| H E2E | PASS/PARTIAL | ... |
| I Scale/privacy/reliability | PASS/PARTIAL | ... |
| J Final gates | PASS/PARTIAL | ... |

Also report:

- exact DB migration(s);
- expected-value estimator formula and fixtures;
- currency behavior;
- exact cursor semantics;
- backfill counts;
- scheduler/leader-lock evidence;
- export exact row/security evidence;
- activation preview/result counts;
- UI routes/components;
- e2e scenarios;
- 10k/query-plan proof;
- exact pass/fail/skip totals;
- full before/after SHAs;
- explicit proof that no Order 110 Decision Ledger work was added.

End exactly:

`TRUVO_CODEX_HANDOFF_END`
