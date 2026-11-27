# ORDER 080 — RADAR RUNTIME + LIFECYCLE CLOSURE 03

**Execution Order:** 80  
**Work Item:** Create Radar v1 — Backend Runtime & Lifecycle Finalization  
**Priority:** P0  
**Phase:** MVP  
**Expected Result:** `PARTIAL` if all backend/runtime gates pass, because UI/e2e remains intentionally out of scope  
**Do not start:** Order 90

---

# 0. Purpose of this closure

This is the final backend/runtime hardening pass for **Create Radar v1**.

The objective is not to add product scope or redesign the Radar architecture.

The objective is to prove that the existing Radar backend is:

- durable;
- workspace isolated;
- version safe;
- concurrency safe;
- deterministic;
- idempotent;
- migration safe;
- readiness truthful;
- training-boundary safe;
- suitable for the final UI/e2e closure.

At successful completion of this work item, the only remaining Order 80 blockers should be:

1. guided Create Radar UI;
2. Radar list/detail product surfaces;
3. explicit user-facing UX states;
4. purchase-Radar frontend/e2e;
5. not-ready frontend/e2e.

Everything else required by SPEC-9 must be backend/runtime proven.

---

# 1. Repository starting point

Start from exact commit:

`23500558c63e6c0feaa4f9003c0323ed2839c88c`

Before editing, run:

```bash
git status
git rev-parse HEAD
git show --stat --oneline HEAD
git log -5 --oneline
```

Expected:

```text
HEAD = 23500558c63e6c0feaa4f9003c0323ed2839c88c
```

Preserve:

- user-created `docs/exec/ORDER_*.md` files;
- unrelated local docs;
- unrelated worktree content;
- existing migration history;
- existing connector/context/quality behavior.

Do not reset, clean or remove unrelated user files.

Named `ORDER_*.md` files are authoritative execution instructions.

Ignore stale `ACTIVE_WORK_ITEM.md`.

---

# 2. Current Radar implementation that must be preserved

The following is already implemented and should not be rebuilt unless direct runtime proof exposes a correctness defect.

## 2.1 Radar domain

Already present:

- workspace-scoped Radar persistence;
- stable Radar IDs;
- immutable Radar definition versions;
- bounded prediction windows:
  - 7 days;
  - 14 days;
  - 30 days;
  - 60 days;
- canonical target outcome references;
- semantic PATCH creates a new definition version;
- cosmetic rename does not create a definition version;
- durable training-request records;
- Radar lifecycle/status fields.

## 2.2 Audience AST

Already present:

- identifiable audience;
- canonical trait equality;
- canonical outcome occurrence;
- `AND`;
- `OR`;
- server-side validation;
- server-side evaluation;
- JSON-serializable/versioned AST;
- no raw SQL;
- no arbitrary table/column references;
- no arbitrary JSON paths;
- malicious trait keys rejected.

Do not broaden the audience language in this closure.

Do not add:

- free-form SQL;
- generic query builder syntax;
- regex predicates;
- arbitrary expression evaluation;
- provider-specific audience expressions;
- unbounded historical predicates.

## 2.3 Radar metadata APIs

Already present:

- selectable canonical target outcomes;
- audience grammar metadata;
- activation destination candidate metadata.

Preserve these contracts unless a runtime defect requires a minimal fix.

## 2.4 Order 70 integration

Order 70 remains the quality/readiness authority.

Radar may compose additional target/audience/window-specific readiness policy, but must not create a parallel quality engine.

## 2.5 Migration history

Existing Radar migrations:

- `0013_fluffy_lilith.sql`
- `0014_skinny_nightshade.sql`

Migration 0014 adds the one-training-request-per-Radar-definition uniqueness invariant.

Do not rewrite historical migrations unless the repository migration framework explicitly requires a metadata correction and the change is proven safe.

Prefer additive migrations only.

---

# 3. Current known incomplete state

The previous handoff is explicitly `PARTIAL`.

Known unresolved issues:

1. the Postgres runtime suite failed before final rerun;
2. a JSON/raw-definition normalization issue was found;
3. a code fix was committed but not runtime-proven afterward;
4. test cleanup is not guaranteed after assertion failure;
5. lifecycle matrix is incomplete;
6. training concurrency is not fully runtime-proven;
7. stale-definition and late-result behavior is incomplete;
8. internal training-result contract needs complete runtime coverage;
9. readiness matrix is incomplete;
10. tenant isolation is incomplete;
11. migration clean bootstrap/second-run no-op is incomplete;
12. final frozen-install/full-regression gate was not run.

This closure must finish all of those.

---

# 4. Non-goals

Do not implement any of the following:

