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

## Install project skills

Open a terminal in your project and run the guided installer. Use Node.js 22.20 or newer.

```sh
npx coderitual init
```

Choose your coding assistant, skills, and mode. You can also add specialist agents and configure a local MCP server. The terminal wizard in v0.2.0 adds a color-coded installation plan, engineering profiles, and keyboard setup.

The CLI is distributed on [npm](https://www.npmjs.com/package/coderitual). To install the CLI directly from GitHub instead, use the following command with Git installed.

```sh
npx github:ajithsk25/coderitual init
```

See [Other coding assistants](docs/local-tooling.md#other-coding-assistants) for portable setup. See [Run skills from the terminal](https://github.com/ajithsk25/coderitual/blob/main/docs/local-tooling.md#run-skills-from-the-terminal) for mode examples and screenshots. See the [installation and maintenance guide](https://github.com/ajithsk25/coderitual/blob/main/docs/local-tooling.md) for scripted setup, individual skill commands, and MCP. See the [compatibility notes](docs/compatibility.md) for the verified scope. For development setup, see [Contributing](CONTRIBUTING.md#development-setup).

- [Requirements and roadmap](docs/requirements.md)
- [Architecture](docs/architecture.md)
- [Local tooling and MCP](docs/local-tooling.md)
- [Optional specialist agents](docs/agent-composition.md)
- [Skill authoring](docs/skill-authoring.md)
- [Evaluation](docs/evaluation.md)
- [Compatibility](docs/compatibility.md)
- [Contributing](CONTRIBUTING.md)
- [Engineering standards](docs/contributing-standards.md)
- [Security](SECURITY.md)
- [Release preparation](docs/release.md)

## License

Copyright 2026 Ajith Sreedharan. Licensed under the [Apache License 2.0](LICENSE).
