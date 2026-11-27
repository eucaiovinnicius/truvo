# ORDER 090 — PROPENSITY RUNTIME + ARTIFACT + SCORING CLOSURE

**Execution Order:** 90  
**Goal:** convert the current Propensity Modeling foundation into a complete production-capable batch pipeline.  
**Expected result if all gates pass:** `DONE`

## Current state

Start from:

`b983935146e94b7b4204ef047d868dc47d25d121`

Already implemented and **not to be rebuilt**:

- isolated Python worker foundation in `apps/propensity-worker`
- pinned Python dependencies
- deterministic point-in-time snapshot primitives
- `(t, t + prediction_window]` label semantics
- synthetic future-feature leakage rejection
- temporal split primitives
- calibrated Logistic Regression baseline
- calibrated Histogram Gradient Boosting nonlinear candidate
- bounded provider-neutral non-PII feature schema
- deterministic non-causal reason-code primitives
- migration `0017_supreme_doctor_octopus.sql`
- model-version metadata foundation
- idempotent propensity-score persistence foundation
- repository focused command `pnpm test:propensity`

Current focused proof is only foundation-level (`2/0/0`). Do not treat it as complete runtime acceptance.

Named `ORDER_*.md` files are authoritative. Ignore stale `ACTIVE_WORK_ITEM.md`.

Do not start Order 95 or Order 100.

---

## 1. Locked architecture decisions for this closure

### Worker runtime

Use a **separate Python batch worker**, deployable independently on Railway.

NestJS remains responsible for authenticated/workspace API boundaries, Radar orchestration, durable training request creation and result/read APIs. NestJS must not perform model fitting or batch scoring in the request path.

### Training job source of truth

The existing durable Postgres Radar training request is the authoritative job record.

The async queue is **dispatch/wakeup only**. A queue message must never be sufficient by itself to authorize training.

### Worker claiming

The worker must atomically claim work in Postgres with durable lease semantics.

At minimum support:

- worker/claim identity
- claimed/running timestamp
- lease expiration
- attempt/retry information where needed
- terminal result state

Duplicate queue messages must converge on the same logical request.

If the worker dies, an expired lease must be recoverable without creating a second logical training request.

Use the existing scheduler + leader-lock architecture for re-enqueue/recovery and conservative retrain/scoring cadence. Do not create a second scheduler.

### Artifact storage

Approved MVP production backend:

**Supabase Storage — private bucket**

Implement it behind a provider-neutral `ArtifactStore` interface.

Requirements:

- private bucket
- server-only credentials
- no public artifact URL
- no signed URL persisted as model identity
- stable object key/namespace
- checksum/hash
- write verification
- readback/load verification

Suggested namespace:

`workspaces/{workspaceId}/radars/{radarId}/definitions/{definitionVersion}/models/{modelVersionId}/model.<format>`

Do not introduce R2/S3 as a second production provider in this Order. A local filesystem adapter may exist for focused tests only.

---

## 2. Preserve the current estimator choice

Keep:

- calibrated Logistic Regression baseline
- calibrated Histogram Gradient Boosting nonlinear candidate

This satisfies SPEC-10. Do not replace it with broad AutoML or an algorithm zoo. Change the estimator choice only if real temporal validation/runtime evidence proves the current candidate cannot satisfy the accepted contract.

---

## 3. Production worker entrypoint

Add a real worker process entrypoint suitable for independent deployment.

The worker must:

1. receive/consume a training dispatch;
2. resolve the durable training request;
3. claim it transactionally;
4. verify workspace/Radar/definition/request applicability;
5. build the point-in-time dataset;
6. enforce realized minimum-data policy;
7. train/evaluate/calibrate/select;
8. persist artifact;
9. verify artifact reload/checksum;
10. persist model metadata;
11. batch-score the current eligible audience;
12. report result through the accepted Radar internal result boundary;
13. release/finalize claim safely.

A stale request must stop before expensive work where practical.

Do not fabricate successful model metadata if artifact write/reload fails.

---

## 4. Queue dispatch contract

Inspect and reuse the existing repository async-queue abstraction.

Do not invent a provider-specific one-off queue inside the ML worker if a shared contract exists.

Dispatch payload must be minimal:

- workspace ID
- Radar ID
- Radar definition version
- training request ID
- correlation ID

No customer PII belongs in the queue message.

Queue delivery must be at-least-once safe.

Runtime proof must include duplicate delivery.

---

## 5. Durable claim / lease

If `radar_training_requests` lacks sufficient claim/lease fields, add the smallest additive migration.

### Initial claim

