# ORDER 070 — QUALITY RUNTIME + DUPLICATE CLOSURE

**Execution Order:** 70
**Goal:** close the remaining Event & Context Quality Engine acceptance gaps only.

## Current state

Order 70 core implementation is committed at:

`d293dcec89fadbebaa632dff2f1e7544d29cab6a`

Already implemented and **not to be rebuilt**:

- provider-neutral `EventContextQualityService`
- persistent `quality_issues`
- persistent `quality_evaluations`
- migration `0012_flashy_maximus.sql`
- protected quality summary/issues/evaluate/Radar-readiness API
- hourly reevaluation through existing `SchedulerService` + leader lock
- deterministic event validation rules
- safe-sample redaction
- connector freshness logic
- context coverage dimensions
- identity coverage from canonical Identity Graph tables
- aggregate Data Health / Context Coverage
- machine-readable Radar-readiness contract
- warnings vs blockers + remediation codes

Named `ORDER_*.md` files are authoritative. Ignore stale `ACTIVE_WORK_ITEM.md`.

Do not start Order 80.

## Why this closure exists

The Order 70 handoff is correctly `PARTIAL`.

Two acceptance gaps remain:

1. the required runtime fixture matrix was not actually added/proven against populated disposable Postgres; the only reported direct runtime evaluation used an empty workspace;
2. canonical duplicate quality is not yet connected to the existing persisted event/provider natural-identity/idempotency evidence, despite the acceptance checklist claiming duplicate delivery vs canonical duplicate defect is proven.

Do not accept checklist assertions that contradict the detailed Bugs / Technical Debt / Risks sections.

## 1. Inspect exact duplicate/idempotency truth

Before adding code, inspect the existing provider-neutral evidence already used to prevent duplicate business truth, including where applicable:

- event `event_id`
- provider event IDs
- webhook delivery/idempotency ledger
- connector sync records
- normalized/canonical event persistence
- `customer_outcomes` natural keys
- `commerce_orders` provider/order natural keys
- billing/payment/invoice natural keys
- engagement event natural keys
- existing M14 duplicate/discrepancy primitives

Do **not** create a second raw-event ledger just for Quality Engine.

Document which persisted source is authoritative for:

- delivery/replay attempts;
- safely deduplicated duplicates;
- canonical duplicate defects.

## 2. Canonical duplicate instrumentation

Extend the Quality Engine with the smallest provider-neutral duplicate quality contract.

At minimum expose deterministic metrics/issues that distinguish:

### A. Safe duplicate delivery

Example:

`same provider event delivered 4 times → one canonical record`

This is not a canonical-data blocker.

It may produce a warning only when retry pressure exceeds an explicit deterministic threshold.

Required evidence:

- delivery/replay count > 1;
- canonical natural record count = 1;
- quality output identifies safe dedup/replay rather than a canonical duplicate defect.

### B. Canonical duplicate defect

A true defect means more than one durable canonical business record represents the same established natural identity/economic/event identity.

Examples only where the actual schema supports them:

- duplicate canonical event natural identity;
- duplicate outcome natural key;
- duplicate provider/order identity;
- duplicate payment/invoice/event identity.

Required:

- use the existing natural-key semantics;
- never invent fuzzy duplicate matching;
- workspace scope is mandatory;
- repeated evaluation is deterministic;
- blocker/warning severity follows explicit rule.

If database constraints make a specific duplicate class structurally impossible, do **not** bypass production constraints merely to fabricate it.

Instead:

- prove the uniqueness guarantee against real schema/runtime;
- expose that class as protected/zero canonical duplicates;
- prove safe duplicate delivery separately;
- use another real canonical entity where duplicate defects are representable, if one exists.

If every relevant canonical natural key is structurally unique, document that the Quality Engine measures **duplicate delivery pressure + prevented duplicate attempts**, not impossible persisted duplicates, and adjust naming/API truthfully.

Never claim a persisted duplicate defect was tested if only a duplicate delivery was tested.

## 3. Runtime fixture harness