- guided Create Radar frontend;
- Radar list UI;
- Radar detail UI;
- Playwright/browser e2e;
- Python ML worker;
- feature engineering pipeline;
- training dataset generation;
- temporal labels;
- logistic regression;
- LightGBM;
- model artifacts;
- model registry;
- MLOps orchestration;
- propensity scores;
- Revenue Opportunities;
- NBA;
- activation execution;
- Klaviyo campaign/send;
- HubSpot writeback triggered by Radar;
- autonomous action execution.

Tests may use a deterministic fake model reference such as:

```text
model-test-radar-123-v1
```

only to prove lifecycle/version semantics.

That fake reference must never be presented as a real trained model.

---

# 5. Runtime test infrastructure requirements

The runtime suite must be reliable before functional assertions are expanded.

## 5.1 PostgreSQL

Use disposable PostgreSQL 16.

Requirements:

- clean startup;
- migrations applied from zero;
- deterministic database URL;
- deterministic teardown;
- no dependency on developer machine state;
- no reuse of a dirty local database;
- no production/staging data.

## 5.2 Redis

Do not add Redis unless the exact tested Radar backend path requires it.

If training request persistence is database-only in Order 80, keep the proof Postgres-only.

Do not introduce new infrastructure merely to make tests look more “integration-like.”

## 5.3 Test teardown

Every runtime test/harness must guarantee cleanup.

Use `try/finally`, `after`, `afterEach`, or equivalent repository-safe cleanup.

Always close:

- database pools;
- spawned processes;
- test containers;
- temporary servers;
- open file handles if created.

Never use:

```ts
process.exit(...)
```

to hide leaked handles.

A failing assertion must still tear down infrastructure.

The runtime command must naturally terminate.

---

# 6. JSON / persisted Radar definition normalization

The previous runtime execution exposed an important persistence boundary issue:

a JSON Radar definition may come from one DB access path as a parsed object and another raw SQL path as a string.

This must be normalized centrally.

## 6.1 Required invariant

Every service that consumes a Radar definition must receive the same canonical in-memory representation regardless of how the DB driver returned JSON.

Expected shape example:

```ts
{
  version: 1,
  targetOutcome: ...,
  audience: ...,
  predictionWindowDays: 30,
  ...
}
```

not sometimes:

```ts
"{\"version\":1,\"audience\":...}"
```

## 6.2 Required proof

Using real Postgres:

1. create Radar through normal service/API boundary;
2. persist current definition;
3. reload through the DB read path used by:
   - `get`;
   - `validate`;
   - `train`;
   - training-result processing;
4. assert same canonical object shape;
5. run audience evaluation after reload;
6. run readiness validation after reload;
7. run train boundary after reload.

## 6.3 Malformed persisted JSON

If malformed JSON is encountered:

- fail closed;
- return safe internal/domain error;
- do not execute/query arbitrary text;
- do not coerce malformed strings into a valid audience;
- do not silently fall back to “all customers.”

Add direct regression coverage.

## 6.4 Centralization

Do not scatter repeated:

```ts
typeof value === 'string' ? JSON.parse(value) : value
```

across unrelated methods.

Prefer one repository/domain normalization boundary.

---

# 7. Populated audience runtime fixture

Build a deterministic, workspace-isolated fixture.

## 7.1 Workspace A

Create four canonical subjects.

### A1

- identified;
- canonical trait `country = "BR"`;
- purchase outcome exists.

### A2

- identified;
- canonical trait `country = "BR"`;
- purchase outcome does not exist.

### A3

- identified;
- canonical trait `country = "US"`;
- purchase outcome exists.

### A4

- unresolved / not eligible for default identified audience.

## 7.2 Workspace B

Create similar data intentionally:

- overlapping trait key `country`;
- same values `BR` and `US`;
- same canonical outcome name/reference shape where allowed;
- overlapping provider-like IDs if schema allows.

The purpose is to prove workspace isolation, not uniqueness by accidental globally distinct test strings.

---

# 8. Exact audience count assertions

Using the fixture above, prove exact counts.

Expected Workspace A counts:

```text
Identifiable audience = 3
country = BR = 2
purchase occurred = 2
AND(country = BR, purchase) = 1
OR(country = BR, purchase) = 3
```

If the repository’s legitimate canonical eligibility semantics require a slightly different fixture, modify fixture inputs, not assertions into vague ranges.

Do not use:

```ts
expect(count).toBeGreaterThan(0)
```

Use exact deterministic counts.

## 8.1 Reload proof

Each audience count must be tested after the Radar/audience AST is read back from Postgres.

Do not only evaluate the in-memory create request object.

## 8.2 Determinism

Evaluate each AST twice without data changes.

Assert identical counts.

