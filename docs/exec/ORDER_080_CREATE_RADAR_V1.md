# ORDER 080 — CREATE RADAR V1

**Priority:** P0  
**Phase:** MVP  
**Status:** Ready / Build Ready  
**Reuse:** Build on Customer Context + Quality Engine; reuse legacy async/UX patterns only

## Goal

Implement the first real customer-level **Radar** object and the guided **Create Radar** experience.

The user defines a business prediction question:

`Outcome → Audience → Prediction Window → Data Readiness → Review & Create`

The user must not configure algorithms, features, estimators or ML infrastructure.

A valid Radar becomes a stable, versioned contract that Orders 90/95 can train reproducibly.

## Preflight

Order 70 is DONE at:

`a911035998929b07a4d3c3bab5e0986d23aa603c`

Inspect `git status` first. Preserve named `ORDER_*.md` execution files.

Ignore stale `ACTIVE_WORK_ITEM.md`.

Do not start Order 90.

## Inspect first

- Order 30 canonical Customer / Outcome Definition model
- Order 40 canonical outcome projection
- Order 45 Identity Graph v2
- Orders 60–63 canonical commerce/CRM/billing/engagement context
- Order 70 Event & Context Quality Engine + Radar-readiness contract
- existing async queue/job infrastructure
- legacy AI Journey objective/run UX and async patterns
- current authenticated app shell/routes/components
- current API workspace guards/idempotency patterns
- accepted SPEC-10 Propensity Modeling boundaries

Legacy AI Journey semantics are **not** Radar semantics. Reuse only proven interaction/async patterns.

---

## 1. Radar domain model

Add the minimum provider-neutral, versioned Radar persistence.

A Radar must have at least:

- stable workspace-scoped Radar ID
- name
- status
- current definition version
- nullable current model reference
- created/updated timestamps
- paused/archived metadata where required

Persist semantic configuration as an immutable/versioned Radar definition, not mutable loose columns only.

A definition version must include at least:

- target outcome reference
- versioned audience filter AST
- prediction window
- optimization-goal metadata
- optional activation destination metadata/reference
- definition version number
- created timestamp

Prefer a structure equivalent to:

- `radars`
- `radar_definition_versions`

Add another table only when a durable readiness/training-request contract genuinely requires it.

### Versioning invariant

One future model version belongs to **one Radar definition/version**.

Changing any prediction-semantic field such as:

- target outcome
- audience
- prediction window
- optimization goal

must create a new definition version.

Never silently mutate the definition associated with an existing model.

If a Radar had a current model and its semantic definition changes:

- preserve the prior definition/history;
- mark the current model association stale/not-current according to the minimal v1 contract;
- return the Radar to validation/readiness before another training request.

Do not delete historical definitions.

---

## 2. Target outcome

Use the existing canonical Outcome Definition / canonical event semantics from Orders 30/40.

MVP must support:

- `purchase`
- validated custom canonical event/outcome

Subscription/upgrade may appear automatically only when a canonical outcome definition already exists and is valid. No provider-specific Stripe/Shopify/Klaviyo logic belongs in Radar.

### Purchase

Use the canonical purchase outcome definition/reference.

Do not bind a Radar directly to Shopify order schema or Stripe payment semantics.

### Custom outcome

A custom target must:

- resolve to a validated canonical event/outcome identity;
- have a stable reference;
- be workspace scoped where customer-defined;
- pass existing quality/schema validation;
- never become a target merely because an arbitrary string was typed.

If the product already has an Outcome Definition creation service, reuse it.

If not, add only the minimum explicit validated custom-outcome-definition path required by this flow.

### Rename/delete edge cases

- Rename/display-name change with the same stable outcome ID must not silently change semantics.
- Deleted/disabled target outcome must make Radar validation fail with a concrete blocker/action.
- Never auto-switch the Radar to another event with a similar name.

---

## 3. Audience definition — canonical filter AST

Persist audience definition as a **versioned canonical filter AST**, never raw SQL.

Default audience:

`all identifiable eligible customers`

The AST must be:

- JSON-serializable
- versioned
- strictly schema validated
- workspace safe
- provider neutral
- deterministic
- compilable only through server-controlled field/operator mapping

Do not accept arbitrary SQL, table names, column names, JSON paths or client-provided query fragments.

### Minimum useful v1 grammar

Support the smallest useful set backed by canonical data, such as:

- logical `AND`
- logical `OR`
- optional `NOT` if current query infrastructure supports it cleanly
- canonical trait/state predicate
- canonical event/outcome occurrence predicate
- existence predicate
- safe scalar comparisons appropriate to field type

Use explicit server-known field references / trait keys and operator allowlists.

Do not add a broad query language.

### Evaluation

Provide a server-side `RadarAudienceService` or equivalent that:

- validates AST
- compiles it safely
- computes current eligible customer count
- returns useful validation errors
- never crosses workspace boundaries

The same semantic AST/version must later be consumable by Order 90.

Do not materialize a permanent audience table unless required by measured performance.

---

## 4. Prediction window

MVP supported values:

- 7 days
- 14 days
- 30 days
- 60 days

Store the value as a bounded semantic field, not free text.

Do not enable arbitrary custom windows in MVP.

Validation must detect when the prediction window is incompatible with available historical data and return a concrete readiness reason.

---

## 5. Readiness composition

Order 80 must **reuse** Order 70; do not create a second quality engine.

Create a Radar-specific readiness composition layer that combines:

1. Order 70 machine-readable workspace/source/context quality inputs;
2. validated target outcome availability/history;
3. audience eligibility;
4. prediction-window compatibility;
5. the currently accepted configurable minimum-data policy.

Return at least:

- eligible customer/entity count
- positive outcome count
- negative count when the accepted readiness contract can produce it
- available historical duration
- identity coverage
- required feature/context coverage
- source freshness
- critical blockers
- warnings
- readiness status
- reason/action codes

### Minimum-data policy

SPEC-10 currently defines the configurable launch default:

- at least 1,000 eligible labeled examples
- at least 100 positives
- at least 100 negatives

These are **configuration defaults, not schema constants**.

Reuse/centralize the accepted policy so Order 90 can consume the same contract later.

Do not scatter `1000/100/100` magic numbers through controllers/UI.

If the current Order 70 readiness contract does not yet expose a value required for one of these policy checks, surface the raw available input truthfully and keep the check in the Radar readiness policy boundary. Do not implement a model training dataset in Order 80.

### Truthfulness

Never display:

- model accuracy
- probability quality
- expected lift
- expected revenue from a model

before a real model exists.

Readiness means **data appears sufficient to request training**, not “the model will be good.”

---

## 6. Status state machine

Implement and test the v1 lifecycle:

`draft → validating_data → ready_to_train → training → active`

Side states:

- `insufficient_data`
- `failed`
- `paused`
- `archived`

Use a centralized state-transition policy/service.

Reject illegal transitions.

### Required semantics

- New Radar may be saved as `draft`.
- Validate starts `validating_data`.
- Passing readiness → `ready_to_train`.
- Blocking readiness → `insufficient_data`.
- A later successful validation may move `insufficient_data → ready_to_train`.
- User can pause an applicable Radar.
- Archive is deliberate and non-destructive.
- Archived Radar cannot train/activate without an explicit supported restore path; restore is optional for MVP.
- `failed` must retain a safe failure reason/category.

Do not allow client payloads to set arbitrary status.

---

## 7. Training trigger boundary — no ML implementation

Order 80 does **not** train a model.

Implement the durable/queued boundary that Order 90 will consume.

`POST /v1/radars/:id/train` or internal equivalent must:

1. require current status `ready_to_train`;
2. require the current definition version to still match the last passing readiness validation;
3. create/enqueue exactly one logical training request for `(workspace, radar, definition_version, request/idempotency key)`;
4. attach correlation metadata;
5. transition to `training` only after the request is durably accepted;
6. never fabricate a successful model.

Reuse the existing async queue infrastructure if suitable.

If no suitable durable queue contract exists, add the smallest provider-neutral durable training-request/outbox boundary; do not create the Python/ML worker here.

### Future result boundary

Provide a narrow internal service contract for a future training worker to report:

- success with a non-null model/version reference
- failure with safe reason metadata

A Radar may become `active` only when that internal contract receives a legitimate successful model reference for the **same Radar definition version**.

Tests may use a deterministic fixture model reference to prove the state machine; this is not a model implementation.

Never mark a Radar active merely because a queue job was submitted.

---

## 8. Training idempotency / stale-definition safety

Directly prove:

- retrying the same train request does not create duplicate logical training requests;
- two concurrent requests cannot train the same definition twice unintentionally;
- a definition change after readiness invalidates the stale training request boundary;
- a training result for definition version N cannot activate Radar definition N+1;
- workspace A cannot submit/report a model for workspace B's Radar.

