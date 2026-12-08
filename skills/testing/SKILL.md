---
name: testing
description: Design, add, or run targeted tests for changed software behavior using the host project's test tools. Use when asked for regression, boundary, failure, or security test coverage or for a focused test run.
---

# Testing

Identify the behavior under test, affected callers, and the host project's test conventions. Read nearby tests and CI filters. Confirm edit scope before adding tests and network or service authorization before running integration checks.

1. Choose observable outcomes that distinguish the intended behavior from the regression. Cover representative success, boundary, failure, and security cases as applicable. Test early exits, state preservation, and error handling when the change affects them.
2. Start with the smallest reliable level that covers the risk. Preserve project fixtures, isolation, and naming conventions. Control nondeterministic inputs and avoid using real secrets or production services.
3. Use existing local runners and documented working directories. Capture process results. A missing runner or a setup failure does not establish a test result. Separate a failing assertion from a blocked or unexecuted check.
4. Report coverage, commands, results, skipped checks, and residual risk. Preserve test intent when correcting failures and rerun affected checks within the approved budget.
