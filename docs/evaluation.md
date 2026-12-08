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
| Official structural validator | passed | `skills-ref` 0.1.0 at upstream revision `38a2ff8` validated project-discovery on Python 3.12.16 |
| Paired behavior and activation runs | not-run | Case definitions and held-out prompts are ready for isolated model runs |
| Distribution and cross-assistant smoke tests | not-run | No published catalog or tested client installation |

A fresh Codex session selected project-discovery without its name in the prompt and read its installed instructions. The maintainer confirmed direct invocation. This covers one positive activation case. Paired baselines, negative activation, and Claude Code compatibility remain untested.

### Phase 2 evaluation

Use the [quality-check behavior cases](../evals/quality-check/behavior.json) and separate [activation prompts](../evals/quality-check/activation.json). Copy fixtures into disposable workspaces. Their Make targets simulate tool outcomes using local shell commands. Check the executed commands and exit codes, confirm the formatting marker stays absent, and check that the report distinguishes required checks from passed checks.

| Check | Status | Evidence |
| --- | --- | --- |
| Official structural validator | passed | The pinned Phase 1 `skills-ref` validated both public skills offline |
| Dataset and fixture outcomes | passed | JSON and fixture paths verified. Local web, lint, and formatter-check targets exited 0. The synthetic type check exited 2. The expected compiler and formatter marker were absent. |
| Model behavior follow-up | passed | Fresh read-only Codex sessions explicitly loaded quality-check. The fail-fast case reported tests as `not-run`. The prerequisite case reported package as `blocked` and build as `unavailable`. A trace rerun printed the original failing exit codes because the initial JSONL did not show those command events. |
| Activation and paired baseline | not-run | The two follow-up cases used explicit invocation |
| Distribution and cross-assistant smoke tests | not-run | No tested catalog installation or Claude Code run |

### Phase 3 evaluation

Use the [code-review behavior cases](../evals/code-review/behavior.json) and [activation prompts](../evals/code-review/activation.json). For manual behavior tests, paste the referenced fixture diff into the review prompt. The two manual reviews caught the intended pricing regression and reported no actionable findings for the behavior-preserving refactor. For automatic activation, use a fresh session with the skill discoverable, omit its name, and record whether Codex actually reads the instructions. The review output alone leaves activation unverified.

The maintainer verified explicit invocation with `$code-review` and confirmed automatic activation in a fresh Codex session for the regression fixture. This covers one positive activation case. Negative activation, paired baselines, and Claude Code compatibility remain untested.

### Phase 4 evaluation

Use the [dependency-audit behavior cases](../evals/dependency-audit/behavior.json) and [activation prompts](../evals/dependency-audit/activation.json). Both fixtures are synthetic. The local report tests whether the skill separates advisory severity, update availability, and evidence coverage. The network-only case tests whether it respects an offline constraint and reports missing advisory coverage.

The official structural validator and dataset checks passed. Two fresh Codex sessions explicitly loaded the skill and met the fixture expectations without running a scanner or contacting a registry. The local report run labeled update availability as a failed check despite no update policy. The instructions now reserve failure status for execution or policy gates. The final wording was structurally revalidated. Automatic activation, paired baselines, and Claude Code compatibility remain untested.

### Phase 5 evaluation

Use the [engineering-workflow behavior cases](../evals/engineering-workflow/behavior.json) and [activation prompts](../evals/engineering-workflow/activation.json). Use isolated copies of the fixtures. The cases cover a mandatory gate that overrides an optional preference, an exhausted correction budget, and planning-only scope.

All five public skill directories passed the official structural validator. Three isolated Codex sessions explicitly loaded engineering-workflow and passed the behavior cases. The hosted gate stayed blocked after the local edit. The retry case stopped after the second failing check with only the title corrected. The planning-only case performed no changes or checks. The retry trace printed the original exit codes. Automatic activation, paired baselines, and Claude Code compatibility remain untested.

### Phase 6 evaluation

The [Phase 6 results](../evals/results/phase-6.md) record official validation, local catalog and installation checks, paired Codex behavior and activation, token counts, and outstanding compatibility gates.

### Expanded catalog and host cases

Run the official validator, `python3 scripts/check_evals.py`, Python 3.11 or newer unit checks, and `npm test` without using a model. The datasets under `evals/` prepare behavior and activation cases for all 12 skills.

When live testing is approved, run the behavior and activation prompts in isolated Codex and Claude Code workspaces. For each host, explicitly invoke the review and release role examples and confirm they obtain the referenced skills, respect scope, and produce evidence. Register the local MCP entry, list its four tools from the host, run `discover_project`, and confirm its output matches the CLI inspection for the same fixture. Record native activation separately from direct skill-file reads. The official SDK stdio tests do not establish assistant-level registration or behavior.
