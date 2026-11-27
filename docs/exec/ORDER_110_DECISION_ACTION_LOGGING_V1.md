# ORDER 110 — DECISION & ACTION LOGGING V1

**Execution Order:** 110  
**Work Item:** Decision & Action Logging  
**Phase:** MVP  
**Priority:** P1  
**Reuse Strategy:** Adapt  
**Expected Result:** `DONE`

## Mission

Build the durable observational learning ledger:

`prediction → decision → action execution → exposure → outcome → reward`

The system must preserve what Truvo knew at decision time, what actions were eligible, what was chosen, what was executed, whether exposure was observed, and what target outcome/reward occurred later.

This Order does **not** prove causality and must not implement experiment assignment, uplift, incrementality, contextual bandits or NBA optimization.

## Baseline

Start from exact commit:

`5f132a2d77567218b2033930a65dd7004415bec5`

Preflight:

```bash
git status
git rev-parse HEAD
git show --stat --oneline HEAD
git log -5 --oneline
```

Stop on baseline mismatch.

Named `docs/exec/ORDER_*.md` files are authoritative. Ignore stale `ACTIVE_WORK_ITEM.md`. Do not start Order 120.

## Reuse

Reuse Orders 90/95/100 foundations:

- Radar definitions/versioning
- model registry/model versions
- propensity score batches/provenance
- Revenue Opportunity batches/rows
- Order 100 activation provenance/correlation IDs
- Connector Framework
- `integration_out_logs` / outbound logging
- `ai_recommendations` primitives where structurally useful
- Customer Context / Identity Graph
- privacy/erasure/suppression
- AuditService
- scheduler + leader lock
- canonical outcomes
- workspace/auth/observability patterns

Do not create a parallel activation system, re-score customers or copy full feature vectors.

## Execute all phases

Execute integrally:

1. Domain/schema + invariants
2. Context snapshot + Decision creation
3. Action taxonomy + execution
4. Exposure correlation
5. Reward/outcome observation
6. Identity/privacy/immutability
7. Query + learning dataset
8. Order 100 activation integration
9. Runtime/concurrency/tenant/scale
10. Minimal operational UI
11. Final regression/build/commit

Do not stop after a single phase unless there is a real external blocker.

---

# A — DOMAIN / SCHEMA

## Decision

Persist immutable/versioned per-customer Decision records with:

- stable `decision_id`
- workspace/customer
- Radar + Radar definition version
- model version
- score batch + customer score
- Opportunity batch/row when applicable
- target outcome
- policy version
- context snapshot ref/version
- exact eligible actions
- selected action
- decision trigger/source
- timestamps/correlation

For Truvo AI-driven decisions, missing prediction provenance fails closed.

Retrying one action is not a new Decision. A genuinely new later recommendation is.

Historical Decision core is immutable after creation. Identity/model/Radar/customer-state changes never rewrite it.

## Action taxonomy

Typed and versioned. MVP must include:

- `do_nothing`
- `send_audience` / activation equivalent
- only other action types already cleanly supported by Connector Framework

No broad NBA taxonomy.

`do_nothing` must be first-class: Decision exists, no provider execution, no exposure, reward window may still be observed later.

## Suggested persistence

Adapt names to repository conventions:

- `decision_records`
- `decision_context_snapshots`
- `decision_eligible_actions`
- `action_definitions/action_versions`
- `action_executions`
- `exposure_observations`
- `reward_observations`

Use typed/indexed columns for provenance. Bounded immutable JSONB is acceptable for small snapshots/action sets.

## DB invariants

Add additive Postgres migration(s) after 0021 as needed.

Enforce workspace ownership, provenance FKs, Decision uniqueness/idempotency, execution idempotency, exposure/reward relationships and valid state checks.

Prove PG16 zero→latest, existing Order 90/95/100 compatibility and second migration run no-op/current.

No ClickHouse unless real evidence requires it.

---

# B — CONTEXT SNAPSHOT + DECISION CREATION

A Decision must preserve what was known **at decision time**. Never query current customer state later and call it the original context.

Use a bounded versioned snapshot with categories equivalent to:

- prediction
- customer_state
- commercial_context
- engagement_context
- destination_context
- eligibility