Create a direct Postgres-backed integration suite for Order 70.

Use:

- disposable Postgres 16;
- real quality service/repositories;
- real canonical/customer/connector tables;
- Redis only if a tested scheduler/lock path requires it;
- ClickHouse only if a required real event-history path cannot be proven otherwise.

No production/staging data.

The fixture workspace must be populated with enough customers/events/connectors/outcomes to make percentages and readiness meaningful.

Avoid pure object mocks for acceptance-critical calculations.

## 4. Required runtime matrix

Directly prove all of the following.

### Missing identifier

Seed an eligible event/context record with the relevant identifier absent.

Assert:

- stable issue key;
- expected category/severity;
- safe sample;
- remediation code;
- aggregate/readiness impact.

### Unknown/malformed event + required property/schema drift

Prove at least:

- unknown event name;
- missing required property;
- incompatible property type or equivalent schema drift.

Assert no semantic auto-remapping occurs.

### Duplicate handling

Prove both truths from section 2:

- duplicate delivery safely deduped;
- canonical duplicate defect/protection semantics represented truthfully by the actual schema.

### Stale connector

Seed an active connection/stream with stale checkpoint/run metadata.

Assert:

- stale source issue;
- freshness summary;
- readiness impact if that source is required.

Do not infer staleness solely from no business events.

### Rate limited but not stale

Seed a recent healthy sync that is currently inside deterministic rate-limit/backoff metadata.

Assert it is **not** immediately classified as a stale blocker.

### Disconnected/revoked source

Assert:

- distinct disconnected/reconnect issue;
- remediation `reconnect_source` or established equivalent;
- no false ordinary freshness interpretation.

### Identity coverage

Seed a known denominator with identified and unresolved events/customers.

Assert exact numerator/denominator/rate.

Then include privacy-suppressed identity evidence and prove suppressed subjects do not create `improve_identity_capture` pressure or reconstruction incentives.

### Context coverage

Seed at least two materially different dimensions, e.g.:

- commerce
- engagement/billing/CRM depending on existing canonical stores.

Assert exact eligible denominator + usable numerator.

Optional/unrequired dimension must not globally block readiness.

### Low history / insufficient outcomes

Seed a Radar-readiness request with:

- explicit eligible customer count;
- short historical window and/or insufficient outcome volume.

Assert machine-readable raw inputs and concrete reason/action codes.

Do not invent Order 90 model thresholds beyond current accepted policy.

### Issue lifecycle resolution

1. Evaluate a broken condition.
2. Assert issue `first_seen`, `last_seen`, active status and count.
3. Fix the underlying source/data condition through normal persisted state.
4. Reevaluate.
5. Assert the same stable issue is resolved/closed, not duplicated forever.
6. Reintroduce where supported and prove lifecycle semantics are deliberate.

### Tenant isolation

Use two workspaces with intentionally identical provider/event IDs.

Assert evaluation/issues/coverage/readiness from workspace A cannot read, resolve or mutate B.

### Evaluation idempotency

Run the same evaluation repeatedly with unchanged input.

Assert:

- no duplicate issue explosion;
- stable aggregate output;
- correct `last_seen`/evaluation semantics;
- no canonical data mutation.

## 5. Scheduled evaluation proof

Exercise the existing scheduler/leader-lock path or the closest real scheduler entry point used in production.

Prove:

- eligible workspaces are reevaluated tenant-scoped;
- repeated tick is safe;
- another active instance/leader attempt does not duplicate the same scheduled work in a harmful way;
- scheduler does not create a second scheduling mechanism;
- canonical customer/event/context data is read-only from quality evaluation.

If the scheduler abstraction is already contract-tested generically, add only the minimal Order 70 integration proof.

## 6. API/workspace proof

Exercise protected service/controller behavior at the appropriate integration level.

At minimum prove:

- current workspace summary cannot request another workspace's data;
- issues filter is workspace scoped;
- readiness result is workspace scoped;
- resolved issues remain queryable only according to the existing API contract;
- safe sample does not expose unnecessary PII/secrets.

