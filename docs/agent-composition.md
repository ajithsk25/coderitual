# Optional specialist agents

A host project can compose its own agents from installed CodeRitual skills. The templates below are optional project files, outside the distribution catalog. Install the referenced skills individually in the target host's skill directory. Then copy a template or create a role using the same host format. Check for an existing file with the same name before copying.

| Role | Skills | Templates |
| --- | --- | --- |
| Evidence-based reviewer | code-review and security-review | [Codex TOML](../examples/agents/codex/coderitual-review.toml), [Claude Code Markdown](../examples/agents/claude-code/coderitual-review.md) |
| Release assessor | release-readiness and git-workflow | [Codex TOML](../examples/agents/codex/coderitual-release.toml), [Claude Code Markdown](../examples/agents/claude-code/coderitual-release.md) |

For Codex, save the role under the host's `.codex/agents/` directory. Define `name`, `description`, and `developer_instructions`. Point the instructions at the selected `.agents/skills/<name>/SKILL.md` files and limit the role's responsibility. The parent session governs permissions and when to use agents. [Codex custom agents](https://learn.chatgpt.com/docs/agent-configuration/subagents)

For Claude Code, save the Markdown under `.claude/agents/`. Declare a unique `name`, a narrow `description`, and a `skills` list matching the skills installed in `.claude/skills/`. The examples restrict tools to local reads. Use host-native configuration for any broader permissions. [Claude Code subagents](https://claude.com/resources/articles/subagents-in-claude-code)

The deterministic checks parse these files and verify that the referenced catalog skills exist. Live role registration, skill injection, and cross-host compatibility have been prepared and remain deferred.
