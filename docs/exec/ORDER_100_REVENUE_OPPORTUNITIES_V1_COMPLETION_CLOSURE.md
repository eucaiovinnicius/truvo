# ORDER 100 — REVENUE OPPORTUNITIES V1 — COMPLETION CLOSURE

**Execution Order:** 100  
**Work Item:** Revenue Opportunities v1 — Completion Closure  
**Expected Result:** `DONE` only if the full SPEC-11 vertical slice and final gates pass.

---

# 0. Purpose

Continue the existing Order 100 implementation. Do **not** restart Revenue Opportunities from scratch.

The previous execution already delivered:

- opportunity batch/row persistence;
- migration `0020_perfect_whistler.sql`;
- materialization from existing active model + completed score batch;
- model/score/cutoff/band provenance;
- current eligibility filtering for merged/unidentified/suppressed identities;
- partial-unique current-batch protection per workspace/Radar;
- authenticated summary/list/detail APIs;
- centralized score bands;
- focused score-band tests.

This closure exists to finish the product.

The remaining mandatory work is:

1. strengthen persistence/runtime constraints;
2. expected outcome value + Expected Revenue;
3. mixed-currency/no-money semantics;
4. coherent ranking/filtering;
5. stable compound cursor pagination;
6. atomic refresh + concurrency;
7. reconciliation/backfill/scheduler;
8. identity/eligibility runtime proof;
9. export;
10. activation preview + handoff;
11. privacy/retention/security;
12. UI;
13. browser e2e;
14. scale/performance;
15. migration/bootstrap/no-op;
16. full regressions/build.

Do not start Order 110.

---

# 1. Preflight

The prior handoff reports final commit only as:

`cdffdcb`

Resolve the exact full SHA before editing:

```bash
git status
git rev-parse HEAD
git show --stat --oneline HEAD
git log -5 --oneline
```

Expected HEAD prefix:

`cdffdcb`

If HEAD does not match, stop and report the mismatch.

The final handoff must contain the full before/after SHAs.

Preserve unrelated `docs/exec/ORDER_*.md` files.

Ignore stale `ACTIVE_WORK_ITEM.md`.

---

# 2. Preserve existing foundation

Do not redesign or replace:

- `packages/db/src/schema/opportunities.ts`;
- migration `0020_perfect_whistler.sql`;
- current opportunity batch/row domain;
- existing `OpportunitiesModule`;
- existing summary/list/detail routes;
- current score-band policy;
- Order 90 propensity worker/scoring;
- Order 95 model registry/lifecycle;
- Customer Context;
- Identity Graph;
- Connector Framework;
- scheduler leader lock;
- AuditService.

Only add/change what is required to close SPEC-11 correctly.

No re-scoring inside Opportunities.

No model artifact access on normal Opportunity reads.

No provider live joins on page load.

---

# 3. Hard semantic boundary

Revenue Opportunities v1 is predictive, not causal.

Allowed:

```text
Propensity Probability
Expected Outcome Value
Expected Revenue
```

Formula:

```text
Expected Revenue = propensity_probability × expected_outcome_value
```

Never label it:

- incremental revenue;
- uplift;
- causal revenue;
- revenue caused by Truvo;
- guaranteed revenue.

UI/API/help copy must preserve this distinction.

---

# 4. Order 110 boundary

Do not add:

- `decision`;
- `decision_id`;
- `action_execution`;
- `exposure`;
- `reward_observation`;
- policy assignment;
- do-nothing decisions;
- causal reward logging;
- experiment assignment;
- NBA.

Order 100 export/activation may persist:

- correlation ID;
- opportunity batch/model provenance;
- destination;
- provider result;
- export/activation status.

That is transport provenance only.

---

# 5. Persistence hardening

Audit the schema created by migration 0020.

Add the smallest additive migration if required.

At minimum ensure referential/integrity coverage for:

- workspace ownership;
- Radar;
- Radar definition version;
- model version;
- score batch;
- customer;
- opportunity batch → rows;
- one current completed Opportunity batch per workspace/Radar;
- one logical Opportunity row per batch/current customer identity semantics.

Do not modify historical migration 0020 unless repository migration rules explicitly require metadata-only repair.

Prefer migration `0021_...` if a DB change is needed.

---

# 6. Foreign keys and deletion behavior

The prior handoff explicitly notes missing FKs.

Add explicit FKs where they improve tenant/provenance integrity and are compatible with existing lifecycle.

Choose `ON DELETE` deliberately.

Do not cascade-delete historical opportunity provenance because:

- a model was retired;
- a Radar was archived;
- a score batch aged out.

Customer/privacy lifecycle remains authoritative for PII/reference handling.

Test deletion/retirement interactions.

---

# 7. Current-batch invariant

The DB must enforce at most one current completed Opportunity batch per:

```text
workspace + Radar
```

Current switch must be transactional.

Required sequence:

1. materialize new batch as non-current;
2. insert rows in bounded chunks;
3. validate row/count/provenance invariants;
4. mark old current non-current;
5. mark new completed/current;
6. commit atomically.

A failed/incomplete batch never becomes current.

---

# 8. Concurrent current switch

Use real Postgres runtime.

Launch two competing materializations for the same logical:

```text
workspace + Radar + model + score batch + materialization policy
```

Assert:

- one logical final current batch;
- no duplicate current batches;
- no partial rows visible;
- deterministic retry/conflict behavior;
- no raw unique-constraint error leaked.

No sleep-based correctness.

Use transaction/barrier semantics.

---

# 9. Opportunity policy version

Persist or centrally define a semantic Opportunity policy version, for example:

`revenue-opportunity-v1`

It covers:

- score bands;
- value estimator version;
- eligibility reconciliation;
- materialization semantics.

A policy change must be distinguishable from a model change.

Do not rewrite historical batches.

---

# 10. Score bands

Preserve centralized thresholds already implemented.

Expected launch thresholds:

```text
high   >= 0.75
medium >= 0.50 and < 0.75
low    < 0.50
```

Keep probability as source of truth.

Ensure boundary tests remain:

- 0;
- 0.499999;
- 0.50;
- 0.749999;
- 0.75;
- 1.

Reject/quarantine invalid score values outside `[0,1]`.

Do not clamp corrupted probabilities silently.

---

# 11. Expected-value estimator

Implement the monetary estimator defined by the original Order.

Use canonical target outcome history only.

Central defaults:

```text
lookback = 365 days
customer minimum valued outcomes = 3
workspace/Radar cohort minimum valued outcomes = 30
estimator version = historical-value-v1
```

## Customer-level estimator

If customer has >= 3 valid comparable valued target outcomes:

- use customer historical estimate.

## Cohort fallback

Otherwise use workspace + Radar target cohort if:

- >= 30 valid valued positive outcomes;
- same currency;
- same target semantics.

No cross-workspace pooling.

No unrelated target pooling.

If insufficient support:

- monetary estimate = unavailable.

---

# 12. Robust value treatment

Do not let one outlier dominate the estimator.

Use one deterministic robust policy:

- winsorized mean; or
- bounded trimmed mean.

Prefer existing utility/pattern if available.

Document exact implementation.

Direct fixture must include:

```text
10
11
12
13
1000000
```

and prove the estimate is bounded sensibly.

Do not silently invent a median/mean switch per customer.

One policy/version.

---

# 13. Monetary-value validity

Handle explicitly:

- missing value;
- zero value;
- negative value;
- refund/reversal;
- non-finite value;
- missing currency;
- mixed currency;
- stale/blocked canonical value quality.

Use canonical commerce/outcome semantics.

Do not add provider-specific Shopify/Stripe refund logic.

Default v1 rule:

- zero may remain a legitimate value if canonical target semantics allow it;
- negative purchase-like values are excluded from expected-value estimation unless canonical target semantics explicitly define signed net values;
- never `abs()` negative amounts.

Document gross/net behavior.

---

# 14. Currency semantics

Currency comes from canonical monetary data.

Never infer from workspace locale.

Do not do FX conversion.

Per-row expected value/revenue may exist in its own currency.

Aggregate expected revenue is valid only when rows are comparable.

If multiple currencies exist:

- return grouped currency totals or no global aggregate;
- UI shows `Multiple currencies`;
- do not numerically sum unlike currencies;
- expected-revenue global sort requires a single currency filter/context.

Add exact tests.

---

# 15. Expected Revenue

For valid monetary rows:

```text
expected_revenue = propensity × expected_outcome_value
```

Use decimal/numeric money conventions.

Do not persist money as uncontrolled binary float if repo uses decimal numeric.

Store provenance:

- estimator version;
- estimate source: customer/cohort;
- sample count;
- lookback;
- currency;
- estimate/materialized timestamp.

Exact test:

```text
probability = 0.80
expected value = 125.00 BRL
expected revenue = 100.00 BRL
```

Add precision test around:

```text
0.333333 × 10.01
```

Round only for UI display.

---

# 16. Value quality

Expose a deterministic secondary `valueQuality` equivalent to:

- high;
- medium;
- low;
- unavailable.

It must be based on observable support:

- customer-level vs cohort;
- sample count;
- currency consistency;
- freshness/quality.

Do not invent statistical confidence intervals.

This is distinct from model probability/calibration.

---

# 17. No-money state

A valid propensity Opportunity is still valid without monetary history.

Do not block materialization/listing.

Return:

- probability;
- score band;
- horizon;
- signals;
- eligibility.

Economic fields:

```text
expectedOutcomeValue = null
expectedRevenue = null
currency = null
```

with a machine-readable reason such as:

`insufficient_monetary_history`

UI must show:

`Expected revenue unavailable`

rather than an error.

---

# 18. Summary economic semantics

For current actionable opportunities return:

- opportunity count;
- scored audience;
- eligible count;
- high/medium/low counts;
- monetary opportunity count;
- monetary coverage ratio;
- expected revenue total when single/comparable currency;
- grouped totals or mixed-currency state otherwise;
- currency;
- active model;
- score cutoff;
- materializedAt;
- prediction window;
- freshness.

Do not interpret missing monetary estimates as zero.

---

# 19. Default ranking

Default ranking must be deterministic.

## Comparable single-currency context

Rows with valid expected revenue:

1. expected revenue desc;
2. probability desc;
3. stable row/customer tiebreaker.

Rows without monetary estimate follow by:

1. probability desc;
2. stable tiebreaker.

Do not treat missing revenue as numeric zero.

## Mixed currency / no comparable revenue

Rank by:

1. probability desc;
2. stable tiebreaker.

User can switch to probability explicitly at any time.

---

# 20. Sort allowlist

Support bounded safe sort options:

- expectedRevenue where comparable;
- probability;
- recentActivity where current materialized context supports it.

No arbitrary client field.

Mixed-currency expected-revenue sort without currency filter must return deterministic error:

`mixed_currency_sort_requires_currency`

or repository equivalent.

---

# 21. Filter allowlist

Support at minimum:

- score band;
- probability min/max;
- monetary vs non-monetary;
- currency;
- expected revenue min/max within comparable currency;
- approved canonical traits;
- recent activity if available.

Default query returns currently actionable eligible rows.

Reuse safe trait metadata/AST where possible.

No SQL/column names from client.

Bound filter complexity.

---

# 22. Stable compound cursor

Replace the current ID-only cursor.

Cursor must bind to:

- opportunity batch ID;
- sort key;
- sort direction;
- last sort value;
- stable tiebreaker ID;
- filter/query revision if needed.

Cursor must be opaque and tamper-safe using existing server conventions.

If there is no signing utility, use a server-safe opaque encoding validated against explicit allowlists; do not trust arbitrary decoded SQL fields.

Page defaults:

```text
default = 50
max = 200
```

---

# 23. Cursor acceptance

Real Postgres tests with tied values must prove:

- no duplicate between pages;
- no missing row;
- deterministic order;
- equal probability ties;
- equal expected revenue ties;
- batch-bound cursor;
- tampered cursor rejected;
- cross-workspace cursor rejected;
- new current batch invalidates prior cursor.

Return `stale_cursor` / equivalent when current batch changes.

---

# 24. Atomic refresh semantics

Test batch A/B:

1. A current;
2. B materialization starts;
3. reads still return A;
4. B completes;
5. current switches atomically to B.

Failure scenario:

1. A current;
2. B materialization fails midway;
3. A remains current;
4. B rows never appear on current endpoint.

Add transaction-level runtime proof.

---

# 25. Active-model change

Scenario:

1. model A active + current opportunities;
2. Order 95 promotes B;
3. B has no complete score batch yet.

Current Opportunity API must return state:

`waiting_for_scores` / `refreshing`

Do not label A opportunities as B.

Do not mix A/B.

When B score + materialization completes, switch coherently.

Rollback follows the same provenance rules.

---

# 26. Same-model score refresh

Order 90 may create new score batch using same model.

Opportunity layer must detect:

```text
same model
new score batch
```

and create a new opportunity batch.

Old cursors/selections become stale.

Historical provenance remains.

---

# 27. Current eligibility reconciliation

Use canonical current Radar audience/identity/privacy state.

At refresh/materialization time distinguish:

- eligible;
- ineligible;
- suppressed;
- stale_identity;
- unavailable context if needed.

Default actionable list excludes non-eligible.

Historical rows remain auditable according to privacy policy.

---

# 28. Identity merge runtime

Prove:

