# ORDER 115 — PRE-BETA RETROACTIVE HARDENING V1

**Execution Order:** 115  
**Work Item:** Pre-Beta Retroactive Hardening  
**Spec:** SPEC-32  
**Priority:** P0  
**Baseline:** `3b01c078bb3770eecca442b107a2dbe2aaf7e591`  
**Expected Result:** `DONE` only after the full retroactive pre-beta gate is proven.

## Mission

Close the operational/reliability debts intentionally deferred by earlier Orders **before Order 120 starts**. This is hardening, not feature redesign.

Mandatory areas:

1. Git remote / remote CI / branch protection;
2. formal closure evidence for Order 26 Observability & Reliability;
3. real production-auth happy path;
4. retention/redaction/privacy for operational logs;
5. production-like ML worker + private artifact store;
6. historical identity-merge outcome reconciliation;
7. audit/coverage of the recurring generic infrastructure skips;
8. staging-like deploy, smoke and rollback;
9. one real golden path through reward and erasure.

Do not start Order 120.

---

# 0. Preflight

Run:

```bash
git status
git rev-parse HEAD
git show --stat --oneline HEAD
git log -8 --oneline
git remote -v
git branch -vv
```

Expected exact HEAD:

`3b01c078bb3770eecca442b107a2dbe2aaf7e591`

If HEAD differs, stop and report the exact mismatch.

Read `AGENTS.md`, this file, `docs/exec/HANDOFF_TEMPLATE.md`, and relevant deploy/ops/privacy/auth/ML runbooks.

Named `docs/exec/ORDER_*.md` files are authoritative. Ignore stale `ACTIVE_WORK_ITEM.md`.

## Anti-shortcut rule

**Do not deliver a HANDOFF after only inspection, planning, preflight, or existing test execution.**

For each phase below:

- if the behavior already exists, create/run direct runtime proof;
- if it is missing, implement it and prove it;
- continue automatically to the next phase.

`PARTIAL` is valid only for a real external/technical blocker or unavoidable environment termination. A blocker in one independent phase does not justify skipping the others.

---

# PHASE A — Git publication, remote CI and release controls

This closes the unresolved Orders 10/25 publication boundary and the current local-only commit state.

1. Audit local Git config and repository docs for the canonical remote.
2. If the canonical remote URL is available, safely configure/verify `origin` and upstream. Never invent a remote and never force-push.
3. Where authorized, publish normally and verify the exact remote SHA.
4. Prove existing GitHub Actions/remote CI on the published tree or PR: frozen install, migration validation, lint, typecheck, tests, build and release identity.
5. Verify/configure protected `main` / ruleset where authorized: required checks, PR merge path, no destructive force-push. Do not weaken stronger existing controls.
6. Production-like health/release metadata must expose the exact commit/version, not `unknown`.

If no canonical remote URL or repository-admin permission exists, record the exact external blocker and required user/admin action, then continue all other phases. The whole Order must return `PARTIAL` if that remains the sole unresolved publication blocker.

---

# PHASE B — Close Order 26 Observability & Reliability

Preserve `@truvo/observability`; do not create a second observability stack.

## B1. Broker-derived Kafka/Redpanda consumer lag

Implement/prove lag from actual broker consumer-group offsets and partition high-water/current offsets.

Requirements:

- bounded topic/group/provider labels only;
- no customer/workspace high-cardinality labels;
- partition rebalance/missing group handled safely;
- failure to read lag never crashes ingestion.

Disposable runtime proof:

1. produce N records;
2. leave consumer behind;
3. observe positive lag;
4. consume/commit;
5. observe lag converge to expected value/zero.

## B2. Named webhook verification failure metrics

For current real webhook verifiers, emit provider-neutral metrics with bounded provider/reason dimensions. Distinguish invalid signature / timestamp / replay where current verifier semantics support it. Never expose secrets or raw sensitive payloads.

## B3. Structured/redacted production logging

Audit critical request, consumer, connector, scheduler and worker paths for `console.*` / raw logger paths that bypass correlation/redaction. Migrate only production-relevant paths needed for trustworthy runtime observability. Add a policy/regression scan.

