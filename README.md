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

Clone CodeRitual, then build its optional CLI with Node.js 22.20 or newer.

```sh
git clone https://github.com/ajithsk25/coderitual.git
cd coderitual
npm ci --ignore-scripts
npm run build
```

![Terminal output showing Node.js version, the Git clone, npm dependency installation, and a successful TypeScript build.](docs/images/terminal-build.png)

To install one skill from public main, replace `/path/to/host` with the project where you want to use it. The `--yes` flag approves this install.

```sh
node dist/cli.js install project-discovery --agent codex --project "/path/to/host" --yes
ls "/path/to/host/.agents/skills/project-discovery"
```

The listing should include `SKILL.md`.

![Terminal output showing project-discovery installed in a disposable Codex project and SKILL.md present in its project skill directory.](docs/images/terminal-install.png)

For a guided install, run `node dist/cli.js interactive --project "/path/to/host"`. Use `node dist/cli.js list` to see all 12 skill names.

The skills can operate without the CodeRitual runtime after installation. For optional tool access, see the [local MCP walkthrough](docs/local-tooling.md#local-mcp-server). For direct invocation in your host, use `$project-discovery` in Codex or `/project-discovery` in Claude Code. See [compatibility notes](docs/compatibility.md) for the tested scope.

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