1. two score/customer references exist before merge;
2. canonical merge occurs;
3. current Opportunity reconciliation does not show duplicate actionable person;
4. historical score provenance is unchanged;
5. do not average/combine old probabilities;
6. new score refresh can restore a clean canonical Opportunity.

Do not rewrite Order 90 score history.

---

# 29. Privacy suppression

If customer becomes suppressed/erased after scoring:

- exclude from current actionable list;
- re-check before activation;
- do not send to destination;
- copied PII in Opportunity/export structures obey Order 55 retention/erasure semantics.

Prefer references over duplicated PII.

Add direct proof.

---

# 30. Reconciliation service

Build/formalize one deterministic reconciliation boundary used by scheduler/API support.

It should classify per Radar:

- ready;
- needs_materialization;
- waiting_for_scores;
- stale_model;
- stale_identity;
- eligibility_refresh_due;
- materialization_failed;
- no_active_model.

It must not mutate model lifecycle.

Repeated reconciliation with no change must not create new batches.

---

# 31. Existing-score backfill

Implement backfill for existing Order 90/95 data.

Discover workspaces/Radars with:

- active model;
- compatible completed score batch;
- no opportunity batch.

Materialize without:

- retraining;
- rescoring;
- model artifact load.

Backfill must be:

- resumable;
- idempotent;
- throttled;
- workspace scoped.

Add a pre-Order-100 fixture and prove immediate opportunity creation.

---

# 32. Backfill/scheduler throttling

Reuse existing scheduler + leader lock.

Central configs should cover:

- Radars processed per tick;
- concurrent materializations;
- chunk size;
- refresh cadence.

Recommended daily opportunity refresh.

Do not retrain models here.

Competing scheduler replicas must result in one effective logical refresh/backfill per due Radar.

---

# 33. Materialization chunking

Do not load/write unbounded audiences in one giant array/transaction step.

Use bounded chunk processing.

Recommended default:

`1000 rows`

or measured repo-appropriate value.

Test around chunk boundary.

No N+1 customer context queries.

Bulk aggregate/fetch canonical data.

---

# 34. Expected-value query efficiency

Do not query 365-day history once per customer.

Bulk aggregate:

- customer historical values;
- workspace/Radar/currency fallback cohort.

Target complexity should be bounded/approximately linear over relevant data.

Document query strategy.

---

# 35. Scale runtime

Mandatory real Postgres scale fixture:

- at least 10,000 opportunities in one current Radar batch;
- tied values included.

Prove:

- cursor pagination is indexed/bounded;
- no full result load into Node for normal page;
- filtering tenant-scoped;
- materialization chunking works;
- query plan uses relevant current-batch/sort index where inspectable.

Do not assert brittle millisecond thresholds.

Optional 100k extended benchmark if overnight budget permits; not required for DONE if 10k/index proof is strong.

---

# 36. Metadata API

Expose UI-safe metadata:

- Radars and opportunity readiness;
- allowed sort options;
- allowed filters/trait metadata;
- score-band thresholds;
- currencies present;
- activation destinations/capabilities;
- page/export limits.

No DB schema.

---

# 37. List/detail API hardening

Preserve existing summary/list/detail endpoints and make them truthful.

Every current response must include enough provenance:

- Radar;
- Radar definition version;
- model version;
- score batch;
- opportunity batch;
- score cutoff;
- materializedAt;
- prediction window;
- freshness.

No bare unversioned ranked list.

---

# 38. Opportunity detail

Detail returns:

- current canonical customer display identity allowed by Customer UI;
- probability;
- band;
- prediction horizon/end;
- signals;
- expected value/revenue when valid;
- value quality;
- recent relevant canonical context;
- scoredAt/materializedAt;
- model version safe reference;
- eligibility/freshness;
- available export/activation actions.

Never expose:

- raw feature vector;
- model artifact;
- secrets;
- signed artifact URL.

Signals remain non-causal.

---

# 39. Recent activity

Materialize/read only bounded useful activity:

- last target/purchase;
- latest engagement;
- relevant billing/subscription/CRM state;
- selected safe traits.

No provider live fetch.

No copying full event history.

Avoid N+1.

---

# 40. Export — product behavior

Implement CSV export for:

- selected rows;
- all rows matching current filters.

Bind export to exact:

- workspace;
- Radar;
- opportunity batch;
- model version;
- normalized filter/selection snapshot.

If batch becomes stale before generation/execution:

- return stale selection;
- do not silently export newer rows.

---

# 41. Export size strategy

Use existing export/job infrastructure if present.

For small exports synchronous streaming is acceptable.

