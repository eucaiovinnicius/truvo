# ORDER 080 — CREATE RADAR V1 — CLOSURE

**Execution Order:** 80  
**Goal:** finish the product/runtime acceptance gaps without rebuilding the Radar backend foundation.

## Current state

Order 80 backend foundation is committed at:

`27aaa0007d4f9728df1a50f4470a1f55e64a5665`

Already implemented and **not to be rebuilt**:

- workspace-scoped Radar persistence
- immutable Radar definition versions
- migration `0013_fluffy_lilith.sql`
- bounded `7 / 14 / 30 / 60` prediction windows
- active canonical outcome validation
- guarded Radar API module/routes
- Order 70 readiness composition
- centralized configurable minimum-data defaults
- semantic PATCH creates a new definition version
- cosmetic rename does not create a definition version
- durable/idempotent training-request records
- no ML/model/scoring implementation

Named `ORDER_*.md` files are authoritative. Ignore stale `ACTIVE_WORK_ITEM.md`.

Do not start Order 90.

## Why this closure remains open

The first pass is correctly `PARTIAL`.

The remaining gaps are product/runtime acceptance gaps:

1. the audience grammar is still too narrow: SPEC-9 requires canonical trait/event audience definition, not only “all identifiable customers”;
2. full lifecycle, concurrent train, stale-definition/model-result safety and internal training-result contract are not runtime-proven;
3. activation-destination metadata validation and supporting target/audience APIs are missing;
4. guided Create Radar UI, Radar list/detail and explicit UX states are missing;
5. populated Postgres runtime matrix and purchase-Radar e2e are missing;
6. migration 0013 clean bootstrap + second-run no-op and the exact final install/regression gate are missing.

Preserve the schema/API foundation already committed unless a required proof exposes a real defect.

---

## 1. Audit existing Radar schema/API first

Before editing:

```bash
git status
git rev-parse HEAD
git show --stat --oneline HEAD
```

Expected base:

`27aaa0007d4f9728df1a50f4470a1f55e64a5665`

Inspect:

- `packages/db/src/schema/radars.ts`
- migration `0013_fluffy_lilith.sql`
- Radar service/controller/DTOs/tests
- Order 70 readiness contract
- canonical outcomes/customer traits/events
- connector connection/capability services
- current web app shell, routing and component system
- existing e2e/browser test approach
- queue/idempotency infrastructure

Do not discard unrelated user execution docs.

---

## 2. Complete the canonical audience AST

The default audience remains:

`all identifiable eligible customers`

But SPEC-9 also requires a real audience definition using canonical traits/events.

Extend the existing AST only as far as needed for a useful v1.

### Minimum grammar

Support a strictly validated, versioned provider-neutral AST with at least:

- logical `AND`
- logical `OR`
- canonical trait/state predicate
- canonical event/outcome occurrence predicate
- existence predicate
- safe scalar comparison operators appropriate to field type

`NOT` is optional if it complicates the current implementation.

### Safety requirements

Never accept:

- raw SQL
- table/column names from the client
- arbitrary JSON paths
- provider-specific query fragments
- executable expressions

Use a server-known field/operator registry.

Examples of acceptable business semantics:

- trait `country = BR`
- trait `lifecycle_stage = customer`
- event/outcome `purchase occurred`
- event `email_clicked occurred in a supported lookback` only if the canonical event query layer already supports a safe time predicate

Do not create a general analytics query language.

### Required proof

Against real Postgres canonical data:

- default identifiable audience exact count
- trait-filter audience exact count
- event/outcome-filter audience exact count
- AND/OR exact count
- invalid field rejected
- invalid operator/type rejected
- malicious/raw-SQL-like payload rejected
- same AST in workspace B cannot read workspace A

The exact persisted AST/version must remain suitable for future Order 90 consumption.

---

## 3. Supporting metadata APIs

Add only the minimum UI-support APIs/services needed by Create Radar.

At minimum provide:

### Available target outcomes

Return workspace-valid canonical outcomes, including:

- purchase
- validated active custom outcomes

Do not return deleted/disabled invalid targets as selectable.

Stable outcome ID/reference remains authoritative even if display name changes.

### Audience field/operator metadata

Return the server-approved fields/operators usable by the AST builder.

No raw DB schema exposure.

### Activation destinations

Return only same-workspace connector connections that expose an applicable destination/activation capability.

The Create Radar UI may store the destination as optional metadata only.

Do not execute an activation.

---

## 4. Activation-destination validation

When a Radar definition references an optional activation destination:

- connection must belong to the same workspace;
- connection must exist;
- required destination capability must be declared;
- invalid/disconnected destination must produce a concrete validation result;
- it must never allow cross-workspace references.

Decide truthfully whether a disconnected destination is:

- a warning that does not block model training; or
- a blocker only for a later activation action.

