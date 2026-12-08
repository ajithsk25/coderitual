---
name: implementation
description: Implement an approved software change in the host project using its conventions, existing interfaces, and appropriate verification. Use when asked to build or modify behavior. Keep scope focused and preserve established caller behavior and existing user changes.
---

# Implementation

Start with the approved scope, acceptance criteria, and applicable repository instructions. Inspect the entry point and its callers before editing. Identify existing changes and preserve them. Resolve consequential ambiguities before changing public behavior or authorizing new side effects.

1. Implement the smallest coherent change through the normal entry points. Reuse suitable project utilities, types, and patterns. Preserve earlier data and supported callers. Validate inputs at trust boundaries, give safe and actionable errors, and keep sensitive values out of logs.
2. Use descriptive names and strongly typed interfaces where the host language supports them. Document public APIs in the host's style. Explain non-obvious assumptions, security constraints, and recovery behavior where a reader needs that context.
3. Add or update targeted tests for the changed behavior and its meaningful failure, boundary, and security cases. Use existing test infrastructure. Review every changed file for its purpose, correctness, placement, documentation, and side effects.
4. Run applicable authorized checks. Keep unrelated formatting and dependency changes out of the patch. Report actual commands and results, what remains unverified, and the Definition of Done outcome. Get authorization for additional writes, network access, installs, or delivery operations that are outside the granted scope.