For larger exports prefer async durable job.

Centralize threshold.

Do not build a 200k-row CSV fully in API memory.

If async file generated:

- private storage;
- export-specific namespace;
- short retention;
- authorized download;
- signed URL generated only on demand.

Recommended retention:

`24h`

or repository standard.

---

# 42. CSV schema

Stable columns, equivalent to:

- customer display/allowed identifier;
- probability;
- score band;
- expected outcome value;
- expected revenue;
- currency;
- prediction window/end;
- signals;
- Radar;
- model version safe reference;
- scoredAt;
- opportunity batch/materializedAt if appropriate.

Optional money remains blank/null.

UTF-8.

Reuse existing CSV library/convention.

---

# 43. CSV security

Protect against spreadsheet formula injection for string cells starting with:

```text
=
+
-
@
```

Direct regression fixtures:

```text
=HYPERLINK(...)
+cmd
-1+2
@SUM(...)
```

Do not corrupt typed negative numeric values.

Test quotes, commas, newlines and Unicode/accented names.

Tenant isolation mandatory.

---

# 44. Export audit/provenance

Persist/reuse operational provenance:

- actor;
- workspace;
- Radar;
- model;
- opportunity batch;
- selection/filter snapshot;
- correlation ID;
- row count;
- status;
- created/completed/failed timestamps;
- private file reference if async.

Do not log raw CSV.

---

# 45. Activation preview

Before provider write, provide preview:

- destination;
- exact selected/matching count;
- currently eligible count;
- suppressed count;
- missing destination identifier count;
- duplicate-after-identity-resolution count;
- deliverable count;
- exclusion reasons.

No provider write during preview.

Re-check current privacy/suppression at preview/execution time.

---

# 46. Activation selection snapshot

Activation must bind to immutable:

- opportunity batch;
- normalized selection;
- model version;
- destination;
- correlation/logical request.

Support:

- selected rows;
- all matching current filters.

Optional top-N only if trivial and deterministic.

Do not re-evaluate against a newer batch during provider execution.

---

# 47. Connector Framework activation

Use the real provider-neutral Connector Framework.

Requirements:

- same-workspace destination;
- activation capability;
- destination identifier requirements;
- no provider token in Opportunity domain payload;
- no new provider integration.

At least one deterministic activation-capable adapter/path must be runtime-proven.

Do not build Klaviyo-only Opportunity semantics.

---

# 48. Activation idempotency

Differentiate:

- retry of same logical activation;
- explicitly new activation.

Same logical request replay must not create uncontrolled duplicate remote audience/action.

Use:

```text
workspace
+ opportunity batch
+ destination
+ logical request/correlation
```

or existing connector idempotency contract.

Test timeout/retry.

---

# 49. Activation partial failure

Represent exact counts:

- requested;
- destination-ready;
- attempted;
- accepted/succeeded;
- excluded pre-send;
- provider rejected;
- retryable failure;
- permanent failure.

Do not mark full success when only partial.

Persist safe provider remote audience/list ID when returned.

No raw provider response containing secrets.

---

# 50. Activation transport provenance only

Persist correlation chain:

```text
Opportunity selection
→ activation request
→ connector execution/log
→ provider result
```

Required references:

- workspace;
- Radar;
- Radar definition;
- model version;
- opportunity batch;
- destination;
- correlation ID.

Do not add `decision_id`, exposure, reward, action policy or Order 110 tables.

---

# 51. Disconnected destination

Disconnected activation destination:

- does not break Opportunity list;
- does not invalidate model;
- CSV export remains available;
- activation is disabled/fails clearly;
- UI separates destination availability from prediction/data readiness.

---

# 52. Runtime activation matrix

Real/deterministic Connector Framework tests:

- valid activation;
- capability mismatch;
- disconnected;
- cross-workspace;
- retry/idempotency;
- provider error;
- timeout/ambiguous result using existing reconciliation pattern if supported;
- partial success;
- suppression before send.

No Order 100 relevant activation test skipped.

---

# 53. Audit/observability

Reuse existing patterns.

Audit/events:

- opportunity materialization started/completed/failed;
- current batch switched;
- export requested/completed/failed;
- activation requested/completed/failed.

Safe low-cardinality metrics/hooks:

- materialization duration;
- rows materialized;
- current batch age;
- eligible count;
- value coverage;
- export failures;
- activation failures.

No customer PII in logs/metric labels.

---

# 54. Failure drills

Add deterministic runtime tests for:

## Transaction failure

Failure during new-batch current switch:

- old current survives;
- partial new not visible.

