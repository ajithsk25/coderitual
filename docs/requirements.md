# CodeRitual requirements and traceability

CodeRitual is a skill-first, local-first engineering toolkit for new and existing projects. It adapts to host conventions, reports evidence, and avoids mandatory services, assistant dependencies, or automatic repository mutations. The public project is [CodeRitual](https://github.com/ajithsk25/coderitual), licensed under [Apache-2.0](../LICENSE).

## Status and phase rules

**Implemented** means the capability exists, with complete verification still outstanding. **Verified** means the linked evidence covers the stated acceptance check. **Deferred** means work is scheduled for a later increment or intentionally postponed. **Blocked** identifies an unmet dependency or approval. **Not applicable** requires a reason. Use separate rows where a local result does not cover release or host compatibility. Update the row and preserve the evidence in the same PR as the change.

| ID | Requirement and acceptance check | Phase | Status and evidence |
| --- | --- | --- | --- |
| SK-01 | Project discovery. Identify scoped technologies, workspace and tool boundaries, rules, and CI from read-only evidence. | 1 | Implemented. [Skill](../skills/project-discovery/SKILL.md) and [behavior cases](../evals/project-discovery/behavior.json). |
| SK-02 | Quality check. Run applicable existing formatter, lint, type, static analysis, test, or build checks. Report actual results, missing tools and blocked checks. | 2 | Implemented. [Skill](../skills/quality-check/SKILL.md) and [behavior cases](../evals/quality-check/behavior.json). |
| SK-03 | Code review. Produce read-only, prioritized findings on correctness, security, architecture, performance, and missing tests, with evidence and actionable fixes. | 3 | Implemented. [Skill](../skills/code-review/SKILL.md) and [behavior cases](../evals/code-review/behavior.json). |
| SK-04 | Dependency audit. Distinguish advisory, outdated, deprecated, runtime support, and license findings. Include transitive paths and avoid forced or automatic upgrades. | 4 | Implemented. [Skill](../skills/dependency-audit/SKILL.md) and [offline cases](../evals/dependency-audit/behavior.json). |
| SK-05 | Engineering workflow. Derive the Definition of Done, honor policy and authorization, collect evidence, and bound correction retries. | 5 | Implemented. [Skill](../skills/engineering-workflow/SKILL.md) and [behavior cases](../evals/engineering-workflow/behavior.json). |
| SK-06 | Feature planning. Translate intent into scoped acceptance criteria, alternatives, sequencing, and verification. | 8a | Implemented. [Skill](../skills/feature-planning/SKILL.md) and deterministic dataset checks passed. Live behavior deferred. |
| SK-07 | Implementation. Make scoped changes using project conventions, secure defaults, appropriate tests, and focused reviews. | 8a | Implemented. [Skill](../skills/implementation/SKILL.md) and deterministic dataset checks passed. Live behavior deferred. |
| SK-08 | Security review. Inspect changed trust boundaries, sensitive data, configuration and relevant scanner evidence, and prioritize defensive remediation. | 8b | Implemented. [Skill](../skills/security-review/SKILL.md) and deterministic dataset checks passed. Live behavior deferred. |
| SK-09 | Testing. Select and run the smallest adequate test set, including failure, boundary, and security cases where applicable. | 8b | Implemented. [Skill](../skills/testing/SKILL.md) and deterministic dataset checks passed. Live behavior deferred. |
| SK-10 | Debugging. Reproduce benign failures, isolate causes, and verify focused fixes without weakening guards. | 8b | Implemented. [Skill](../skills/debugging/SKILL.md) and deterministic dataset checks passed. Live behavior deferred. |
| SK-11 | Git workflow. Preserve work, respect repository policy, and require authorization for consequential remote operations. | 8c | Implemented. [Skill](../skills/git-workflow/SKILL.md) and deterministic dataset checks passed. Live behavior deferred. |
| SK-12 | Release readiness. Assess candidate identity, build and CI evidence, distribution, approvals, and release risks. | 8c | Implemented. [Skill](../skills/release-readiness/SKILL.md) and deterministic dataset checks passed. Live behavior deferred. |
| SK-13 | Public catalog. All 12 independently usable Agent Skills pass the official structural validator, with deterministic fixtures and prepared live behavior and activation cases. | 8c | Verified for structural validation and fixture datasets for all 12 skills. Live execution remains deferred under EV-03. |
| AD-01 | Adapt across host technologies and monorepo boundaries without imposing tools or conventions. Report unsupported ecosystems or ambiguous evidence. | 1, 5, 9a | Implemented in portable skills. Deterministic discovery coverage is deferred to 9a. |
| AD-02 | Host configuration is optional. Individual modes are `auto`, `required`, `manual`, and `disabled`. Existing mandatory policies take precedence. Preserve approval and retry preferences. | 5 | Implemented as [instructional configuration](../skills/engineering-workflow/references/configuration.md). |
| AD-03 | Deterministically read and validate host configuration, including unknown values, missing files, and per-skill settings, with no silent policy override. | 9a | Deferred. |
| DI-01 | Install, list, remove, and update individual public skills using the upstream Skills CLI and a catalog-scoped source. Exclude internal development skills. | 7 | Verified for the original five on public main. [Release evidence](release.md). Expanded catalog retest belongs to 9c. |
| DI-02 | Interactive installation and configuration, plus non-interactive equivalents. Show scope and planned mutations. Support independent install, remove, and configuration, and preserve existing host instructions. | 9b | Deferred. |
| AG-01 | Supply optional reusable specialist agent examples composed from independently useful CodeRitual skills. | 9c | Deferred. |
| AG-02 | Document and verify how host projects can define and register their own agents using selected skills in supported hosts. | 9c | Deferred. Live host compatibility is separate under EV-03. |
| UT-01 | Share typed deterministic utilities for configuration, repository inspection, tool selection, and stable evidence output across CLI and MCP. | 9a | Deferred. |
| MC-01 | Provide an optional local stdio MCP server exposing bounded reusable engineering tools. Verify transport and the same core behavior used by the CLI. | 9c | Deferred. |
| TO-01 | Integrate existing checks and distinguish configured tools, actual results, unavailable execution, and external approvals. | 2, 9a | Implemented in [quality-check](../skills/quality-check/SKILL.md). Deterministic discovery integration is deferred to 9a. |
| TO-02 | Identify applicable vulnerability, outdated dependency, secret scanning, and SonarQube integrations. Prefer configured tools, preserve severity, and require authorization for network or credentials. | 8b, 9a | Deferred for the full integration set. [Existing dependency audit evidence](../evals/results/phase-6.md). |
| EV-01 | Reproducible local and CI checks cover success, failure, boundary, security and portability. Apply the official skill validator and deterministic runtime tests as each surface lands. | Every increment | Verified for the original catalog and foundation on main. Further phases require their own evidence. |
| EV-02 | Prepare positive, negative, held-out activation and behavior cases, and evidence-based baselines where relevant. Keep live model runs separate from deterministic gates. | Every increment | Implemented for the original skills. Expansion data belongs with each skill. |
| EV-03 | Execute live model comparisons and verify real Codex and Claude Code compatibility for relevant changes. Record versions, setup, results and usage when run. | Later review | Deferred by maintainer request. Earlier [Phase 6 results](../evals/results/phase-6.md) are historical evidence only. |
| SE-01 | Operate locally by default. Validate inputs, preserve host edits, respect sandbox and permissions, avoid executing untrusted content, and redact sensitive evidence. | Every increment | Implemented as [project security guidance](../SECURITY.md). Each executable surface requires its own tests. |
| SE-02 | Keep public distribution provider-independent, scoped, licensed and documented. Avoid telemetry, automatic network access, arbitrary shell execution, or implicit deployment. | Every increment | Implemented as architectural constraints. Verify each executable surface before claiming support. |
| SE-03 | Maintain a private security reporting route and enforce required foundation checks on main. | 7 | Verified through GitHub settings. [Release checklist](release.md). |
| DO-01 | Follow coding standards, test and review every changed file, and maintain architecture, skill, contributor, and release documentation. | Every increment | Implemented as the [engineering standards and review gates](contributing-standards.md). Increment-specific verification belongs in each PR. |
| RL-01 | Publish a versioned release only after applicable release checks and release authorization. Verify the exact published tag and update behavior. | 7 and later | Blocked. No tag has been published. [Release checklist](release.md). |

## Increment order

1. **Baseline.** Merge the requirements, architecture, and standards before implementation. Existing skills and release history stay intact.
2. **Phase 8a.** Ship feature-planning and implementation skills with fixtures and reusable standards.
3. **Phase 8b.** Ship security-review, testing, and debugging skills with fixtures.
4. **Phase 8c.** Ship git-workflow and release-readiness, then verify the 12-skill catalog.
5. **Phase 9a.** Build the typed core and deterministic project, configuration, and integration tests.
6. **Phase 9b.** Add the interactive CLI as a thin interface to the core and upstream Skills CLI. Verify both interactive and scripted flows in temporary host projects.
7. **Phase 9c.** Add the optional MCP server and specialist and host-agent examples. Verify stdio, installation isolation, and the final catalog deterministically.

Each increment creates a feature branch, implements only its scope, reviews every changed file, runs local verification, commits, opens a PR, waits for required CI, and merges with maintainer authorization. Verify main after the merge. Record unresolved issues on the rows they affect. Deferred live evaluations do not block deterministic implementation PRs, and they do not count as passing release evidence.