## 8.3 Tenant isolation

Workspace B rows must never affect Workspace A counts.

---

# 9. Trait predicate semantics

Current v1 trait predicate uses exact canonical JSON equality.

Preserve that limited semantics.

## 9.1 Required type proofs

Test at least:

- string equality;
- boolean equality if canonical trait store supports boolean values;
- numeric equality if canonical trait store supports stable numeric JSON semantics;
- missing key;
- null if null is valid in the canonical trait model.

Do not add `<`, `>`, `contains`, regex or broad comparison operators in this closure.

## 9.2 Current trait authority

If multiple trait observations exist historically, determine and document which current canonical value is authoritative.

The audience evaluator must not accidentally match stale historical values if the canonical trait layer has a current-value rule.

Required runtime scenario:

1. customer trait `country = US`;
2. later canonical current trait becomes `BR`;
3. evaluate `country = BR`;
4. customer must match according to current canonical semantics;
5. evaluate `country = US`;
6. customer must not match if old value is no longer current.

Do not invent event-sourcing behavior inconsistent with the existing Customer Context contract.

## 9.3 Privacy

Order 55 privacy behavior remains authoritative.

A privacy-erased/suppressed subject must not be reconstructed into a Radar audience by stale traits or identifiers.

Add proof where supported by current canonical privacy state.

---

# 10. Audience AST security regression

Run direct negative tests for:

- raw SQL string;
- `SELECT ...`;
- `DROP TABLE ...`;
- arbitrary table name;
- arbitrary column name;
- arbitrary JSON path;
- malicious trait key;
- invalid operator;
- operator/type mismatch;
- unsupported AST node;
- excessive malformed nesting if validator has bounded recursion/depth.

Do not require generic WAF logic.

The server-side AST schema/registry must be enough to reject these.

The runtime DB must remain intact after all malicious payload tests.

---

# 11. Activation destination persistence semantics

The Radar definition may optionally reference an activation destination.

This is metadata only.

No activation is executed in Order 80.

## 11.1 Required destination identity

Persist stable provider-neutral reference(s), such as:

- connector connection ID;
- capability identifier;
- optional display metadata if currently supported.

Do not persist:

- access token;
- refresh token;
- provider API secret;
- provider-specific mutable credentials;
- raw provider payloads.

## 11.2 Same-workspace validation

A Radar in workspace A may only reference a connection owned by workspace A.

Direct runtime proof required.

## 11.3 Capability validation

Connection must declare a destination/activation capability appropriate to the metadata.

Examples:

- Klaviyo destination-capable connection: valid;
- Stripe source-only connector: invalid;
- read-only connector: invalid.

Use the actual Connector Framework capability model.

Do not hardcode provider names if the capability registry already exists.

## 11.4 Disconnected connection semantics

A disconnected optional activation destination must not automatically make the Radar untrainable.

Expected product truth:

```text
Data/model readiness: may still be Ready
Activation readiness: unavailable/warning
```

unless the existing accepted spec explicitly makes destination mandatory, which current Order 80 does not.

Required runtime assertion:

- Radar can validate as trainable;
- destination metadata surfaces a warning/state;
- no outbound call occurs.

## 11.5 Missing/deleted destination

After Radar creation, simulate destination deletion/unavailability using the real persisted connector state.

Radar must not corrupt or retarget silently.

Return explicit metadata such as:

```text
activation_destination_unavailable
```

or repository-equivalent reason code.

No automatic substitution.

---

# 12. Activation destination and definition versioning

Inspect the current implementation and choose one consistent behavior.

## Option A — semantic definition metadata

If activation destination is part of the immutable Radar definition:

- destination change creates a new Radar definition version.

## Option B — non-model operational metadata

If destination is deliberately outside model semantics:

- destination change does not invalidate the prediction model definition.

Do not mix both.

The current implementation determines the expected behavior.

Write runtime tests that lock this behavior.

Document the rationale in the handoff.

---

# 13. Lifecycle state machine

The Radar lifecycle must be centralized and enforced server-side.

Required main path:

```text
draft
  ↓
validating_data
  ↓
ready_to_train
  ↓
training
  ↓
active
```

Required side states:

```text
insufficient_data
failed
paused
archived
```

---

# 14. Required lifecycle transitions

Directly test each supported transition.

## 14.1 Create

```text
create → draft
```

Client cannot create directly as:

- active;
- training;
- ready_to_train.

## 14.2 Validate — success

```text
draft → validating_data → ready_to_train
```

Readiness evidence must be persisted/read consistently with current contract.

## 14.3 Validate — failure

```text
draft → validating_data → insufficient_data
```

Blockers/reasons must remain available.