Exactly one worker may own the active lease.

### Duplicate delivery

Another worker receiving the same request while the lease is valid must not retrain, duplicate artifacts or duplicate scoring. Return/ack deterministically.

### Lease expiry

If worker A dies and lease expires:

- worker B may claim
- attempt history remains explainable
- no second logical training request row is created

### Terminal state

Completed/failed/insufficient-data requests are not claimable as new work unless the existing Radar retry contract explicitly reuses/resets the same request.

Use DB/transaction time semantics where possible.

---

## 6. Realized minimum-data policy

The worker must re-check the realized historical training dataset.

Use the same centralized policy semantics as Radar readiness.

Launch defaults:

- 1,000 eligible labeled examples
- 100 positives
- 100 negatives

Tests may override thresholds.

If the realized dataset is insufficient:

- do not fit a model
- do not write an artifact
- do not generate scores
- report machine-readable insufficient-data result/state
- preserve any previous healthy model

Do not treat insufficient data as an opaque exception.

---

## 7. Point-in-time runtime proof

Use deterministic fixtures proving:

- features only use data at or before cutoff
- target label only uses `(t, t + window]`
- event exactly at `t` is not a positive future label
- event exactly at `t + window` follows the accepted closed horizon
- event after horizon is negative
- future trait/state/event injected as feature is rejected
- repeated customer snapshots preserve temporal ordering
- split windows do not leak final-test observations backward

Report exact snapshot and split counts.

---

## 8. Feature schema runtime

Prove training and scoring use the same feature schema/version contract.

Include bounded canonical features where available:

- purchase recency/frequency/value
- outcome/event recency/counts
- engagement recency/frequency
- billing/subscription state
- CRM state
- acquisition/attribution context

Optional missing families must follow a deterministic missing-value strategy.

Never use email, phone, name, raw address, provider customer ID or arbitrary JSON blobs as model inputs.

---

## 9. Temporal training / calibration / selection

Train both existing candidates through one common interface.

Required final-test evidence:

- train range
- calibration/validation range
- test range
- row counts
- positive prevalence

Record for each candidate:

- ROC-AUC
- PR-AUC
- Brier score
- calibration summary
- precision/recall summaries at documented thresholds

Calibration must not use final test data.

Do not promote the nonlinear candidate automatically. Persist the selection reason.

---

## 10. ArtifactStore contract

Create a small provider-neutral interface equivalent to:

- `put`
- `get`
- `head/stat`
- checksum verification

Deletion may remain outside Order 90 unless required by current privacy lifecycle integration.

### Supabase production adapter

Use private Supabase Storage.

Persist only safe artifact metadata:

- provider/type
- logical bucket identifier if needed
- object key
- checksum
- serialization format/version

Never persist service-role keys, signed URLs, Authorization headers or secrets.

### Required proof

For a trained model:

1. serialize;
2. compute checksum;
3. upload;
4. stat/read;
5. verify checksum;
6. deserialize;
7. run deterministic prediction smoke test;
8. only then allow model success/current activation.

Artifact load failure must fail safely.

---

## 11. Model metadata integration

Use/extend migration 0017 minimally.

A persisted model version must be tied to exact:

- workspace
- Radar
- Radar definition version
- training request
- target/window
- feature schema/version
- estimator
- training/calibration/test ranges
- data counts
- metrics
- calibration metadata
- artifact reference/checksum
- selection/current state
- timestamps

One model version must never silently belong to multiple Radar definitions.

Do not implement Order 95's full promotion/rollback/monitoring product surface.

---

## 12. Batch scoring

After successful model selection + artifact verification, score the **currently eligible audience** for the same current Radar definition.

Required score provenance:

- workspace
- customer
- Radar
- Radar definition version
- model version
- probability
- scored_at
- feature snapshot/schema version
- reason/signal codes

Probability must be in `[0, 1]`.

Use the persisted/reloaded artifact for runtime proof, not only the in-memory estimator.

### Idempotency

One logical scoring batch per:

`workspace + Radar + model version + scoring cutoff`

Retry must not create duplicate logical scores.

Preserve prior model provenance.

---

## 13. Reason codes

Use the existing deterministic non-causal reason-code layer.

Persist only a bounded set of safe signal codes.

Prove the API/product contract labels them as **signals**, not causal explanations.

No PII. No LLM explanations.

---

## 14. Stale-definition protection

Runtime sequence:

1. request created for definition N;
2. worker claims N;
3. semantic Radar edit creates N+1 before result application;
4. worker completes N.

Expected:

- N artifact/model metadata may remain historical
- N scores do not become current for N+1
- N result does not activate N+1
- current Radar remains tied to N+1

