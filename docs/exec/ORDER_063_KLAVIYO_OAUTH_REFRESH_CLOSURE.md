# ORDER 063 — KLAVIYO OAUTH REFRESH CLOSURE

**Execution Order:** 63  
**Goal:** close the final OAuth lifecycle gap without reopening the completed Klaviyo connector.

## Current state

Order 63 implementation is committed at:

`57ef19b`

Already proven and **not to be reimplemented**:

- real bidirectional Klaviyo adapter
- stable revision `2026-07-15` pinned/tested
- OAuth authorization code flow + mandatory PKCE/S256
- profiles + engagement ingestion
- delayed-event-safe bounded overlap
- immutable `engagement_events`
- namespaced profile trait writeback
- idempotent custom Truvo activation event
- fail-closed activation eligibility
- Identity Graph v2 / merge / suppression / tenant isolation
- rate-limit / `Retry-After`
- shared Connector Framework contract kit
- migration `0011_mysterious_stryfe.sql`
- Klaviyo 34/34 PASS, 0 skip
- full suite 252 pass, 0 fail, 5 unrelated baseline skips

Named `ORDER_*.md` files are authoritative. Ignore stale `ACTIVE_WORK_ITEM.md`.

Do not start Order 70.

## Why this closure exists

Current official Klaviyo partner/OAuth documentation requires a real token-refresh lifecycle:

- access tokens are short-lived (approximately one hour);
- refresh tokens are long-lived but **rotate on every refresh**;
- the newly returned refresh token must replace the previous one;
- OAuth token/refresh/revoke traffic uses `https://a.klaviyo.com`, not `www.klaviyo.com`.

The Order 63 handoff explicitly states that `KlaviyoApiClient` has **no token-refresh logic** and treats an expired token as ordinary `401/authFailure`.

That prevents a continuously scheduled connector from remaining connected after normal token expiry.

## 1. Inspect existing OAuth/credential architecture

Inspect only what is needed:

- Klaviyo adapter/API client/OAuth bootstrap
- Connector Framework encrypted credential storage
- connection metadata/credential update APIs
- HubSpot token-refresh patterns if present
- scheduler/orchestrator auth-failure handling
- audit/redaction helpers
- Klaviyo tests/test driver

Do not create a Klaviyo-only secret store.

## 2. Implement provider-safe refresh

Add the smallest correct OAuth refresh mechanism.

Required semantics:

1. Detect token expiry proactively from stored expiry metadata when possible.
2. Refresh using Klaviyo's official token endpoint: `https://a.klaviyo.com/oauth/token`.
3. Use the proper OAuth refresh grant.
4. Persist new access token, new refresh token, and new expiry metadata.
5. Replace the previous refresh token atomically because Klaviyo rotates refresh tokens.
6. Store all token material through existing encrypted Connector Framework credential handling.
7. Never return access/refresh tokens through public API responses.
8. Never log raw tokens, authorization headers, client secret, code verifier, or refresh token.
9. Preserve immutable Klaviyo account identity/connection metadata.
10. A refresh failure must be distinguishable from ordinary provider/data sync failure.

Do not add private-key fallback.

## 3. Concurrency / rotation safety

This is critical.

Two scheduler/manual syncs must not simultaneously refresh the same connection with the same rotating refresh token and corrupt the connection.

Use the smallest provider-neutral mechanism compatible with the existing framework, for example:

- connection-scoped transactional/advisory lock;
- credential version compare-and-swap;
- existing single-flight/lease if already available.

Required proof:

`expired token → concurrent sync A + sync B → at most one provider refresh using old refresh token → both continue using the newly persisted credentials`

If the second caller observes that another caller already refreshed, it must reuse the new token rather than refresh again with the obsolete token.

Do not solve this with arbitrary sleeps.

## 4. 401 recovery semantics

A provider `401` may occur despite local expiry metadata, for example clock skew/revocation.

Implement deliberate behavior:

- if credentials are otherwise refreshable and the provider indicates access-token expiry/invalid access token, allow **one** refresh-and-retry cycle;
- never infinite-loop on 401;
- if refresh itself is invalid/revoked, mark/classify credentials as requiring reauthorization;
- ordinary 4xx data errors must not trigger token refresh;
- 429 remains rate-limit handling, not auth refresh.

Keep connection health separate from credential validity.

## 5. Refresh-token persistence proof