## Scheduler interruption/retry

- idempotent recovery;
- no duplicate current batch.

## Connector outage

- list remains readable;
- export remains usable;
- activation isolated.

## Redis/scheduler lock unavailable

- Postgres current Opportunity reads still work;
- no reliance on Redis as Opportunity truth.

If async export storage is used, also test safe storage failure.

---

# 55. Environment/config

Centralize/validate new configuration.

Possible configs:

```text
OPPORTUNITY_REFRESH_INTERVAL
OPPORTUNITY_MATERIALIZATION_CHUNK_SIZE
OPPORTUNITY_EXPORT_SYNC_MAX_ROWS
OPPORTUNITY_EXPORT_RETENTION_HOURS
OPPORTUNITY_VALUE_LOOKBACK_DAYS
OPPORTUNITY_VALUE_CUSTOMER_MIN_SAMPLES
OPPORTUNITY_VALUE_COHORT_MIN_SAMPLES
OPPORTUNITY_SCORE_HIGH_THRESHOLD
OPPORTUNITY_SCORE_MEDIUM_THRESHOLD
```

Use repo naming conventions.

Defaults must preserve v1 decisions.

Reject invalid thresholds/chunk/retention.

No secrets in web env.

---

# 56. UI — main Revenue Opportunities page

Implement in existing shell.

Main surface:

- Radar selector;
- freshness/model state;
- summary cards;
- filter controls;
- sort;
- paginated table;
- selection;
- Export CSV;
- Send audience/activation.

Recommended table columns:

- Customer;
- Probability;
- Band;
- Expected Revenue;
- Prediction Window;
- Top Signals;
- Recent Activity;
- status/freshness.

Do not expose ML internals.

---

# 57. UI economic semantics

Expected Revenue copy/tooltips must make clear:

`Probability × estimated outcome value. Not incremental revenue.`

No-money:

`Expected revenue unavailable — insufficient consistent monetary history.`

Mixed currency:

`Multiple currencies`

No fake combined total.

---

# 58. UI states

Directly support:

- loading;
- no Radar with active model;
- active model waiting for scores;
- no opportunities;
- current opportunities;
- refreshing;
- stale model;
- materialization failed;
- no money;
- mixed currency;
- destination disconnected;
- export queued/in progress/completed/failed;
- activation preview;
- activation in progress/partial/success/failure;
- stale cursor/batch refresh.

No generic-error-only handling.

---

# 59. UI filters/sort

Filters execute server-side.

At minimum:

- High/Medium/Low;
- probability range;
- monetary/non-monetary;
- currency;
- expected revenue when valid;
- selected canonical traits;
- recent activity where supported.

Sort:

- Highest Expected Revenue when comparable;
- Highest Probability;
- Most Recent Activity when supported.

If mixed currency:

- disable expected-revenue global sort or require currency filter;
- explain why.

---

# 60. Bulk selection

Support:

- individual rows;
- select current page;
- all matching current filters if backend selection snapshot supports it.

Selection must bind to exact opportunity batch.

If batch changes, require refresh/reselection.

Do not activate a newer batch silently.

---

# 61. Opportunity detail UI

Display:

- customer summary;
- probability/band;
- Radar target;
- horizon;
- signals;
- expected value/revenue/value quality;
- recent context;
- scoredAt/materializedAt;
- model/version secondary provenance;
- eligibility/freshness;
- export/activation actions.

Link to Customer detail if existing shell supports it.

Unknown signal code must render safely.

---

# 62. Stale cursor UI

If list returns `stale_cursor` because a new Opportunity batch became current:

- refresh first page;
- show small `Opportunities were refreshed` notice;
- preserve safe filters/sort where possible.

Do not show broken generic error.

---

# 63. Activation UX

Flow:

1. select rows/current filter;
2. choose destination;
3. server preview;
4. show requested/deliverable/excluded counts;
5. confirmation;
6. submit;
7. result with success/partial/failure state.

Use wording that user triggered the send.

No autonomous-AI wording.

---

# 64. Browser e2e — happy path

Required browser e2e:

1. active Radar/model/current scores;
2. open Revenue Opportunities;
3. select Radar;
4. summary loads;
5. deterministic ranking;
6. open detail;
7. probability/horizon/signals correct;
8. expected revenue exact;
9. filter High;
10. paginate;
11. export;
12. activation preview;
13. activation via deterministic connector;
14. success/provenance displayed.

Prefer real API/Postgres harness.

Do not fully mock core Opportunity contract in browser only.

---

# 65. Browser e2e — no-money