## 14.4 Revalidation after data correction

```text
insufficient_data → validating_data → ready_to_train
```

No need to create a new Radar just because data improved.

## 14.5 Train request

```text
ready_to_train → training
```

Only after durable request acceptance.

Do not transition to training before persistence succeeds.

## 14.6 Successful result

```text
training → active
```

Only for a current compatible definition and valid model reference.

## 14.7 Failed result

```text
training → failed
```

Store safe failure metadata.

## 14.8 Pause

Test only supported source states.

Example if current contract allows:

```text
active → paused
```

Do not invent unsupported pause semantics for draft/archived.

## 14.9 Archive

Archive must be deliberate and non-destructive.

Historical Radar definitions and training requests remain queryable internally.

Archived Radar cannot train.

## 14.10 Illegal transitions

At minimum reject:

- draft → active;
- insufficient_data → active;
- archived → training;
- archived → active;
- active → ready_to_train via arbitrary status PATCH;
- client-controlled arbitrary status mutation.

Use deterministic domain errors.

---

# 15. Lifecycle concurrency

Lifecycle correctness must hold under concurrent writes.

Do not rely only on sequential tests.

Use DB transaction/constraint semantics.

At minimum test:

- two concurrent train requests;
- semantic edit racing with train request;
- late training result after definition change.

No arbitrary sleeps as correctness mechanism.

Use:

- `Promise.all`;
- barriers;
- transaction ordering;
- deterministic DB constraints;
- row/version locks if existing architecture uses them.

---

# 16. One training request per Radar definition

Migration `0014_skinny_nightshade.sql` is intended to make this invariant durable.

Required invariant:

```text
For one workspace + Radar + Radar definition version:
there is at most one durable logical training request.
```

## 16.1 Same idempotency key replay

Call train twice with the same request/idempotency key.

Assert:

- one DB row;
- stable request ID returned/reused;
- no duplicate state transition;
- no uncaught DB unique violation.

## 16.2 Different request keys, same definition

If the DB invariant is one request total per definition, different keys must still not create two durable requests.

Assert deterministic behavior.

If accepted design is one active request per definition but historical retry rows are allowed, then the migration must match that design. Do not silently reinterpret the invariant.

## 16.3 Concurrent requests

Launch two train calls concurrently.

Assert:

```text
training_requests rows for definition = 1
Radar status = training
```

The losing path must return a safe idempotent/conflict result.

Do not leak raw PostgreSQL constraint messages to public API.

---

# 17. Train request durable boundary

Order 80 does not train a model.

The train endpoint/service must only create a durable request boundary.

Required request identity:

- workspace ID;
- Radar ID;
- Radar definition version;
- request ID;
- idempotency key or equivalent;
- created timestamp;
- status;
- correlation metadata where used.

If an outbox/queue intent exists, ensure it is not duplicated.

Do not create Python/model behavior.

---

# 18. Internal training-result contract

Implement/prove a narrow internal service boundary for Order 90.

This is not a public “upload model” endpoint.

Minimum input:

```text
workspace_id
radar_id
radar_definition_version
training_request_id
result_status
model_version_reference (success only)
failure_category (failure only)
safe_failure_message (optional)
```

---

# 19. Training-result success validation

A success may activate the Radar only if all are true:

1. training request exists;
2. request belongs to the supplied workspace;
3. request belongs to supplied Radar;
4. request definition version equals supplied version;
5. supplied version is still current Radar definition;
6. Radar is currently in a compatible training state;
7. model reference is non-empty;
8. result has not already been accepted in a conflicting way.

If any condition fails:

- reject safely;
- do not activate;
- do not overwrite current model reference.

---

# 20. Training-result failure validation

A failure result must:

- identify the exact training request;
- affect only the matching Radar/definition;
- write safe failure category;
- avoid raw secrets/stacks;
- not overwrite a newer Radar definition’s current state.

If a stale old-definition failure arrives after N+1 is current:

- retain history if the schema supports it;
- do not mark N+1 `failed`.

---

# 21. Stale definition invariant

This is one of the most important Order 80 contracts.

A model belongs to one Radar definition/version.

Never reuse it silently for another definition.

---

# 22. Scenario: validated N then edited to N+1

Required runtime sequence:

1. Radar definition N exists;
2. validate N;
3. N becomes `ready_to_train`;
4. semantic PATCH changes:
   - audience; or
   - target; or
   - window; or
   - optimization semantic metadata;
5. new definition N+1 created;
6. N+1 becomes current;
7. attempt to train stale N.

Expected:

- request rejected;
- no new training request for N from current Radar command;
- N+1 remains current;
- N readiness does not authorize N+1.

---

# 23. Scenario: N training, then N+1 created, then late success for N

