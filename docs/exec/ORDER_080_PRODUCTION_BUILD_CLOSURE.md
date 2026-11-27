# ORDER 080 — PRODUCTION BUILD CLOSURE

**Execution Order:** 80
**Goal:** close the final production-build gate for Create Radar v1.
**Expected result if all gates pass:** `DONE`

## Current state

Start from:

`1f9073f0eddedaacbb8a69285ffbb7b3982a2011`

Order 80 product/runtime functionality is already implemented and focused acceptance is green:

- five-step Create Radar wizard
- Radar list/detail
- readiness preview
- explicit lifecycle/readiness/stale/destination states
- Radar backend tests: 4 pass / 0 fail / 0 skip
- Radar runtime tests: 8 pass / 0 fail / 0 skip
- web tests: 11 pass / 0 fail / 0 skip
- browser e2e: 2 pass / 0 fail / 0 skip

The only current blocker is that the production Next build did not complete in the Windows/OneDrive execution environment.

Do not reopen product scope.

Ignore stale `ACTIVE_WORK_ITEM.md`.

Do not start Order 90.

## 1. Preflight

Run:

```bash
git status
git rev-parse HEAD
git show --stat --oneline HEAD
node --version
pnpm --version
```

Expected HEAD:

`1f9073f0eddedaacbb8a69285ffbb7b3982a2011`

Preserve user `docs/exec/ORDER_*.md` files and unrelated local files.

Remove/ignore generated `apps/web/test-results/` only according to existing repository policy; do not commit Playwright output.

## 2. Diagnose the build before changing code

The previous failure was a timeout/hang, not a compiler diagnostic.

First determine whether the problem is:

- a real application/build defect;
- Windows filesystem/OneDrive behavior;
- stale `.next`/cache/process state;
- Next worker/process deadlock;
- environment/toolchain issue.

Do not make speculative production-code changes before obtaining evidence.

### Required diagnostic attempts

At minimum:

1. ensure no stale Next dev/build process remains;
2. remove only reproducible build cache such as `.next` when safe;
3. run the web production build with enough time to distinguish slow from hung;
4. capture stdout/stderr and exit code;
5. inspect spawned Node/Next processes if it stalls;
6. confirm available disk/memory are not the obvious cause.

Use the repository-supported Node/pnpm versions.

Do not solve the gate by disabling type/lint checks or changing Next to development mode.

## 3. Clean-environment reproduction

Because the repository is under Windows/OneDrive, prove the same exact committed tree in a clean non-OneDrive execution location if the original path still hangs.

Acceptable examples:

- temporary local clone/copy outside OneDrive;
- repository-supported container;
- clean Linux/WSL checkout;
- existing CI-like environment.

Requirements:

- exact commit `1f9073f...` plus only closure fixes if a real defect is found;
- `pnpm install --frozen-lockfile`;
- same production build command;
- no uncommitted source differences hidden from the proof.

If the build passes outside OneDrive with no source change, document the original hang as environment-specific. Do **not** add application workarounds solely for OneDrive.

If the clean environment reproduces the failure and produces a real diagnostic, fix the smallest genuine defect and add regression coverage where appropriate.

## 4. Production build truth

The acceptance gate is a real production build.

Required final proof:

```bash
pnpm --filter @truvo/web build
```

and:

```bash
pnpm build
```

Both must finish with exit code `0`.

Do not substitute:

- `next dev`
- Turbopack dev server
- browser e2e server startup
- compile-only experimental mode

for the production-build requirement.

If `pnpm build` invokes the web build as part of the monorepo, still report the focused web result separately.

## 5. Preserve existing Radar behavior

A build fix must not regress:

- five-step wizard
- audience AST mapping
- readiness truthfulness
- Radar list/detail
- lifecycle actions
- stale-definition UX
- activation destination UX
- purchase-ready e2e
- insufficient-history e2e
- backend/runtime contracts

No new Radar feature belongs in this closure.

No Order 90 code.

## 6. Final exact-tree regression

After the **last** source/config/test change, run:

```bash
pnpm install --frozen-lockfile
pnpm migration:validate
pnpm lint
pnpm typecheck
pnpm --filter @truvo/api test:radars
pnpm --filter @truvo/api test:radars:runtime
pnpm --filter @truvo/web test
pnpm --filter @truvo/web test:radars:e2e
pnpm --filter @truvo/web build
pnpm test
pnpm build
```

Report exact pass/fail/skip counts for:

- Radar backend
- Radar runtime
- web tests
- Radar browser e2e
- full monorepo

Every Order 80 relevant test must have **0 skip**.

Existing unrelated baseline skips may remain only if enumerated and unchanged.

## 7. Environment-specific outcome

If the original Windows/OneDrive path still hangs but the exact final tree builds successfully in a clean non-OneDrive environment:

- this is acceptable evidence for the production build gate;
- document both results;
- identify the OneDrive hang as environment/tooling debt, not a product defect;
- do not keep Order 80 open solely because the local synced directory is hostile to Next build.

The final committed source tree itself must be the tree that passed.

If no clean environment can produce a successful production build, return `PARTIAL`.

## 8. Commit gate

If no source/config change is needed and clean-environment build passes, a new commit is not required solely to create a commit.

If a real fix is required:

- inspect final diff;
- commit it;
- report exact before/after hashes.

In all cases report final:

```bash
git status
git rev-parse HEAD
```

Do not claim `DONE` with relevant uncommitted changes.

## Definition of Done

Return `DONE` only when:

- the root cause of the prior timeout is characterized sufficiently;
- a real `pnpm --filter @truvo/web build` completes successfully;
- full `pnpm build` completes successfully;
- the successful build is from the exact final source tree;
- frozen install and migration validation pass;
- lint/typecheck pass;
- Radar backend/runtime remain green;
- web tests remain green;
- both Radar e2e flows remain green;
- every Order 80 relevant test has 0 skip;
- no Order 90 functionality is introduced;
- relevant changes, if any, are committed.

Do not start Order 90.

## Handoff

Use `/docs/exec/HANDOFF_TEMPLATE.md`.

Include:

- build root-cause diagnosis
- original Windows/OneDrive result
- clean-environment topology/result if used
- exact production-build commands and durations
- any source/config fix made
- exact focused/full test counts/skips
- final commit hash/status
- explicit recommendation whether Order 80 can be marked `DONE`

End with:

`TRUVO_CODEX_HANDOFF_END`
