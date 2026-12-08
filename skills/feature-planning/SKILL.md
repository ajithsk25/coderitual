---
name: feature-planning
description: Turn a proposed software change into a scoped implementation plan with observable acceptance criteria, affected interfaces, risks, and verification steps. Use when asked to plan or estimate a feature or migration. Keep planning read-only unless the user authorizes implementation.
---

# Feature planning

Read the applicable repository instructions and the closest design and implementation evidence. Identify who uses the affected behavior, what changes, and which existing callers or data must continue working. Cite the paths that support the plan. Distinguish confirmed requirements from assumptions.

1. Write acceptance criteria for the normal path and consequential boundaries. Include relevant compatibility, failure, security, and recovery criteria. If a decision changes public behavior, data retention, permissions, or delivery scope, bring that decision to the user before relying on it.
2. Follow existing project conventions. Trace entry points, owners, interfaces, and data flows far enough to find likely change boundaries. Compare realistic approaches when they materially differ in risk or effort.
3. Sequence a minimal first change, dependent changes, and verification. Identify tests or evidence for each criterion, including how to detect failures and, for risky changes, how to stop or recover. Separate estimates from facts and list unavailable evidence.
4. Return a Definition of Done and outstanding approvals. Avoid editing, installing tools, running application code, or starting delivery during a planning-only task.
