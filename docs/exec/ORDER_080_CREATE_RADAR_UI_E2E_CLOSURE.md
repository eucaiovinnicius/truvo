# ORDER 080 — CREATE RADAR UI + E2E CLOSURE

**Execution Order:** 80  
**Goal:** finish Create Radar v1 product acceptance.  
**Expected result if all gates pass:** `DONE`

## Current state

Backend/runtime is complete at:

`e37fbe1c135afb7a6f77370a7406b8b33c531675`

Already proven and **not to be rebuilt**:

- versioned Radar persistence
- safe audience AST: identifiable / trait / outcome / AND / OR
- target/audience/destination metadata APIs
- Order 70 readiness composition
- activation-destination validation
- lifecycle and training boundary
- concurrent/idempotent train safety
- stale-definition/late-result protection
- migrations through `0016`
- Postgres runtime suite
- final backend regression gates

Remaining Order 80 blockers are **UI/e2e only**.

Ignore stale `ACTIVE_WORK_ITEM.md`.

Do not start Order 90.

## 1. Inspect existing web patterns

Before implementing, inspect and reuse:

- authenticated app shell/navigation
- existing form/wizard patterns
- current API client/query layer
- loading/error/empty-state components
- badges/status components
- design tokens/Shadcn components
- existing web test and browser/e2e setup

Do not redesign the full product shell.

The user is defining a **business prediction question**, not configuring ML.

## 2. Create Radar guided flow

Implement the SPEC-9 flow:

`Outcome → Audience → Prediction Window → Data Readiness → Review & Create`

### Outcome

Use backend metadata.

Support:

- Purchase
- validated active custom outcome

Show explicit:

- loading
- no outcomes available
- outcome unavailable/deleted

Never accept arbitrary event-name text as a valid target.

### Audience

Default:

`All identifiable eligible customers`

Expose the supported backend AST through controlled UI only.

At minimum support UI composition for:

- trait equality
- outcome occurrence
- AND
- OR

Use metadata-provided fields/operators.

Never expose:

- SQL
- DB columns/tables
- arbitrary JSON paths
- provider-specific query syntax

Show current estimated eligible count when available.

### Prediction Window

Offer exactly:

- 7 days
- 14 days
- 30 days
- 60 days

Do not expose arbitrary custom window in MVP.

### Data Readiness

Render backend truth, including:

- eligible customers
- positives
- negatives
- history duration
- identity coverage
- context coverage
- blockers
- warnings
- source/destination availability where relevant
- remediation/action message

Visually distinguish warning from blocker.

Do not display model accuracy, lift or expected revenue before a model exists.

### Review & Create

Show:

- Radar name
- outcome
- audience summary
- prediction window
- readiness
- optimization metadata
- optional activation destination

A not-ready configuration must still be savable as an `insufficient_data` Radar when backend contract allows it.

Do not discard the user's configuration because data is insufficient.

## 3. Radar list

Add the minimum list surface required to operate Radars.

Show at least:

- name
- target outcome
- prediction window
- status
- readiness/model state
- last updated

Required states:

- loading
- empty list
- error
- populated list

Provide an obvious `Create Radar` entry action.

Do not add Revenue Opportunities or customer scores.

## 4. Radar detail

Show at least:

- current definition version
- target outcome
- audience summary
- prediction window
- readiness reasons
- lifecycle/model state
- optional activation destination state
- allowed actions

Actions should follow backend state:

- validate/revalidate
- train when `ready_to_train`
- pause when supported
- archive when supported

Do not allow UI to force illegal status transitions.

## 5. Explicit UX states

SPEC-9 requires concrete user-facing states.

Directly cover:

- loading
- no outcomes found
- insufficient history
- too few positives
- too few negatives when surfaced separately
- anonymous/unresolved-only audience
- disconnected required source
- optional activation destination unavailable
- warning but still trainable
- ready to train
- training
- training failed
- active
- stale model/current definition changed
- paused
- archived

Use business language.

Avoid exposing internal estimator/model terminology.

