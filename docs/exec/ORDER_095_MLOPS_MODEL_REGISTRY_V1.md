# ORDER 095 — MLOPS & MODEL REGISTRY V1

**Execution Order:** 95  
**Goal:** turn the Order 90 model/scoring foundation into an explicit, auditable and recoverable model lifecycle.  
**Expected result if all gates pass:** `DONE`

## Starting point

Start from:

`22fa428ed39456bfa0db5c2667195631eafdfb38`

Order 90 is complete. Reuse and **do not rebuild**:

- Python propensity worker
- calibrated Logistic Regression baseline
- calibrated Histogram Gradient Boosting candidate
- point-in-time dataset / leakage guards
- private Supabase `ArtifactStore`
- model artifact checksum/readback
- model-version metadata foundation
- training request claim/lease/recovery
- score batches and score provenance
- current-audience scoring
- stale-definition protection
- failed-retraining healthy-model fallback
- leader-locked retraining/scoring scheduler
- Radar detail safe ML summary

Order 95 is **Partial / Adapt**, not a greenfield registry.

Named `ORDER_*.md` files are authoritative. Ignore stale `ACTIVE_WORK_ITEM.md`.

Do not start Order 100.

---

## 1. Registry boundary

Create/finish a dedicated model-registry/lifecycle service boundary.

The registry owns:

- model version lifecycle
- immutable completed training-run provenance
- validation state
- explicit promotion
- explicit rollback
- retirement
- active-version uniqueness
- model health/operational visibility
- monitoring hooks

Radar owns the business prediction definition. The Python worker owns training/scoring execution.

Do not move model fitting into NestJS. Do not let UI directly mutate model lifecycle fields.

---

## 2. Model lifecycle

Support lifecycle equivalent to:

`training → validated → active → retired`

Side state:

`failed`

Rules:

- training model cannot become active without successful validation/artifact integrity
- failed model cannot become active
- retired model cannot silently reactivate except through explicit supported rollback/promotion
- transitions are server-side and deterministic
- completed model metadata is not arbitrarily editable

Adapt the existing Order 90 status representation rather than creating duplicate concepts.

---

## 3. Training-run immutability

A completed training run must preserve immutable provenance for:

- workspace
- Radar
- Radar definition version
- training request/run ID
- dataset cutoff/ranges
- target + prediction window
- feature schema/version
- estimator/model type
- code version/commit when available
- worker/config version
- minimum-data policy used
- train/calibration/test counts
- metrics/calibration metadata
- artifact key/checksum
- terminal result
- timestamps

Operational annotations may be separate if needed.

---

## 4. Model role and active uniqueness

Formalize a provider-neutral `model_role`.

For MVP the only required role is:

`propensity`

Enforce:

**at most one active model version per workspace + Radar + model role**

Prefer a database-backed invariant.

Historical validated/retired/failed versions remain queryable.

Do not delete the old active model when promoting a new one.

---

## 5. Explicit promotion

Promotion must be an explicit registry operation.

Preconditions:

- model belongs to workspace/Radar
- Radar definition compatibility is valid
- model status is promotable
- artifact exists and checksum is valid
- validation/calibration metadata exists
- model is healthy
- no stale-definition mismatch

Promotion must atomically:

1. mark selected version active;
2. retire/demote prior active version for the same role as required;
3. preserve historical provenance;
4. emit audit/observability evidence.

Do not promote merely because training completed.

Order 90's automatic candidate selection may remain candidate selection, but **registry activation is explicit and auditable**.

---

## 6. Rollback

Support rollback to a prior healthy compatible model without retraining.

Verify:

- same workspace/Radar/model role
- artifact exists and checksum verifies
- model is compatible with current Radar definition
- model is not failed/corrupt
- required feature schema is still supported

Rollback atomically restores the chosen historical model as active and preserves the replaced version in history.

Do not rollback across incompatible Radar definition versions.

---

## 7. Failed retraining and insufficient data

Preserve Order 90 fallback:

- failed retraining never removes healthy active model
- insufficient data is operational/product state, not hidden exception
- current healthy scores remain available according to freshness policy
- failed candidate remains inspectable

Registry/detail APIs must distinguish:

- active model healthy
- latest retraining failed
- latest retraining insufficient_data
- no active model
- active model stale
- artifact unavailable/corrupt

Do not present failure as successful freshness.

---

## 8. Scoring provenance verification

Every persisted propensity score must remain traceable to:

- workspace
- customer
- Radar
- Radar definition version
- model version
- scoring cutoff
- feature schema/snapshot version
- scored_at

Verify:

- score references existing model version
- score/model workspace and Radar match
- current score views cannot accidentally mix model versions
- historical scores remain queryable by model
- rollback/new promotion never rewrites old score provenance

Do not duplicate Order 90 scoring pipeline.

---

## 9. Registry APIs

Add safe internal/product APIs or service methods for:

- list model versions for a Radar
- get model version detail
- get active model
- promote version
- rollback to compatible version
- retire version when supported
- get latest training-run state

Workspace authorization is mandatory.

Never expose model binary, service-role credentials, signed artifact URLs, raw feature rows or PII.

Do not build a broad ML-admin console.

---

## 10. Audit trail

Promotion, rollback and retirement are auditable model decisions.

Reuse existing audit/event patterns.

Record at least:

- actor/service identity
- workspace
- Radar
- model role
- from version
- to version
- operation
- safe reason/trigger
- timestamp/correlation ID

Worker training completion is not equivalent to promotion.

---

## 11. Monitoring hooks

Implement SPEC-22 monitoring hooks without building a full monitoring product.

### Score distribution