Do not redesign the app shell.

## 7. Migration 0012 runtime gate

The handoff proves migration application but does not report the standard full versioned-migration runtime gate.

Using clean disposable Postgres 16:

1. bootstrap from zero through `0012_flashy_maximus.sql`;
2. verify expected quality tables, unique keys/FKs/indexes required by implementation;
3. run migration a second time;
4. assert safe no-op/current state;
5. verify no destructive alteration of prior canonical/event/connector tables.

Run:

```bash
pnpm migration:validate
```

Do not regenerate migration 0012 unless a real defect requires it.

## 8. Exact scoring/readiness assertions

For the populated fixture, assert exact deterministic outputs rather than only checking that fields exist.

At minimum verify:

- identity coverage numerator/denominator/rate;
- one context coverage dimension numerator/denominator/rate;
- blocker count;
- warning count;
- source freshness classification;
- readiness status;
- readiness reason/action codes.

If a numeric Data Health/Context Coverage score is persisted/exposed, test its exact derivation for representative fixtures and blocker override behavior.

No opaque random/ML scoring.

## 9. Repair boundaries

If the proof exposes a defect:

- fix only the smallest provider-neutral Quality Engine defect;
- reuse M14/canonical/connector evidence;
- add regression coverage;
- do not redesign EventSchema, Identity Graph, Connector Framework or canonical data models;
- do not mutate business data to "heal" quality;
- do not silently remap historical events.

CRM customer-level coverage may remain a documented lower-fidelity limitation if the current canonical CRM association model genuinely lacks a direct customer denominator and Order 70 reports it truthfully rather than inventing precision.

## 10. Final regression gate

After the last code/test change run on the exact final tree:

```bash
pnpm install --frozen-lockfile
pnpm migration:validate
pnpm lint
pnpm typecheck
pnpm --filter @truvo/api test:data-quality
pnpm test
pnpm build
```

Report exact:

- focused data-quality passed/failed/skipped counts;
- runtime fixture passed/failed/skipped counts;
- full monorepo passed/failed/skipped counts;
- exact skip names/reasons.

Every Order 70 relevant test must have **0 skip**.

Unrelated pre-existing infrastructure skips may remain only if clearly enumerated and none cover Order 70 acceptance.

## 11. Commit gate

If closure changes code/tests:

- inspect final diff;
- commit the closure;
- report exact before/after hashes;
- report final `git status`.

Do not return `DONE` with relevant changes uncommitted.

## Definition of Done

Return `DONE` only when:

- the runtime fixture matrix is directly proven on populated disposable infrastructure;
- issue creation/update/resolution lifecycle is proven;
- stale vs rate-limited vs disconnected source semantics are proven;
- identity/context coverage numerators and denominators are proven;
- privacy suppression produces no reconstruction pressure;
- tenant isolation and repeated-evaluation idempotency are proven;
- duplicate delivery is distinguished truthfully from canonical duplicate defects/protected uniqueness;
- duplicate quality uses existing persisted natural-identity/idempotency evidence rather than a parallel ledger;
- scheduled evaluation is proven safe;
- Radar readiness returns concrete machine-readable inputs/reasons;
- migration 0012 clean bootstrap + second-run no-op pass;
- final repository gate passes after the last change with 0 relevant skip;
- closure is committed.

Do not start Order 80.

## Handoff

Use `/docs/exec/HANDOFF_TEMPLATE.md`.

Include:

- authoritative duplicate/idempotency evidence reused
- duplicate-delivery vs canonical-defect semantics
- exact runtime fixture matrix results
- issue lifecycle proof
- stale/rate-limit/disconnected proof
- identity/context exact coverage evidence
- privacy suppression proof
- tenant/idempotency proof
- scheduler proof
- readiness exact outputs
- migration bootstrap/no-op evidence
- exact focused/full test counts and skips
- final commit hash
- residual quality limitations

End with:

`TRUVO_CODEX_HANDOFF_END`
