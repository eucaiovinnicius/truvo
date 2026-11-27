# ORDER 063 — KLAVIYO OAUTH REFRESH CLOSURE 02

**Execution Order:** 63
**Goal:** close the remaining runtime-proof and final-regression gates only.

## Current state

OAuth refresh implementation is committed at:

`bd3ecce47cbdd567a4b0256b4406d52bc8bc32a0`

Already implemented:

- proactive Klaviyo OAuth refresh
- refresh endpoint at `https://a.klaviyo.com/oauth/token`
- encrypted persistence of rotated refresh tokens
- connection-scoped transactional advisory lock
- one bounded refresh/retry on 401
- revoked refresh token → explicit reauthorization/disconnected state
- source sync refresh wiring
- destination refresh wiring
- PKCE/S256, scopes, revision and OAuth endpoints preserved
- System Webhooks documentation corrected
- no migration

Do **not** redesign or reimplement this logic unless the required tests expose a correctness defect.

Named `ORDER_*.md` files are authoritative. Ignore stale `ACTIVE_WORK_ITEM.md`.

Do not start Order 70.

## Why this closure remains open

The prior handoff is explicitly `PARTIAL` for two reasons:

1. the final destination refresh-failure amend received only `typecheck`; the full repository gate was **not rerun on the exact final commit**;
2. runtime evidence is not explicit enough for:
   - scheduler/source `401 → refresh → retry → sync succeeds`;
   - destination `expired token → refresh → idempotent write`;
   - revoked-refresh behavior on those real paths;
   - tenant-isolated credential rotation.

The implementation may already be correct. This ticket exists to prove it.

## 1. Inspect exact final commit

Start with:

```bash
git status
git rev-parse HEAD
git show --stat --oneline HEAD
```

Expected base:

`bd3ecce47cbdd567a4b0256b4406d52bc8bc32a0`

Preserve user execution docs.

If the worktree contains unrelated user files, do not remove them.

## 2. Source / scheduler continuity test

Add a direct runtime test using:

- disposable Postgres 16;
- real Connector Framework services;
- real Klaviyo adapter;
- deterministic OAuth/API provider double.

Do not call private methods to fake success.

Prove:

1. active Klaviyo connection has expired access token A + refresh token R1;
2. a normal scheduled/incremental source sync starts;
3. framework refreshes using R1;
4. provider returns access token B + rotated refresh token R2;
5. B/R2 are durably encrypted/persisted;
6. the source API retry uses B;
7. canonical sync succeeds;
8. checkpoint advances only after successful provider/canonical work;
9. connection remains active/authorized;
10. a later sync does not reuse R1.

Also prove the `401` fallback path:

`locally-valid token → provider 401 auth expiry → one refresh → one retry → success`

Assert exactly one retry; no loop.

## 3. Revoked refresh token — source path

Use the same normal source/orchestrator path.

Prove:

`expired/401 → refresh using R1 → provider rejects refresh token`

Then assert:

- no canonical data is written from the failed sync;
- checkpoint does not advance;
- connection/credential state explicitly requires reauthorization / is disconnected according to implemented contract;
- ordinary sync failure is not reported as if credentials were healthy;
- subsequent scheduler tick does not blindly poll the disconnected connection.

## 4. Destination refresh + idempotency

Exercise `ConnectorDestinationService.write()` through the real Klaviyo destination adapter.

### Profile trait writeback

Prove:

`expired access token → refresh R1→R2 → one successful provider write`

Assert:

- encrypted R2 persisted;
- provider receives one logical destination write;
- destination ledger reaches the expected successful/provider-accepted state;
- retry caused by auth refresh does not create a second logical write.

### Custom Truvo event

Repeat for the custom activation event.

Prove:

- one logical activation;
- OAuth refresh/retry does not duplicate the custom event;
- existing destination idempotency key/correlation remains unchanged;
- provider acceptance is still not labeled `sent`, `exposed`, `opened` or `clicked`.