Use disposable Postgres 16 plus deterministic Klaviyo OAuth/provider test double.

Directly assert:

1. Connection begins with access token A, refresh token R1 and expired/near-expiry metadata.
2. Normal `runIncremental`/source operation triggers refresh.
3. Provider receives R1 exactly once.
4. Provider returns access token B + rotated refresh token R2.
5. Encrypted stored credential is updated to B/R2.
6. The subsequent API call uses B.
7. A later refresh uses **R2**, never R1.
8. Secret material is absent from logs/public connection responses.
9. Restart/reload of the connection can decrypt/use the persisted R2 (not only process-memory state).

Do not assert refresh correctness using only an in-memory fake credential object.

## 6. Scheduler continuity

Prove the real Connector Framework scheduled/incremental path survives normal OAuth expiry:

`connected → token expires → scheduler tick → refresh → sync succeeds → checkpoint advances → connection remains connected`

Also prove:

`connected → refresh token revoked/invalid → scheduler tick → refresh fails → no canonical data corruption/checkpoint advance → credential state clearly requires reauthorization`

A disconnected connection must still not be polled.

## 7. Destination continuity

Because Klaviyo is bidirectional, prove refresh works for destination writes too:

- profile trait writeback after access-token expiry;
- custom Truvo event after access-token expiry;
- destination idempotency remains intact across refresh/retry;
- a retry caused by auth refresh must not emit the same logical activation twice.

Provider acceptance remains `provider_accepted/submitted`, never marketing exposure.

## 8. OAuth endpoint + PKCE regression

Keep existing auth behavior green:

- authorize: `https://www.klaviyo.com/oauth/authorize`
- token/refresh/revoke: `https://a.klaviyo.com/...`
- PKCE S256 remains mandatory
- least-privilege scopes unchanged
- revision header still sent on API calls

No regression to pasted/private API key auth.

## 9. System Webhooks decision — documentation only

Do **not** implement Klaviyo System Webhooks in this closure.

Current Klaviyo docs now expose a System Webhooks API, but availability is restricted to Advanced KDP customers / Klaviyo app partners and OAuth app access may require allowlisting.

Therefore:

- keep Order 63 source ingestion poll/reconciliation-first;
- correct any code/doc comment that claims Klaviyo has no developer/system webhook API;
- describe webhooks as an optional future latency optimization once Truvo has guaranteed partner access.

No webhook capability should be falsely declared today unless actually implemented/tested.

## Shared contract / regression

Extend the shared/provider contract coverage only where appropriate.

At minimum add Klaviyo-specific runtime tests for:

- proactive refresh
- rotated refresh-token persistence
- concurrent refresh single-flight/CAS behavior
- 401 one-refresh retry
- revoked refresh token / reauthorization state
- source sync continuity
- destination write continuity
- destination idempotency across refresh
- no token leakage
- tenant isolation for credentials

Keep the existing Klaviyo shared contract kit green.

## Final validation

Use disposable infrastructure for required tests and run:

```bash
pnpm install --frozen-lockfile
pnpm migration:validate
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Report separately:

- OAuth refresh tests
- concurrent rotation test
- source continuity result
- destination continuity result
- exact Klaviyo totals
- exact full-suite totals/skips

Every test relevant to this closure must run with **0 skip**.

No migration is expected. If one is genuinely required, it must be additive/versioned and clean-bootstrap/no-op proven.

## Definition of Done

Return `DONE` only when:

- normal access-token expiry refreshes automatically;
- rotated refresh token is durably/encryptedly persisted and reused;
- concurrent refresh cannot invalidate the connection;
- 401 recovery is bounded to one refresh/retry;
- revoked refresh token produces explicit reauthorization state;
- scheduled source sync continues after token expiry;
- profile/custom-event destination writes continue after token expiry without duplicate activation;
- no secret leaks are introduced;
- existing PKCE/revision/scopes/eligibility behavior remains green;
- all required runtime tests pass with 0 relevant skip;
- final repository gate is green.

Do not start Order 70.

## Handoff

Use `/docs/exec/HANDOFF_TEMPLATE.md`.

Include:

- refresh architecture
- credential persistence/rotation evidence
- concurrency mechanism + proof
- 401/revocation behavior
- scheduler continuity
- destination idempotency across refresh
- token-leak checks
- System Webhooks note correction
- exact final validation results
- final commit hash

End with:

`TRUVO_CODEX_HANDOFF_END`
