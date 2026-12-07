# Evaluation

Start each skill with two or three realistic behavior cases, including an edge case. Keep positive and negative activation prompts separate from behavior cases, and reserve held-out activation prompts for evaluating description changes.

Compare with-skill and without-skill runs using identical repository snapshots, requirements, model, and permissions in separate workspaces. Capture actual activation evidence where exposed. Use deterministic assertions for commands, file changes, and report fields, then review subjective results. Record elapsed time, token counts, and costs where measurable. Run deterministic checks on pull requests and reserve model runs for material changes and releases. See the [Agent Skills evaluation guide](https://agentskills.io/skill-creation/evaluating-skills).

Report scope, detected technologies, applicable policies, commands, results, findings, original scanner severities, skipped checks, blockers, risks, approvals, and Definition of Done. Use `passed`, `failed`, `not-applicable`, `disabled`, `not-configured`, `unavailable`, `blocked`, `pending-approval`, and `not-run`. An unexecuted required check leaves the Definition of Done unmet.

Phase 0 is complete after local verification, a reviewed foundation commit, and maintainer review. Hosted CI and catalog testing have separate evidence requirements.

Phase 1 uses [project-discovery behavior cases](../evals/project-discovery/behavior.json) and a separate [activation dataset](../evals/project-discovery/activation.json). Copy fixture contents into isolated workspaces before running behavior cases. Preserve the Git-free checkout for the conflicting package-manager case. For the CodeRitual baseline, use the same repository revision and exclude the skill from host discovery without changing the fixture evidence.

### Phase 1 local evidence

| Check | Status | Evidence |
| --- | --- | --- |
| Frontmatter smoke check | passed | Local YAML parse, skill directory name match, and description length check |
| Dataset and fixture review | passed | JSON parsed, fixture paths resolved, both activation classes present in each split, and fixture evidence inspected against the case expectations |
| Official structural validator | unavailable | No `skills-ref` executable was available locally |
| Paired behavior and activation runs | not-run | Case definitions and held-out prompts are ready for isolated model runs |
| Distribution and cross-assistant smoke tests | not-run | No published catalog or tested client installation |
