# ORDER 110 — DECISION & ACTION LOGGING V1 — CLOSURE 03

**Execution Order:** 110  
**Work Item:** Decision & Action Logging v1 — Closure 03  
**Baseline:** `c8dd0945cda3bb82d967350f8ab6edb98bcfc86d`  
**Expected Result:** `DONE`

## Mission

Finish only the remaining mandatory SPEC-12 gaps. Preserve migration 0022, Decision service/API, idempotency, do_nothing, reward reconciliation/scheduler, Order 100 per-customer Decision creation, engagement→exposure implementation, learningRows API shape, and UI Decision provenance already committed.

Do not restart the ledger. Do not start Order 120.

## Preflight

Run:

```bash
git status
git rev-parse HEAD
git show --stat --oneline HEAD
git log -5 --oneline
```

Expected exact HEAD: `c8dd0945cda3bb82d967350f8ab6edb98bcfc86d`.

Read `AGENTS.md`, this file, and `docs/exec/HANDOFF_TEMPLATE.md`. Ignore stale `ACTIVE_WORK_ITEM.md`.

The previous run left untracked `apps/web/test-results/`. Remove it only through a repository/environment-safe cleanup path. If environment policy still rejects deletion, keep it untracked/uncommitted and document it. Never modify product code merely to hide this artifact.

Execute every phase below end-to-end. Do not stop after one test/fix/checkpoint.

---

# PHASE A — Exposure correlation runtime

The implementation already exists. Prove it with real disposable Postgres and the actual engagement/canonical event path.

1. Create workspace/customer/Decision/execution/destination with real correlation/remote IDs.
2. Ingest a matching delivered event and assert exactly one exposure linked to the correct workspace, Decision, execution, canonical/source event, source event time and ingestion time.
3. Prove current `received → sent` mapping where implemented.
4. Replay the same event and prove logical exposure count remains 1.
5. Ingest an unrelated remote/correlation ID and prove no attachment.
6. Create workspace B with identical-looking remote IDs and prove B never attaches to A.
7. If optional internal customer ID participates, prove mismatch rejects correlation.
8. Successful execution with no matching event must expose `unknown/not_observed` read state without fabricated exposure row.
9. Prove delivered + opened/clicked history: delivery remains, open/click stay separate engagement facts and do not overwrite exposure.
10. SPEC-12 asks Decision→Klaviyo execution→engagement/outcome correlation. Use deterministic Klaviyo harness if available; otherwise the real deterministic Connector Framework adapter plus canonical engagement path with equivalent correlation semantics. No production credentials and no skipped relevant test.

Document exact correlation keys. Never correlate by email/phone.

---

# PHASE B — Retry, unknown and partial execution

Implement/prove:

1. Decision D and logical execution E.
2. Attempt 1 reaches provider but times out/returns ambiguous state.
3. E enters current safe `unknown/reconciling` equivalent.
4. Retry the same logical idempotency key.
5. Connector/provider idempotency or reconciliation prevents duplicate remote operation.
6. D is not duplicated.
7. Attempt history/timestamps remain traceable.
8. Final result resolves safely.
9. No exposure is created while provider outcome is genuinely unknown.

Add a deterministic five-customer partial fixture:

```text
requested          5
destination-ready  5
accepted/succeeded 3
provider rejected  1
retryable/unknown  1
```

Prove per-customer Decision/result status even when provider operation is shared. Rejected/unknown customers are not exposed. Do not duplicate huge provider result bodies per Decision.

Replay the same logical bulk activation and prove Decision batch/count, per-customer Decisions and remote logical operation do not duplicate. A genuinely new later activation with new logical idempotency creates a new Decision set.

---

# PHASE C — Learning dataset completion/runtime

Complete only missing behavior in existing `learningRows`.

Every row must explicitly separate:

- `decisionTimeContext`: Decision ID, Radar/definition, model, score batch/score, Opportunity provenance, policy, snapshot version, probability/band/signals, eligible/chosen action, selected historical context.
- `postDecisionExecution`: attempts/status/provider-safe refs.
- `postDecisionExposure`: exposure/engagement facts, normalized first exposure, timestamps.
- `postDecisionReward`: reward window, count, value/currency, open/final and finality/version.