Sequence:

1. N = current;
2. N becomes `training`;
3. semantic edit creates N+1;
4. N+1 becomes current;
5. success result for N arrives.

Expected:

- historical success may remain associated with N/request;
- N model reference must not become current model for N+1;
- N+1 does not become `active`;
- N+1 remains stale/unvalidated/needs revalidation according to current state contract.

Assert exact DB values.

---

# 24. Scenario: N training, then N+1, then late failure for N

Expected:

- N+1 current status is not changed to `failed`;
- failure remains historical to request N;
- no current-state overwrite.

---

# 25. Cosmetic rename invariant

Sequence:

1. definition N current;
2. Radar name changes only.

Expected:

- no definition version bump;
- training/model applicability remains;
- readiness remains attached to same definition;
- current model reference remains valid if previously valid.

---

# 26. Tenant isolation — Radar domain

Create workspace A and workspace B.

Use overlapping business-like IDs where possible.

Workspace A must not be able to:

- read B Radar;
- list B Radar;
- patch B Radar;
- validate B Radar;
- count B audience;
- train B Radar;
- report B training result;
- pause B Radar;
- archive B Radar;
- attach B destination.

Test using the same service/controller boundaries used in production.

---

# 27. Readiness composition

Use real Order 70 outputs.

Do not duplicate quality logic.

Radar readiness may combine:

- Order 70 quality;
- target outcome availability;
- target history;
- audience size;
- positive count;
- negative count;
- prediction-window compatibility;
- configurable minimum-data thresholds.

---

# 28. Minimum-data configuration

Accepted launch defaults:

```text
minimum eligible labeled examples = 1000
minimum positives = 100
minimum negatives = 100
```

These are configuration, not schema constants.

Tests must override to small deterministic values, for example:

```text
minimum examples = 3
minimum positives = 1
minimum negatives = 1
```

Do not create 1,000+ test rows merely to prove config.

Directly assert config is what controls the decision.

---

# 29. Trainable purchase Radar runtime scenario

Create a fixture that passes all configured thresholds.

Assert exact output:

- eligible customer count;
- positives;
- negatives;
- available history;
- identity coverage;
- context coverage;
- blockers = 0;
- warning count;
- status = `ready_to_train`.

Use canonical purchase outcome identity.

Do not inspect Shopify-specific tables directly from Radar logic.

---

# 30. Trainable custom outcome scenario

Create an active validated canonical custom outcome.

Assert:

- selectable in metadata;
- Radar can reference stable outcome ID;
- readiness uses that outcome;
- Radar can become `ready_to_train`.

No arbitrary event-name string.

---

# 31. Deleted/disabled target outcome

Create Radar referencing a valid target, then disable/delete it using the actual canonical contract.

Expected:

- Radar does not silently retarget;
- validation fails;
- explicit blocker/reason code;
- no train allowed.

---

# 32. Renamed target outcome

Rename only display metadata while preserving stable outcome ID.

Expected:

- Radar remains attached to same stable target identity;
- no semantic retarget;
- display label may update.

---

# 33. Insufficient history

Set prediction window/history such that data history is not sufficient.

Expected:

```text
status = insufficient_data
reason includes insufficient_history
```

or repository-equivalent code.

Assert exact history duration used.

---

# 34. Insufficient positives

Use test config requiring more positives than available.

Assert:

- positive count exact;
- status not trainable;
- reason code exact.

---

# 35. Insufficient negatives

Same for negatives.

Do not infer negatives as raw event count unless accepted Radar readiness semantics define it that way.

---

# 36. Anonymous/unresolved-only population

Create population with no eligible identified customers.

Expected:

- eligible audience insufficient/zero;
- identity blocker/reason;
- not trainable.

Privacy-suppressed users must not be reintroduced to “fix” this.

---

# 37. Warning-only scenario

Create a quality warning that is not a blocker.

Expected:

- warning visible;
- Radar remains trainable if all hard requirements pass.

Do not collapse warnings and blockers.

---

# 38. Blocking quality issue scenario

Create a true Order 70 blocker relevant to the Radar.

Expected:

- Radar cannot become `ready_to_train`;
- blocker reason propagated machine-readably.

---

# 39. Recovery scenario

Sequence:

1. Radar = `insufficient_data`;
2. correct persisted data/source quality;
3. revalidate.

Expected:

```text
insufficient_data
→ validating_data
→ ready_to_train
```

No new Radar required.

---

# 40. No monetary value scenario

A Radar predicting target occurrence does not require monetary value.

Create a valid target without value.

Expected:

- may become `ready_to_train`;
- no blocker solely because outcome value is absent.

Revenue-value estimation belongs later.