Required:

- active scores;
- insufficient monetary history;
- list still works;
- probability/horizon/signals visible;
- Expected Revenue unavailable;
- no false failure.

---

# 66. Browser/integration — mixed currency

Prove:

- BRL + USD;
- no fake aggregate total;
- global expected-revenue sort guarded;
- currency filter enables comparable sorting.

This can be browser e2e or strong UI integration + real backend runtime.

---

# 67. Browser/integration — model refresh

Prove:

1. A current;
2. B promoted;
3. no B scores;
4. UI/API does not label A as B;
5. shows refreshing/waiting;
6. B scoring/materialization completes;
7. atomic switch to B.

If full browser fixture is disproportionate, real API/Postgres runtime + focused UI integration is acceptable.

---

# 68. Browser/integration — destination disconnected

Prove:

- list available;
- CSV export available;
- activation unavailable;
- correct destination error;
- no model/data error.

---

# 69. Runtime tenant isolation

Two workspaces with overlapping-looking IDs.

Workspace A cannot:

- summary B;
- list B;
- detail B;
- use B cursor;
- export B;
- activate B;
- use B destination;
- read B historical batch;
- infer B model/customer through IDs.

Use repo-consistent forbidden/not-found behavior.

---

# 70. API error contract

Machine-readable errors/reasons for at least:

- no_active_model;
- no_current_scores;
- opportunities_refreshing;
- stale_cursor;
- stale_selection;
- invalid_sort;
- invalid_filter;
- mixed_currency_sort_requires_currency;
- destination_unavailable;
- destination_capability_mismatch;
- export_too_large if bounded;
- cross-workspace not found/forbidden.

No raw SQL/provider error.

---

# 71. Migration runtime

Disposable PostgreSQL 16.

Prove:

- zero → latest including 0020 and any new migration;
- opportunity tables exist;
- FKs/indexes;
- current-batch uniqueness;
- row provenance constraints;
- second migration execution no-op/current;
- existing Radar/model/score/customer data remains valid.

Use a compatibility fixture with existing Order 90/95 rows.

No retraining required after migration.

---

# 72. Performance/index proof

Use `EXPLAIN`/plan or repository-equivalent for key list path.

Confirm useful indexes for:

- current batch resolution;
- probability sort;
- expected revenue/currency sort;
- cursor tiebreaker;
- customer detail;
- provenance.

Avoid over-indexing arbitrary traits.

Postgres remains the MVP store unless real evidence proves otherwise.

No ClickHouse migration by default.

---

# 73. Memory/boundedness

Normal list:

- DB cursor pagination;
- no full table load.

Export:

- streaming/chunk/async;
- no full huge CSV array.

Materialization:

- chunked insert/update;
- no per-row DB/provider call.

Add test/instrumentation for obvious N+1.

---

# 74. Documentation/runbook

Add concise developer/operator documentation for:

- Opportunity semantics;
- Expected Revenue caveat;
- policy/value estimator defaults;
- backfill;
- refresh;
- no current batch;
- materialization failure;
- stale model;
- export failure;
- disconnected destination;
- activation failure;
- rollout order.

Do not rewrite full PRD.

---

# 75. Deployment/backfill order

Document safe rollout:

1. DB migration;
2. API;
3. web;
4. scheduler/reconciliation enabled;
5. controlled existing-score backfill;
6. verify first batches;
7. enable/use export/activation.

New schema must remain additive enough for application rollback without corrupting Order 90/95 data.

---

# 76. Focused test command

Expand:

```bash
pnpm --filter @truvo/api test:opportunities
```

or add root:

```bash
pnpm test:opportunities
```

so it covers acceptance-critical backend/runtime behavior, not only score-band unit tests.

Required focused groups:

- economics;
- materialization;
- atomic/concurrent current switch;
- cursor;
- filters/sort;
- identity/eligibility;
- backfill/reconciliation;
- export;
- activation;
- tenant;
- scheduler;
- scale.

Every Order 100 test must have:

```text
failed = 0
skipped = 0
```

---

# 77. Preserve regressions

Final validation must re-run:

- Order 90 propensity;
- Order 95 model registry;
- Order 100 Opportunities.

No Order 100 implementation may break:

- scoring;
- model promotion/rollback;
- last healthy fallback;
- artifact integrity;
- Radar UI.

---

# 78. Final exact-tree gates

After the **last source/config/test change**, run:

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

Also run separately:

- web Opportunity tests;
- browser Opportunity e2e;
- real Postgres 16 Opportunity runtime;
- Redis scheduler runtime where required.