Do **not** make an optional disconnected Klaviyo connection falsely block Radar trainability unless the accepted product policy explicitly requires it.

Persist only stable connection/capability metadata/reference.

No outbound Klaviyo/HubSpot write occurs in Order 80.

---

## 5. Complete lifecycle transition contract

Centralize and test all allowed transitions.

Required v1 states:

`draft → validating_data → ready_to_train → training → active`

Side states:

- `insufficient_data`
- `failed`
- `paused`
- `archived`

### Runtime semantics to prove

- create → `draft`
- validate begins → `validating_data`
- passing readiness → `ready_to_train`
- blocker → `insufficient_data`
- corrected data + revalidate → `ready_to_train`
- train request durably accepted → `training`
- successful model result for the same definition → `active`
- training failure → `failed` with safe reason
- pause applicable state
- archive non-destructively
- illegal transitions rejected
- archived Radar cannot train
- client cannot set arbitrary status through generic PATCH

If a paused Radar has a supported resume behavior, test it. If not, document v1 limitation rather than inventing transitions.

---

## 6. Internal training-result boundary

Finish the internal/provider-neutral contract that a future Order 90 worker will call.

Required inputs should include:

- workspace
- Radar ID
- Radar definition version
- training request ID/correlation
- result status
- model/version reference on success
- safe failure metadata on failure

### Success invariant

A Radar becomes `active` only when:

- the training request exists;
- it belongs to the same workspace/Radar;
- the result references the exact current Radar definition version;
- a non-empty model/version reference is supplied;
- the result is not a replay conflict.

This endpoint/service is internal, not customer-facing model upload.

No model artifact handling is implemented here.

---

## 7. Train idempotency + concurrency + stale-definition safety

Use real Postgres transactions/constraints.

Directly prove:

### Same-request replay

Same idempotency key / logical request:

- one durable training request
- no duplicate queue intent
- stable returned result

### Concurrent train

Two concurrent train requests for the same current definition:

- cannot create unintended duplicate logical training jobs
- Radar remains in one coherent `training` state
- no lost update

### Definition changes after validation

Sequence:

1. Radar definition N passes readiness.
2. Semantic PATCH creates definition N+1.
3. Attempt to train stale definition N.

Assert stale request is rejected.

### Old result arrives late

Sequence:

1. definition N enters training;
2. semantic change creates N+1;
3. result for N arrives.

Assert:

- model ref/history may remain attributable to N if persistence supports it;
- current Radar definition N+1 does **not** become active using N's result;
- current state requires validation/training for N+1.

### Tenant isolation

Workspace A cannot:

- train workspace B Radar;
- report B model result;
- attach B activation destination.

---

## 8. Runtime readiness matrix

Add a populated disposable Postgres 16 suite using real canonical data and Order 70 readiness.

Directly prove:

- create purchase Radar
- create validated custom-outcome Radar
- invalid/deleted custom outcome rejected
- renamed custom outcome preserves stable semantics
- purchase outcome occurring multiple times does not incorrectly inflate customer-level eligibility semantics
- supported 7/14/30/60 windows
- invalid window rejected
- exact audience count
- readiness success
- insufficient history
- insufficient positive count
- insufficient negative count
- only anonymous/unresolved audience → not ready
- disconnected required source blocker where truly required by readiness
- warning does not automatically block
- no monetary value still permits probability-target Radar
- `insufficient_data → ready_to_train` after correction
- semantic edit creates new version
- cosmetic rename does not
- tenant isolation

### Minimum-data policy

Use the centralized config already added.

Default launch values remain:

- 1,000 eligible labeled examples
- 100 positives
- 100 negatives

But runtime tests must override/configure thresholds to keep deterministic fixtures small.

Do not seed thousands of rows just to test constants.

Prove configuration is the source of policy truth.

---

## 9. Migration 0013 gate

Using clean disposable Postgres 16:

1. bootstrap from zero through `0013_fluffy_lilith.sql`;
2. verify Radar tables/indexes/FKs/uniqueness required by implementation;
3. run migrations a second time;
4. assert safe no-op/current;
5. verify no destructive alteration of prior context/quality/outcome tables.

Run:

```bash
pnpm migration:validate
```

Do not regenerate 0013 unless a real schema defect requires it.

---

## 10. Guided Create Radar UI

Build the existing SPEC-9 flow in the current app shell/design system.

Do not redesign the whole product.

### Step 1 — Outcome

Display available canonical outcomes.

At minimum:

- Purchase
- validated custom outcome

Required states:

- loading
- no outcomes found
- custom outcome unavailable/deleted

### Step 2 — Audience

Default:

`All identifiable eligible customers`

Add controlled UI for the supported AST grammar.

Do not expose technical SQL/schema language.

Show audience estimate/count when available.

### Step 3 — Prediction Window

Offer:

- 7 days
- 14 days
- 30 days
- 60 days

### Step 4 — Data Readiness