## B4. AlertHook proof

Use the existing provider-neutral AlertHook with a deterministic sink and prove at least:

- queue/lag or ingestion alert;
- repeated connector failure alert;
- scheduler/ML critical failure alert.

## B5. Closure evidence

The staging-like environment from Phase H must expose truthful health/metrics for API, consumer, Redis, Postgres, ClickHouse, Kafka/Redpanda, connectors, scheduler and propensity worker.

Create/update an ops note sufficient for ChatGPT/Notion to mark Order 26 `Done` after this Order.

---

# PHASE C — Real authentication happy path

Order 10 skipped the positive production-auth path. Close it using the **actual production authentication middleware/verifier**.

Production-like runtime must have dev auth bypass disabled and must fail closed if a production environment tries to enable it.

Preferred harness order:

1. existing local Supabase/auth emulator;
2. deterministic JWKS/JWT harness exercising the exact Supabase-compatible production verifier;
3. external Supabase test project only when safe credentials already exist.

Do not substitute a test-only fake guard.

Required runtime scenarios:

- valid signed user token succeeds;
- authorized workspace membership succeeds;
- same user cannot access another workspace without membership;
- expired token fails;
- invalid signature fails;
- malformed/missing token fails;
- revoked/invalid session behavior follows current production contract if supported.

At least one production-like API/golden-path request must use the real verified token, not the dev bypass.

Do not build onboarding UI; that is Order 120.

---

# PHASE D — Retention/redaction/privacy for operational logs

Resolve the explicit Order 55 policy debt for:

- `profile_access_log`;
- `integration_out_logs`;
- `webhook_logs`;

and their relationship to Order 110 Decision/execution/exposure provenance.

1. Inventory fields as direct PII, provider/customer identifier, secret, operational metadata, immutable provenance, or payload/body.
2. Remove/redact unnecessary raw PII and secret-bearing request/response content where IDs/statuses are sufficient.
3. Define explicit repository-owned retention rules using the existing Order 35/55 lifecycle architecture.
4. Retention must be workspace-scoped, bounded, auditable, resumable/idempotent and tenant-safe.
5. Prove actual Order 55 subject erasure when these logs reference an erased customer. Legally retained Decision/audit provenance must remain non-identifying according to existing policy.
6. Invalid webhook/verifier logs must not expose signatures, tokens, raw sensitive payloads or unnecessary email/phone.
7. Seed old/new rows for workspaces A/B, run real retention enforcement, prove expired vs current behavior, tenant isolation and second-run idempotency.

Document exact policy durations/behavior for each log family.

---

# PHASE E — Production-like ML worker and artifact lifecycle

Do not redesign Orders 90/95 models.

1. Build and run the actual Python 3.11 propensity worker image/entrypoint in production-like mode.
2. Prove durable Postgres job claim/lease, Kafka wakeup as non-authoritative, crash/lease-expiry recovery.
3. Through the private storage-compatible harness prove:

```text
train
→ private artifact write
→ checksum/stat
→ deserialize/readback
→ validated model
→ explicit promotion
→ scoring
```

4. No public artifact URL or production fallback to an unsafe local public filesystem.
5. Production-like API/worker must fail closed when required artifact-verification configuration is absent.
6. Prove registry rollback M2→verified M1 without corrupting active pointer; failed rollback preserves healthy active state.
7. If Railway config exists, validate its image/entrypoint/environment contract. Live Railway deployment is not required without account credentials, but document the exact external deployment action.
8. Prove a realistic pre-beta batch size with bounded memory. Do not reopen the deferred >200k optimization as a blocker.

---

# PHASE F — Identity merge historical outcome reconciliation

Close the Order 40 boundary where an outcome can remain attached to pre-merge customer A forever if its original event is never replayed.

Reuse `identity_merge_events`, existing retro-stitch/reconciliation mechanisms and `customer_outcomes`. Do not create another identity graph.

Implement a bounded/idempotent reconciler that can repair historical outcome customer ownership after A→B merge **without replaying the original event**.

Preserve immutable outcome facts:

- event/outcome ID;
- value;
- currency;
- observedAt;
- target/provenance;
- dedupe identity.

Only canonical customer ownership/current alias linkage may advance as permitted.

Real Postgres proof:

1. historical outcome O belongs to A;
2. merge A→B;
3. do not replay original event;
4. run reconciliation;
5. O resolves to B;
6. value/currency/event/provenance unchanged;
7. second run no-op;
8. workspace B unaffected.

Use existing queue/scheduler patterns; no unbounded full-table scan per merge.

If deterministic unmerge repair is already supported, prove it. Otherwise preserve the accepted non-destructive unmerge policy and do not invent contradictory rewrites.

---

# PHASE G — Audit the recurring generic infrastructure skips

The full monorepo repeatedly reports 26 preexisting infrastructure-dependent skips. Establish exactly what they mean before beta.

Create:

`docs/ops/PRE_BETA_TEST_GAP_INVENTORY.md`

For every generic skip record:

- package/test name;
- reason;
- required infra/provider;
- related domain/Order;
- whether a zero-skip dedicated runtime suite already proves the same behavior;
- whether disposable infrastructure can make it deterministic;
- final disposition.

Only two final classes are allowed:

### Covered deterministic path

The generic root suite may skip because it does not provision infrastructure, but the same acceptance behavior is directly proven by a referenced zero-skip runtime suite.

### Truly external

Requires third-party account/partner capability that cannot reasonably be reproduced by current connector contracts/emulators and is not needed for deterministic correctness.

“Environment not configured” alone is not enough if Postgres/Redis/ClickHouse/Redpanda can be provisioned disposably.

Reduce skips where practical or migrate critical paths into focused runtime suites. Do not make normal `pnpm test` launch uncontrolled long-lived infra.

Create root command:

```bash
pnpm test:prebeta
```

It must orchestrate Order 115 critical runtime proofs with cleanup and **0 Order 115 relevant skips**.

---

# PHASE H — Staging-like deploy, smoke and rollback

Build a disposable production-like environment from repository deployment contracts. Use actual processes/images, not only imported unit services.

Where applicable include API, web, consumer, propensity worker, Postgres 16, Redis 7, ClickHouse, Redpanda/Kafka and private-storage-compatible artifact dependency/harness.

Prove safe rollout order:

1. data infra healthy;
2. migrations apply;
3. API/consumer/worker start;
4. readiness passes;
5. web starts;
6. smoke passes;
7. second migration run is current/no-op.

Verify `/health`, `/health/ready`, release commit/version, dependency states and no dev auth bypass.

Induce and restore representative failures:

- Redis unavailable;
- Kafka/Redpanda unavailable or lagging;
- connector deterministic adapter failure;
- artifact verification failure.

Observe truthful health/metrics/failure classification.

Prove non-destructive application rollback compatibility across additive migrations:

- current release;
- safe compatible prior application release against current additive DB;
- supported health/smoke;
- redeploy current release;
- no history corruption.

Do not destructively roll back migrations.

---

# PHASE I — Pre-beta golden path

Create one deterministic orchestrated runtime, preferably part of `pnpm test:prebeta`, proving:

```text
real production auth verifier
→ authenticated workspace
→ real Connector Framework contract / deterministic provider adapter
→ canonical customer + identity
→ canonical event/context/outcome
→ readiness
→ Radar
→ propensity training/private artifact
→ validated model + explicit promotion
→ scoring
→ Revenue Opportunity
→ activation
→ per-customer Decision
→ action execution
→ delivery/exposure
→ target outcome
→ reward finalization
→ subject erasure
→ privacy-safe post-erasure read
```

Demo synthetic data must not satisfy this proof. A deterministic provider adapter is acceptable only through the real Connector Framework persistence/correlation path.

Assert provenance IDs at each major boundary: workspace, customer, Radar, model, score batch, Opportunity, activation, Decision, execution, exposure, reward and erasure request.

Run a second workspace with overlapping-looking identifiers and prove tenant isolation.

The flow must produce correlated structured logs/metrics without secrets/PII leakage.

---

