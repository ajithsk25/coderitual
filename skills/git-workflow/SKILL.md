---
name: git-workflow
description: Coordinate Git branch, commit, pull request, and merge steps while preserving existing work and enforcing project permissions. Use when asked to prepare or carry out a scoped Git workflow.
---

# Git workflow

Read repository instructions and inspect status, current branch, upstream, and the intended base. Identify existing staged and unstaged changes before acting. Ask when the destination, ownership of a change, or authorization is unclear.

1. Use the project's branching and commit conventions. Start from the correct base and keep the approved diff focused. If the base changes unexpectedly or a conflict involves unrelated work, stop and report it. Avoid destructive resets, force pushes, or blanket staging.
2. Review the diff and stage only the approved files. Run applicable checks and report their results. Inspect what would be published for secrets, private data, unrelated files, and generated artifacts. Match the commit message to the scope.
3. Confirm the remote, target branch, and permission to push or create a pull request. Report a branch comparison and the evidence in the PR. Wait for required checks and approvals. Merge only when authorized, against the expected head, using the approved strategy.
4. Verify the resulting commit and required checks on the destination branch. Report any unresolved blockers and preserve independent local work.
