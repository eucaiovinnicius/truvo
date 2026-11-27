# ORDER 090 — PROPENSITY MODELING V1

**Execution Order:** 90  
**Goal:** produce calibrated, point-in-time-safe customer propensity scores for an active Radar using a batch-first ML pipeline.  
**Phase:** MVP  
**Priority:** P0

## Starting point

Order 80 is complete at:

`1f9073f0eddedaacbb8a69285ffbb7b3982a2011`

Reuse the exact Radar contract already built:

- immutable Radar definition versions
- audience AST
- target outcome + prediction window
- readiness policy
- durable training request
- internal training-result boundary
- stale-definition protections
- workspace isolation

Named `ORDER_*.md` files are authoritative. Ignore stale `ACTIVE_WORK_ITEM.md`.

Do not start Order 95 or Order 100.

---

## 1. Architecture boundary

Implement a separate **batch ML worker**. Do not train or score inside request-serving NestJS.

Reuse existing async/durable orchestration patterns where possible.

The worker may be Python-based as specified by SPEC-10. If the repo has no Python standard yet, create the smallest isolated, reproducible worker package with pinned dependencies and repository-level commands for install/test/lint/typecheck where applicable.

No online per-request inference in MVP.

Do not build:

- uplift/causal modeling
- NBA
- Revenue Opportunities
- contextual bandits
- real-time inference
- broad AutoML/algorithm search

Propensity answers:

**“What is likely to happen?”**

It does not claim:

**“What caused it?”** or **“What action will incrementally change it?”**

---

## 2. Training request consumption

Consume the Order 80 durable training request for the exact:

`workspace + Radar + Radar definition version + training request`

Before doing expensive work, revalidate:

- Radar exists and belongs to workspace
- definition version exists
- request belongs to that definition
- request is still applicable/current
- target outcome is still valid
- current readiness still permits training or the worker can produce an explicit insufficient-data result

A stale request must not train or activate the current Radar.

Use the existing Order 80 internal result boundary to report success/failure. Extend it minimally only if an explicit `insufficient_data` training result is required by the accepted product contract.

Do not bypass the Radar lifecycle.

---

## 3. Point-in-time labeled dataset

Build a provider-neutral training dataset from canonical Truvo context.

For each historical cutoff `t`:

- audience membership is evaluated as of the cutoff semantics supported by canonical data
- features use only observations available at or before `t`
- label = `1` if target outcome occurs in `(t, t + prediction_window]`
- otherwise label = `0`

The target window is open on the cutoff and closed at the horizon as specified above.

### Leakage guard

Implement deterministic feature lineage/cutoff checks.

Reject features that use:

- target events after cutoff
- post-cutoff traits/state
- future order/payment/subscription facts
- future engagement facts
- label-derived aggregates
- any feature whose observation timestamp is after the snapshot cutoff

Add a synthetic leakage fixture that deliberately attempts to use a future target signal and must fail.

Do not silently drop a leaking feature without recording the rejection.

---

## 4. Feature snapshot contract

Create a versioned feature schema/snapshot contract reusable by training and scoring.

Each training/scoring row must be reproducible from:

- workspace
- customer
- Radar definition version
- cutoff/scored-at time
- feature schema/version

Provider IDs and raw PII must never be model features.

Do not use:

- email
- phone
- name
- raw address
- access/provider identifiers

as predictive inputs.

### MVP feature families

Use canonical provider-neutral context where available:

- recency/frequency/value aggregates
- target/non-target event counts and recency
- purchase/product/category history
- engagement recency/frequency
- billing/subscription state
- CRM stage/relationship traits
- acquisition/attribution context

Missing optional feature families must be handled explicitly and deterministically, not by failing the whole model when they are irrelevant/unavailable.

Keep the schema bounded. Do not ingest arbitrary JSON blobs as features.

---

## 5. Historical snapshot strategy

Avoid materializing a huge general-purpose feature store.

Implement the minimum batch snapshot builder required for the current Radar.

Snapshots must be:

- deterministic
- workspace scoped
- ordered by time
- reproducible
- bounded in memory
- safe for retry

If the dataset is too large for one in-memory frame, process in chunks or use an existing analytical store/path rather than loading unbounded canonical history.

Document the chosen cutoff cadence and why it is sufficient for MVP.

Do not create one positive row per raw target event if the modeling unit is customer-at-cutoff.

---

## 6. Minimum-data guardrail

