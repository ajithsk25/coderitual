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
npx coderitual init
```

Use `npx coderitual@0.2.1 init` to pin the CLI version. To use the repository’s default branch, run `npx github:ajithsk25/coderitual init` with Git installed. npm prepares the GitHub CLI in its cache, so that path may take longer on the first run. The default catalog uses the public CodeRitual GitHub repository and requires network access. Source selection is limited to that repository, optionally pinned to a ref, or an explicitly supplied absolute local catalog. No assistant sign-in is needed to run the installer.

For scripted setup, include `--yes` and set the assistant, skills, and mode explicitly. The example uses `both` and `--skill-modes`, which are available in v0.2.0 and later. Omit `--agents` or `--mcp` to leave that feature out. The two optional specialist agents bring in their referenced skills.

```sh
npx --yes coderitual init --yes --agent both --skills project-discovery,quality-check --mode auto --skill-modes quality-check=required --agents --mcp
```

Use `claude-code` for Claude Code or `both` for both assistants. Modes are `auto`, `required`, `manual`, and `disabled`. The first `--yes` lets npx fetch the executable without prompting. The second confirms the CodeRitual plan. Scripted setup defaults to `project-discovery` and uses `auto` for skills without a saved mode, with Codex selected unless the project has a Claude configuration directory and no Codex configuration directory.

Use the same npx prefix with these subcommands. Terminal output uses the same palette as the installer. `list`, `inspect`, `status`, and `doctor` emit JSON when piped. Use `--json` to get the same format in a terminal.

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

## Run skills from the terminal

The keyboard wizard and `--skill-modes` flag require v0.2.0 or later. On v0.1.0, choose a starting mode during setup and use `configure` to change individual modes afterward.

Run `npx coderitual init` from the project directory. The wizard summarizes the detected stack, then lets you select one or both assistants.

- **Recommended** includes discovery, the engineering workflow, quality checks, and manual code review. It adds testing when it recognizes a stack and dependency audit when it finds package-manager evidence.
- **Minimal** includes discovery and the engineering workflow.
- **Strict** selects all 12 skills and makes testing and verification activities required by default.
- **Custom** lets you choose skills and modes directly.

Use Up or Down to move, Space to select, and Left or Right to change the selected skill’s mode. Enter advances and confirms the final plan. Press B to go back, or Esc or Ctrl+C to cancel before any project files are changed. The review lists your exact skills, modes, and selected extensions.

Set `NO_COLOR=1` for unstyled output or `TERM=dumb` for plain prompts. Piped input uses plain prompts as well. Use `--yes` with explicit options for CI and unattended setup.

For unattended setup, use `--mode` as a default and `--skill-modes` for comma-separated overrides such as `quality-check=required,code-review=manual`. With no explicit default, setup reuses saved modes for selected skills and uses `auto` for new ones. When you choose both assistants, they share the project’s modes.

After setup, use `npx coderitual status` to verify the result and `npx coderitual configure code-review manual --yes` to change a single mode later.

| Mode | How CodeRitual uses it |
| --- | --- |
| `auto` | The workflow selects the activity when it fits the task and risk. |
| `required` | The workflow adds the activity to the task’s Definition of Done and reports any blocker. |
| `manual` | The workflow runs the optional activity when you explicitly request it. |
| `disabled` | The workflow skips the optional activity. The skill files stay installed. |

Modes are saved in `.coderitual/config.yaml` and guide the CodeRitual workflow. The assistant runs the skills. Repository policy and tool permissions still apply in every mode. See the [configuration reference](../skills/engineering-workflow/references/configuration.md).

Open your assistant from the same project directory. Enter the prompt inside the assistant session.

| Assistant | Start from the shell | Apply the configured workflow | Request the manual review |
| --- | --- | --- | --- |
| Codex | `codex` | `$engineering-workflow Check my current changes and apply this project's CodeRitual settings.` | `$code-review Review my current diff. Keep it read-only.` |
| Claude Code | `claude` | `/engineering-workflow Check my current changes and apply this project's CodeRitual settings.` | `/code-review Review my current diff. Keep it read-only.` |

If the assistant offers a built-in skill with the same name, select the project copy from its skill picker or ask it to read the project’s `code-review/SKILL.md` directly from `.agents/skills` for Codex or `.claude/skills` for Claude Code. See the [Codex skills guide](https://learn.chatgpt.com/docs/build-skills) and [Claude Code skills guide](https://code.claude.com/docs/en/skills).

Live assistant runs remain deferred.

### Wizard screens

The images show the v0.2.0 wizard. Each image uses the ANSI output captured from the running CLI in a color-capable pseudo-terminal. The images apply a terminal palette and shorten the disposable project path. On smaller terminals the list scrolls and the controls wrap. Mode names and selection markers remain visible with `NO_COLOR`.

**1. Assistants**

![The first step shows the detected project and checkboxes for Codex and Claude Code.](images/terminal-wizard-assistants.png)

**2. Engineering profile**

![The profile step lists Recommended, Minimal, Strict, and Custom, with Recommended highlighted.](images/terminal-wizard-profile.png)

**3. Skills and modes**

![All twelve skills shown in Plan, Build, Verify, and Ship sections. Modes use teal, amber, blue, muted red, and gray.](images/terminal-wizard-skills.png)

[View the same ANSI capture with a light terminal palette.](images/terminal-wizard-skills-light.png)

**4. Optional extensions**

![Checkboxes for specialist agents and the local MCP server.](images/terminal-wizard-extensions.png)

**5. Review and install**

![The final review shows selected assistants, the skill modes, optional extensions, and the catalog.](images/terminal-wizard-review.png)

## Other coding assistants

Choose **Other assistant** in the v0.2.1 or later wizard, or pass `--agent portable` to scripted setup. This installs the same skill files under `.agents/skills` without creating assistant-specific settings. Use your assistant’s skill discovery settings to load that directory or import the individual `SKILL.md` files. Check its documentation for the supported locations. Assistant-specific discovery and invocation require verification in that client.

## Local MCP server

MCP gives an assistant structured, read-only answers about the current project and its CodeRitual configuration. For example, an assistant can ask what package manager the project uses or which skill modes are set. Use this when your assistant supports local stdio MCP and you want it to query that information directly. Skills are usable independently.

For other MCP clients, set the server command to `npx` with these arguments in the client’s local stdio configuration.

```text
--yes --package coderitual@0.2.0 coderitual-mcp --project /absolute/path/to/project
```

The server exposes only the workspace passed at startup. The initial npm fetch for the launcher may require network access.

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
