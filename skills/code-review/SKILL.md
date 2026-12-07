---
name: code-review
description: Use this skill when asked to review a proposed change for bugs, regressions, security concerns, or missing tests. Load its review procedure before analyzing a diff, commit, pull request, or working-tree change. Keep the review read-only unless the user asks for fixes.
---

# Code review

1. Identify the change and its base. Read applicable repository instructions and the relevant diff. If the scope is unclear, ask what to review.
2. Trace changed behavior through its callers and existing tests. Prioritize concrete failures and regressions that the change can introduce.
3. Keep the review read-only by default. Inspect tests as evidence and report whether any checks were actually run.
4. Report findings in severity order. For each finding, cite the changed file and line, explain when the problem occurs, and suggest a correction. If there are no actionable findings, say so and mention any material verification gaps.
