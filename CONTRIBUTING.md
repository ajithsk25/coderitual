# Contributing

Read [AGENTS.md](AGENTS.md) and confirm the active phase. Describe the problem, scope, acceptance criteria, and any permissions needed. After the initial repository commit, work on a feature branch and keep commits focused. Review the diff for correctness, security, and unrelated changes before requesting review.

Run these checks from the repository root after staging the intended files.

```sh
git diff --check
git diff --cached --check
git ls-files --cached -z | xargs -0 -n 1 test -f
```

The last command checks that tracked foundation files exist in the checkout. Review relative documentation links when editing Markdown. Include actual command outcomes and reasons for skipped checks in the PR. Keep credentials and private project data out of submissions and use the [security reporting guidance](SECURITY.md) for vulnerabilities.
