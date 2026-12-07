# ADR 0001 — Skill layout and distribution

Status — adopted for the local foundation.

Use one repository and the upstream Agent Skills format. Put portable public skills in `skills/` and Codex development skills in `.agents/skills/`. Add supporting directories as their contents become necessary.

Use the existing Skills CLI for distribution with a catalog-scoped source. A repository-root scan can include internal skills. Before documenting an install command as supported, verify the exact public inventory, individual and catalog installs, update behavior for the chosen release ref, and exclusion of internal skills. Test with disposable destinations and a reviewed CLI version.

This keeps one contribution and release workflow while giving each skill its own installable directory. A repository layout is a discovery convention. It provides no confidentiality for files committed to a public repository.

See the [Skills CLI command reference](https://github.com/vercel-labs/skills/blob/main/docs/commands.md).
