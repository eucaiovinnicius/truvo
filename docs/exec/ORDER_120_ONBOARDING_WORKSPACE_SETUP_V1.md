# ORDER 120 — ONBOARDING & WORKSPACE SETUP V1

**Execution Order:** 120  
**Work Item:** Onboarding & Workspace Setup v1  
**Implementation Spec:** SPEC-26 — Onboarding & Workspace Setup v1  
**Priority:** P1  
**Phase:** MVP  
**Reuse Strategy:** Refactor  
**Baseline:** `42e59fe97f5a198f73e68c50ab93f785c233a65e`  
**Canonical repository:** `https://github.com/eucaiovinnicius/truvo.git`  
**Expected Result:** `DONE`

---

# 0. Mission

Build the first-run Truvo onboarding experience on top of the production-hardened platform.

A brand-new authenticated workspace must be able to move truthfully through:

```text
Workspace basics
→ Choose data path
→ Connect Context
→ Verify incoming data
→ Data / Context / Prediction Readiness
→ Create First Radar
→ Radar detail / next useful step
```

The user must not need to understand CDPs, event schemas or machine-learning internals to reach the first Radar.

This is **not** a rebuild of auth, connectors, Customer Context, readiness or Radar creation.

Reuse and compose the existing platform:

- real production auth/workspace isolation;
- Connector Framework;
- Shopify, HubSpot, Stripe and Klaviyo adapters;
- existing API key / Truvo Events ingestion path;
- Customer Context;
- Identity Graph;
- Event & Context Quality / readiness;
- Create Radar v1;
- Revenue Opportunities and Decision/Action downstream systems;
- app shell and reusable legacy setup/integration UI where appropriate;
- Order 115 observability, privacy, CI and production controls.

Do not start Order 130.

---

# 1. Anti-shortcut execution rule

Do **not** return a HANDOFF after only:

- reading the repository;
- auditing legacy onboarding;
- planning;
- running migration validation;
- running existing tests;
- making a single UI mock;
- wiring only one endpoint;
- finishing one phase.

Those actions do not count as completing Order 120.

For every phase below:

- inspect/reuse existing code first;
- implement missing behavior;
- add direct runtime/browser evidence;
- continue automatically to the next phase.

Return `PARTIAL` only for a real technical/external blocker that prevents further independent progress. If one subpath is externally blocked, continue all other independent phases before returning.

---

# 2. Preflight

Run:

```bash
git status
git rev-parse HEAD
git remote -v
git branch -vv
git log -5 --oneline
```

Expected exact HEAD:

`42e59fe97f5a198f73e68c50ab93f785c233a65e`

Expected canonical remote:

`https://github.com/eucaiovinnicius/truvo.git`

If HEAD differs, stop and report the mismatch.

Read:

- `AGENTS.md`
- this file
- `docs/exec/HANDOFF_TEMPLATE.md`
- existing setup/onboarding/workspace/integrations UI and API code
- current Connector Framework contracts
- Order 70 readiness implementation
- Order 80 Radar creation implementation
- Order 115 auth/privacy/observability constraints.

Named `docs/exec/ORDER_*.md` files are execution history. Ignore stale `ACTIVE_WORK_ITEM.md`.

Preserve unrelated untracked generated files such as `apps/web/test-results/`; do not commit them.

---

# PHASE A — AUDIT, REUSE MAP & USER JOURNEY

## A1. Inspect current first-run behavior

Map the actual current code for:

- workspace creation/selection;
- legacy onboarding/setup;
- pixel/SDK setup;
- integrations/settings;
- connector connection lifecycle;
- event ingestion/API key flows;
- readiness surfaces;
- Radar list/create/detail;
- routing/app shell;
- auth guards and workspace context.

Do not duplicate an existing service merely because its UX is old.

## A2. Produce a reuse map

Before major implementation, create an internal implementation map in code comments/tests or handoff that clearly classifies each area:

```text
Keep
Adapt
Refactor
New
```

Expected direction:

- Auth/workspace → Keep/Adapt
- Connector Framework → Keep
- real connector adapters → Keep
- Customer Context/Identity → Keep
- Order 70 readiness → Keep/Adapt presentation
- Order 80 Radar creation → Keep/Adapt orchestration
- app shell/components → Adapt
- old analytics/pixel-only onboarding → Refactor
- durable onboarding progress → New only if no suitable canonical state exists
- minimal onboarding telemetry → New, but narrow

## A3. Canonical journey

Implement one clear guided journey aligned with SPEC-26:

1. Workspace basics
2. Choose data path
3. Connect/install source
4. Verify incoming data
5. Show Context/Data/Prediction Readiness
6. Suggest / Create First Radar

Primary path templates:

### Ecommerce

```text
Shopify
+ optional Klaviyo
```

### Subscription / SaaS

```text
Stripe
+ optional HubSpot
+ product events where relevant
```

### Custom

```text
Truvo Events / API
or existing supported source
```

Do not require irrelevant integrations merely to mark onboarding complete.

---

# PHASE B — DURABLE ONBOARDING STATE

## B1. Workspace-scoped progress

Implement or adapt durable onboarding state so a user may leave and resume.

The state must be scoped to the workspace, not browser-local only.

At minimum retain equivalent information for:

- onboarding started timestamp;
- selected data path/template;
- current step;
- connection/install attempt status;
- verified source/context status;
- readiness viewed;
- first Radar initiated/created;
- completed timestamp;
- last meaningful error/remediation state if safe.

Do not persist secrets in onboarding state.

## B2. Truthful state machine

The state machine must distinguish real states rather than one `completed` boolean.

Equivalent states should cover:

```text
not_started
in_progress
waiting_for_connection
syncing
waiting_for_data
data_detected
readiness_available
radar_in_progress
completed
blocked/error
```

Names may follow repository conventions.

The server owns authoritative progress for security-sensitive/side-effectful milestones.

## B3. Resume

Required:

- reload browser;
- sign out / sign in;
- change device/session where practical in runtime tests;
- resume at the correct meaningful step;
- no need to repeat a healthy connection;
- no duplicate source/Radar due to resume.

## B4. Back/retry semantics

Back navigation may change a selection or revisit a prior step without corrupting completed downstream facts.

Retrying:

- connector authorization;
- connection creation;
- source verification;
- Radar create;

must be idempotent or use stable explicit idempotency keys.

Double click / network replay must not create duplicate connections or Radars.

## B5. Schema

Prefer existing workspace/settings persistence if it is canonical and adequate.

If durable state needs new persistence:

- use an additive PostgreSQL migration;
- workspace FK;
- uniqueness/invariants;
- timestamps;
- indexes for normal workspace lookup;
- clean zero→latest migration and second-run no-op.

Do not build a general workflow engine.

---

# PHASE C — CHOOSE DATA PATH & CONNECT CONTEXT

## C1. Path selection UX

The user chooses based on business/context, not infrastructure jargon.

Examples:

- “Store / ecommerce”
- “Subscription / SaaS”
- “Custom events / API”
- equivalent product-language labels.

Avoid asking “Which CDP architecture do you use?”

## C2. Existing stack connection

Use the real Connector Framework lifecycle.

For a supported provider, show truthful states:

```text
not connected
authorization required
connected
syncing
healthy
permission/scope issue
error/retry
revoked/disconnected
```

A successful OAuth redirect alone is not enough to claim “Context connected”.

The onboarding step becomes complete only when the connection is valid and the system has sufficient evidence that the source can provide or has begun providing canonical context/data.

## C3. Connector templates

Use existing adapters rather than special onboarding copies:

- Shopify;
- HubSpot;
- Stripe;
- Klaviyo.

The UI may recommend a template, but the backend connection remains the canonical Connector Framework connection.

No duplicate credential store.

## C4. Truvo Events / API path

Where the existing product supports API key/event ingestion:

- reuse the real key/SDK/event ingestion path;
- show the appropriate implementation instruction;
- verify actual incoming event evidence;
- do not mark success merely because a key was created.

A deterministic real ingestion harness is acceptable for E2E.

Do not create a second EventSchema.

## C5. Hybrid

Allow an existing stack + Truvo Events combination when useful, but do not force it.

