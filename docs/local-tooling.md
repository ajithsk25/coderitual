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
