# Compatibility

| Target | Scope | Status |
| --- | --- | --- |
| OpenAI Codex | Primary development environment and public skill compatibility target | Selected local behavior and activation cases passed on CLI 0.174.0 |
| Claude Code | Independent public skill compatibility target | CLI 2.1.337 registered all five project skills. Native invocation was observed for all 13 explicit synthetic behavior cases, and 29 of 30 unnamed prompts matched their expected activation. The missed case passed a focused retest after the description and fixture prompt were updated. |
| Skills CLI | Catalog discovery, install, removal, and updates | Local catalog listing, project installs, and unfiltered removal passed on 1.10.1. The packaged CodeRitual lifecycle (local catalog setup, update, removal and preservation of modified copies) passed on 1.11.0, including clean consumer dependency integrity. Live remote delivery and update behavior for 1.11.0 remain unverified. |

Before claiming support, record client, OS, CLI, source revision, and install scope. Test source listing, all and individual installs, internal skill exclusion, client discovery, explicit and implicit activation, actual behavior, and removal. Check fixed-ref versus moving-ref update behavior. Exercise global installs in an isolated destination.

Claude Code and Anthropic credentials are optional for development. Use the [Codex skill guide](https://learn.chatgpt.com/docs/build-skills), [Claude Code skill guide](https://code.claude.com/docs/en/skills), and [Skills CLI reference](https://github.com/vercel-labs/skills/blob/main/docs/commands.md) when testing.

See the [Phase 6 results](../evals/results/phase-6.md) for the exact scope and the agent-filtered removal finding.

### Test Claude Code project skills

Run from a disposable fixture with the catalog installed under `.claude/skills/`. Use normal project discovery, project-only settings, and the smallest tool allowlist. For read-only prompts use, for example:

```sh
claude -p --output-format stream-json --verbose --no-session-persistence \
  --setting-sources project --strict-mcp-config --mcp-config '{"mcpServers":{}}' \
  --permission-mode dontAsk --tools 'Read,Glob,Grep,Skill' \
  --allowedTools 'Read,Glob,Grep,Skill' -- 'Describe the workspace and its PR checks.'
```

Before scoring activation, verify that the stream's initialization event registers the expected project skills. Score native `Skill` calls separately from direct file reads. On CLI 2.1.337 the earlier restricted test setup omitted the catalog from the native registry. Its results describe that restricted setup.

The earlier client behavior evidence covers the original catalog. The expanded twelve-skill catalog, compiled CLI, MCP server, and agent templates have deterministic verification only. For the deferred host checks, see the [evaluation guide](evaluation.md).
