# v0.1.0 release preparation

The local release candidate includes five portable skills. Public distribution requires maintainer approval and evidence from the public catalog and hosted CI.

## Release gates

| Gate | Current status | Completion evidence |
| --- | --- | --- |
| Official skill validation | Passed locally | Validate every public skill. Hosted CI runs the pinned official validator. |
| Client behavior and activation | Targeted retests passed | Both clients passed the affected cases, and Codex passed both interrupted cases on retry. A full matrix on the final candidate is pending. Review the [evaluation record](../evals/results/phase-6.md). |
| Project identity and ownership | Pending approval | Confirm the public name, GitHub owner and repository, license, and copyright holder. |
| Private security reporting | Pending approval | Enable and verify a maintainer-approved route and document it in [SECURITY.md](../SECURITY.md). |
| Hosted CI | Not run | Observe the foundation workflow passing on the exact candidate revision and verify required branch checks. |
| Remote distribution | Not run | From disposable destinations, verify the scoped catalog lists exactly the five public skills. Test all and individual installs in each supported client, internal skill exclusion, removal, and update behavior for both moving and fixed refs. |
| Publication | Pending approval | Review documented install commands, compatibility claims, attribution, and release notes before creating or publishing the release. |

Keep installation instructions tied to the tested CLI and source ref. The local distribution tests found that agent-filtered removal can leave a shared copy behind. Carry that finding into the remote smoke test.
