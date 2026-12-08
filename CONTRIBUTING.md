# Contributing

Read [AGENTS.md](AGENTS.md) and confirm the active phase. Follow the [engineering workflow](skills/engineering-workflow/SKILL.md) for scoped changes.

1. **Plan.** Define the problem, allowed changes, acceptance criteria, applicable checks, and required approvals.
2. **Implement.** Branch from the current base and keep commits focused. Preserve unrelated work.
3. **Verify and review.** Run applicable checks, record the results, and review the diff for correctness, security, and unrelated changes. Reverify focused corrections within the agreed attempt limit.
4. **Open the pull request.** Summarize the scope, verification evidence, and remaining risks. Mark deferred checks explicitly and explain why they are deferred.
5. **Merge and verify.** Wait for the required `foundation` check and maintainer approval. Merge through the pull request and verify the resulting revision on `main`. A merged pull request and a published release have separate gates. See the [release checklist](docs/release.md).

Run these checks from the repository root after staging the intended files.

```sh
git diff --check
git diff --cached --check
git ls-files --cached -z | xargs -0 -n 1 test -f
```

The last command checks that tracked foundation files exist in the checkout. Review relative documentation links when editing Markdown. Include actual command outcomes and reasons for skipped checks in the PR. Keep credentials and private project data out of submissions and use the [security reporting guidance](SECURITY.md) for vulnerabilities.