## C6. Security

Credentials and tokens remain server-side/encrypted according to existing Connector Framework.

The browser/onboarding progress must not contain provider secrets.

Error messages must be sanitized and actionable.

---

# PHASE D — VERIFY INCOMING DATA & READINESS

## D1. Reuse Order 70

Do not invent an onboarding readiness score.

Use the canonical existing quality/readiness engine.

The onboarding must surface the relevant available evidence for:

- event stream visibility;
- customer/context coverage;
- identity linkage;
- Data Health;
- Context Coverage;
- Prediction Readiness or the real Radar readiness contract.

## D2. Truthful readiness states

Support real:

```text
loading
syncing
no data yet
insufficient history
partial context
ready
stale
source disconnected
error
```

No synthetic live fallback.

Demo data may remain in explicitly demo-only product modes, but it cannot satisfy production onboarding acceptance.

## D3. Blockers vs warnings

Present actual blockers and remediation.

Examples:

- no canonical events detected;
- no usable target event;
- source still backfilling;
- insufficient historical outcomes;
- identity coverage low;
- disconnected connector;
- missing permission/scope.

Warnings that do not truly prevent Radar creation must not become hard blockers.

## D4. “Ready enough” semantics

SPEC-26 says onboarding does **not** require the model to be fully ready immediately when history is insufficient.

Therefore:

- a user may reach Create Radar once there is a healthy source/data path and the Radar setup can be created truthfully;
- if prediction history is insufficient, show that explicitly;
- create the Radar in the existing truthful readiness/lifecycle state;
- do not fabricate “model ready”.

## D5. Live refresh

Readiness should update from real server state without forcing the user to restart onboarding.

Use existing polling/query/revalidation patterns rather than a new realtime subsystem unless already available.

---

# PHASE E — CREATE FIRST RADAR

## E1. Reuse Order 80

Do not duplicate the Radar domain or persistence.

Use the real Create Radar APIs/services and existing five-step logic where appropriate.

Onboarding should orchestrate into or prefill the canonical Radar creation flow.

## E2. Context-aware suggestions

Based only on real connected data and known templates, the onboarding may suggest:

- likely target event;
- audience;
- prediction window;
- opportunity value method.

Suggestions must be explainable/defaults, not silently fixed choices.

Never invent an event that does not exist in the workspace.

## E3. Minimum user decisions

Prefill safe defaults when the system has real evidence.

The user must be able to review/change the meaningful choices before creation.

## E4. Radar creation truth

On submit:

- create one real Radar;
- preserve Radar definition/version provenance;
- run the actual readiness lifecycle;
- stable idempotency prevents duplicate Radar on retry/double-click;
- the resulting Radar is visible in normal Radar list/detail.

## E5. Completion

Onboarding is complete when:

- workspace has at least one healthy source/data path;
- incoming data/context has been truthfully verified;
- user has reached the Radar creation path and successfully created the first Radar.

A fully trained model is not required if history is insufficient.

After creation:

- route to Radar detail or the established useful post-create destination;
- make the next step understandable;
- if Opportunities are not ready yet, show the truthful reason/state.

Do not manufacture an Opportunity merely to improve onboarding completion.

---

# PHASE F — MINIMAL ONBOARDING TELEMETRY & TTFV

This phase is intentionally narrow.

Order 140 will own broader Truvo Product Analytics.

## F1. Separate telemetry from customer business EventSchema

Do not mix product-usage telemetry with customers’ canonical business events.

Use a dedicated minimal internal product/onboarding telemetry seam or existing internal analytics mechanism if one exists.

## F2. Required events

Record equivalent events:

```text
onboarding_started
onboarding_path_selected
context_connection_started
context_connection_succeeded
context_connection_failed
incoming_data_verified
readiness_viewed
first_radar_initiated
first_radar_created
onboarding_completed
```

Names may match current repository conventions.

## F3. TTFV v1

Define and persist/query:

```text
TTFV v1 = first_radar_created_at - onboarding_started_at
```

Also make it possible to derive:

- time to first healthy context/source;
- time to verified incoming data/readiness;
- time to first Radar.