No model artifact storage is required here.

---

## 9. Optional activation destination metadata

The Review step may allow the user to choose an existing compatible activation destination/connection, such as Klaviyo, **as metadata only**.

Order 80 does not execute activation.

Requirements:

- destination belongs to the same workspace;
- connection/capability is valid;
- selection is optional;
- unavailable/disconnected destination does not corrupt the Radar definition;
- no marketing send/event is emitted during Radar creation.

Do not build activation orchestration.

---

## 10. API surface

Implement provider-neutral workspace-scoped APIs equivalent to:

- `POST /v1/radars`
- `GET /v1/radars`
- `GET /v1/radars/:id`
- `PATCH /v1/radars/:id`
- `POST /v1/radars/:id/validate`
- `POST /v1/radars/:id/train`
- pause action
- archive action

Add only the minimum supporting endpoints needed by the guided UI, e.g.:

- available target outcomes
- allowed audience fields/operators
- current readiness detail

All mutations must use existing auth/workspace guards.

Retryable create/train mutations must be idempotent according to existing repository conventions.

### PATCH semantics

Separate cosmetic edits from semantic edits.

Example:

- rename Radar → no definition version bump
- audience/window/outcome/optimization change → new definition version

Do not let a generic PATCH silently rewrite immutable historical definition rows.

---

## 11. Create Radar UI

Build the guided MVP flow in the existing app shell/design system.

Do not redesign the whole application.

Required steps:

### Step 1 — Outcome

Show canonical available outcomes.

At minimum:

- Purchase
- validated custom outcome/event selection

Provide a clear empty/no-outcomes state.

### Step 2 — Audience

Default:

`All identifiable eligible customers`

Allow the supported canonical filter AST to be built through controlled UI fields/operators.

Do not expose SQL/technical schema internals.

Show estimated eligible count when practical.

### Step 3 — Prediction Window

Offer:

`7 / 14 / 30 / 60 days`

Explain the choice in business language.

### Step 4 — Data Readiness

Show concrete inputs/reasons from Order 70 + Radar policy.

Examples:

- eligible customers
- positive outcomes
- negative count when available
- history duration
- identity coverage
- context coverage
- stale/disconnected source
- blockers and warnings

A warning must look different from a blocker.

Expose remediation actions/codes in user-facing language.

### Step 5 — Review & Create

Show:

- Radar name
- target outcome
- audience summary
- prediction window
- readiness
- optimization metadata
- optional activation destination

Allow save/create even when insufficient, resulting in a truthful `insufficient_data` Radar rather than losing the configuration.

---

## 12. Radar list/detail

Implement only the minimum product surfaces needed to operate created Radars.

### List

Show at least:

- name
- target
- window
- status
- current readiness/model state
- last updated

### Detail

Show at least:

- current definition summary
- readiness detail/reasons
- model/training state
- actions allowed by state
- definition version

Do not implement Revenue Opportunities or scores yet.

---

## 13. Required UX states

SPEC-9 requires explicit states/copy/actions for:

- loading
- no outcomes found
- insufficient history
- too few positives
- disconnected source
- training
- training failed
- active
- stale model/current definition changed
- archived

Do not show generic blank cards for these states.

Keep wording business-facing: the user is creating a prediction question, not configuring ML.

---

## 14. Required edge cases

Directly test:

### Outcome occurs multiple times per customer

Readiness must use the accepted Order 70/readiness counting semantics and not accidentally inflate a customer-level count with raw event repetition.

Do not implement Order 90 label snapshots here.

### Audience changes after model is active

- new definition version
- previous model remains tied to old version/history
- current Radar becomes stale/not-ready-for-current-definition until revalidated/retrained
- no silent reuse of old model

### Custom outcome deleted/disabled

Radar becomes non-trainable with explicit blocker.

### Custom outcome renamed

Stable outcome identity remains attached; display metadata may update without semantic retargeting.

### Window longer than history

`insufficient_data` / concrete blocker.

### Only anonymous/unresolved users

Not ready; identity reason exposed.

### No monetary value

Radar can still optimize probability/target occurrence.

Do not require outcome value.

### Concurrent edits

Use optimistic/version conflict semantics or equivalent so two semantic PATCH requests cannot silently overwrite definition history.

---

## 15. Runtime proof

Use disposable Postgres 16 and Redis when queue/idempotency paths require it.

