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

The CLI refuses existing or symbolic-link destinations, tracks installations in `skills-lock.json`, and preserves modified or untracked skill copies on removal. To remove a local-source install, supply the same `--source` directory. A failed upstream operation can leave a partial install. Inspect the lock file and project before retrying. Use the existing Skills CLI directly for update operations and supported global scope. Global operations are outside the CodeRitual CLI.

Configuration changes update one skill mode while preserving other supported settings and comments. Host instruction files are untouched. Cooperating CLI writers use project locks. If an interrupted process leaves a lock, confirm no operation is active before removing it.
