---
name: security-review
description: Perform a defensive, read-only review of a software change or configuration for security regressions. Use when asked to assess trust boundaries, authorization, sensitive data handling, or configured security controls and recommend mitigations.
---

# Security review

Set the authorized scope and inspect the diff, applicable policy, affected interfaces, and existing security controls. Identify what inputs cross trust boundaries, what privileges are required, and what data leaves the process or repository.

1. Follow changed authorization, validation, filesystem, command, logging, and secret-handling paths to their enforcement points. Check default behavior and failure modes. Cite concrete evidence and distinguish a confirmed weakness from an unverified assumption.
2. Inventory configured scanners and review existing reports. Look for secret scanners such as Gitleaks, advisory scanners such as OSV-Scanner, and configured static analysis including SonarQube. Keep tool severity and coverage. A config file alone provides no passing result.
3. Prefer read-only inspection. Run existing defensive checks only within the approved scope. Verify destinations and obtain authorization before any upload, credential use, or external scan. Omit secret values from findings. Do not attempt exploitation or access systems beyond scope.
4. Report severity, evidence, affected scope, corrective action, and a safe verification strategy. Record commands and coverage gaps. Treat mandatory checks without evidence as unverified.