Display concrete backend truth:

- eligible count
- positives
- negatives where available
- history duration
- identity coverage
- context coverage
- source freshness
- blockers
- warnings
- remediation actions

Do not show model accuracy or expected performance before a model exists.

### Step 5 — Review & Create

Show:

- name
- outcome
- audience summary
- prediction window
- readiness
- optimization metadata
- optional activation destination

Allow a not-ready Radar configuration to be saved truthfully as `insufficient_data`.

Do not lose user configuration merely because training cannot start yet.

---

## 11. Radar list/detail UI

Implement the minimum operating surfaces.

### List

Show:

- name
- target
- window
- status
- readiness/model state
- updated timestamp

### Detail

Show:

- current definition/version
- target
- audience summary
- prediction window
- readiness reasons
- training/model state
- permitted actions
- optional destination metadata

No propensity customer scores or Revenue Opportunities yet.

---

## 12. Explicit UX states

Render specific user-facing copy/action for at least:

- loading
- no outcomes found
- insufficient history
- too few positives
- too few negatives if surfaced separately
- only anonymous/unresolved users
- disconnected required source
- warning-but-trainable
- training
- training failed
- active
- stale model/current definition changed
- paused
- archived

Avoid generic “Something went wrong” where a concrete readiness reason exists.

Business language only; do not expose estimator/model internals.

---

## 13. Frontend/e2e proof

Use the repository's actual frontend/e2e approach.

Required e2e:

`Purchase → Audience → 30-day window → readiness → Review/Create → persisted Radar detail`

Use a deterministic backend fixture where readiness is trainable.

Assert:

- correct workspace Radar persisted
- expected definition version
- correct target/window/audience AST
- UI reaches the expected post-create state

Also prove one not-ready flow, for example:

`insufficient history`

and assert the concrete reason/remediation is shown.

Where practical, run against real API + disposable Postgres rather than fully mocking readiness.

---

## 14. UI truthfulness and stale-model behavior

Directly prove a Radar that was active for definition N and is semantically edited to N+1 displays a stale/current-definition-not-trained state.

Do not show the old model as current for N+1.

A cosmetic rename must not create this stale state.

---

## 15. No hidden Order 90 implementation

This closure must **not** add:

- Python ML worker
- logistic regression
- LightGBM
- feature dataset generation
- temporal labeling
- model artifacts
- model registry
- customer propensity scores
- Revenue Opportunities
- NBA

The training boundary may use a deterministic fake model reference in tests only.

---

## 16. Final exact-tree validation

After the last code/test/UI change run:

```bash
pnpm install --frozen-lockfile
pnpm migration:validate
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Also report separately:

- Radar unit/domain tests
- audience AST tests
- Postgres runtime integration tests
- training concurrency/stale-result tests
- migration clean/no-op proof
- frontend component tests if present
- Create Radar e2e tests
- exact full-suite totals/skips

Every Order 80 relevant test must have **0 skip**.

Unrelated baseline skips may remain only if enumerated and clearly unrelated.

---

## 17. Commit gate

After all acceptance gates pass:

- inspect `git diff`
- commit closure changes
- report exact before/after hashes
- report final `git status`

Do not return `DONE` with relevant changes uncommitted.

---

## Definition of Done

Return `DONE` only when:

- purchase + validated custom outcome work end-to-end;
- audience AST supports real canonical trait/event filtering, not only identifiable-all;
- raw SQL/query injection paths remain impossible;
- audience exact counts + tenant isolation are runtime-proven;
- activation destination metadata is same-workspace/capability validated;
- complete lifecycle/state-transition contract is runtime-proven;
- training request is idempotent/concurrency-safe;
- stale definition cannot train or accept an old model result as current;
- internal model-result contract is implemented/tested;
- populated readiness matrix passes;
- migration 0013 clean bootstrap + second-run no-op passes;
- guided five-step Create Radar UI exists;
- list/detail and explicit UX states exist;
- purchase Radar e2e passes;
- not-ready reason/action e2e passes;
- no Order 90 ML implementation leaked into this order;
- final install/migration/lint/typecheck/test/build gate passes after the last change;
- every Order 80 relevant test has 0 skip;
- closure is committed.

Do not start Order 90.

## Handoff

Use `/docs/exec/HANDOFF_TEMPLATE.md`.

Include:

- final Radar schema/versioning
- final audience AST grammar + safe compiler/evaluator
- exact audience runtime counts
- supporting metadata APIs
- activation destination validation
- lifecycle transition table
- training request idempotency/concurrency proof
- internal training-result contract
- stale-definition/late-result proof
- readiness matrix results
- migration bootstrap/no-op evidence
- guided UI/list/detail states
- purchase e2e + not-ready e2e
- exact focused/full test counts/skips
- final commit hash
- residual Radar limitations

End with:

`TRUVO_CODEX_HANDOFF_END`