## 5. Revoked refresh token — destination path

Directly prove the final amended branch.

For both a representative destination write and its ledger:

`expired token → refresh rejected/revoked`

Assert:

- adapter provider write is not executed with stale credentials after refresh failure;
- destination is not marked successful/provider-accepted;
- no duplicate/retry storm is created;
- credential state requires reauthorization;
- a later replay with the same idempotency key remains safe after reauthorization.

This test must specifically cover the final amended destination failure handling.

## 6. Concurrent rotating-token proof

Keep the existing concurrency test, but ensure it remains runtime-backed by Postgres and the real credential persistence path.

Required invariant:

`two concurrent callers + R1 → provider sees R1 refresh at most once → durable credentials become B/R2 → second caller reuses B/R2`

Assert:

- no stale R1 overwrite;
- no lost R2;
- no process-memory-only correctness;
- advisory lock/transaction is released cleanly after success and failure.

If the existing test already proves all of this, do not duplicate it; cite/run it.

## 7. Tenant isolation

Add or run a direct proof with two workspaces/connections.

Use intentionally similar provider identifiers/token shapes.

Refresh workspace A and assert:

- only A's encrypted credential changes;
- B's encrypted credential/version/expiry is untouched;
- B can still refresh independently;
- advisory locking key cannot serialize/corrupt the wrong tenant connection.

## 8. Secret-leak regression

Run/extend assertions proving none of these appear in:

- public connector responses;
- structured logs/audit payloads;
- thrown error messages captured by tests.

Check at least:

- access token
- refresh token
- client secret
- Authorization header
- PKCE verifier

Do not weaken observability; redact secrets.

## 9. Final exact-commit regression gate

After all test changes/fixes, ensure there are no uncommitted implementation changes unless they are part of this closure.

Run on the exact final tree:

```bash
pnpm install --frozen-lockfile
pnpm migration:validate
pnpm lint
pnpm typecheck
pnpm test
pnpm --filter @truvo/api test:klaviyo
pnpm build
```

If closure tests are not included by `test:klaviyo`, update the script so the Klaviyo command actually runs them.

Report:

- exact commit before
- exact commit after
- full-suite passed/failed/skipped counts
- Klaviyo passed/failed/skipped counts
- focused OAuth refresh test counts
- exact names/reasons of any full-suite skips

Every Order 63 / OAuth refresh test must have **0 skip**.

The known unrelated ClickHouse/Redis environment skips may remain only if they are unchanged from baseline and none exercise Order 63 acceptance.

## 10. Commit

If tests or code change:

- review `git diff`;
- commit the closure;
- report exact final hash;
- confirm `git status`.

Do not report `DONE` with relevant changes uncommitted.

## Definition of Done

Return `DONE` only when all are true:

- scheduler/source refresh continuity is directly runtime-proven;
- source 401 one-refresh/one-retry is proven;
- revoked refresh token prevents sync/checkpoint advancement and requires reauthorization;
- profile writeback continues correctly after refresh;
- custom-event activation continues correctly after refresh with no duplicate logical activation;
- the final destination refresh-failure branch is explicitly tested;
- concurrent R1→R2 rotation remains proven;
- tenant-isolated credential rotation is proven;
- no token/secret leakage is proven;
- the complete regression gate is rerun after the final code/test change;
- all Order 63 relevant tests have 0 skip;
- closure is committed.

Do not start Order 70.

## Handoff

Use `/docs/exec/HANDOFF_TEMPLATE.md`.

Include:

- exact source scheduler refresh scenario
- source 401 retry proof
- revoked-source proof
- profile destination continuity proof
- custom-event destination idempotency proof
- revoked-destination proof
- concurrency/rotation result
- tenant isolation
- secret-leak assertions
- exact final test counts/skips
- exact final commit hash

End with:

`TRUVO_CODEX_HANDOFF_END`