Never flatten post-decision facts into decision-time context.

Add/prove allowlisted filters for Radar, model version, policy version, chosen action, execution status, exposure state, reward finality, and decision time range.

Use bounded cursor pagination. Prove no duplicate/missing pages, stable order, cross-workspace cursor rejection and invalid/tampered cursor rejection.

Mandatory point-in-time test:

1. customer context trait/state = X;
2. create Decision;
3. mutate canonical current context to Y;
4. query learningRows;
5. Decision-time snapshot remains X;
6. current Customer Context reads Y.

Also prove:

- open reward: `rewardFinal=false`, missing reward is not zero;
- finalized zero-outcome reward: `rewardFinal=true`, `outcomeCount=0`;
- Decision created under M1 still returns M1 after M2 promotion;
- no raw provider tokens/bodies or unnecessary PII.

---

# PHASE D — Order 55 privacy/erasure

Inspect and reuse the real Order 55 subject-erasure/retention implementation. Do not create a parallel privacy subsystem.

Register all Decision-domain persistence as appropriate:

- Decisions;
- context snapshots;
- eligible actions if customer-derived;
- executions;
- exposures;
- rewards;
- Decision batch/group mappings;
- any new learning/export persistence.

Inventory fields as direct PII, provider identifier, internal ID or non-PII provenance. Remove unnecessary direct PII.

Mandatory real Postgres erasure flow:

1. create customer;
2. create Decision/execution/exposure/reward;
3. invoke actual Order 55 subject erasure;
4. prove forbidden PII is erased/pseudonymized per policy;
5. Decision/learning APIs cannot reveal erased identity;
6. allowed non-identifying provenance remains valid;
7. no broken FK/orphan runtime.

Mandatory suppression-before-send flow:

1. Decision/action eligible;
2. suppress customer after Decision but before dispatch;
3. execution is blocked/excluded;
4. historical Decision/eligible action remains unchanged;
5. provider adapter receives no suppressed customer;
6. no exposure is fabricated.

Prove workspace A erasure/suppression does not affect same-looking B data.

---

# PHASE E — 10k scale, concurrency and reward race

Use real Postgres.

Create at least 10,000 per-customer Decisions for one bulk activation/deterministic equivalent. Assert exact logical count = 10,000.

Prove bounded/chunked insertion and document chunk size/batch count. Do not make 10k real provider requests. Shared provider operation metadata should not be duplicated 10k times, while per-customer Decision provenance remains queryable.

For the 10k fixture prove first/next cursor pages, useful filters and learningRows query without full-table load. Run `EXPLAIN`/equivalent for representative workspace/Radar/time and reward/action query and document useful index behavior without brittle cost assertions.

Concurrent idempotency test: two real concurrent creates with the same idempotency key yield one logical Decision/same deterministic result and no duplicate snapshot/eligible actions. Different keys create distinct Decisions.

Reward race: run canonical target-outcome update concurrently with scheduler reconciliation. The same event must be counted once, value once, with no duplicate finalization/reward record. Use transaction/barrier mechanisms, not arbitrary sleeps.

Scheduler boundedness: seed more open reward windows than one chunk. Prove bounded processing, next-tick continuation, retry idempotency, workspace failure isolation and existing Redis leader-lock protection against duplicate logical work.

---

# PHASE F — Opportunity browser E2E provenance

Extend the existing real Revenue Opportunities browser harness minimally.

Required flow:

1. open Revenue Opportunities;
2. select deterministic Opportunities;
3. preview activation;
4. submit;
5. real backend creates per-customer Decisions;
6. UI shows safe Decision batch/reference/count;
7. verify backend Decision count equals selected/deliverable customer count;
8. replay same logical activation;
9. Decision count does not double and remote logical activation does not duplicate.

No browser exposure of raw provider token/body or unsafe snapshot JSON.

Preserve Order 100 no-money, mixed currency, disconnected destination and model-refresh behavior through `pnpm test:opportunities`; do not unnecessarily duplicate their scenarios.

