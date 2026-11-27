# ORDER 080 — RADAR RUNTIME + LIFECYCLE CLOSURE

**Execution Order:** 80
**Goal:** close the remaining backend/runtime safety gates for Create Radar v1.

## Current state

Order 80 is implemented through:

`712dd2292214dcbaa8960ae2dddfa62964c9ae03`

Already implemented and **not to be rebuilt**:

- workspace-scoped Radar persistence
- immutable Radar definition versions
- migration `0013_fluffy_lilith.sql`
- bounded `7 / 14 / 30 / 60` prediction windows
- canonical active-outcome validation
- Order 70 readiness composition
- centralized configurable minimum-data policy
- semantic PATCH versioning vs cosmetic rename
- durable/idempotent training-request records
- guarded Radar API
- safe audience AST with identifiable, canonical trait equality, canonical outcome occurrence, `AND`, and `OR`
- server-side audience evaluator
- metadata APIs for selectable outcomes, allowed audience grammar, and activation destination candidates

Raw SQL, arbitrary DB fields and malicious trait keys are already rejected.

Named `ORDER_*.md` files are authoritative. Ignore stale `ACTIVE_WORK_ITEM.md`.

Do not start Order 90.

## Why this closure exists

The current Order 80 handoff is correctly `PARTIAL`.

The remaining backend gaps are:

1. no populated Postgres proof for audience counts/isolation;
2. activation destination candidates exist, but definition persistence/validation semantics are not complete;
3. lifecycle transitions are not fully enforced/proven;
4. concurrent train, stale definition and late model-result safety are not proven transactionally;
5. the internal training-result boundary is incomplete;
6. the readiness runtime matrix is missing;
7. migration `0013` clean bootstrap + second-run no-op is missing;
8. the final frozen-install/full-regression gate has not run.

This closure intentionally does **not** build the guided frontend. If all items below pass, Order 80 will still remain `PARTIAL` only for UI/e2e.

## 1. Preflight

Start with:

```bash
git status
git rev-parse HEAD
git show --stat --oneline HEAD
```

Expected base:

`712dd2292214dcbaa8960ae2dddfa62964c9ae03`

Preserve user execution docs and unrelated files.

Inspect only what is needed:

- Radar schema/service/controller/DTOs
- Radar focused tests
- Order 70 readiness service
- canonical customers/traits/outcomes
- connector connection/capability services
- existing DB transaction/idempotency patterns

Do not broaden the audience grammar unless runtime proof exposes a real defect.

## 2. Populated Postgres audience proof

Use disposable Postgres 16 with real canonical rows.

Create at least two workspaces with intentionally overlapping identifiers/trait keys/outcome names.

Seed a small deterministic fixture, for example:

Workspace A:
- customer A1: identified, `country=BR`, has purchase
- customer A2: identified, `country=BR`, no purchase
- customer A3: identified, `country=US`, has purchase
- customer A4: anonymous/unidentified

Workspace B:
- similar IDs/traits/outcomes to prove tenant isolation

Use the real persisted representation actually supported by the repository.

Directly assert exact counts for:

- identifiable audience
- trait audience `country = BR`
- outcome-occurrence audience `purchase occurred`
- `AND(trait BR, purchase)`
- `OR(trait BR, purchase)`

Also prove:

- workspace A counts cannot include B;
- malformed/raw-SQL payload still rejected;
- invalid trait key rejected;
- invalid operator/type rejected;
- repeated evaluation of the same AST is deterministic.

Do not rely only on mocked repository return values.

## 3. Audience semantics truthfulness

The v1 trait predicate currently uses exact canonical JSON equality.

Preserve this if correct.

Do not add broad comparison operators just to look more complete.

Document/test:

- equality semantics by type;
- null/missing trait behavior;
- multiple historical trait observations and which canonical/current value is authoritative;
- privacy-suppressed/erased subjects are not reconstructed into the audience.

If current trait storage semantics make a bug visible, fix the smallest provider-neutral defect.

## 4. Activation destination persistence + validation

The metadata API already lists candidate destinations.

Complete the Radar-definition semantics for optional activation destination metadata.

Required:

- destination reference is optional;
- connection belongs to same workspace;
- connection exists;
- declared capability is appropriate for activation/destination use;
- provider-specific internals are not stored in Radar definition;
- invalid cross-workspace destination is rejected;
- missing/deleted connection is surfaced truthfully;
- disconnected destination must not corrupt the definition.

### Trainability policy

An optional disconnected destination must **not** block model trainability merely because activation is unavailable.

Represent it as an activation warning/state unless accepted existing product policy explicitly says otherwise.

No outbound provider write occurs.

Direct runtime proof:

- valid same-workspace destination persists on a definition version;
- invalid capability rejected;
- other-workspace destination rejected;
- disconnected destination yields warning/non-activation-ready semantics without falsifying model readiness;
- semantic destination change creates a new definition version only if the existing Radar definition contract treats activation metadata as semantic. If not, document the deliberate boundary and preserve consistency.

Do not invent mixed semantics.

## 5. Lifecycle state-transition policy

Centralize or finish the Radar lifecycle transition policy.

Required states:

`draft → validating_data → ready_to_train → training → active`

Side states:

- `insufficient_data`
- `failed`
- `paused`
- `archived`

Directly runtime-test allowed and forbidden transitions.

At minimum:

- create → draft
- validate starts validating_data
- readiness pass → ready_to_train
- readiness blocker → insufficient_data
- corrected data + revalidate → ready_to_train
- durable train acceptance → training
- valid model result → active
- training failure → failed
- pause from supported state
- archive non-destructively
- archived cannot train
- generic PATCH cannot set arbitrary status
- illegal transition returns deterministic domain/API error

If resume is not defined for v1, do not invent it; document it.

## 6. Internal training-result boundary

Implement the minimal internal/provider-neutral service contract that Order 90 can call later.

Required input identity:

- workspace ID
- Radar ID
- Radar definition version
- training request ID / correlation
- result status
- model/version reference on success
- safe failure category/message metadata on failure

### Success rules

A successful result may activate the Radar only if:

- training request exists;
- request belongs to same workspace/Radar;
- result definition version equals the training request definition;
- result definition version is still the current Radar definition;
- Radar is in a compatible training state;
- model/version reference is non-empty.

Persist only the model reference required by current Radar schema.

Do not implement model registry/artifact storage.

### Failure rules

A failure result:

- marks the relevant current training attempt failed when still applicable;
- stores only safe failure metadata;
- cannot fail another workspace/Radar;
- stale failure for an old definition must not overwrite the current definition state incorrectly.

## 7. Train idempotency + concurrency

Use real Postgres transactions/constraints.

### Same logical replay

Prove:

- same idempotency key returns/reuses one logical training request;
- no duplicate durable intent;
- no duplicate state transition.

### Concurrent requests

Launch two train calls concurrently for the same Radar/current definition.

Prove:

- at most one logical training request is created/accepted;
- Radar reaches one coherent `training` state;
- no lost update;
- loser/replay gets deterministic idempotent/conflict behavior.

Do not solve with sleeps.

## 8. Stale-definition safety

Directly prove the critical versioning invariant.

### Scenario A — validated N, then edited to N+1

1. definition N validates `ready_to_train`;
2. semantic PATCH creates N+1;
3. attempt to train N.

Assert rejection because readiness/training no longer applies to current definition.

### Scenario B — N training, then N+1 created

1. N enters `training`;
2. semantic PATCH creates N+1;
3. result for N arrives.

Assert:

- historical request/result may remain tied to N;
- current Radar N+1 is **not** activated by N's model;
- current model reference for N+1 remains absent/stale;
- N+1 must revalidate/retrain.

### Scenario C — cosmetic rename

Rename Radar while definition N is current.

Assert:

- definition version unchanged;
- valid model/training applicability is not invalidated.

## 9. Tenant isolation

With two real workspaces prove workspace A cannot:

- read B Radar detail;
- count B audience;
- validate B Radar;
- train B Radar;
- report a model result for B;
- attach B destination;
- mutate/archive/pause B Radar.

Use overlapping Radar/outcome/provider identifiers where practical.

## 10. Readiness runtime matrix

Use real Order 70 readiness composition and real Radar readiness policy.

Threshold defaults remain configurable:

- minimum eligible labeled examples: 1,000
- minimum positives: 100
- minimum negatives: 100

For tests, override config to small deterministic values.