A real production `pnpm build` exit code 0 is mandatory.

Do not use pre-final runs as final evidence.

---

# 79. Test count reporting

Final handoff must report exact:

```text
Opportunity unit/domain: pass/fail/skip
Opportunity runtime/Postgres: pass/fail/skip
Opportunity export: pass/fail/skip
Opportunity activation: pass/fail/skip
Opportunity web: pass/fail/skip
Opportunity browser e2e: pass/fail/skip
Propensity regression: pass/fail/skip
Model Registry regression: pass/fail/skip
Full monorepo: pass/fail/skip
```

Every Order 100 relevant skip = 0.

Existing unrelated baseline skips may remain only if exact names/counts are reported and unchanged.

---

# 80. Commit discipline

Before final commit:

```bash
git diff --check
git diff
git status
```

Check for:

- Playwright artifacts;
- generated CSVs;
- secrets;
- `.env` real values;
- debug logs;
- `.skip`;
- `.only`;
- unrelated Order 110 work.

Commit all relevant work.

Final:

```bash
git rev-parse HEAD
git status
```

No relevant uncommitted changes in a `DONE` handoff.

---

# 81. Definition of Done

Return `DONE` only when all mandatory items below are true:

- base materialization remains intact;
- referential integrity is strengthened appropriately;
- current batch atomicity is runtime-proven;
- concurrent materialization is safe;
- Expected Outcome Value exists when trustworthy;
- robust estimator semantics are documented/tested;
- Expected Revenue math is exact;
- no-money state works;
- mixed currencies are never falsely aggregated/compared;
- stable compound cursor works;
- filters/sorts are allowlisted;
- stale cursor works;
- active-model/no-score refresh semantics work;
- current eligibility reconciliation works;
- identity merge semantics work;
- privacy/suppression works;
- existing-score backfill works without retraining;
- scheduler/reconciliation is idempotent/leader-safe;
- 10k scale/index/bounded-memory proof exists;
- summary/list/detail APIs are truthful/versioned;
- export works and is CSV-safe/private/bounded;
- activation preview works;
- Connector Framework activation works;
- activation retry/idempotency/partial failure works;
- correlation provenance exists;
- no Order 110 ledger was introduced;
- main Revenue Opportunities UI works;
- detail UI works;
- economic/stale/destination states work;
- happy-path browser e2e passes;
- no-money browser e2e passes;
- mixed-currency/model-refresh semantics are UI-proven;
- tenant isolation passes;
- migrations clean/no-op pass;
- propensity/model-registry regressions remain green;
- final frozen install/lint/typecheck/test/build pass;
- all Order 100 relevant tests have zero skip;
- work is committed.

If any mandatory area remains unproven, return `PARTIAL` and name only the exact remaining blockers.

Do not start Order 110.

---

# 82. Handoff requirements

Use `/docs/exec/HANDOFF_TEMPLATE.md`.

Additionally include:

## Starting state
- full resolved `cdffdcb...` SHA;
- files/schema inherited from previous partial.

## Economics
- estimator formula/version;
- lookback/minimum counts;
- outlier treatment;
- zero/negative/refund behavior;
- exact customer/cohort fixtures;
- currency semantics;
- coverage ratio.

## Current-batch/runtime
- atomic switch proof;
- concurrent materialization proof;
- current-batch DB constraint;
- same-model new-score refresh;
- active-model waiting-for-score behavior.

## Cursor/query
- exact cursor payload semantics;
- tamper/stale behavior;
- filters/sorts;
- 10k/query-plan evidence.

## Identity/privacy
- merge scenario;
- suppression scenario;
- retention/copied PII behavior.

## Backfill/scheduler
- pre-existing Order 90/95 fixture;
- discovery/backfill counts;
- idempotency;
- leader-lock proof;
- refresh cadence/chunk size.

## Export
- selected/all-filter behavior;
- sync/async threshold;
- exact row counts;
- CSV injection/Unicode/quote proof;
- retention/private storage if used.

## Activation
- preview counts;
- destination identifier readiness;
- idempotency;
- retry;
- partial failure;
- remote ID/correlation provenance;
- proof no `decision_id`/Order 110 tables.

## UI/e2e
- routes/components;
- summary/list/detail;
- no-money/mixed-currency/stale/destination states;
- exact browser tests/counts.

## Final validation
- migrations;
- propensity;
- registry;
- opportunities;
- lint/typecheck/test/build;
- exact pass/fail/skip;
- full commit after.

End exactly with:

`TRUVO_CODEX_HANDOFF_END`
