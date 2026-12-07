# Skill authoring

Start from observed engineering tasks and recurring mistakes. State when the skill applies and define a narrow responsibility. Use a short description that covers user intent and likely boundary cases. Move relevant details into references when they would otherwise consume context on every activation.

Follow the [Agent Skills specification](https://agentskills.io/specification) and validate each public directory with `skills-ref validate skills/<name>` once the reviewed tool is available. Record the validation tool revision and Python environment. Keep permissions and failure handling explicit. Prefer existing project tools and keep assistant-specific adaptations outside the public skill.

Use original instructions. Before redistributing upstream material, review the exact files and revision and retain required licenses, change notices, and attributions. Anthropic skill-creator is an optional development aid. Its offline benchmark and review utilities can be evaluated independently of Claude-specific execution. Consult the [upstream authoring guidance](https://agentskills.io/skill-creation/best-practices) and [Anthropic skill-creator](https://github.com/anthropics/skills/tree/main/skills/skill-creator).