---

# 41. Prediction windows

Directly prove accepted windows:

```text
7
14
30
60
```

Reject:

- 0;
- negative;
- 1;
- 365;
- arbitrary strings;
- floats if integer-only.

Do not silently coerce invalid values.

---

# 42. Multiple outcomes per customer

A customer may have several target events.

Order 80 must not accidentally count repeated occurrences as multiple customers in customer-level eligibility.

Create:

- one customer with 3 purchases;
- one customer with 1 purchase;
- one customer with 0 purchases.

Assert the current Radar readiness positive semantics exactly.

If positives are counted as unique customers with ≥1 target outcome for this pre-training readiness layer, expect 2.

Do not implement temporal training labels in Order 80.

Document exact semantics in handoff.

---

# 43. Readiness persistence / stale readiness

If Radar stores a readiness validation marker/version/timestamp, prove it is tied to the current definition.

A readiness pass for definition N must not authorize N+1.

If no persistent readiness record exists and readiness is recomputed synchronously, prove current-definition validation is still enforced before train.

Do not invent persistence solely to satisfy the wording; preserve current architecture and prove equivalent safety.

---

# 44. Database constraint inspection

Inspect all relevant Radar indexes/FKs after migration.

At minimum verify:

- Radar workspace ownership index/constraint;
- Radar definition uniqueness/versioning;
- current definition reference integrity;
- training request uniqueness from migration 0014;
- training request → Radar relation;
- any activation destination reference behavior as intentionally designed.

Use actual PostgreSQL catalog queries if repository migration tests already do so.

Do not rely only on Drizzle TypeScript definitions.

---

# 45. Migration clean bootstrap

On empty PostgreSQL 16:

```text
zero migrations
→ all migrations
→ latest includes 0014
```

Assert expected final schema.

No manual pre-seeding of schema.

---

# 46. Migration second-run no-op

Run migration command again.

Expected equivalent:

```text
Postgres migrations are current
```

No duplicate index creation.

No failure.

No destructive migration drift.

---

# 47. Existing data compatibility

Because 0014 adds a unique invariant, inspect whether pre-existing Radar training request rows could violate it.

In disposable compatibility fixture, insert or simulate valid pre-0014 data allowed by the prior schema if practical.

Ensure migration behavior is safe and documented.

If the migration would fail on legitimate previously-created duplicate rows, this is a production migration risk and must be fixed before closure.

Do not assume “there is no production data” unless that is an explicit accepted deployment fact in repo governance.

If the product is pre-production and no persisted Radar rows can exist outside test/dev, document the evidence.

---

# 48. Error mapping

Database constraint failures must become deterministic domain/API responses.

Do not expose raw errors such as:

```text
duplicate key value violates unique constraint ...
```

Public-facing train concurrency behavior should map to something like:

- existing request reused;
- already training;
- conflict/current definition mismatch.

Use repository conventions.

---

# 49. Safe failure metadata

Training failure/result paths must not expose:

- DB URLs;
- access tokens;
- refresh tokens;
- Authorization headers;
- stack traces with secrets;
- raw provider payload secrets.

Tests should assert representative failure outputs are safe.

---

# 50. Runtime test structure

Prefer multiple focused scenarios over one giant unreadable test.

Example organization:

```text
radar.runtime.test.ts
  - audience counts
  - tenant isolation
  - destination validation
  - readiness matrix

radar.training-runtime.test.ts
  - lifecycle
  - idempotency
  - concurrency
  - stale definition
  - late result
```

If repository conventions favor one file, group tests clearly.

Do not create 20 duplicated database bootstraps if a shared fixture safely isolates rows per test.

---

# 51. Runtime test independence

Tests must not depend on execution order.

Each test must:

- seed required data;
- clean its own data or use isolated workspace IDs;
- not assume previous test mutations.

Parallel execution must either be safe or explicitly disabled only where shared ephemeral infrastructure requires it.

Do not hide race defects by forcing the entire suite serial unless the production invariant itself is still tested concurrently inside the test.

---

# 52. Runtime suite repeatability

Run focused runtime suite at least twice on clean/reinitialized infrastructure if practical.

Goal:

- prove deterministic;
- no leaked rows causing second-run failures;
- no stale process state.

At minimum, one command invocation must run all tests cleanly from a fresh DB.

---

# 53. API/controller coverage

Where Radar controller behavior differs materially from service behavior, include focused controller/API proof for:

- workspace guard;
- invalid audience payload;
- invalid window;
- train conflict mapping;
- internal result authorization boundary if exposed as HTTP.

Do not duplicate every service test at HTTP level.

---

# 54. Internal training-result authorization

If training-result handling is exposed through an internal HTTP endpoint:

- require internal service authentication/authorization per repository conventions;
- do not expose it as ordinary customer endpoint;
- prove workspace/model-worker identity cannot be spoofed by a normal workspace user.

If the current design is service-only and not HTTP-exposed, do not create an endpoint unnecessarily.

---

# 55. Observability

Reuse existing observability patterns.

At minimum emit/log safely identifiable lifecycle events such as:

- Radar validation requested/completed;
- training request accepted/reused/conflicted;
- training result accepted/rejected as stale;
- activation destination unavailable warning.

Do not add high-cardinality raw PII.

No tokens/secrets.

Do not build a new telemetry subsystem.

---

# 56. Auditability

Where existing AuditService is already used for Radar mutations, preserve/extend minimally.

Important state mutations should be explainable:

- definition changed;
- train requested;
- result applied;
- stale result rejected;
- Radar archived.

Do not make audit integration a blocker if repository patterns clearly do not audit comparable domain mutations yet, but do not regress existing audit behavior.

---

# 57. No canonical business-data mutation

Radar validation, audience evaluation and readiness checks must be read-only against canonical business truth.

During runtime proof, snapshot/check representative rows before and after:

- customers;
- customer identifiers;
- customer traits;
- customer outcomes;
- connector connections;
- quality records where evaluation is read-only.

Radar may mutate only Radar-owned persistence such as:

- radars;
- radar_definition_versions;
- training requests;
- Radar-specific readiness/status fields.

Do not “fix” customer data during Radar validation.

---

# 58. Failure recovery

Prove that a failed train request/result does not permanently corrupt the Radar.

At minimum:

- training failure → `failed`;
- if current product contract permits revalidation/retry from failed, prove it;
- otherwise document deliberate v1 limitation.

Do not invent restart semantics without accepted state-machine support.

---

# 59. Archive durability

After archive:

- Radar row remains;
- definitions remain;
- training history remains;
- list behavior follows existing API contract;
- direct train rejected.

Do not hard-delete historical Radar data.

---

# 60. Model reference semantics

The current Radar may store a current model reference.

Required proof:

- only success result sets it;
- failure does not;
- stale result for N does not set it for N+1;
- semantic edit invalidates current applicability according to existing contract;
- cosmetic rename does not.

Do not create full model registry tables.

---

# 61. Activation metadata must not execute activation

Add a test spy/double only if needed to prove no destination adapter write is called during:

- create Radar;
- validate Radar;
- train request;
- model result.

Radar creation must not emit:

- Klaviyo event;
- HubSpot write;
- Shopify write;
- any marketing send.

---

# 62. Final migration validation

Run:

```bash
pnpm migration:validate
```

Report:

- Postgres artifact count;
- ClickHouse artifact count;
- whether any migration changed;
- clean/no-op runtime result.

---

# 63. Frozen install gate

Required final gate:

```bash
pnpm install --frozen-lockfile
```

This must pass on the final tree.

Do not omit it because dependencies did not change.

---

# 64. Focused Radar gates

Run final focused tests on exact final tree:

```bash
pnpm --filter @truvo/api test:radars
pnpm --filter @truvo/api test:radars:runtime
```

If a training-specific script is created:

```bash
pnpm --filter @truvo/api test:radars:training-runtime
```

Report each separately.

---

# 65. Repository-wide final gates

After the last change:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Do not use earlier runs as final evidence.

---

# 66. Required exact test counts

Handoff must include exact:

```text
Radar unit/domain:
passed = ?
failed = ?
skipped = ?

Radar runtime:
passed = ?
failed = ?
skipped = ?

Radar training runtime:
passed = ?
failed = ?
skipped = ?

Full monorepo:
passed = ?
failed = ?
skipped = ?
```

Every Order 80 relevant test:

```text
skipped = 0
failed = 0
```

If the full monorepo still has unrelated baseline skips, enumerate exact names/reasons.

---

# 67. Expected acceptance matrix

The handoff must include a compact table equivalent to:

| Scenario | Expected | Runtime result |
|---|---|---|
| Identifiable audience | exact count | PASS |
| Trait audience | exact count | PASS |
| Outcome audience | exact count | PASS |
| AND/OR | exact counts | PASS |
| Tenant audience isolation | no cross-workspace rows | PASS |
| Destination same-workspace | accepted | PASS |
| Destination cross-workspace | rejected | PASS |
| Wrong capability | rejected | PASS |
| Disconnected optional destination | warning, not trainability blocker | PASS |
| Create | draft | PASS |
| Validate success | ready_to_train | PASS |
| Validate failure | insufficient_data | PASS |
| Recovery | ready_to_train | PASS |
| Train replay | one request | PASS |
| Concurrent train | one request | PASS |
| Valid result | active | PASS |
| Failure result | failed | PASS |
| Stale result | does not activate current definition | PASS |
| Cosmetic rename | no definition bump | PASS |
| Archive | non-destructive, train rejected | PASS |
| Migration clean bootstrap | succeeds | PASS |
| Migration second run | no-op/current | PASS |

