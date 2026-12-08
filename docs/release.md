# v0.1.0 release preparation

The local release candidate includes five portable skills. Public distribution requires maintainer approval and evidence from the public catalog and hosted CI.

## Approved project metadata

| Field | Value |
| --- | --- |
| Public name | CodeRitual |
| Tagline | Make good engineering a habit. |
| GitHub repository | [ajithsk25/coderitual](https://github.com/ajithsk25/coderitual) |
| License | [Apache-2.0](../LICENSE) |
| Copyright | 2026 Ajith Sreedharan |
| Visibility | Public once ready for release |

## Release gates

| Gate | Current status | Completion evidence |
| --- | --- | --- |
| Official skill validation | Passed locally | The exact CI validator step passed on all five skills. Hosted CI remains unverified. |
| Client behavior and activation | Final gate unmet | Codex matched 27 of 30. Claude matched all 14 completed prompts, with 16 stopped by the account usage limit. Review the [evaluation record](../evals/results/phase-6.md). |
| Project identity and ownership | Approved | The approved metadata is recorded above. |
| Private security reporting | Pending approval | Enable and verify a maintainer-approved route and document it in [SECURITY.md](../SECURITY.md). |
| Hosted CI | Not run | Observe the foundation workflow passing on the exact candidate revision and verify required branch checks. |
| Remote distribution | Not run | From disposable destinations, verify the scoped catalog lists exactly the five public skills. Test all and individual installs in each supported client, internal skill exclusion, removal, and update behavior for both moving and fixed refs. |
| Publication | Pending approval | Review documented install commands, compatibility claims, attribution, and release notes before creating or publishing the release. |

Keep installation instructions tied to the tested CLI and source ref. The local distribution tests found that agent-filtered removal can leave a shared copy behind. Carry that finding into the remote smoke test.
