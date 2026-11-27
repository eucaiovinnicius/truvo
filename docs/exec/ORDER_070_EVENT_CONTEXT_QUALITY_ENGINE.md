# ORDER 070 — EVENT & CONTEXT QUALITY ENGINE

**Priority:** P1
**Phase:** Foundation
**Status:** Ready / Build Ready
**Reuse:** Adapt legacy M14 quality/reconciliation primitives

## Goal

Turn Truvo's existing tracking/data-health primitives into a provider-neutral **Event + Context Quality Engine** that explains whether customer data is trustworthy enough for Radars.

The output must answer:

`what is wrong → where it comes from → how severe it is → what can be fixed → whether a Radar can safely proceed`

This is infrastructure for prediction confidence, not a new product headline.

## Preflight

Order 63 is DONE at:

`3c875d6125052068b95125389a714a456f995b94`

Inspect `git status` first and preserve named `ORDER_*.md` execution files.

Ignore stale `ACTIVE_WORK_ITEM.md`.

## Inspect first

- legacy M14 bot detection / reconciliation / discrepancy / data-health code
- canonical EventSchema + event ingestion
- Order 30 Customer Context
- Order 40 event→context projection
- Order 45 Identity Graph v2
- Order 50 Connector Framework
- Orders 60–63 connector checkpoints/source metadata
- commerce / CRM / billing / engagement canonical stores
- existing health/status APIs or UI
- observability metrics/runbooks
- existing safe-sample / redaction utilities

Adapt mature quality logic. Do not create a second parallel health engine.

## 1. Quality model

Implement deterministic, explainable quality checks across three layers:

### Event quality

At minimum:

- missing required identifiers
- malformed / unknown event names
- missing required event properties
- invalid property type/schema
- duplicate rate
- suspicious replay / repeated natural identity
- schema drift
- source timestamp anomalies where relevant

### Source / sync quality

At minimum:

- source disconnected / revoked
- stale sync/checkpoint
- repeated sync failure
- checkpoint not advancing when expected
- provider stream missing expected context
- source freshness by connector/stream

Do not label a quiet source "stale" merely because no business event occurred. Freshness must use connector/sync metadata and explicit expectations, not naive event inactivity.

### Customer-context quality

At minimum:

- identity match/resolution rate
- anonymous/unresolved share
- customer context coverage by dimension
- commerce coverage
- CRM coverage
- billing/subscription coverage
- engagement coverage
- acquisition/attribution coverage where available
- outcome-history coverage

A missing optional dimension must not become a blocker unless the consuming Radar explicitly requires it.

## 2. Persistent issue records

Persist provider-neutral issue records with enough information for API/UI and Radar readiness.

Each issue should include, as appropriate:

- workspace
- category
- severity
- status
- source / connector / stream
- affected canonical entity/event type
- stable issue key
- first_seen
- last_seen
- occurrence/sample count
- safe sample context
- remediation/action code
- machine-readable details

Requirements:

- idempotent upsert/re-observation
- issues can resolve when the condition disappears
- repeat occurrences update `last_seen`/counts rather than create endless duplicates
- workspace isolation
- no provider-specific columns in canonical issue core
- sample context must be redacted/minimized; never persist raw secrets or unnecessary PII

If legacy M14 already has a suitable issue model, adapt it rather than introducing duplicate tables.

## 3. Severity semantics

Use deterministic severity classes, e.g.:

- **Info** — useful context, no material readiness impact
- **Warning** — quality degradation; Radar may still run
- **Blocker/Critical** — data condition makes a specific readiness claim unsafe

Severity must be rule-driven and testable.

Do not turn every warning into a global blocker.

A blocker should identify **what capability/Radar requirement it blocks**.

## 4. Aggregate health outputs

Expose aggregate machine-readable outputs without hiding underlying issues.

At minimum provide:

- Data Health score/status
- Context Coverage score/status
- identity coverage
- source freshness summary
- duplicate/schema quality summary
- critical/blocking issue count
- warnings count
- last evaluation time

The aggregate must be deterministic from underlying rules/issues.

Do not present a single opaque score with no explainability.

If a numeric score is used, document:

- dimensions
- weights/rules
- caps/floors
- blocker override behavior
- missing-dimension behavior

Keep the scoring simple and stable in v1.

## 5. Context coverage by dimension

Define provider-neutral coverage dimensions aligned to Truvo's Customer Context Graph.

At minimum support measurable coverage for available dimensions such as:

- Identity
- Behavior / Events
- Commerce
- CRM / Account / Deal
- Billing / Subscription
- Engagement
- Acquisition / Attribution
- Outcomes

Coverage should be expressed with both:

- eligible denominator
- observed/usable numerator

Avoid meaningless percentages where no eligible denominator exists.

Example:

`billing coverage = customers expected to have billing context vs customers with usable billing context`

Do not penalize a workspace for not connecting a source category that is irrelevant to its configured Radar.

## 6. Identity quality

Use Identity Graph v2 as the authority.

Measure at minimum:

- resolvable identified-event share
- unresolved/anonymous share
- conflict rate where meaningful
- canonical customer linkage rate
- provider identifier coverage

Do not introduce local fuzzy identity matching.

Privacy-suppressed subjects must not count as "missing identity" defects that incentivize reconstruction.

## 7. Duplicate quality

Use natural/provider event identities already established by EventSchema/connectors.

Measure duplicate/replay pressure without double-counting accepted at-least-once delivery as a canonical business event.

Distinguish:

- duplicate delivery safely deduplicated
- duplicate canonical economic/event record created — true defect
- repeated legitimate events

A high provider retry volume may be a warning while canonical duplication is a blocker.

## 8. Schema drift / mapping assistance

Detect:

- unknown event name
- missing required field
- incompatible field type
- previously-observed field disappearing
- new provider/custom field
- connector mapping mismatch

The engine may produce a recommendation such as:

`map provider field X → canonical field Y`

but must **never silently apply semantic remapping**.

Any mapping/event semantic change requires explicit accepted configuration/approval.

Never rewrite historical events silently.

## 9. Freshness / stale sync

Use Connector Framework checkpoints, run history and connection health.

Different streams/providers may have different expected cadences.

At minimum distinguish:

- connected + healthy + recently synced
- temporarily delayed/rate-limited
- stale checkpoint
- repeated failure
- disconnected/revoked
- never synced / initial backfill incomplete

A provider rate-limit/backoff window must not immediately become a false blocker.

## 10. Radar readiness contract

Expose a provider-neutral service/API contract that Order 80 can consume.

For a requested Radar/target outcome definition, return machine-readable readiness inputs including at least:

- eligible customer count
- labeled/outcome event count
- positive outcome count where available
- historical window duration
- identity coverage
- required context-dimension coverage
- source freshness
- critical/blocking issues
- warnings
- readiness status
- reason/action codes

The Quality Engine does **not** create a Radar.

It must be able to explain:

`Ready`
or
`Not Ready because: insufficient purchase history + 41% identity coverage + Shopify sync stale`

Do not invent ML thresholds that belong to Order 90 unless current accepted specs define them.

Where model thresholds are not yet defined, expose raw readiness inputs rather than hardcoding future modeling policy.

## 11. Recommendations / actions

Each issue should map, where possible, to a concrete remediation code, for example:

- connect_source
- reconnect_source
- wait_for_backfill
- map_event
- map_field
- fix_tracking
- resolve_schema_drift
- improve_identity_capture
- wait_for_more_history
- investigate_duplicate_source

Recommendations must be explainable from the detected issue.

Do not auto-change tracking or mappings.

## 12. Evaluation execution

Implement a deliberate evaluation path.

At minimum support:

- on-demand workspace evaluation
- scheduled reevaluation through existing SchedulerService pattern
- targeted reevaluation after relevant connector/backfill state changes where the current architecture allows it cleanly

Requirements:

- tenant scoped
- idempotent
- leader-lock compatible
- safe under repeated ticks
- no second scheduler
- bounded query/load behavior

Do not scan unbounded raw history on every scheduler tick.

Use aggregates/windows/checkpoints where possible.

## 13. API surface

Expose the minimum provider-neutral API required for product consumption:

- current workspace quality summary
- active/resolved issues
- issue detail / remediation code
- context coverage dimensions
- Radar-readiness inputs for a supplied target/outcome requirement

Reuse existing auth/workspace guard patterns.

Do not redesign the full app shell/dashboard.

## Required runtime proof

Use disposable Postgres 16 plus Redis/ClickHouse only where the real affected path requires them.

Create deterministic fixtures for at least:

- missing identifier
- unknown event
- missing required property
- schema drift
- duplicate provider delivery safely deduped
- actual duplicate canonical defect detection if representable
- stale connector checkpoint
- rate-limited-but-not-stale source
- disconnected source
- low identity coverage
- low context coverage
- insufficient outcome history
- issue resolves after data/source correction
- tenant isolation
- privacy-suppressed identity does not create reconstruction pressure

Use real canonical/event/connector stores rather than pure object mocks for acceptance-critical paths.

## Compatibility guardrails

Preserve:

- EventSchema semantics
- raw event history
- connector checkpoints
- existing M14 compatible behavior where still valid
- Identity Graph authority
- Order 55 privacy guarantees
- connector idempotency/dedup
- existing source-specific health behavior that remains correct

No quality rule may mutate canonical data as a side effect.

## Acceptance

- [ ] legacy M14 quality primitives inspected/reused where appropriate
- [ ] deterministic event/source/context checks implemented
- [ ] provider-neutral issue persistence exists/reused
- [ ] issue lifecycle first_seen/last_seen/resolution proven
- [ ] safe sample/redaction proven
- [ ] context coverage by dimension implemented
- [ ] identity coverage uses Identity Graph v2
- [ ] duplicate delivery vs duplicate canonical defect distinguished
- [ ] schema drift detected without silent remapping
- [ ] source freshness uses connector/checkpoint health
- [ ] rate-limit/backoff does not create false stale blocker
- [ ] aggregate Data Health / Context Coverage explainable
- [ ] Radar readiness inputs exposed machine-readably
- [ ] warnings vs blockers differentiated
- [ ] remediation/action codes exposed
- [ ] scheduled/on-demand evaluation idempotent + tenant scoped
- [ ] privacy suppression does not create reconstruction recommendations
- [ ] API/auth/workspace isolation proven
- [ ] relevant runtime tests have 0 skip
- [ ] `pnpm migration:validate` PASS if migrations change
- [ ] `pnpm lint` PASS
- [ ] `pnpm typecheck` PASS
- [ ] `pnpm test` PASS
- [ ] `pnpm build` PASS

## Out of scope

Do not implement:

- Create Radar UI
- propensity/model training
- ML feature store
- MLOps/model registry
- Revenue Opportunities
- NBA
- automatic semantic remapping
- fuzzy identity
- broad dashboard redesign
- provider-specific quality engines

If the existing M14 implementation exposes a genuine provider-neutral defect, fix the smallest defect and add regression coverage.

## Handoff

Use `/docs/exec/HANDOFF_TEMPLATE.md`.

Include:

- M14 code reused/adapted
- issue schema/lifecycle
- quality rules + severity semantics
- score/aggregate derivation
- context-coverage dimensions
- freshness/checkpoint logic
- duplicate/schema-drift handling
- Radar-readiness contract
- remediation/action codes
- privacy/tenant evidence
- migrations if any
- exact runtime test results
- exact final regression results
- residual quality limitations

Do not start Order 80.

End with:

`TRUVO_CODEX_HANDOFF_END`