Do not redefine TTFV as “model trained” or “revenue generated” for this Order.

## F4. Idempotency

Retries/reloads must not multiply a single logical milestone.

Events should have stable milestone semantics.

## F5. Privacy

Telemetry may include:

- workspace internal ID;
- authenticated internal user ID if required;
- selected onboarding path;
- step/status;
- timestamps/duration;
- internal connector type.

It must not contain:

- customer PII;
- provider access token;
- raw provider payload;
- raw customer event body;
- secrets.

## F6. Lifecycle

Onboarding telemetry must follow workspace/data lifecycle conventions.

Do not build dashboards, funnels or experimentation tooling for Order 140.

---

# PHASE G — PRODUCT UX

## G1. Guided shell

Implement a coherent guided flow with visible progress.

The user should understand:

```text
1. Connect Context
2. Verify Data
3. Create Radar
```

Workspace basics/path selection may occur immediately before these milestones.

## G2. Language

Prefer product outcomes over implementation terms.

Examples:

- “Connect your data”
- “We’re verifying your customer context”
- “Create your first Radar”
- “We found data, but there isn’t enough history for predictions yet”

Avoid legacy analytics-centric onboarding such as:

- “Install pixel to unlock dashboard”
- “Configure attribution first”
- “Set up your CDP”

unless that is genuinely the selected custom path.

## G3. States

Every async surface needs real:

- loading;
- syncing;
- empty/no data;
- success;
- error;
- disconnected/revoked;
- insufficient history;
- retry.

No spinner that silently becomes fake success.

## G4. Accessibility/responsiveness

At minimum:

- keyboard navigation;
- explicit labels;
- visible focus;
- semantic buttons/form states;
- accessible error messaging;
- responsive layout for common laptop/mobile widths;
- no horizontal overflow in the onboarding flow.

## G5. Existing design system

Reuse current shell/Tailwind/Shadcn/components.

Do not redesign Truvo branding or the entire app shell in Order 120.

Order 150 owns broad UX/app-shell refactor.

---

# PHASE H — API / SECURITY / TENANT ISOLATION

## H1. Auth

Use the production auth verifier proven by Order 115.

Onboarding acceptance tests must not use dev-auth bypass as the only happy path.

## H2. Workspace access

Every onboarding state/read/write must be workspace-scoped and membership-guarded.

Required runtime:

- user A / workspace A succeeds;
- same user without B membership cannot access B;
- user B cannot read/modify A;
- guessed onboarding IDs/cursors fail safely.

## H3. Server ownership

Server validates:

- current workspace;
- path selection values;
- connector connection ownership;
- readiness source;
- Radar creation request;
- milestone completion.

Never trust browser-provided `ready=true`, connector-health, or completed timestamps.

## H4. CSRF/state/OAuth

Preserve existing Connector Framework OAuth state/PKCE/security semantics.

Onboarding is an orchestrator, not a bypass around connector authorization.

## H5. Rate/replay

Repeated completion/retry calls must be bounded and idempotent.

Do not allow onboarding to create unlimited API keys/connections/Radars from accidental retry loops.

---

# PHASE I — PRIVACY / ERASURE / RELIABILITY

## I1. Workspace deletion / subject lifecycle

If new onboarding persistence/telemetry is created, register it with existing workspace/privacy lifecycle.

A deleted workspace must not leave PII-bearing orphan onboarding state.

## I2. Connector revocation mid-onboarding

Required:

1. source becomes connected;
2. onboarding advances;
3. source is revoked/disconnected before Radar creation;
4. onboarding/readiness reflects the new truth;
5. user receives remediation;
6. no fake completion.

## I3. Process/reload recovery

Restart/reload API/web between stages in a deterministic runtime or equivalent durable-state proof.

Progress must survive.

## I4. Concurrent tabs

Two tabs attempting the same logical next action:

- no duplicate connection;
- no duplicate milestone;
- no duplicate Radar.

## I5. Observability

Use Order 115 structured logging/correlation.

Critical onboarding failures should have safe structured context:

- workspace;
- stage;
- failure class;
- correlation ID.

No secret/PII leak.