Decision-specific browser tests: 0 skip.

---

# PHASE G — Final gates individually

The environment has previously timed out at ~124 seconds when many commands were concatenated. Do not use one giant consolidated shell command.

After the **last source/config/test change**, run each exact gate independently on the same final tree:

```bash
pnpm install --frozen-lockfile
```

```bash
pnpm migration:validate
```

```bash
pnpm test:propensity
```

```bash
pnpm test:model-registry
```

```bash
pnpm test:opportunities
```

```bash
pnpm test:decisions
```

```bash
pnpm lint
```

```bash
pnpm typecheck
```

```bash
pnpm test
```

```bash
pnpm build
```

If useful, run package-level commands first for diagnosis, but `DONE` requires successful completed results for all required root gates on the final tree.

Do not weaken tests to fit timeout. Every Order 110 relevant test must have `0 fail / 0 skip`. Existing unrelated infrastructure-dependent baseline skips may remain only if exact names/counts are reported and unchanged.

Also report focused counts for exposure runtime, retry/partial execution, learningRows, privacy/erasure, 10k/concurrency, reward race/scheduler and browser Decision provenance.

A real root production `pnpm build` exit code 0 is mandatory.

---

# PHASE H — Clean tree and commit

Before commit:

```bash
git diff --check
git diff
git status
```

Do not commit secrets, provider dumps, `.only`, `.skip`, generated CSVs, Playwright reports/test-results or unrelated Order 120 work.

For `apps/web/test-results/`, remove only if environment-safe; otherwise keep untracked and explicitly excluded.

Commit all relevant implementation/tests.

Then:

```bash
git rev-parse HEAD
git status
```

Handoff must contain full final SHA.

---

# Definition of Done

Return `DONE` only when all are proven:

- delivered/received exposure runtime, replay dedupe, unrelated-event rejection, tenant isolation, no-exposure, delivery+open/click history;
- timeout/unknown retry without duplicate Decision/remote operation;
- five-customer partial outcome fixture;
- logical replay idempotency and distinct new activation behavior;
- learning dataset separation, filters, cursor, X→Y point-in-time truth, open/final reward and M1 preservation;
- Order 55 registration, real subject erasure, suppression-before-send and tenant-safe privacy;
- >=10k exact Decisions, bounded creation/query, query-plan evidence, concurrent idempotency, reward race, bounded leader-safe scheduler;
- Opportunity browser Decision count/reference and replay idempotency;
- frozen install, migration validation, propensity, model registry, opportunities, decisions, lint, typecheck, full test and production build all pass individually on the final tree;
- all Order 110 relevant skips = 0;
- implementation committed.

If any mandatory item remains unproven, return `PARTIAL` and identify the exact gap.

Do not start Order 120.

---

# Handoff requirements

Use `docs/exec/HANDOFF_TEMPLATE.md`.

Include this matrix:

| Area | Result | Evidence |
|---|---|---|
| Exposure runtime | PASS/PARTIAL | exact scenarios/counts |
| Retry/partial execution | PASS/PARTIAL | attempts/customer counts |
| Learning dataset | PASS/PARTIAL | filters/cursor/X→Y proof |
| Privacy/erasure | PASS/PARTIAL | lifecycle before/after |
| 10k/concurrency | PASS/PARTIAL | exact count/query plan/races |
| Browser provenance | PASS/PARTIAL | E2E counts |
| Final gates | PASS/PARTIAL | each individual command |

Also report full SHA before/after, changed files, any migration after 0022, exact exposure correlation keys/taxonomy, replay result, retry state sequence, exact five-customer partial counts, learningRows contract, erasure field behavior, suppression proof, 10k chunk strategy, concurrent idempotency, reward race, scheduler chunk/leader result, browser Decision count/replay, exact gate pass/fail/skip totals, and state of untracked `apps/web/test-results/` if cleanup remains environment-blocked.

Do not list experimentation, uplift, causality or NBA optimization as Order 110 defects.

End exactly:

`TRUVO_CODEX_HANDOFF_END`