Do **not** seed thousands of rows.

Directly prove:

- trainable purchase Radar
- trainable validated custom-outcome Radar
- invalid/deleted custom outcome rejected
- renamed custom outcome stable by ID/reference
- insufficient history
- insufficient positives
- insufficient negatives
- only anonymous/unresolved population
- warning-only condition remains trainable where policy allows
- blocking quality issue prevents ready_to_train
- corrected data transitions insufficient_data → ready_to_train
- no monetary value does not block probability-only Radar
- supported windows 7/14/30/60
- invalid window rejected

### Repeated outcome semantics

Where a target outcome occurs multiple times per customer, ensure readiness does not accidentally treat raw repeated events as multiple eligible customers.

Report the exact positive-count semantics actually used.

Do not implement Order 90 temporal label snapshots here.

## 11. Training request persistence inspection

Inspect the current durable training-request schema/contract.

Assert its uniqueness/idempotency keys are sufficient for:

`workspace + radar + definition version + logical request`

If a real schema defect prevents safe concurrency, add the smallest additive migration needed.

Do not add model-registry tables.

If no schema change is required, keep `0013` unchanged.

## 12. Migration 0013 clean/no-op proof

On clean disposable Postgres 16:

1. migrate zero → `0013_fluffy_lilith.sql`;
2. verify expected Radar tables, indexes, FKs, unique/idempotency constraints;
3. run migrations again;
4. assert `Postgres migrations are current` / safe no-op;
5. verify no destructive change to customers, outcomes, quality tables, or connector tables.

Run:

```bash
pnpm migration:validate
```

If a new migration is genuinely required by a discovered concurrency/schema defect, prove clean bootstrap through the new latest migration and second-run no-op.

## 13. No hidden ML implementation

This closure must not add:

- Python worker
- feature dataset generation
- logistic regression
- LightGBM
- temporal model labels
- model artifacts
- MLOps registry
- customer propensity scores
- Revenue Opportunities
- NBA

Tests may use a deterministic fake model reference only to prove lifecycle/version safety.

## 14. Focused test organization

Add a maintainable real-Postgres suite, preferably something like:

- `radar.runtime.test.ts`
- `radar.training-runtime.test.ts`

or equivalent existing conventions.

Avoid one giant unit test that mocks all storage.

Ensure `pnpm --filter @truvo/api test:radars` includes all relevant Radar backend/runtime tests, or add one clearly named focused script and report both.

Every Order 80 backend/runtime test must have 0 skip.

## 15. Final exact-tree gate

After the **last** backend/runtime code or test change run:

```bash
pnpm install --frozen-lockfile
pnpm migration:validate
pnpm lint
pnpm typecheck
pnpm --filter @truvo/api test:radars
pnpm test
pnpm build
```

Report exact:

- Radar unit/domain totals
- Radar Postgres runtime totals
- audience count test totals
- lifecycle/training concurrency totals
- readiness matrix totals
- migration bootstrap/no-op result
- full-suite totals/skips
- exact skip names/reasons

Every Order 80 relevant backend/runtime test must have **0 skip**.

Unrelated baseline infra skips may remain only if enumerated and clearly unrelated.

## 16. Commit gate

If closure changes code/tests:

- inspect `git diff`
- commit the closure
- report exact before/after hashes
- report final `git status`

Do not leave relevant implementation uncommitted.

## Closure result semantics

If every requirement in this file passes, report the execution result truthfully as:

`PARTIAL`

because **Create Radar v1 still requires guided UI/list/detail and frontend/e2e acceptance before Order 80 can be marked DONE**.

Do not start Order 90.

The expected next Order 80 closure after this one is UI/e2e only.

## Handoff

Use `/docs/exec/HANDOFF_TEMPLATE.md`.

Include:

- exact audience fixture and counts
- trait/current-value semantics
- activation destination persistence/validation
- lifecycle transition table
- internal training-result contract
- idempotency/concurrency proof
- stale-definition/late-result proof
- tenant isolation
- readiness matrix exact results
- repeated-outcome counting semantics
- migration bootstrap/no-op proof
- exact focused/full test totals/skips
- final commit hash
- remaining UI/e2e-only gaps

End with:

`TRUVO_CODEX_HANDOFF_END`