---

# PHASE J — RUNTIME & BROWSER E2E

Create a dedicated root command:

```bash
pnpm test:onboarding
```

It must provision/use deterministic infrastructure needed for Order 120 and finish with cleanup.

Order 120 relevant skips = `0`.

## J1. Golden browser happy path

Using real production-path auth and real backend persistence:

```text
fresh user/workspace
→ workspace basics
→ choose path
→ connect deterministic real Connector Framework adapter or supported connector harness
→ verify actual canonical data/context
→ show real readiness
→ create real Radar
→ route to real Radar detail
→ onboarding complete
→ TTFV milestone persisted
```

No silent demo fallback.

## J2. Primary path coverage

At least exercise the product logic for:

- ecommerce template;
- subscription/SaaS template;
- custom/Truvo Events path.

Not every external OAuth provider requires production credentials. Deterministic adapter/contract harnesses are acceptable only through the real Connector Framework and canonical persistence.

## J3. Resume

Browser/runtime scenarios must prove resume from at least:

- after path selection;
- while connector/source sync is pending;
- after data verified / before Radar creation.

## J4. Connector failure

Prove:

- OAuth/connection failure or deterministic connector failure;
- actionable error;
- retry;
- eventual success without duplicate connection.

## J5. Insufficient history

Prove:

- real source + real incoming data;
- insufficient prediction history;
- readiness truthfully reports limitation;
- user can still create Radar where canonical Order 80 behavior allows;
- resulting Radar remains insufficient-history/not-ready rather than fake-ready.

## J6. Replay/double submit

Prove:

- double connection submit;
- double milestone submit;
- double Radar submit.

Expected exact logical count remains one.

## J7. Tenant isolation

Two workspaces may have same-looking provider/customer/event identifiers.

No cross-workspace progress, readiness, connector or Radar leakage.

## J8. TTFV evidence

Create known timestamps/clock-controlled fixture or assert monotonic persisted milestones.

Verify TTFV is derived from onboarding start to first Radar created exactly once.

---

# PHASE K — BOUNDED SCALE / QUERY QUALITY

This is onboarding, not a high-volume event engine. Keep scale work proportionate.

## K1. Workspace progress lookup

Seed at least 100 onboarding workspaces/states.

Prove:

- workspace-scoped lookup is bounded;
- no full-table load;
- relevant index if new persistence exists.

## K2. Telemetry

Milestone query/TTFV calculation must be bounded for normal workspace/admin-internal usage.

No expensive raw event scan just to render a workspace's current onboarding state.

## K3. Readiness

Do not copy/recompute Order 70 datasets into onboarding.

Use the canonical readiness service/read model.

---

# PHASE L — REGRESSION & FINAL GATES

After the **last source/config/test change**, run each required gate on the exact same final tree.

Mandatory:

```bash
pnpm install --frozen-lockfile
```

```bash
pnpm migration:validate
```

```bash
pnpm test:onboarding
```

