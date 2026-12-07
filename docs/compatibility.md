# Compatibility

| Target | Scope | Status |
| --- | --- | --- |
| OpenAI Codex | Primary development environment and public skill compatibility target | Selected local behavior and activation cases passed on CLI 0.174.0 |
| Claude Code | Independent public skill compatibility target | Local installation layout and five positive activation prompts verified on CLI 2.1.337. Selected behavior tested with the limitations in the Phase 6 results. |
| Skills CLI | Catalog discovery, install, removal, and updates | Local catalog listing, project installs, and unfiltered removal passed on 1.10.1. Remote delivery and update behavior remain unverified. |

Before claiming support, record client, OS, CLI, source revision, and install scope. Test source listing, all and individual installs, internal skill exclusion, client discovery, explicit and implicit activation, actual behavior, and removal. Check fixed-ref versus moving-ref update behavior. Exercise global installs in an isolated destination.

Claude Code and Anthropic credentials are optional for development. Use the [Codex skill guide](https://learn.chatgpt.com/docs/build-skills), [Claude Code skill guide](https://code.claude.com/docs/en/skills), and [Skills CLI reference](https://github.com/vercel-labs/skills/blob/main/docs/commands.md) when testing.

See the [Phase 6 results](../evals/results/phase-6.md) for the exact scope and the agent-filtered removal finding.