Include probability, band, model/score time, signals and Opportunity expected value/revenue when available; selected relevant traits/state; and decision-time destination capability/availability.

No secrets, no full event history, minimal raw PII.

Persist snapshot schema version, timestamp and source-version refs.

Create safe workspace-scoped service/API equivalents for create/read/list. Server must revalidate immutable provenance; clients cannot spoof model/customer/Opportunity refs.

Decision creation is idempotent for the same logical request. Persist truthful trigger/source such as `manual_user_action`, `system_recommendation`, `scheduled_rule`, `api`. Current manual Order 100 activation must not be mislabeled AI-selected.

---

# C — ACTION EXECUTION

Action parameters are provider-neutral and allowlisted: destination connection, capability, selection reference and bounded metadata. Never accept arbitrary provider payload JSON as a generic action.

Support execution states appropriate to current Connector Framework, equivalent to:

`queued → attempting → succeeded / partially_succeeded / failed / unknown / cancelled`

Persist:

- Decision ID
- action type/version
- destination
- idempotency key
- attempt history
- correlation ID
- safe provider remote IDs
- timestamps/status
- sanitized failure category
- requested/deliverable/succeeded/excluded/rejected counts for bulk actions

Never store secrets/raw unsafe provider bodies.

Integrate coherently with `integration_out_logs` or equivalent. Do not create two contradictory execution histories.

Retry proof: one Decision + one logical execution, timeout/unknown then retry, no duplicate remote operation, attempts traceable.

Do-nothing proof: no outbound provider call and no accidental execution.

Errors must be sanitized; add secret/token/PII-like regression fixtures.

---

# D — EXPOSURE CORRELATION

Exposure is evidence of delivery/receipt, distinct from generic engagement.

Use only supported provider-neutral semantics, e.g.:

- sent
- delivered
- impression
- audience_membership_confirmed
- unknown / not_observed

Preserve meaningful open/click engagement separately when canonical taxonomy supports it.

Propagate `decision_id` through Connector metadata/provider payload where safe/supported. Otherwise retain local correlation plus remote message/campaign/audience/delivery IDs.

Implement canonical/provider event correlation back to:

`event → action_execution → decision`

Duplicate provider/canonical events must not create duplicate logical exposure observations.

Preserve provider event time and ingestion time. Never fabricate exposure when evidence is absent.

---

# E — REWARD / OUTCOME OBSERVATION

Freeze the Radar target outcome and reward window with the Decision. Historical Decisions never use later-modified Radar settings.

Define one exact documented reward interval/anchor consistent with current Radar semantics.

Use canonical target outcome events only:

- same workspace
- correct customer/identity graph semantics
- exact target
- valid event time

Implement a versioned MVP reward function supporting at least:

- target occurrence count
- observed target value sum when monetary semantics are valid

Persist count, monetary value/currency, first/last outcome time, reward-window end, completeness/finality and reward-function version.

Observed Reward is **not** Expected Revenue:

- Expected Revenue = prediction-time estimate
- Observed Reward = later actual outcome/value

Do not mix currencies or do live FX.

Decision remains immutable. Reward may evolve while its window is open; use append-only observation versions or controlled aggregate + audit history. Finalized reward cannot be silently rewritten.

Reuse the existing leader-locked scheduler to reconcile open reward windows and finalize expired ones. If canonical event ingestion can efficiently update rewards, use it with scheduler as reconciliation/finality safety net.

Test:

- inside window
- lower/upper boundaries
- after window
- multiple outcomes
- monetary aggregation
- mixed currency
- no outcome
- duplicate event
- late-arriving event with valid event time
- finality/correction behavior

Zero finalized outcome must be distinct from incomplete/open reward.

---

# F — IDENTITY / PRIVACY

Identity merge never rewrites original Decision identity. Preserve original reference and resolvable current canonical reference separately.

Runtime:

1. Decision created for A
2. A merges into B
3. target outcome arrives under B/canonical alias
4. reward associates if Identity Graph says same person
5. original A provenance remains immutable

If deterministic unmerge support exists, historical Decision remains unchanged.

Integrate new tables into Order 55 privacy/erasure/suppression. Minimize copied PII. After erasure, forbidden PII is not retrievable from Decision/execution/exposure/reward or learning datasets.