## 6. Stale-definition UX

Backend already guarantees that a model belongs to one Radar definition version.

The UI must reflect it truthfully.

Scenario:

1. Radar active for definition N.
2. User changes outcome/audience/window or other semantic definition field.
3. Backend creates N+1.

UI must show that current definition requires validation/retraining.

Do not display N's model as current for N+1.

A cosmetic rename must not show stale-model state.

## 7. Activation destination UX

Use backend destination metadata/capabilities.

Requirements:

- optional
- only valid same-workspace activation destinations selectable
- disconnected/unavailable destination clearly identified
- destination issue does not falsely imply model data is insufficient when backend says trainable
- no activation/send is executed from Create Radar

Do not add provider-specific orchestration.

## 8. Purchase Radar browser/e2e

Add one real end-to-end happy-path proof using the repository's existing browser/e2e approach.

Required flow:

`Create Radar → Purchase → Audience → 30 days → Readiness → Review/Create → Radar detail`

Use deterministic backend fixture with a trainable purchase Radar.

Assert:

- correct workspace
- persisted Radar exists
- target = purchase stable reference
- expected audience AST persisted
- prediction window = 30
- expected definition version
- UI lands on created Radar detail
- readiness shown truthfully

Prefer real API + disposable DB if the current e2e harness supports it.

Do not fully mock the core Radar contract if a real backend fixture is available.

## 9. Not-ready browser/e2e

Add at least one not-ready flow.

Preferred case:

`insufficient history`

Assert:

- concrete reason appears
- warning/blocker distinction is correct
- user can still preserve/create the Radar configuration where supported
- Train action is unavailable while blocked

Do not use only a generic error banner.

## 10. Supporting UI tests

Add focused component/integration tests where useful for:

- audience builder → correct AST
- readiness blocker vs warning
- stale-definition display
- training/failed/active state rendering

Do not over-test visual implementation details.

Every Order 80 UI/e2e test must have 0 skip.

## 11. Compatibility guardrails

Preserve:

- existing app shell/design system
- backend Radar semantics
- Order 70 readiness truth
- workspace/auth boundaries
- audience AST contract
- lifecycle transition rules
- activation destination semantics

Do not add:

- model training code
- feature engineering
- propensity scores
- Revenue Opportunities
- NBA
- provider activation execution
- broad app-shell redesign

## 12. Final validation

After the last UI/e2e change run on the exact final tree:

```bash
pnpm install --frozen-lockfile
pnpm migration:validate
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Also run/report separately:

- Radar backend focused tests
- Radar runtime tests
- web/component Radar tests
- purchase-Radar browser/e2e
- not-ready browser/e2e

Report exact pass/fail/skip counts.

Every Order 80 relevant test must have **0 skip**.

Existing unrelated baseline skips may remain only if enumerated and unchanged.

## 13. Definition of Done

Return `DONE` only when:

- five-step Create Radar flow works
- Purchase and validated custom outcomes are selectable
- audience builder emits the safe backend AST
- 7/14/30/60 windows work
- readiness is rendered from real backend truth
- warning/blocker UX is explicit
- not-ready Radar configuration can be preserved appropriately
- Radar list works
- Radar detail works
- lifecycle/model states are truthful
- stale-definition UX is correct
- optional destination UX is correct
- purchase-Radar browser/e2e passes
- not-ready browser/e2e passes
- no Order 90 implementation leaked in
- final exact-tree gates pass
- every relevant Order 80 test has 0 skip
- implementation is committed

Do not start Order 90.

## Handoff

Use `/docs/exec/HANDOFF_TEMPLATE.md`.

Include:

- UI routes/components created
- five-step wizard behavior
- audience AST UI mapping
- readiness states/copy
- Radar list/detail behavior
- stale-definition behavior
- activation-destination behavior
- purchase e2e result
- not-ready e2e result
- exact focused/full test counts/skips
- final commit hash
- any residual Order 80 limitation

End with:

`TRUVO_CODEX_HANDOFF_END`
