# Contributing to Palit Daan

## Workflow Overview

Every change is traceable: **board card → GitHub issue → branch → commit → pull request → review → Done**.

1. Pick a card in **To Do** on the task board. It must have an owner and acceptance criteria before you start.
2. Make sure the card has a GitHub issue (create one if not) and paste the issue URL on the card.
3. Move the card to **In Progress** and create a branch (see below).
4. Commit, push, and open a pull request that references the issue.
5. Move the card to **For Review**. The assigned reviewer reviews the PR.
6. After approval and merge, move the card to **Testing**; verify the acceptance criteria and attach evidence.
7. Move the card to **Done**.

### Board statuses

`Backlog → To Do → In Progress → For Review → Testing → Done`

- Cannot enter **In Progress** without an owner and acceptance criteria.
- Cannot enter **Done** without an approved review and verification evidence.

## Branches

`main` holds stable code only. Never commit directly to `main`.

| Type | Pattern | Example |
| --- | --- | --- |
| Feature | `feature/<issue>-<short-name>` | `feature/12-user-login` |
| Fix | `fix/<issue>-<short-name>` | `fix/18-cart-total` |
| Docs | `docs/<issue>-<short-name>` | `docs/5-architecture` |

```bash
git checkout main
git pull origin main
git checkout -b feature/12-user-login
```

## Commit Messages

Use [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): short description`.

| Type | Use for |
| --- | --- |
| `feat` | New feature |
| `fix` | Bug fix |
| `docs` | Documentation only |
| `test` | Adding or updating tests |
| `refactor` | Code change that is not a feature or fix |
| `style` | Formatting / CSS only |
| `chore` | Tooling, dependencies |

Scopes match the epics: `auth`, `menu`, `cart`, `orders`, `profile`, `qa`.

```text
feat(auth): implement login form
fix(cart): prevent quantity below 1
docs: add architecture overview
```

Avoid vague messages such as "update", "polishing" or "changes".

## Pull Requests

- Title describes the change, e.g. *Add user login interface*.
- Body includes `Closes #<issue>` (or `Refs #<issue>`) and the card ID, e.g. `Card: AUTH-02`.
- Describe what changed and how you verified it (test output, screenshots).
- At least **one peer reviewer** must approve before merging. Do not approve your own PR.
- Keep PRs small: one card per PR.

### Review checklist

- [ ] Meets the card's acceptance criteria
- [ ] `npm test -- --watchAll=false` passes
- [ ] App runs with `npm start` and the feature works
- [ ] No secrets, passwords, or personal data committed
- [ ] Docs updated if behaviour changed

Reviewers: record findings as PR comments; the author resolves them before merge.

## Tests

Tests live in `tests/` and use Jest + React Testing Library. Name files `*.test.js`.

```bash
npm test -- --watchAll=false
```

Add or update tests for any change to `src/utils/`.

## Secrets & Environment

- Never commit real secrets. Copy `.env.example` to `.env.local` for local settings; `.env*` files other than `.env.example` are git-ignored.
- Front-end variables must start with `REACT_APP_` and are visible to anyone using the app — never put private keys in them.

## Branch Protection (repository admins)

On GitHub: **Settings → Branches → Add rule** for `main`:
- Require a pull request before merging
- Require at least 1 approval
- Do not allow bypassing the above settings
