# Evaluation

Start each skill with two or three realistic behavior cases, including an edge case. Keep positive and negative activation prompts separate from behavior cases, and reserve held-out activation prompts for evaluating description changes.

Compare with-skill and without-skill runs using identical repository snapshots, requirements, model, and permissions in separate workspaces. Capture actual activation evidence where exposed. Use deterministic assertions for commands, file changes, and report fields, then review subjective results. Record elapsed time, token counts, and costs where measurable. Run deterministic checks on pull requests and reserve model runs for material changes and releases. See the [Agent Skills evaluation guide](https://agentskills.io/skill-creation/evaluating-skills).

Report scope, detected technologies, applicable policies, commands, results, findings, original scanner severities, skipped checks, blockers, risks, approvals, and Definition of Done. Use `passed`, `failed`, `not-applicable`, `disabled`, `not-configured`, `unavailable`, `blocked`, `pending-approval`, and `not-run`. An unexecuted required check leaves the Definition of Done unmet.

Phase 0 is complete after local verification, a reviewed foundation commit, and maintainer review. Hosted CI and catalog testing have separate evidence requirements.
