# CodeRitual

**Make good engineering a habit.**

CodeRitual is an open-source toolkit of portable Agent Skills for consistent, secure, and verifiable software engineering. It is designed to reuse the tools and conventions already present in each project.

- [project-discovery](skills/project-discovery/SKILL.md) maps a repository and its engineering tools from local evidence.
- [quality-check](skills/quality-check/SKILL.md) runs and reports existing project checks.
- [code-review](skills/code-review/SKILL.md) reviews proposed changes and reports evidence-backed findings.
- [dependency-audit](skills/dependency-audit/SKILL.md) assesses dependency health and reports evidence and coverage.
- [engineering-workflow](skills/engineering-workflow/SKILL.md) coordinates scoped changes, verification, and bounded correction.
- [feature-planning](skills/feature-planning/SKILL.md) translates proposed changes into acceptance criteria and implementation plans.
- [implementation](skills/implementation/SKILL.md) implements scoped changes using host project conventions.
- [security-review](skills/security-review/SKILL.md) reviews defensive trust boundaries and scanner evidence.
- [testing](skills/testing/SKILL.md) designs and runs focused host-project tests.
- [debugging](skills/debugging/SKILL.md) isolates ordinary failures and verifies changes.
- [git-workflow](skills/git-workflow/SKILL.md) coordinates authorized Git operations and PR gates.
- [release-readiness](skills/release-readiness/SKILL.md) verifies candidate evidence and identifies release blockers.

## Install from GitHub

List the public catalog and install a single skill for Codex:

```sh
npx skills@1.10.1 add https://github.com/ajithsk25/coderitual/tree/main/skills --list
npx skills@1.10.1 add https://github.com/ajithsk25/coderitual/tree/main/skills --skill project-discovery -a codex
```

To install the full catalog for Codex and Claude Code:

```sh
npx skills@1.10.1 add https://github.com/ajithsk25/coderitual/tree/main/skills --skill '*' -a codex -a claude-code --copy
```

The catalog source follows `main`. For direct invocation, use `$project-discovery` in Codex or `/project-discovery` in Claude Code. See the [compatibility notes](docs/compatibility.md) for the tested scope.

- [Requirements and roadmap](docs/requirements.md)
- [Architecture](docs/architecture.md)
- [Local tooling](docs/local-tooling.md)
- [Skill authoring](docs/skill-authoring.md)
- [Evaluation](docs/evaluation.md)
- [Compatibility](docs/compatibility.md)
- [Contributing](CONTRIBUTING.md)
- [Engineering standards](docs/contributing-standards.md)
- [Security](SECURITY.md)
- [Release preparation](docs/release.md)

## License

Copyright 2026 Ajith Sreedharan. Licensed under the [Apache License 2.0](LICENSE).