If customer becomes suppressed after Decision but before execution, historical Decision stays but current execution is blocked/excluded by privacy checks.

Tenant matrix with overlapping-looking IDs: workspace A cannot create/read/execute/expose/reward/export B data or infer B provider identifiers.

---

# G — QUERY + LEARNING DATASET

Provide safe Decision detail including:

- immutable provenance
- context snapshot summary
- eligible/chosen action
- execution attempts
- exposure state/events
- reward observation/finality

No secrets/raw provider bodies/full feature vector.

Provide cursor-paginated list with allowlisted filters:

- Radar
- model version
- policy version
- chosen action
- execution status
- exposure state
- reward open/final
- decision time range

Create internal/query/exportable learning rows containing:

`decision_id + decision-time context + model/score + eligible action set + chosen action + execution + exposure + reward + timestamps`

Avoid unnecessary raw PII.

Point-in-time truth test: Decision created with context X; current customer changes to Y; learning dataset still returns historical X.

Open reward is never silently treated as zero. Future learning can filter `reward_final=true`.

If export is added, reuse bounded/privacy-safe Order 100 patterns.

Use ~10k Decisions where practical to prove indexed pagination/bounded queries and no obvious N+1.

---

# H — ORDER 100 ACTIVATION INTEGRATION

Every **new** Truvo-driven Revenue Opportunity activation must create Decision records before provider execution without breaking Order 100 APIs.

Canonical chain:

`Opportunity selection → Decision → chosen action snapshot → action execution → Connector Framework → provider result → exposure → reward`

SPEC-12 requires per-customer Decision ledger. Bulk activation of N customers creates N customer Decisions, grouped under shared activation/Decision batch correlation if useful.

Use bulk/chunked inserts. One shared provider operation may map to many Decisions without duplicating huge provider result blobs.

Replay of the same logical activation must reuse the logical Decision batch/per-customer Decisions and not duplicate remote action. A deliberate new later activation produces new Decisions.

Partial provider results must preserve truthful per-customer accepted/excluded/rejected outcome. Rejected customers are not exposed.

Provide an internal/runtime `do_nothing` Decision path without creating unnecessary NBA UI.

Do not fabricate historical Decisions for old activations unless exact Decision-time context is reconstructible. Historical Order 100 activation rows without Decision IDs remain compatible/readable.

---

# I — RUNTIME / CONCURRENCY / SCALE

Required golden runtime:

`customer → active Radar/model/score → Opportunity → Decision → Connector execution → provider remote ID → exposure event → canonical target outcome → reward finalization`

Assert exact version/reference chain.

SPEC requires Decision→Klaviyo execution→engagement/outcome correlation. Use deterministic Klaviyo harness if available; otherwise a deterministic real Connector Framework adapter with equivalent correlation semantics. Do not require production provider credentials.

Also prove:

- retry without duplicate Decision/remote action
- successful execution with no exposure stays unknown/not_observed
- do_nothing
- Decision remains tied to M1 after M2 promotion
- context snapshot X after current state changes to Y
- reward window boundaries
- identity merge
- tenant isolation
- concurrent same-idempotency Decision creation → one logical Decision
- event-driven + scheduler reward race → no double count
- >=10k Decision bulk creation/query/reward reconciliation
- DB failure between Decision/execution
- connector failure
- duplicate canonical event
- scheduler retry
- Redis/leader-lock unavailable
- destination disconnect after Decision

Use DB constraints/transactions, not sleep-based correctness.

---

# J — MINIMAL OPERATIONAL UI

This Order is mainly infrastructure; do not build a large analytics dashboard.

Revenue Opportunities activation result should safely expose/reference:

- Decision batch/reference
- Decision count
- execution/correlation status

If current admin/internal patterns make it cheap, add a small Decision detail view with Radar/model/policy, chosen action, execution, exposure and reward. No raw snapshot JSON/secrets for normal users.

Use observational wording: `Decision recorded`, `Action sent`, `Delivery observed`, `Outcome observed`. Never causal wording.

If UI changes, cover loading/error/success and Decision provenance. Existing browser harness should assert Decision count/ID after Opportunity activation where practical.

---

# K — FINAL VALIDATION / COMMIT

Create focused repository command:

```bash
pnpm test:decisions
```

It must cover acceptance-critical unit + real Postgres/Redis/Connector runtime. No Order 110 relevant skips.

