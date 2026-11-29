---

name: update-packages
description: Update pnpm dependencies with npm-check-updates, resolve breaking changes, run Biome lint/typecheck/build, review Lighthouse for major upgrades, and prepare a clear commit. Use when asked to update packages, run ncu -u, upgrade dependencies or tooling, or fix failures caused by dependency updates.
---

# Update Packages Safely

## Outcome

Update dependencies with the smallest necessary compatibility changes, prove the production app still works, and commit only when the user explicitly authorizes a commit.

## Repository Commands

- Use pnpm and respect the version pinned in `packageManager`.
- `pnpm run lint` runs Biome in write mode through `pnpm dlx`; it can modify files.
- `pnpm exec tsc --noEmit` runs the strict TypeScript check.
- `pnpm run build` creates the production Next.js build.
- `pnpm run start` serves that build at `http://localhost:3000`.
- `pnpm run lh` runs mobile and desktop Lighthouse and writes ignored reports under `reports/`.
- Respect `pnpm-workspace.yaml` policies such as `minimumReleaseAge`, `overrides`, and `allowBuilds`.

## Workflow

### 1. Protect existing work

- Run `git status --short` before changing dependencies.
- If unrelated or unexplained changes exist, ask whether they belong in the update. Do not overwrite, stage, or commit them silently.
- Record the current branch and dependency-update scope.

### 2. Establish a baseline

- Run `pnpm exec biome check --css-parse-tailwind-directives=true` without write mode.
- Run `pnpm exec tsc --noEmit`.
- Run `pnpm run build`.
- If a baseline check fails, fix or report it before updating so pre-existing failures are not mistaken for upgrade regressions.
- If major framework or tooling upgrades are likely, preserve any existing Lighthouse reports for comparison.

### 3. Update dependency declarations

- Preview available updates with `ncu` or `pnpm dlx npm-check-updates`.
- Run `ncu -u`. If `ncu` is not installed globally, run `pnpm dlx npm-check-updates -u`; do not add `npm-check-updates` to the project merely to run it.
- Inspect `git diff -- package.json pnpm-workspace.yaml`.
- Identify major updates and packages that affect runtime, rendering, styling, bundling, email, analytics, or build tooling.
- Run `pnpm install` to update `pnpm-lock.yaml` and installed dependencies.
- Review peer-dependency warnings, engine requirements, and lockfile changes. Do not bypass pnpm safety policies to force an install.

### 4. Resolve breaking changes

- Read official migration guides and release notes for every major update. Do not guess replacement APIs.
- Fix type, lint, build, and runtime errors at their source. Do not suppress errors with disabled rules, `@ts-ignore`, or unexplained version pins.
- Check configuration migrations for Next.js, React, TypeScript, Biome, Tailwind/PostCSS, and Lighthouse.
- Re-run the relevant check after each compatibility fix.
- If an upgrade cannot be completed safely, stop and report the exact package, error, and required migration instead of claiming success.

### 5. Lint and verify

- Run `pnpm run lint`.
- Review all Biome auto-fixes with `git diff`; reject formatting or import changes that alter behavior or expand the requested scope.
- Manually fix remaining diagnostics, then run `pnpm run lint` again until it passes cleanly.
- Run `pnpm exec tsc --noEmit`.
- Run `pnpm run build`.
- Run the test script if `package.json` defines one.
- Start the production server with `pnpm run start` and smoke-test the changed surface in a visible browser when available. For this app, check `/`, `/etkinlikler`, `/blog`, a blog detail page, `/iletisim`, and `/gonullu-ol`; verify navigation, responsive layout, animations, and console errors. Submit the contact form only with a safe test configuration.

### 6. Review significant changes with Lighthouse

Run Lighthouse when an update includes any of the following:

- A major Next.js, React, TypeScript, Biome, Tailwind, Lighthouse, Node.js, or pnpm change.
- A rendering, bundling, CSS, image, animation, analytics, email, or form-related upgrade.
- A configuration migration or a substantial change to production dependencies.

Use the clean production build, not the dev server:

1. Keep `pnpm run start` running at `http://localhost:3000`.
2. Run `pnpm run lh`.
3. Inspect `reports/lh-mobile.html` and `reports/lh-desktop.html`.
4. Compare performance, accessibility, best practices, and SEO with the baseline when available.
5. Fix application-caused regressions and rerun Lighthouse. Distinguish localhost-only HTTPS or canonical warnings from real defects.
6. Report when Chrome or a browser surface is unavailable; do not claim a Lighthouse pass without reports.

### 7. Commit only when authorized

- Commit only after every required check passes and the user explicitly asks for a commit. Push only with separate authorization.
- Run `git diff --check`, `git status --short`, `git diff --stat`, and review the full diff.
- If the user explicitly requests “commit all current changes,” treat every reviewed tracked and untracked project file as in scope. Confirm each path belongs in the commit; never include `.env` files, `node_modules`, or `reports/`.
- Stage explicit paths for scoped commits. Use `git add -A` for an authorized all-current-changes commit only after reviewing the complete status and diff.
- Use a concise imperative commit subject, preferably under 72 characters. Match the repository style rather than adding a new convention.
- Examples:
  - `Update Next and React with compatibility fixes`
  - `Upgrade Biome and apply lint migrations`
  - `Update dependencies and resolve breaking changes`
- Use the commit body for major upgrades, notable migrations, and verification performed.

## Completion Report

Summarize updated packages, breaking changes fixed, checks run, Lighthouse results when required, the commit hash if created, and any remaining blocker. Do not report completion while a required check is failing.
