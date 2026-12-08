# Local tooling

The optional runtime uses Node.js 22.20 or newer and TypeScript. The portable skills remain usable independently of this runtime. Build and verify the shared core from the repository root.

```sh
npm ci --ignore-scripts
npm test
```

## Shared core

- Workspace inspection recognizes common manifests for JavaScript, TypeScript, Python, Java, other JVM projects, Go, and Rust. It reports project-local package manager and common framework signals, root and nested instructions, workspace declarations, and CI paths. Signals describe file evidence. Conflicts and unknowns remain visible.
- Tool discovery reports configuration files and references to applicable package-manager audits and outdated checks, secret scanners, SonarQube, and other configured tools. It reads only selected evidence files. Raw command text and report contents are excluded from output.
- The reader bounds directory depth, entry count, and evidence size. It skips dependency and generated directories, avoids secret-file reads, and rejects links that resolve outside the workspace. This is a local inspection utility, so use the host sandbox to contain concurrent or untrusted workspace processes.
- The configuration reader validates version 1 YAML and rejects unknown fields, aliases, malformed types, and unsupported modes. Missing configuration uses defaults. Activity selection produces an advisory resolution that respects mandatory policy and authorization.

The public skills remain responsible for interpreting host policy and conducting authorized checks. The deterministic core does not invoke project scripts or scanners. Tool availability, scanner results, required CI gates, and live host compatibility require independent evidence.

## CLI

Build with the commands above, then use the compiled CLI from the CodeRitual checkout.

```sh
node dist/cli.js interactive --project /path/to/host
node dist/cli.js list
node dist/cli.js inspect --project /path/to/host
node dist/cli.js install code-review --agent codex --project /path/to/host --yes
node dist/cli.js configure code-review manual --project /path/to/host --yes
node dist/cli.js remove code-review --project /path/to/host --yes
```

The interactive flow shows each planned mutation and requires confirmation. In scripts, `--yes` authorizes the displayed operation. Use `install all` for a fresh destination, or select individual skills. The project-scoped installer supports Codex and Claude Code and delegates to the pinned Skills CLI package. `--source` accepts a scoped CodeRitual GitHub catalog or an explicitly supplied absolute local catalog. GitHub installation uses the network. Local test and installation commands do not require model accounts.

The CLI refuses existing or symbolic-link destinations, tracks installations in `skills-lock.json`, and preserves modified or untracked skill copies on removal. To remove a local-source install, supply the same `--source` directory. A failed upstream operation can leave a partial install. Inspect the lock file and project before retrying. For updates, use the Skills CLI bundled by the reviewed lockfile. Global operations are outside the CodeRitual CLI.

From the host project, run the locked upstream utility to check or update a tracked install.

```sh
node /absolute/path/to/coderitual/node_modules/skills/bin/cli.mjs check
node /absolute/path/to/coderitual/node_modules/skills/bin/cli.mjs update code-review -p
```

Configuration changes update one skill mode while preserving other supported settings and comments. Host instruction files are untouched. Cooperating CLI writers use project locks. If an interrupted process leaves a lock, confirm no operation is active before removing it.

## Local MCP server

After installing dependencies, run this check from the CodeRitual checkout.

```sh
npm run build
node --test --test-reporter=spec test/mcp.test.mjs
```

The two tests start the local server with the official SDK client. They verify tool discovery, a tool call, and workspace isolation. Expect two passing tests.

![Terminal output showing the TypeScript build and two successful local MCP protocol tests.](images/terminal-mcp.png)

For host use, configure your MCP host to launch `node` with the absolute path to `dist/mcp.js` and `--project` followed by the intended workspace. The process uses stdio only and does not open a network listener. Start one process per workspace. If you launch `dist/mcp.js` directly, it waits for MCP messages on stdin. Use the test above for an interactive terminal check.

| Tool | Result |
| --- | --- |
| `list_public_skills` | Public catalog names |
| `discover_project` | Bounded local language, package manager, workspace, CI, and tool evidence |
| `get_skill_modes` | Effective skill modes and correction limit, with command and Git preferences omitted |
| `select_activity` | Advisory selection for a skill and caller-supplied mandatory, applicable, requested, and authorized context |

These tools are read-only. Requests cannot change the startup workspace. The server neither installs skills nor executes repository scripts or scans. Verify the intended workspace and the host's sandbox when granting access.

A Codex configuration entry uses its stdio settings. [Codex MCP guide](https://learn.chatgpt.com/docs/extend/mcp)

```toml
[mcp_servers.coderitual]
command = "node"
args = ["/absolute/path/to/coderitual/dist/mcp.js", "--project", "/absolute/path/to/host"]
```

For a Claude Code project, use a stdio entry in `.mcp.json`. [Claude Code MCP guide](https://code.claude.com/docs/en/mcp)

```json
{
  "mcpServers": {
    "coderitual": {
      "type": "stdio",
      "command": "node",
      "args": ["/absolute/path/to/coderitual/dist/mcp.js", "--project", "/absolute/path/to/host"]
    }
  }
}
```

The protocol handshake and tool calls passed with the official MCP TypeScript client. Live registration and assistant invocation in Claude Code and Codex remain deferred. See [agent composition](agent-composition.md) for optional specialist role setup.

## Scanner and dependency evidence

The optional runtime uses the lockfile to reproduce the reviewed dependency set. Install it with `npm ci --ignore-scripts`. The project pins a patched transitive `tar` version for the upstream Skills CLI package. The CLI limits sources to the scoped CodeRitual GitHub catalog or an explicitly selected local directory.

| Evidence | Host skill and authorized next action |
| --- | --- |
| Package-manager audit, OSV-Scanner or pip-audit | Dependency audit reads existing reports and identifies missing or dated coverage. Review the exact scanner command and authorization before running it. |
| Package-manager outdated or update automation | Dependency audit distinguishes version drift from a known advisory. Verify the registry and package metadata scope before any network access. |
| Gitleaks configuration or CI reference | Security review checks scope and protected output, and can use the host's existing approved scanner. Redact discovered secret values from the report. |
| SonarQube configuration or workflow reference | Security review identifies the existing configured server and tool scope. Verify the endpoint and approval to send source or use credentials before running it. |
| Other applicable lint, tests, static analysis and builds | Quality check selects existing project-native targets. Workdir, actual exits, coverage, and blocked or skipped checks belong in the verification report. |