Also prove a stale queued request is rejected before training when N+1 is already current.

---

## 15. Failed retraining fallback

Create a healthy current model, then trigger retraining failure such as:

- artifact write/readback failure
- insufficient realized dataset
- estimator/runtime failure

Expected:

- failure recorded safely
- last healthy current model remains available
- prior healthy scores are not destructively removed
- failed candidate is not presented as active

Full rollback UX belongs to Order 95.

---

## 16. Scheduler integration

Reuse the existing leader-locked scheduler.

Support conservative scheduled work only:

- find Radars needing retraining
- dispatch one logical request per eligible definition
- recover/re-enqueue expired worker leases
- schedule score refresh for healthy current models where required

Do not retrain per incoming event.

Prove competing scheduler replicas produce one effective logical enqueue/work decision.

---

## 17. Radar API/detail integration

Extend Radar detail/status minimally to expose safe ML state:

- current model version/reference
- estimator/model type
- last successful training time
- core validation metrics
- calibration status
- latest scoring time
- scored customer count

Never expose artifact credentials, signed URLs, serialized model or private feature rows.

No broad MLOps admin UI.

---

## 18. Tenant / privacy runtime matrix

With two workspaces prove:

- A cannot claim B request
- A cannot train on B data
- A cannot access B artifact namespace
- A cannot persist/read B model metadata
- A cannot score B customers
- A cannot read B scores/model detail

Use overlapping customer-like IDs where useful.

Logs/errors must not contain raw PII or artifact credentials.

---

## 19. Migration runtime proof

Apply Postgres migrations through latest on disposable Postgres 16.

Prove:

- clean zero → latest
- migration 0017 model/score structures exist
- claim/lease migration exists if required
- required FKs/unique indexes
- second run safe/no-op
- no destructive change to Radar/Customer Context/Quality tables

No ClickHouse migration unless a demonstrated high-volume requirement justifies it.

---

## 20. Focused acceptance command

Expand `pnpm test:propensity` so it covers acceptance-critical worker/runtime behavior:

- point-in-time/leakage
- temporal split
- calibration/model selection
- artifact adapter
- worker claim/lease
- scoring/idempotency
- stale/fallback
- tenant isolation

Every Order 90 relevant test: **0 skip**.

---

## 21. Final exact-tree validation

After the final code/test change run:

```bash
pnpm install --frozen-lockfile
pnpm migration:validate
pnpm test:propensity
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Also report worker-specific Python commands for dependency validation, lint/static checks and tests.

Run real disposable Postgres 16 integration.

If production Supabase credentials are unavailable locally, runtime proof may use the official/local Supabase Storage-compatible test environment only if it exercises the same production adapter contract. A pure filesystem mock alone is insufficient for `DONE`.

Do not embed production credentials in tests.

---

## Definition of Done

Return `DONE` only when:

- production worker entrypoint exists
- durable Postgres claim/lease/recovery works
- duplicate queue delivery is safe
- realized minimum-data recheck works
- point-in-time/leakage runtime matrix passes
- both existing estimators train/evaluate/calibrate through one interface
- model selection is evidence-based
- private Supabase ArtifactStore adapter works
- artifact checksum/write/readback/reload is proven
- model metadata is tied to exact Radar definition
- current eligible audience is batch-scored
- scoring is idempotent and provenance-complete
- reason codes remain non-causal signals
- stale definition cannot become current through late worker result
- failed retraining preserves last healthy model
- scheduler/leader-lock integration is proven
- Radar detail exposes safe ML status
- tenant/privacy isolation passes
- migrations clean/no-op pass
- final focused/full gates pass
- all Order 90 relevant tests have 0 skip
- implementation is committed

Do not start Order 95 or Order 100.

## Handoff

Use `/docs/exec/HANDOFF_TEMPLATE.md`.

Include:

- worker deployment/entrypoint
- queue dispatch contract
- Postgres claim/lease/recovery semantics
- feature/snapshot strategy
- leakage tests
- realized minimum-data results
- temporal split
- Logistic Regression metrics
- Histogram Gradient Boosting metrics
- calibration + selection rule/result
- Supabase ArtifactStore namespace/config
- checksum/write/readback/reload proof
- model metadata
- batch score counts/idempotency
- reason-code method
- stale/fallback proof
- scheduler proof
- Radar API/detail changes
- tenant/privacy proof
- migration evidence
- exact propensity/Python/full test counts/skips
- final commit hash
- residual limitations

End with:

`TRUVO_CODEX_HANDOFF_END`
