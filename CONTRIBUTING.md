# Contributing to WORK

Thanks for helping build WORK. This document covers the day-to-day workflow.
For what the project _is_ and how it is deployed, see [README.md](README.md) and
[DEPLOYMENT.md](DEPLOYMENT.md).

## Getting started

Setup instructions live in the [README](README.md#setup) — don't duplicate them here.
The short version:

```bash
cp .env.example .env
docker compose up -d mongo redis
npm install
npm run dev
```

Web on http://localhost:3000, API on http://localhost:4000.

> **Windows + OneDrive:** read the warning in the [README](README.md#-windows--onedrive)
> before your first `npm install`. It will save you a broken `node_modules`.

## Branch naming

Branch off `main`:

| Prefix      | Use for                                |
| ----------- | -------------------------------------- |
| `feature/`  | new functionality                      |
| `fix/`      | bug fixes                              |
| `chore/`    | tooling, deps, CI, config              |
| `refactor/` | restructuring with no behaviour change |
| `docs/`     | documentation only                     |

Example: `feature/job-alerts`, `fix/refresh-token-cookie`.

## Commit messages

We follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<optional scope>): <short description>

<optional body>
```

Types: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `perf`, `ci`.

```
feat(jobs): add salary range filter
fix(auth): send refresh cookie cross-site in production
chore(ci): cache npm downloads
```

Keep the subject in the imperative and under ~72 characters. Explain _why_ in the
body when the change isn't self-evident.

## Code quality

Tooling runs automatically, but you can invoke it yourself:

```bash
npm run lint          # ESLint, web + api
npm run lint:fix      # ESLint with --fix
npm run format        # Prettier, whole repo
npm run format:check  # Prettier in check mode (what CI runs)
npm run typecheck     # tsc --noEmit, all workspaces
npm run test          # Vitest, web + api
```

### Git hooks

[husky](https://typicode.github.io/husky/) installs on `npm install` via the
`prepare` script. Two hooks are active:

- **pre-commit** — [lint-staged](https://github.com/lint-staged/lint-staged) runs
  ESLint `--fix` and Prettier **only on staged files**, so it stays fast.
- **pre-push** — runs `npm run typecheck` across all workspaces. Cross-file type
  breakages are invisible to lint-staged, and catching them here is much cheaper
  than a red CI run.

To bypass in an emergency (please don't make it a habit):

```bash
git commit --no-verify
```

### Conventions

- **Formatting is not a debate** — Prettier owns it (`.prettierrc`). Don't hand-format.
- Single quotes, semicolons, 2-space indent, 120-column width.
- Prefer many small, focused files over few large ones.
- Handle errors explicitly; don't swallow them silently.
- Never commit secrets. `.env` is gitignored — only `.env.example` is tracked.

## Opening a pull request

1. Make sure `npm run lint`, `npm run typecheck`, `npm run test` and `npm run build` pass.
2. Push your branch and open a PR against `main`.
3. Fill in the [PR template](.github/PULL_REQUEST_TEMPLATE.md) — it is prefilled for you.
4. Include screenshots or a screen recording for any UI change.
5. Keep PRs small. A reviewable PR is one a colleague can hold in their head.

## How PRs are reviewed

- **CI must be green.** [`ci.yml`](.github/workflows/ci.yml) runs lint, format,
  typecheck, tests and a production build. A separate workflow posts a summary
  comment with test results and bundle size.
- At least **one approving review** from a [CODEOWNER](.github/CODEOWNERS) is required.
- Reviewers look at: correctness, error handling, test coverage for new behaviour,
  security (auth, user input, database queries), and whether the change fits the
  existing architecture.
- Address feedback with follow-up commits — avoid force-pushing mid-review so
  reviewers can read the diff of what changed.
- Squash-merge into `main`, using the PR title as the commit subject (so keep the
  title Conventional-Commit shaped).

## Reporting bugs / requesting features

Use the issue templates: [bug report](.github/ISSUE_TEMPLATE/bug_report.md) or
[feature request](.github/ISSUE_TEMPLATE/feature_request.md).

## Security

Do not open a public issue for a security vulnerability. Contact a maintainer
listed in [CODEOWNERS](.github/CODEOWNERS) directly.