Create populated deterministic fixtures using real:

- workspaces
- customers/identifiers
- outcome definitions/outcomes
- context data
- quality evaluations/issues
- connector state when readiness requires it

Directly prove:

- create purchase Radar
- create validated custom-outcome Radar
- invalid custom outcome rejected
- audience AST validation
- audience workspace isolation
- audience exact eligible count
- invalid prediction window rejected
- readiness success
- insufficient history
- insufficient positives/negatives according to centralized configurable policy
- disconnected required source blocker
- warnings do not automatically block
- draft→validating→ready_to_train
- insufficient_data→ready_to_train after data correction
- train request idempotency
- concurrent train request safety
- active only after internal successful model-ref result
- stale definition cannot receive old model result
- pause/archive
- semantic edit creates new definition version
- rename does not create semantic version
- tenant isolation
- optional activation destination same-workspace validation

No required Order 80 runtime proof may be skipped.

---

## 16. UI/e2e proof

Using the repository's existing frontend/e2e test approach, prove at least one end-to-end **purchase Radar** creation flow:

`Outcome Purchase → default/controlled Audience → prediction window → readiness → review → saved Radar`

Also prove one not-ready state renders its concrete reason/action.

Do not mock away all backend readiness semantics if the current test harness can run the real API/database path.

---

## 17. Migration gate

If new Postgres schema is required, use the versioned migration framework.

Prove on clean disposable Postgres 16:

1. bootstrap from zero through the new migration;
2. expected Radar tables/enums/indexes/FKs exist;
3. second migration run is safe/no-op;
4. no destructive changes to canonical/context/quality tables.

Run:

```bash
pnpm migration:validate
```

No ClickHouse migration is expected.

---

## 18. Compatibility guardrails

Preserve:

- canonical outcome semantics
- Identity Graph authority
- Order 70 Quality Engine as quality/readiness source
- connector/state truth
- existing workspace/auth boundaries
- existing app shell/design system
- legacy AI Journey behavior

Do not:

- rewrite historical outcomes
- store raw SQL audience definitions
- train models in NestJS
- create model artifacts
- claim model accuracy before training
- generate customer propensity scores
- create Revenue Opportunities
- execute Klaviyo activation
- implement NBA

---

## Final validation

After the last code/test change run on the exact final tree:

```bash
pnpm install --frozen-lockfile
pnpm migration:validate
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Also report separately:

- Radar domain/API focused test totals
- Radar runtime integration totals
- audience AST tests
- readiness-policy tests
- train-boundary/idempotency tests
- frontend/e2e Create Radar test totals
- exact skip names/reasons

Every Order 80 relevant test must have **0 skip**.

If existing unrelated infra tests remain skipped, enumerate them and prove none cover Order 80 acceptance.

## Commit gate

If implementation passes:

- inspect final diff
- commit Order 80
- report exact before/after hashes
- report final `git status`

Do not return `DONE` with relevant changes uncommitted.

## Definition of Done

Return `DONE` only when:

- user can create a persisted, workspace-scoped Radar from canonical data;
- purchase + validated custom outcome work;
- Radar definitions are immutable/versioned;
- audience is a validated canonical AST, never raw SQL;
- 7/14/30/60-day windows work;
- Order 70 readiness is composed into concrete Radar trainability reasons;
- accepted minimum-data policy is centralized/configurable;
- no pre-model accuracy claims exist;
- lifecycle/state transitions are enforced;
- training request boundary is durable/idempotent and contains Radar definition version;
- Radar cannot become active without a valid model reference for the current definition;
- semantic edits invalidate prior model applicability without destroying history;
- pause/archive behavior works;
- list/detail + guided Create Radar UI work;
- required not-ready UX states are explicit;
- purchase Radar e2e passes;
- tenant isolation passes;
- migration/runtime/final repo gates pass with 0 relevant skip;
- implementation is committed.

Do not start Order 90.

## Handoff

Use `/docs/exec/HANDOFF_TEMPLATE.md`.

Include:

- Radar schema/versioning
- target outcome semantics
- audience AST grammar + safe evaluation
- readiness composition + exact policy config
- lifecycle transition table
- training request/outcome boundary
- stale-definition/model-version proof
- optional activation destination behavior
- API routes
- UI flow/states
- runtime/e2e proof
- migration evidence
- exact focused/full test counts and skips
- final commit hash
- residual Radar limitations

End with:

`TRUVO_CODEX_HANDOFF_END`