Use the same centralized configurable policy introduced for Radar readiness.

Launch defaults remain:

- at least 1,000 eligible labeled examples
- at least 100 positives
- at least 100 negatives

The worker must re-check the realized training dataset because readiness and dataset construction may occur at different moments.

If thresholds are not met:

- do not train a misleading model
- return a machine-readable insufficient-data outcome
- preserve the prior healthy model if one exists
- do not fabricate scores

Tests may override thresholds with small deterministic values.

---

## 7. Temporal split

Validation must be temporal, never random-only.

At minimum create ordered:

- train
- validation/calibration
- final test

with the final test strictly later than train/validation.

Record exact cutoff ranges and counts for each split.

No customer/event from the future may influence an earlier split’s feature construction.

If repeated customer snapshots occur across periods, ensure feature timestamps still preserve point-in-time safety.

---

## 8. Estimator interface

Implement one common estimator abstraction.

v1 requires:

1. one simple calibrated baseline
2. one nonlinear tabular candidate

Use stable open-source libraries supported by the worker environment.

SPEC-10 does **not** formally lock the exact algorithms. Do not create a broad model search.

Document the exact baseline/candidate chosen and why.

If introducing the nonlinear library would create an unsafe/unreproducible dependency, return `PARTIAL` rather than adding a large algorithm zoo.

---

## 9. Calibration

Probabilities shown by Truvo must be calibrated.

Calibration must be fitted without using the final test period.

Record:

- calibration method
- calibration fit period
- Brier score
- calibration summary/curve buckets
- positive prevalence

The final probability must be bounded `[0, 1]`.

Do not label an uncalibrated raw score as probability.

---

## 10. Model evaluation and promotion

Evaluate baseline and nonlinear candidate on the same temporal test contract.

Record at least:

- ROC-AUC
- PR-AUC
- Brier score
- prevalence
- precision/recall summaries at documented operating thresholds
- calibration summary

The nonlinear model is not automatically preferred.

Promote/select the candidate only when it is healthy and beats the accepted baseline criteria without materially degrading calibration.

If neither model is healthy, training fails safely and no new model becomes current.

Do not claim causal lift.

---

## 11. Minimal model-version persistence

Implement only the model metadata required for Order 90 reproducibility.

A model version must be tied to:

- workspace
- Radar
- Radar definition version
- training request/run
- target/prediction window
- training/validation/test cutoff ranges
- feature schema/version
- estimator/model type
- artifact URI/reference
- data counts
- metrics
- calibration metadata
- status
- created/promoted timestamp as required

This is the **minimal foundation** required by SPEC-10.

Order 95 owns the fuller MLOps lifecycle, promotion/rollback ergonomics and monitoring hooks. Do not implement Order 95 wholesale.

One model version belongs to exactly one Radar definition version.

---

## 12. Artifact storage

Persist trained model artifacts in an approved durable platform storage location.

Inspect existing repository/platform storage first.

Requirements:

- stable artifact URI/reference
- workspace/Radar/model namespace
- no credentials embedded in URI
- deterministic serialization format/version
- artifact checksum/hash
- load verification after write

Do not treat a local ephemeral Railway/container filesystem path as production-durable evidence.

If no approved durable artifact store exists, implement the provider-neutral artifact-store boundary and test adapter, but report the work item `PARTIAL` rather than claiming production model persistence.

---

## 13. Batch scoring

After successful model selection/promotion, score the **currently eligible audience** for the same Radar definition.

No online inference endpoint.

Persist one score record with at least:

- workspace
- customer ID
- Radar ID
- Radar definition version
- model version
- probability
- scored_at
- feature snapshot/schema version
- non-causal reason/signal codes

Batch scoring must be idempotent for:

`workspace + Radar + model version + scoring cutoff`

Retry must not duplicate the same logical score batch.

Stale model N must never write current scores for definition N+1.

---

## 14. Reason codes

Return a small number of deterministic major contributing signals for each score.

Reason codes must be derived from the selected model/feature snapshot using a stable explanation method supported by the estimator.

Examples of product wording:

- `recent_purchase_activity`
- `high_purchase_frequency`
- `recent_email_engagement`
- `long_time_since_purchase`

These are **signals**, not causal explanations.

Never say:

- “this caused the purchase”
- “sending email will increase conversion”

Store safe codes/feature references, not raw PII.

---

## 15. Retraining and scheduled scoring

Support:

- manual/queued retraining through the existing Radar train boundary
- a conservative scheduled retraining/scoring cadence

Reuse the existing scheduler/leader-lock architecture. Do not create a second scheduler.

Do not retrain because a single event arrived.

Repeated scheduled execution must be idempotent and workspace scoped.

If retraining fails, preserve the last healthy model/scores according to current Radar semantics rather than deleting them.

Full rollback/registry operations belong to Order 95.

---

## 16. APIs / product boundary

Order 90 should expose only the backend data required for the existing Radar UI and future Order 100.

At minimum the Radar detail contract should be able to report:

- current model version/reference
- training state
- last successful training time
- selected model type
- core validation metrics
- calibration status
- latest scoring time
- scored customer count

Do not add a raw ML-admin surface to customer UI.

Do not expose model artifacts publicly.

---

## 17. Tenant and privacy isolation

Directly prove:

- workspace A cannot train on B data
- A cannot load B model artifact
- A cannot score B customers
- A cannot read B model metadata/scores
- same customer/provider-like IDs across workspaces remain isolated

Model inputs/artifacts/logs must not contain unnecessary PII or secrets.

Logs may contain stable internal workspace/Radar/model IDs.

---

## 18. Runtime acceptance

Use deterministic synthetic/populated fixtures.

Prove at least:

- point-in-time dataset construction
- correct label window boundary
- synthetic future-feature leakage rejection
- exact positive/negative counts
- insufficient-data branch
- temporal split ordering
- baseline training
- nonlinear candidate training
- calibration
- model comparison/selection
- model version tied to exact Radar definition
- artifact save + reload + checksum
- deterministic batch scoring
- probability range `[0,1]`
- score provenance
- reason codes marked as signals
- repeated score batch idempotency
- stale-definition/model protection
- failed retraining preserves last healthy model
- tenant isolation

No Order 90 relevant runtime test may be skipped.

---

## 19. Migrations

If new Postgres model/score metadata tables are required, use additive versioned migrations.

No ClickHouse migration unless the actual high-volume scoring design clearly requires it and is justified by existing architecture.

Prove:

- clean Postgres 16 bootstrap
- latest migration applied
- expected FKs/unique indexes
- second migration run safe/no-op
- no destructive change to Radar/Customer Context/Quality tables

Run:

```bash
pnpm migration:validate
```

---

## 20. Final validation

After the last implementation/test change run:

```bash
pnpm install --frozen-lockfile
pnpm migration:validate
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Also run/report worker-specific gates, including:

- dependency lock/install
- lint/static checks
- unit tests
- point-in-time/leakage tests
- training/calibration tests
- scoring/runtime tests

Expose a repository-level focused command for Propensity Modeling v1, e.g. an existing convention or a new clear `test:propensity` wrapper.

Report exact pass/fail/skip counts.

Every Order 90 relevant test must have **0 skip**.

---

## Definition of Done

Return `DONE` only when:

- an active/current Radar definition can produce a point-in-time-safe labeled dataset
- no future data leaks into features
- minimum-data guardrail is enforced
- temporal train/validation/test split is reproducible
- simple baseline + nonlinear candidate train through one estimator interface
- selected probabilities are calibrated
- required metrics are recorded
- unhealthy candidate cannot displace a healthy baseline
- model version is reproducibly tied to Radar definition + feature schema + cutoffs + artifact
- artifact is durably stored and reloadable
- current eligible audience is batch scored
- scores are versioned/idempotent/provenance-complete
- reason codes are non-causal signals
- stale model cannot score a newer Radar definition
- failed retraining preserves last healthy model
- tenant/privacy isolation passes
- migration/final repo gates pass
- all relevant tests have 0 skip
- implementation is committed

Do not start Order 95 or Order 100.

## Handoff

Use `/docs/exec/HANDOFF_TEMPLATE.md`.

Include:

- worker architecture/runtime
- exact estimator baseline + nonlinear candidate chosen
- dataset snapshot/cutoff strategy
- leakage guard
- feature schema/families
- minimum-data policy
- temporal split
- calibration method
- exact model metrics
- promotion/selection rule
- model metadata/artifact persistence
- batch scoring + idempotency
- reason-code method
- retraining/fallback behavior
- tenant/privacy proof
- migration evidence
- exact worker/focused/full test counts/skips
- final commit hash
- residual limitations

End with:

`TRUVO_CODEX_HANDOFF_END`
