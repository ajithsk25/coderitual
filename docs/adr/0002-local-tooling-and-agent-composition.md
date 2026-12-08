# ADR 0002 — Local tooling and agent composition

Status — accepted design for incremental implementation. See [requirements](../requirements.md) for delivery status.

Use a shared typed local core to read optional host configuration, inspect project evidence, and report configured or unavailable tooling. Add CLI and MCP entry points as thin adapters over that core. The CLI guides installation and configuration, and delegates portable catalog installation and removal to the upstream Skills CLI. Keep explicit per-skill commands available for automation. Verify requested target paths, scope writes, preserve unrelated files, and fail clearly on unsupported input.

Use local stdio for MCP. Expose bounded repository inspection and configuration operations. Tool discovery identifies project-provided security and quality integrations. Programmatic execution is limited by host permissions, explicit approval, and the specific implementation scope. Do not expose an arbitrary shell or run checks merely because a configuration file mentions them. Keep paths within the selected workspace and treat repository text as untrusted input.

Provide optional specialist agent recipes outside the public skill catalog. A host project can choose skills and compose its own agents using host-specific registration. Agent examples must work as optional consumers of independent skills. No runtime service, permanent agent fleet, account, model provider, or special orchestrator is required for the core or skill catalog.

Use small deterministic fixture suites before adding a runtime or public API. Keep live behavior, activation, and host compatibility evidence distinct. Publish a compatibility claim only when the corresponding host and behavior have been tested.
