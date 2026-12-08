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
| Official skill validation | Passed locally | The exact CI validator step passed on all five skills locally and in the first hosted run. |
| Client behavior and activation | Final gate unmet | Codex matched 27 of 30. Claude matched all 14 completed prompts, with 16 stopped by the account usage limit. Review the [evaluation record](../evals/results/phase-6.md). |
| Project identity and ownership | Approved | The approved metadata is recorded above. |
| Private security reporting | Pending approval | Enable and verify a maintainer-approved route and document it in [SECURITY.md](../SECURITY.md). |
| Hosted CI | First run passed | The [Foundation checks run](https://github.com/ajithsk25/coderitual/actions/runs/47951203513) passed on `6523ebd`. Required branch protection and tag-revision checks remain pending. |
| Remote distribution | Public main tested | Skills CLI 1.10.1 listed and installed the five catalog skills into Codex and Claude Code project directories, tested an individual Codex install, removed the shared copies without an agent filter, and reported the initial installation up to date. Installing a fixed tag and testing an actual upgrade remain pending. |
| Publication | Pending approval | Review documented install commands, compatibility claims, attribution, and release notes before creating or publishing the release. |

Keep installation instructions tied to the tested CLI and source ref. The local distribution tests found that agent-filtered removal can leave a shared copy behind. Carry that finding into the remote smoke test.

The public branch was first pushed at `6523ebd`. The catalog smoke test used the [scoped main source](https://github.com/ajithsk25/coderitual/tree/main/skills) in a disposable project.
