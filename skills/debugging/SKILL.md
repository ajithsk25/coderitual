---
name: debugging
description: Diagnose ordinary software failures by isolating causes with local evidence, then verify a focused correction when authorized. Use for unexpected output, failing checks, and application errors.
---

# Debugging

Record the observed symptom, relevant version, last-known-good state, and authorized scope. Preserve existing edits and avoid exposing sensitive logs. Inspect applicable instructions, current diagnostics, and the relevant call path before executing anything.

1. Prefer an existing, local, safe test or minimal benign input to establish repeatability. Avoid production data, unsupported side effects, and network or service access outside scope. Record when a reproduction cannot be verified.
2. Form specific hypotheses and choose observations that distinguish them. Change one relevant variable at a time and compare outcomes. Follow data and errors through calls until evidence supports the cause.
3. Apply the smallest authorized correction. Preserve error handling, assertions, and security controls. Capture a passing rerun of the original failure and affected checks. Stop when the agreed correction budget is exhausted, required evidence is missing, or the next step is outside scope.
4. Report symptoms, supporting evidence, actual commands and results, the verified or suspected cause, and remaining risks.