After the **last source/config/test change** run:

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

Run affected web/browser/worker tests too.

Report separately:

- Decision domain/schema
- Decision PG runtime
- execution
- exposure
- reward
- identity/privacy
- tenant
- Order 100 integration
- concurrency/10k scale
- UI/browser if changed
- propensity regression
- model-registry regression
- opportunities regression
- full monorepo

Every Order 110 relevant test: `0 fail / 0 skip`.

Before commit:

```bash
git diff --check
git diff
git status
```

Remove secrets, raw provider dumps, test artifacts, `.only`, `.skip`, debug files and unrelated Order 120 work.

Commit all relevant changes and report exact final SHA/status.

---

# Additional mandatory semantics

- Decision is historical fact; execution, exposure and reward have separate states.
- Action taxonomy is versioned; old meaning is never rewritten.
- Provider errors/logs are sanitized.
- Reuse AuditService for meaningful lifecycle events.
- Add low-cardinality observability metrics where patterns exist.
- Bulk activation may have a shared `decision_batch_id`, but per-customer `decision_id` remains canonical learning unit.
- Decision-time eligible action remains historical even if suppression/destination state changes before execution.
- Exposure source confidence may distinguish provider-confirmed/canonical/unknown; avoid unsupported inference.
- Preserve sent/delivered/opened/clicked distinctions when available.
- Outcome after Decision but before exposure is recorded truthfully; never reshape timeline to suggest causality.
- Define deterministic late-event/finality/correction policy; corrections cannot silently rewrite finalized history.
- Canonical outcome replay cannot double reward.
- Post-decision execution/exposure/reward must be separated from Decision-time context in learning export to prevent leakage.
- Reuse existing retention rules; do not invent indefinite PII retention.
- Do not backfill Decisions if original context cannot be proven.
- Deployment must be additive and rollback-safe.

## Golden provenance example

Prove a chain equivalent to:

```text
Workspace W
Customer C42
Radar R
Radar definition v3
Model M7
Score batch SB12
Opportunity batch OB13
Opportunity O42
Decision D99
Policy manual-opportunity-action-v1
Action send_audience v1
Execution EX21
Provider remote audience A555
Exposure E8
Target purchase P77
Reward observation RW9
Observed value 149.90 BRL
Reward final = true
```

Also prove no-exposure, do_nothing and timeout→retry cases.

# Definition of Done

Return `DONE` only when:

- stable immutable Decision identity/provenance exists
- exact Radar/model/score/Opportunity/context chain exists
- eligible actions + typed/versioned chosen action exist
- `do_nothing` works
- Connector activation is Decision-aware
- retry/idempotency/provider correlation/partial failure work
- exposure correlation + unknown/no-exposure work
- frozen reward window + outcome/value/finality semantics work
- identity merge/privacy/tenant isolation work
- Decision detail/list + point-in-time learning dataset work
- every new Truvo-driven Opportunity activation creates efficient per-customer Decisions
- golden path/retry/no-exposure/do_nothing/model preservation/reward boundaries/identity merge/concurrency/10k scale are proven
- migrations zero→latest/no-op pass
- propensity/model-registry/opportunities/decisions suites pass
- lint/typecheck/full test/build pass
- all Order 110 relevant skips = 0
- implementation is committed

Do not start Order 120.

# Handoff

Use `/docs/exec/HANDOFF_TEMPLATE.md`.

Include:

- exact full before/after SHAs
- final schema/FKs/indexes/migration
- immutable vs operationally mutable fields
- Decision ID/idempotency/policy/context snapshot/eligible actions/do_nothing
- action taxonomy/Connector integration/retry/partial failure
- exposure taxonomy/correlation/Decision ID propagation/no-exposure
- reward anchor/window/function/currency/finality/lateness/correction
- identity merge/unmerge/suppression/erasure/retention/tenant proof
- learning dataset + point-in-time truth + scale
- Order 100 activation → per-customer Decisions + bulk/replay counts
- exact runtime/regression/full pass/fail/skip totals
- genuine residual Order 110 limitations only

Do not list experimentation, uplift or NBA optimization as Order 110 defects; those are future scope.

End exactly with:

`TRUVO_CODEX_HANDOFF_END`
