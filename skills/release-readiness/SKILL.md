---
name: release-readiness
description: Assess whether an exact software release candidate is ready using version, CI, security, compatibility, distribution, and approval evidence. Use for a release assessment or packaging checklist before publishing.
---

# Release readiness

Identify the version, exact commit, intended artifact and source ref, distribution channel, supported clients or runtimes, and required policies. Derive the release Definition of Done before treating a candidate as ready.

1. Verify required CI results against the candidate commit. Review change notes, compatibility, license and notices, security reporting, and known unresolved risks. Preserve scanner severity and record the scope and freshness of evidence.
2. Test the intended delivery surface in a disposable destination. For a skill catalog, compare expected names, scoped discovery, single and full installs, removals, and fixed or moving update behavior. Identify which checks exercise the actual runtime and which only validate packaging.
3. Keep checks missing, blocked, deferred, or failed distinct from passing checks. Record each command, artifact, result, approval, and remaining gate. Prefer deterministic evidence, especially when a live evaluation is deferred.
4. Require authorization for creating public tags, publishing, merging, or deploying. After an authorized release, verify the exact public artifact and document any discrepancy without overwriting published history.
