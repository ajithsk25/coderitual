# Engineering standards and phase review

Follow the host project's language, framework, repository, and naming conventions. Prefer strongly typed interfaces and readable, modular code. Keep boundaries clear, reuse existing behavior, and avoid abstractions, hardcoded values, and dependencies without a present use case.

Document public functions, classes, interfaces, and APIs using the language's conventions. Explain complex decisions, assumptions, security constraints, and edge cases where the code alone is insufficient. Keep errors actionable and structured diagnostics free of secrets. Validate inputs at trust boundaries and apply safe defaults.

## Definition of Done

- **Coding standards review.** Check conventions, naming, types, error handling, input validation, complexity, reuse, and the usefulness of documentation and comments.
- **File organization review.** Confirm the purpose and placement of every changed file. Remove temporary artifacts, dead code, duplicate material, and unused dependencies.
- **Documentation review.** Verify links, commands, configuration examples, and installation instructions. Keep the README, contributor instructions, skills, architecture, ADRs, configuration reference, changelog, and roadmap aligned where affected. State assumptions, limitations, and deferred capabilities.
- **Security review.** Inspect boundaries, dependency provenance, writes, network use, credential exposure, logging, and tool permissions where applicable. Preserve existing repository policies.
- **Automated verification.** Run relevant deterministic tests for success, failure, boundary, and security scenarios. Run official skill validation when touching the catalog. Report deferred live evals and compatibility tests separately.
- **Delivery verification.** Resolve actionable review findings before advancing. Capture check outcomes in the PR and traceability checklist. Wait for required CI, then merge and confirm the resulting main revision.

Apply the relevant standards to host projects through the engineering skills. Project-specific conventions and mandatory policies govern their own codebase.