```bash
pnpm test:prebeta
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

The baseline root `package.json` already contains the prebeta/opportunities/decisions gates. Add `test:onboarding` as the canonical focused Order 120 gate.

If an existing Radar-specific focused command exists in package-level scripts, run and report it. Do not invent a fake root command merely for the handoff; `test:onboarding` must directly exercise actual Radar creation.

Long commands may be run individually to avoid shell timeout.

Do not skip the root gate because focused tests passed.

## L1. CI

The canonical GitHub repository is now live and `main` is protected.

Before final acceptance:

- commit the Order 120 implementation;
- publish through the normal protected-main workflow;
- do not force-push;
- obtain remote CI success for the final SHA.

If policy requires PR/review and Codex cannot self-approve, use the normal branch/PR path and report the genuine review dependency rather than bypassing protection.

Do not weaken Order 115 governance.

## L2. Relevant skips

Order 120 tests:

```text
fail = 0
skip = 0
```

Generic root infrastructure skips are acceptable only under the already-audited Order 115 inventory and deterministic focused coverage.

No new unexplained skip.

---

# PHASE M — CLEAN TREE, COMMIT & HANDOFF

Before commit:

```bash
git diff --check
git diff
git status
```

Do not commit:

- provider secrets;
- auth tokens;
- raw customer payloads;
- generated `test-results`;
- `.only`;
- `.skip` added to avoid acceptance;
- unrelated Order 130 work;
- stale replacement `ACTIVE_WORK_ITEM.md`.

Commit relevant code/tests/docs/migrations.

Then:

```bash
git rev-parse HEAD
git status
git log -3 --oneline
```

Publish through the repository's protected workflow and record the final remote SHA + CI result.

---

# Definition of Done

Return `DONE` only when all of the following are proven.

## Journey

- fresh workspace enters a clear guided setup;
- user selects an appropriate data path;
- at least one real/deterministic canonical source or Truvo Events path is connected;
- actual incoming data/context is verified;
- real readiness is shown;
- first real Radar is created;
- user lands on a useful real post-create destination.

## Truthfulness

- OAuth success alone does not fake connected context;
- no-data/sync/error/disconnected/insufficient-history states are real;
- insufficient model history does not become “ready”;
- no silent demo fallback satisfies live onboarding.

## Durability

- workspace-scoped progress;
- reload/resume;
- retry;
- concurrent tabs/replay;
- no duplicate connection/milestone/Radar.

## Security/privacy

- real auth;
- tenant isolation;
- server-owned milestone validation;
- connector security preserved;
- no secrets/customer PII in onboarding telemetry;
- lifecycle/erasure integration for new state.

## Telemetry

- start/path/connection/readiness/first-Radar milestones;
- TTFV v1 = onboarding start → first Radar created;
- idempotent milestones;
- separate from customer EventSchema;
- no Order 140 dashboard/platform built.

## UX

- Connect Context → Verify Data → Create Radar is understandable;
- truthful loading/error/empty/retry;
- accessible/responsive;
- existing app shell/design system reused;
- no unrelated app-shell redesign.

## Runtime/browser

- `pnpm test:onboarding` exists;
- happy path browser E2E;
- path/failure/resume/insufficient-data/replay/tenant scenarios;
- Order 120 relevant skips = 0.

## Gates/release

- frozen install PASS;
- migration validate PASS;
- onboarding PASS;
- prebeta PASS;
- opportunities PASS;
- decisions PASS;
- lint PASS;
- typecheck PASS;
- full tests PASS;
- production build PASS;
- final code committed;
- protected remote publication / CI PASS;
- no Order 130 started.

If any mandatory item remains unproven, return `PARTIAL` and identify the exact blocker.

---

# Handoff requirements

Use `docs/exec/HANDOFF_TEMPLATE.md`.

Include this matrix:

| Area | Result | Evidence |
|---|---|---|
| Durable onboarding state | PASS/PARTIAL | resume/idempotency/runtime |
| Connect Context | PASS/PARTIAL | connector/events path |
| Verify Data / Readiness | PASS/PARTIAL | actual readiness states |
| Create First Radar | PASS/PARTIAL | exact Radar count/provenance |
| TTFV / telemetry | PASS/PARTIAL | milestone IDs/timestamps |
| Security/privacy | PASS/PARTIAL | auth/tenant/lifecycle |
| Browser E2E | PASS/PARTIAL | exact scenarios |
| Regression gates | PASS/PARTIAL | command counts |
| Remote CI | PASS/PARTIAL | final SHA/run/checks |

Also report:

- exact before/final SHA;
- branch/PR/publication path;
- changed files;
- migration if any;
- exact reuse map;
- onboarding persistence/state machine;
- connector path semantics;
- how real incoming data is verified;
- readiness blocker/warning semantics;
- exact first Radar idempotency behavior;
- TTFV definition and sample measured value;
- resume scenarios;
- failure/retry scenarios;
- tenant isolation evidence;
- 100-workspace bounded-query evidence;
- `test:onboarding` totals;
- final root test/build totals;
- remote CI run/status;
- genuine residual limitations only.

Do not list Order 130 QA harness, Order 140 Product Analytics or Order 150 broad shell redesign as Order 120 defects.

End exactly:

`TRUVO_CODEX_HANDOFF_END`