# PHASE J — Final gates

Run after the **last source/config/test change**. Run long commands individually if needed.

```bash
pnpm install --frozen-lockfile
pnpm migration:validate
pnpm test:propensity
pnpm test:model-registry
pnpm test:opportunities
pnpm test:decisions
pnpm test:prebeta
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Also run/report:

- worker image build + production-like entrypoint;
- staging-like deploy/smoke/rollback command(s);
- remote CI status where remote access exists;
- affected connector/identity/privacy focused suites.

Do not skip a root gate because focused suites passed.

Report generic pass/fail/skip totals and map every remaining generic skip to `PRE_BETA_TEST_GAP_INVENTORY.md`.

Order 115 relevant: `0 fail / 0 skip`.

Orders 90/95/100/110 dedicated gates must remain green.

---

# PHASE K — Commit and handoff

Before commit:

```bash
git diff --check
git diff
git status
```

Do not commit secrets, production credentials, raw provider payload dumps, generated test-result directories, `.only`, `.skip` added to avoid acceptance, or any Order 120 code.

Commit all relevant implementation/tests/docs.

Then:

```bash
git rev-parse HEAD
git status
git log -3 --oneline
```

If an authorized remote exists, verify the exact commit is published normally.

---

# Definition of Done

Return `DONE` only when all technical/runtime areas are proven and repository publication controls are verified.

Required outcomes:

- remote/upstream + remote CI + protected-main evidence when canonical remote/admin access exists;
- Order 26 broker lag, webhook failure metrics, structured/redacted logs, alert hook and staging observability proven;
- production verifier auth happy/negative/tenant paths with bypass disabled;
- explicit retention/redaction policy and runtime for `profile_access_log`, `integration_out_logs`, `webhook_logs`;
- worker image/job recovery/private artifact/promote/score/rollback/fail-closed config proven;
- historical outcome A→B reconciliation without source-event replay, bounded/idempotent/tenant-safe;
- every generic skip inventoried and deterministic coverage mapped/reduced;
- `pnpm test:prebeta` passes with 0 relevant skips;
- staging-like deploy/health/failure smoke/non-destructive rollback pass;
- golden path auth→reward→erasure passes with exact provenance and tenant isolation;
- all final root gates and production build pass;
- relevant changes committed;
- no Order 120 code started.

## Single external publication exception

If the only unresolved item is genuinely missing canonical Git remote URL or repository-admin permission unavailable to Codex:

- complete **all other phases**;
- provide exact evidence of the missing URL/permission;
- provide the precise user/admin action required;
- return `PARTIAL`, not `DONE`.

This exception cannot be used for local/runtime/test gaps.

---

# Handoff requirements

Use `docs/exec/HANDOFF_TEMPLATE.md`.

Include:

| Area | Result | Evidence |
|---|---|---|
| Remote/CI/protection | PASS/PARTIAL | remote SHA/checks/rules or exact external blocker |
| Order 26 observability | PASS/PARTIAL | lag/webhook/logging/alert/staging proof |
| Real auth | PASS/PARTIAL | positive/negative/tenant scenarios |
| Log privacy/retention | PASS/PARTIAL | policy + erasure/retention runtime |
| ML production-like | PASS/PARTIAL | image/artifact/promote/score/rollback |
| Identity reconciliation | PASS/PARTIAL | A→B without replay |
| Test-gap audit | PASS/PARTIAL | old skip count/new deterministic coverage |
| Staging/rollback | PASS/PARTIAL | deploy/smoke/rollback |
| Golden path | PASS/PARTIAL | exact provenance chain |
| Final gates | PASS/PARTIAL | exact command totals |

Also report full before/after SHAs, remote/upstream state, changed files/migrations, exact lag fixture, webhook metric taxonomy, critical logger scan result, auth harness/scenarios, retention policy per log family, erasure behavior, worker/artifact evidence, reconciliation before/after ownership, skip inventory summary, `test:prebeta` totals, staging health/rollback evidence, golden-path IDs, final root test/build totals and genuine external blockers only.

End exactly:

`TRUVO_CODEX_HANDOFF_END`