No row may be marked PASS based only on implementation inspection.

---

# 68. Commit discipline

Before commit:

```bash
git diff --check
git diff
git status
```

Review for:

- accidental generated files;
- secret values;
- debug logs;
- disabled tests;
- `.only`;
- `.skip`;
- broad unrelated refactors.

Then commit.

Report exact final hash.

After commit:

```bash
git status
git rev-parse HEAD
```

Relevant code/tests must be committed.

---

# 69. Definition of backend/runtime completion

This closure is complete only when all are true:

- runtime harness is reliable and cleans up after failure;
- JSON definition normalization is proven after persistence/reload;
- exact audience counts pass in Postgres;
- trait current-value semantics are proven;
- privacy-safe audience behavior remains intact;
- malicious AST payloads remain rejected;
- destination persistence/validation is runtime-proven;
- disconnected optional destination does not falsely block training readiness;
- lifecycle transitions are runtime-proven;
- illegal transitions are rejected;
- one-training-request-per-definition is concurrency-proven;
- DB unique conflicts are safely mapped;
- internal training-result success/failure contract is proven;
- stale definition cannot train as current;
- late result cannot activate/fail a newer definition;
- cosmetic rename preserves definition applicability;
- tenant isolation is proven across Radar operations;
- readiness matrix is proven with exact counts/reason codes;
- repeated target outcomes do not inflate customer-level eligibility semantics;
- migration zero→latest passes;
- migration second run is safe/no-op;
- no canonical business data is mutated by validation;
- frozen install passes;
- focused Radar tests pass;
- full lint/typecheck/test/build pass;
- all relevant Order 80 tests have 0 skip;
- final implementation is committed.

---

# 70. Required result classification

Even after all backend/runtime gates pass:

```text
Result: PARTIAL
```

Reason:

Order 80 still requires the final UI/e2e closure.

The handoff must explicitly state:

```text
Remaining Order 80 blockers are UI/e2e only.
```

If any backend/runtime gate above is not proven, the handoff must instead state exactly what backend gap remains.

Do not claim “UI only remains” unless every backend/runtime requirement is green.

---

# 71. Expected next closure after success

Do not execute it now.

The expected next immutable work item will be a UI/e2e-only Order 80 closure covering:

- five-step Create Radar wizard;
- outcome selection;
- audience builder;
- prediction window;
- readiness state;
- review/create;
- Radar list;
- Radar detail;
- loading/empty/not-ready/training/active/stale/archived states;
- purchase-Radar end-to-end flow;
- not-ready end-to-end flow.

Order 90 remains blocked until that final closure passes.

---

# 72. Handoff requirements

Use `/docs/exec/HANDOFF_TEMPLATE.md`.

The handoff must include all of the following.

## Metadata

- exact commit before;
- exact commit after;
- result `PARTIAL`;
- date;
- branch.

## Runtime infrastructure

- PostgreSQL version;
- how disposable DB was started;
- cleanup approach;
- whether Redis was used and why/why not.

## JSON normalization

- defect root cause;
- final normalization boundary;
- persisted/reload proof.

## Audience proof

- fixture rows;
- exact counts;
- current trait semantics;
- tenant isolation;
- malicious-input rejection.

## Activation destination

- persisted shape;
- workspace validation;
- capability validation;
- disconnected semantics;
- versioning semantics;
- proof no outbound activation occurred.

## Lifecycle

- transition table;
- illegal transitions;
- archive behavior;
- pause behavior;
- failure behavior.

## Training

- idempotency;
- concurrent train;
- DB uniqueness;
- error mapping;
- success result;
- failure result;
- stale definition;
- late success;
- late failure;
- cosmetic rename.

## Readiness

- exact policy config used in tests;
- eligible count;
- positives;
- negatives;
- history duration;
- identity/context inputs;
- blockers/warnings;
- reason codes;
- repeated-outcome semantics.

## Migration

- latest migration number;
- clean bootstrap result;
- second-run no-op;
- compatibility note.

## Final validation

- frozen install;
- migration validation;
- focused Radar tests;
- runtime tests;
- lint;
- typecheck;
- full test;
- build;
- exact pass/fail/skip counts.

## Remaining scope

Explicitly state whether only UI/e2e remains.

End exactly with:

`TRUVO_CODEX_HANDOFF_END`