Per Radar/model/scoring batch expose/persist:

- count
- mean
- dispersion
- quantiles/buckets
- min/max
- invalid probability count

### Outcome feedback

Make it possible to aggregate canonical target outcomes against historical score/model cohorts.

Preserve/query:

- model version
- score cohort/cutoff
- observed target outcome count/rate
- observation-window completeness when known

Do not implement causal/uplift evaluation.

### Schema/input anomalies

Surface:

- missing expected feature
- unexpected feature schema version
- extreme missingness
- invalid/non-finite numeric values
- artifact/schema incompatibility

### Drift hook

Provide bounded distribution-comparison data sufficient for later drift detection.

Do not add aggressive automated retraining based on drift in this Order.

---

## 12. Health and stale semantics

Define explicit health equivalent to:

- healthy
- stale
- failed
- insufficient_data
- artifact_unavailable
- schema_incompatible

Do not conflate lifecycle status (`active`, `retired`) with health.

A model may be `active + stale` while still serving as fallback.

Use explicit timestamps/config for stale logic, not UI heuristics.

---

## 13. Scheduler integration

Reuse the existing leader-locked scheduler.

Order 95 may add registry checks/monitoring collection around Order 90 cadence, but must not create another scheduler.

Prove:

- competing replicas produce one effective maintenance action
- monitoring failure does not disable active model
- registry cleanup never deletes active/historical provenance

Do not auto-promote based only on monitoring.

---

## 14. Artifact integrity during lifecycle operations

Promotion and rollback must verify artifact key/checksum through existing `ArtifactStore`.

Required:

- missing artifact → reject
- checksum mismatch → reject + health signal
- correct artifact → lifecycle operation may continue

Do not copy artifacts merely to promote/rollback.

Do not persist signed URLs.

---

## 15. Tenant isolation

With two workspaces prove A cannot:

- list B model versions
- read B metadata
- promote B model
- rollback B model
- retire B model
- read B monitoring summaries
- access B artifact namespace through registry operations

Use overlapping identifiers where practical.

---

## 16. Runtime acceptance matrix

Directly prove:

- terminal training-run provenance becomes immutable
- validated model can be explicitly promoted
- one active model per Radar/role invariant
- promoting B demotes/retires prior active A correctly
- rollback B → healthy A succeeds
- incompatible-definition rollback fails
- failed model cannot promote
- corrupt/missing artifact cannot promote/rollback
- failed retraining preserves active model
- insufficient_data preserves active model
- historical score provenance remains tied to original model
- current score query does not mix versions
- score distribution summary is correct
- outcome feedback aggregation is model-version traceable
- schema/input anomaly is surfaced
- stale health is distinct from lifecycle
- tenant isolation
- competing scheduler replicas produce one effective registry/monitoring action

Every Order 95 relevant test must have 0 skip.

---

## 17. Migrations

Use additive migrations only if current Order 90 schema lacks lifecycle/audit/monitoring fields or constraints.

Prefer adapting existing model-version, training-request/run and score-batch structures.

Do not create a second parallel model registry.

Prove on disposable Postgres 16:

- clean zero → latest
- active-version uniqueness
- expected FKs/indexes
- second run no-op
- no destructive change to Order 90 artifacts/scores/Radar data

Run:

```bash
pnpm migration:validate
```

---

## 18. Compatibility guardrails

Preserve:

- Order 90 worker
- estimator selection
- point-in-time dataset
- Supabase ArtifactStore
- artifact namespace/checksum
- claim/lease
- score batches
- scoring cadence
- stale-definition safety
- last-healthy fallback

Do not implement:

- Revenue Opportunities
- NBA
- uplift/incrementality
- campaign activation
- broad experimentation platform
- generic AutoML search

---

## 19. Final validation

After the last change run:

```bash
pnpm install --frozen-lockfile
pnpm migration:validate
pnpm test:propensity
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Add/run a focused registry command such as:

```bash
pnpm test:model-registry
```

or repository-equivalent.

Report separately:

- registry lifecycle tests
- promotion/rollback runtime tests
- provenance tests
- monitoring-hook tests
- tenant/scheduler tests
- propensity regression tests
- full repository totals

Every Order 95 relevant test must have **0 skip**.

---

## Definition of Done

Return `DONE` only when:

- completed training-run provenance is immutable
- model lifecycle is explicit
- one active model per Radar/model role is durable
- promotion is explicit, atomic and auditable
- rollback to compatible healthy version works without retraining
- failed/corrupt/incompatible models cannot promote
- failed retraining/insufficient data preserve healthy active model
- score provenance is fully traceable and historical
- monitoring hooks exist for score distribution, outcome feedback and schema/input anomalies
- stale/health semantics are explicit
- artifact integrity is checked on lifecycle operations
- tenant isolation passes
- leader-lock registry/monitoring behavior passes
- migrations clean/no-op pass
- Order 90 propensity regression remains green
- final focused/full gates pass
- all Order 95 relevant tests have 0 skip
- implementation is committed

Do not start Order 100.

## Handoff

Use `/docs/exec/HANDOFF_TEMPLATE.md`.

Include:

- final registry entities/schema
- model lifecycle transition table
- training-run immutability proof
- active-model uniqueness proof
- promotion contract
- rollback contract
- artifact-integrity checks
- failed/insufficient fallback behavior
- score provenance
- monitoring hooks and exact summaries
- stale/health semantics
- audit evidence
- scheduler/tenant proof
- migration evidence
- exact focused/propensity/full test counts/skips
- final commit hash
- residual limitations

End with:

`TRUVO_CODEX_HANDOFF_END`
