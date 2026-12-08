# v0.1.0 release preparation

The project publishes a portable skill catalog. Earlier v0.1.0 evidence covers the five-skill candidate, and expanded catalog checks are tracked in the [requirements checklist](requirements.md). Public distribution requires maintainer approval and evidence from the public catalog and hosted CI.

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
| Client behavior and activation | Final gate unmet | The latest Codex run matched 29 of 30 activation expectations and passed all 13 synthetic behavior cases. Claude matched all 14 completed prompts. The remaining 16 were stopped by the account usage limit and are deferred at the maintainer’s request. Review the [evaluation record](../evals/results/phase-6.md). |
| Project identity and ownership | Approved | The approved metadata is recorded above. |
| Private security reporting | Enabled | GitHub confirmed private vulnerability reporting is enabled. The route is documented in [SECURITY.md](../SECURITY.md). |
| Hosted CI | First run passed | The [Foundation checks run](https://github.com/ajithsk25/coderitual/actions/runs/47951203513) passed on `6523ebd`. [Foundation checks](https://github.com/ajithsk25/coderitual/actions/runs/47953371560) also passed with checkout v6.0.3. GitHub requires the `foundation` check on `main`. Tag-revision CI remains pending. |
| Remote distribution | Public main tested | The locked CLI installed all twelve skills byte-for-byte into both project layouts, and removal preserved the other eleven skills. Earlier, Skills CLI 1.10.1 listed and installed the five catalog skills into Codex and Claude Code project directories, tested an individual Codex install, removed the shared copies without an agent filter, and reported the initial installation up to date. An install pinned to `88a34d2` matched all five public skills. An older commit pin at `729a69c` retained its original bytes after an update check and an update command against a newer `main`. A disposable Git source confirmed that a moving ref updates to a newer skill and that a tag-pinned install retains its original bytes. Installation from a CodeRitual release tag remains pending. |
| Publication | Pending approval | Review documented install commands, compatibility claims, attribution, and release notes before creating or publishing the release. |

Keep installation instructions tied to the tested CLI and source ref. The local distribution tests found that agent-filtered removal can leave a shared copy behind. Carry that finding into the remote smoke test.

The public branch was first pushed at `6523ebd`. The catalog smoke test used the [scoped main source](https://github.com/ajithsk25/coderitual/tree/main/skills) in a disposable project.

## npm distribution

The first executable release on the [npm registry](https://www.npmjs.com/package/coderitual) was `0.1.0`. Version `0.2.0` adds the keyboard wizard, per-skill setup modes, and themed terminal output. Version `0.2.1` adds portable skill installation for other assistants. For npm releases, verify both the exact version and the default install path. GitHub release tags use a separate release process.
