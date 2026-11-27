# ORDER 115 — PRE-BETA RETROACTIVE HARDENING V1 — PUBLICATION CLOSURE 02

**Execution Order:** 115
**Work Item:** Pre-Beta Retroactive Hardening — Publication Closure 02
**Baseline:** `42e59fe97f5a198f73e68c50ab93f785c233a65e`
**Expected Result:** `DONE` only after canonical remote publication, remote CI and protected-main governance are verified.

## Mission

Close the only remaining Order 115 blocker:

`canonical Git remote → safe publication of exact commit → remote CI → protected main/ruleset verification`

All local/runtime hardening from Order 115 is already accepted. Do not rebuild or rerun auth, observability, privacy, ML, identity reconciliation, skip audit, staging/rollback or golden path unless remote CI exposes a real new defect.

Do not start Order 120.

## External prerequisite

A canonical repository URL must be explicitly supplied or already exist in Git config, for example:

```text
https://github.com/<owner>/<repo>.git
git@github.com:<owner>/<repo>.git
```

Do not guess the repository owner/name.

If no canonical URL is available at execution time, return `BLOCKED` and request it. Do not modify source code.

## Preflight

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

Previously untracked immutable `docs/exec/ORDER_*.md` and generated `apps/web/test-results/` must not be added accidentally.

## Configure origin safely

Given the explicit canonical repository URL:

- if no `origin` exists, add it;
- if `origin` exists, verify it matches exactly;
- if it differs, do not overwrite silently.

Then:

```bash
git fetch origin --prune
git ls-remote --heads origin
git branch -r
git log --graph --decorate --oneline --all -30
```

## Inspect remote history

Determine whether remote `main`:

1. does not exist;
2. exists and is an ancestor of local HEAD;
3. is ahead of local HEAD;
4. has diverged/unrelated history.

Never force-push.

If remote main is absent or normal fast-forward is safe, publish normally according to repository policy.

If histories diverge or main cannot be safely fast-forwarded:

- preserve remote history;
- push local code to a dedicated branch such as `order-115-prebeta-hardening`;
- use the normal PR path if tooling/permissions allow.

## Publish exact accepted code

The accepted local code is:

`42e59fe97f5a198f73e68c50ab93f785c233a65e`

Verify the remote ref resolves to the accepted SHA/tree after publication.

Do not include generated test artifacts or unrelated files.

## Remote CI

Use the existing CI workflow from the repository.

Required evidence must cover the established release contract:

- frozen install;
- migration validation;
- lint;
- typecheck;
- tests;
- build;
- release identity.

Use the repository's canonical aggregate check (historically `verify`) when applicable.

If remote CI fails, inspect the real failure. Only fix a reproducible repository defect. Do not weaken tests/workflows or add skips.

If any source/config/test code changes because of a remote-only defect:

- create a new commit;
- run affected local focused/root gates;
- publish that final SHA;
- verify remote CI again.

## Release identity

Production-like release metadata must identify the exact final published SHA.

No `unknown` release commit/version.

## Protected main / ruleset

Verify or configure, where authorized:

- PR-based normal merge path;
- required CI/status checks;
- force-push disabled;
- branch deletion disabled;
- appropriate review requirement;
- no routine admin bypass.

Do not weaken stronger existing policy.

If admin permission is missing, identify the exact repository-admin action required.

## Final verification

Run:

```bash
git status
git rev-parse HEAD
git remote -v
git branch -vv
```

Confirm:

- final local SHA;
- final remote SHA;
- remote CI PASS;
- protected-main/ruleset PASS;
- no destructive push;
- no Order 120 code;
- no generated artifacts published.

The full local `pnpm test:prebeta` does not need to be rerun when this closure makes no source/config/test changes, because it already passed on the accepted baseline. Remote CI is the required final proof.

## Definition of Done

Return `DONE` only when:

- canonical remote is explicit and verified;
- origin/upstream is correct;
- accepted code is safely published;
- remote SHA is verified;
- remote CI passes;
- release identity is exact;
- main protection/ruleset is verified/configured;
- force-push/deletion are blocked;
- Order 120 has not started.

If the canonical remote URL is still unknown, return `BLOCKED`.

If publication and CI succeed but repository-admin permission alone prevents protection completion, return `PARTIAL` with the exact admin action required.

## Handoff

Use `docs/exec/HANDOFF_TEMPLATE.md`.

Report:

- result;
- exact before/final local SHA;
- canonical remote URL;
- remote main SHA before publication;
- publication ref/branch;
- remote SHA after;
- fast-forward vs PR path;
- CI workflow/run/check names and results;
- branch protection/ruleset state;
- admin blockers if any;
- any new code commit caused by remote CI;
- final git status;
- confirmation Order 120 was not started.

End exactly:

`TRUVO_CODEX_HANDOFF_END`
