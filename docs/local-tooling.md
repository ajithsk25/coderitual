# Local tooling

CodeRitual runs on Node.js 22.20 or newer. The portable skills remain usable independently of the runtime. See [Contributing](../CONTRIBUTING.md#development-setup) for source builds and verification.

## Shared core

- Workspace inspection recognizes common manifests for JavaScript, TypeScript, Python, Java, other JVM projects, Go, and Rust. It reports project-local package manager and common framework signals, root and nested instructions, workspace declarations, and CI paths. Signals describe file evidence. Conflicts and unknowns remain visible.
- Tool discovery reports configuration files and references to applicable package-manager audits and outdated checks, secret scanners, SonarQube, and other configured tools. It reads only selected evidence files. Raw command text and report contents are excluded from output.
- The reader bounds directory depth, entry count, and evidence size. It skips dependency and generated directories, avoids secret-file reads, and rejects links that resolve outside the workspace. This is a local inspection utility, so use the host sandbox to contain concurrent or untrusted workspace processes.
- The configuration reader validates version 1 YAML and rejects unknown fields, aliases, malformed types, and unsupported modes. Missing configuration uses defaults. Activity selection produces an advisory resolution that respects mandatory policy and authorization.

The public skills remain responsible for interpreting host policy and conducting authorized checks. The deterministic core does not invoke project scripts or scanners. Tool availability, scanner results, required CI gates, and live host compatibility require independent evidence.

## CLI

Run the guided installer from the host project. CodeRitual uses the nearest Git repository root, then the nearest recognized project directory, then the current directory. Use `--project PATH` to select a directory explicitly.

```sh
npx github:ajithsk25/coderitual init
```

After npm publication, use `npx coderitual init`. The GitHub command uses the repository's default branch. npm fetches and prepares the CLI in its cache, so the GitHub path needs Git and may take longer on the first run. The default catalog uses the public CodeRitual GitHub repository and requires network access. Source selection is limited to that repository, optionally pinned to a ref, or an explicitly supplied absolute local catalog. No assistant sign-in is needed to run the installer.

For scripted setup, include `--yes` and set the assistant, skills, and mode explicitly. Omit `--agents` or `--mcp` to leave that feature out. The two optional specialist agents bring in their referenced skills.

```sh
npx --yes github:ajithsk25/coderitual init --yes --agent codex --skills project-discovery,quality-check --mode auto --agents --mcp
```

Use `claude-code` for Claude Code. Modes are `auto`, `required`, `manual`, and `disabled`. The first `--yes` lets npx fetch the executable without prompting. The second confirms the CodeRitual plan. Unspecified scripted defaults are `project-discovery` and `auto`, with Codex selected unless the project has a Claude configuration directory and no Codex configuration directory.

Use the same npx prefix with these subcommands.

| Command | Action |
| --- | --- |
| `list` | List the twelve public skills. |
| `status` | Show tracked skill copies, modes, and managed additions. |
| `doctor` | Diagnose missing or modified copies and unavailable MCP launchers. |
| `install code-review --agent codex --yes` | Install an individual skill. |
| `configure code-review manual --yes` | Set an individual mode. |
| `update code-review --yes` | Refresh an unchanged tracked skill from its original source. Use `update all --yes` for all tracked skills from that source. |
| `remove code-review --yes` | Remove an unchanged tracked skill. |
| `uninstall --yes` | Remove unchanged tracked skills, bundled agents, and MCP entries. Keep project preferences, instruction files, and user edits. |

Supply the same `--source` for maintenance of an alternate catalog. Existing untracked or modified skill copies and symbolic-link destinations are protected. Repeating the same setup reuses matching installed copies. If an upstream install fails partway, run `status` before retrying. Cooperating CLI writers use project locks. After an interruption, confirm no operation is active before clearing a leftover lock.

## Local MCP server

Choose local MCP during `init` or use `--mcp`. The installer adds a CodeRitual stdio entry to `.codex/config.toml` or `.mcp.json` and preserves existing server settings. It reports a conflict if an existing CodeRitual entry belongs to the project. The launcher points to the installed package and the selected workspace. If the npx cache or Node installation moves, run `doctor` and repeat `init --mcp` to refresh the launcher.

| Tool | Result |
| --- | --- |
| `list_public_skills` | Public catalog names |
| `discover_project` | Bounded local language, package manager, workspace, CI, and tool evidence |
| `get_skill_modes` | Effective skill modes and correction limit, with command and Git preferences omitted |
| `select_activity` | Advisory selection for a skill and caller-supplied mandatory, applicable, requested, and authorized context |

These tools are read-only. Requests cannot change the startup workspace. The server neither installs skills nor executes repository scripts or scans. Verify the intended workspace and the host's sandbox when granting access.

The official MCP TypeScript client verified the protocol handshake, tool calls, and workspace isolation. Live registration and assistant invocation in Claude Code and Codex remain deferred. See the [Codex MCP guide](https://developers.openai.com/codex/mcp), [Claude Code MCP guide](https://code.claude.com/docs/en/mcp), and [agent composition](agent-composition.md).

![Terminal showing successful deterministic local MCP protocol tests.](images/terminal-mcp.png)

## Scanner and dependency evidence

The distribution bundles the upstream Skills CLI and its patched `tar` dependency. The CLI limits sources to the scoped CodeRitual GitHub catalog or an explicitly selected local directory.

| Evidence | Host skill and authorized next action |
| --- | --- |
| Package-manager audit, OSV-Scanner or pip-audit | Dependency audit reads existing reports and identifies missing or dated coverage. Review the exact scanner command and authorization before running it. |
| Package-manager outdated or update automation | Dependency audit distinguishes version drift from a known advisory. Verify the registry and package metadata scope before any network access. |
| Gitleaks configuration or CI reference | Security review checks scope and protected output, and can use the host's existing approved scanner. Redact discovered secret values from the report. |
| SonarQube configuration or workflow reference | Security review identifies the existing configured server and tool scope. Verify the endpoint and approval to send source or use credentials before running it. |
| Other applicable lint, tests, static analysis and builds | Quality check selects existing project-native targets. Workdir, actual exits, coverage, and blocked or skipped checks belong in the verification report. |
