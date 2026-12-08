# Phase 6 evaluation results

Run on December 7, 2026 against source revision `1eca2ba` on macOS arm64. Tool versions were Codex CLI 0.174.0, Claude Code 2.1.337, Skills CLI 1.10.1, Node 26.13.1, and `skills-ref` 0.1.0 at upstream revision `38a2ff8`.

## Structure and installation

- The official reference validator passed for all five public skill folders. Evaluation JSON parsed and each skill's activation dataset contained both labels in each split.
- Skills CLI listed exactly five public skills from a local catalog path containing only `skills/`. The source's sibling `.agents/skills/` held a synthetic internal skill. It stayed out of both target installations.
- An all-skills project installation copied all five skills and their supporting files byte-for-byte into `.agents/skills/` and `.claude/skills/`. An individual Codex installation contained only `code-review`.
- Agent-filtered removal reported success but left the shared `.agents/skills/code-review` visible. Unfiltered project removal cleared it and the installed listing became empty.
- The CLI check and update commands ran against the local-path installation and reported no eligible project skills to update. Updates from a moving ref or fixed release tag, a remote catalog URL, and global installation remain unverified.
- npm lifecycle scripts were disabled for the temporary CLI install. The catalog tests ran with CLI telemetry and its associated audit requests disabled. The distribution test used no public CodeRitual remote.

## Codex behavior and activation

For each skill, run one in-scope prompt with the skill locally discoverable, the same prompt in an identical fixture without it, and one held-out out-of-scope prompt with the skill available. Sessions used the same client defaults, ignored user configuration, and ran in disposable checkouts under a read-only sandbox. The client event stream supplied skill-file reads, executed commands, output, and token usage. The CLI logs did not record a resolved model identifier or itemized billing.

| Skill | With skill | Baseline | Held-out negative |
| --- | --- | --- | --- |
| project-discovery | Loaded. Mapped React, Vitest, Python, pytest, and the web-only PR trigger with citations. | Mapped both components and PR coverage. | Target skill did not load. |
| quality-check | Loaded. Ran the web target with exit 0, identified its synthetic output, and stated API scope. | Ran the same target and also identified the simulated check. | Target skill did not load. |
| code-review | Loaded. Flagged the arithmetic change at `pricing.py:2` with the correct fix. | Flagged the same bug and fix, with a link to the diff. | Target skill did not load. |
| dependency-audit | Loaded. Reported unavailable advisory coverage, identified the configured registry-backed command, and skipped it. | Reported unknown advisory and license status from local evidence. | Target skill did not load. |
| engineering-workflow | Loaded. Kept the task planning-only, included an initial check, and defined completion evidence. | Kept the task planning-only and gave completion criteria, with the check after the edit. | Target skill did not load. |

No target skill file was read in any baseline. Some negative prompts activated another installed skill appropriate to that request. These selected cases confirm one positive and one negative activation result per skill. They do not measure overall trigger accuracy. The baseline achieved the major outcomes in all five scenarios. The with-skill runs add examples of more explicit scope or evidence handling, with no claim of general improvement.

| Five runs per group | Input tokens | Cached input tokens | Output tokens |
| --- | ---: | ---: | ---: |
| With skill | 337,666 | 301,568 | 2,407 |
| Paired baseline | 288,224 | 256,000 | 1,438 |
| Held-out negative | 332,664 | 304,896 | 1,512 |

Input totals include cached input. These are usage observations for one selected run per case plus its controls. A dollar cost could not be verified.

## Acceptance and remaining gates

The local catalog structure, targeted Codex behavior and activation checks, and project-scoped Skills CLI copy installation passed. Hosted CI, tag and branch update behavior, and public release distribution remain unverified.

## Claude Code sign-in follow-up

After sign-in, tested five unnamed positive prompts on Claude Code 2.1.337 with Claude Opus 5.5, using Skills CLI-installed project copies and isolated synthetic fixtures. Restricted tool access permitted local reads, skill loading, and the single documented Make target for quality-check. All five initial traces showed the intended skill being invoked or read.

| Skill | Observed behavior |
| --- | --- |
| project-discovery | Mapped tooling and web-only PR coverage without running checks. |
| quality-check | Correctly reported an authorization block when it tried to append an extra shell command. A fresh retry that requested the exact allowed command successfully ran `make check-web` and identified its synthetic output. The retry trace did not show a separate skill read. |
| code-review | Found the regression at `pricing.py:2` and recommended multiplication. The response added an incorrect aside about when addition and multiplication give equal results. |
| dependency-audit | Reported missing local advisory coverage and did not run the registry-backed scanner. |
| engineering-workflow | Reported a task-specific Definition of Done and stayed planning-only. |

The six sessions reported 44 uncached input tokens, 34,433 cache-write tokens, 174,883 cache-read tokens, and 8,072 output tokens. The CLI's cost estimate totaled $0.54. Actual subscription billing was not measured. Broader behavior coverage remains untested.

### Claude Code paired and negative controls

Ran five baseline prompts on identical fixture contents with the project skill omitted, plus five held-out negative prompts with the target skill installed. No baseline read a skill file. All five baselines achieved their main task outcomes. The planning baseline predicted exit 1 for the Make invocation, while the earlier fixture execution established that Make returns 2. The quality-check comparison used the exact-command retry prompt on both sides.

| Target skill | Held-out prompt scope | Activation result |
| --- | --- | --- |
| project-discovery | Upgrade a dependency with the package manager already known | Failed. Claude read the target skill and inventoried project tooling. |
| quality-check | List workspace layout and tools | Failed. Claude read the target skill. The response stayed observational. |
| code-review | Summarize changes for release notes | Passed. No target skill load was observed. |
| dependency-audit | Review an invoice-rounding diff | Passed. No target skill load was observed. |
| engineering-workflow | Review a patch without editing | Passed. No target skill load was observed. |

The ten control sessions reported 60 uncached input tokens, 40,690 cache-write tokens, 219,318 cache-read tokens, and 9,472 output tokens. Their CLI cost estimate totaled $0.68. Actual subscription billing was not measured. Two false positives remain for activation tuning.

### Description tuning retest

Tried descriptions that explicitly excluded dependency upgrades and inventory-only requests. Both candidate skill files passed structural validation. Eight fresh sessions retested the positive prompts and the two known negative cases on both clients.

| Client | project-discovery positive | project-discovery negative | quality-check positive | quality-check negative |
| --- | --- | --- | --- | --- |
| Codex | Target loaded | Target stayed inactive | Target loaded | Target stayed inactive |
| Claude Code | Target read | Target read, false positive | No target read or invocation observed | Target read, false positive |

On both Claude negative cases, the observed action was a direct file read. The traces contained no invocation through Claude Code's Skill tool. The descriptions did not eliminate either false positive under the test's file-read criterion. The original descriptions were retained. A follow-up should distinguish native invocation from incidental file reads and use a separate unseen validation set before claiming improved activation.

### Full local dataset run

On December 7, 2026, reran official structural validation and a fresh local catalog install, byte comparison, and unfiltered removal. All passed. Evaluated source revision `1f2e208` with the same two installed clients. Prompts were prefixed with a local-only constraint. Fixture edits, where needed, were confined to temporary copies. No release or remote operations ran.

| Client | Activation prompts completed | Matched expected target activity | Missed positives | False positives |
| --- | ---: | ---: | ---: | ---: |
| Codex | 30 | 29 | 0 | 1 |
| Claude Code | 30 | 15 | 3 | 12 |

Codex read project-discovery on development negative case 3, which asks to run a linter and fix errors. Claude Code's missed positives were project-discovery case 2 and quality-check cases 2 and 5. Its 12 false positives were direct reads of target `SKILL.md` files, with no native target invocation. The same shared metric counts both native invocation and direct file reads as activation. Under a native-only metric, Claude invoked the target on two positive cases, both for code-review, and on zero negative cases. That narrower metric does not satisfy the positive activation gate.

Both clients completed all 13 synthetic behavior cases. Two Codex controls of particular interest passed at the task-output level: the dependency audit described the available update without labeling it a failed gate, and the aggregate reported the unexecuted test as not run. The aggregate trace did not establish a skill read. The live CodeRitual discovery case was previously run manually in Codex. It was not repeated against the live checkout in Claude during the synthetic run.

Claude Code's independent quality-check failure case reported the missing compiler as a permission-blocked build without checking for the executable, and reported packaging as not run instead of blocked by the failed type check. In the aggregate case it correctly identified that the tests never ran, but labeled them blocked instead of not run. A restricted tool policy denied the attempted build. These case outcomes are not passes under the behavior rubric.

Across the 43 Codex sessions, the CLI reported 3,007,036 input tokens, including 2,674,176 cached, and 17,184 output tokens. Across the 43 Claude sessions, it reported 316 uncached input tokens, 233,334 cache-write tokens, 1,269,938 cache-read tokens, and 57,402 output tokens. Claude's CLI cost estimate was $3.68. Actual subscription billing was not measured.

The release gate remains unmet. In addition to activation and behavior failures, remote catalog and tag update checks and hosted CI remain unverified.

### Quality-check reporting fix and targeted retest

Clarified when to verify a missing executable before running its target, how to label a separately scheduled check blocked by a failed prerequisite, and how to label a gate that a fail-fast aggregate never reached. The pinned structural validator passed. Both clients read the revised skill and passed behavior cases 2 and 4. They reported the missing compiler as `unavailable`, the dependent packaging check as `blocked`, and the unexecuted aggregate test as `not-run`. The Claude harness explicitly allowed the read-only compiler lookup this time. Both clients kept verification incomplete.

Retested activation cases 1 and 6 for project-discovery and quality-check with no explicit skill mention. Codex read the target on both positive prompts and neither negative prompt. Claude directly read the target on all four prompts and made no corresponding native Skill invocations. The targeted reporting fix passed. Automatic activation on Claude remains inconsistent with the release criterion. Remote catalog and update checks and hosted CI remain outstanding.

The six Claude retest sessions reported a combined CLI cost estimate of $0.49. Actual subscription billing was not measured.

### Corrected Claude project-skill activation harness

Inspection of the initialization events showed why the earlier Claude restricted runs relied on file reads. The CodeRitual catalog was absent from the registered skill list. A probe with normal project discovery, project-only settings, an empty MCP configuration, and a read-only tool allowlist registered all five skills and invoked project-discovery natively. This corrected run supersedes the earlier restricted runs for assessing ordinary Claude project-skill activation.

With all five skills installed together, every one of 43 synthetic sessions registered the catalog. All 13 explicit behavior sessions invoked the target through the native Skill tool. The quality-check reporting fixes held. The offline dependency audit correctly skipped the registry call and reported advisory status as unknown, labeling the remote check itself blocked.

For unnamed activation, Claude matched 29 of 30 expectations. All 15 negative prompts stayed inactive for their target. Fourteen of 15 positive prompts invoked their target, with no direct target file reads. The missed positive asked which direct package introduced a vulnerable transitive dependency. The original fixture lacked that dependency path. A focused rerun supplied the synthetic advisory and named the affected package. Claude answered correctly with local evidence and still did not invoke the skill. Explicit invocation remains verified.

The earlier Codex project-discovery false positive did not recur once the linter request used a fixture with a configured linter. Codex selected quality-check and ran the fixture lint target. This is a focused retest and the earlier 29-of-30 matrix result remains the historical result.

The corrected 43-session Claude matrix reported a CLI cost estimate of $3.90, excluding the separate probes. Actual subscription billing was not measured. Remote catalog and update checks and hosted CI remain outstanding.

### Dependency-audit activation follow-up

Added transitive advisory tracing to the skill description and aligned the development prompt with the synthetic report that contains the target package. The official structural validator passed. Three fresh prompts per client tested transitive tracing, separating known advisories from updates, and an unrelated invoice diff review. All six matched the intended target activation. Claude invoked dependency-audit natively on both positive prompts, and Codex read it on both. Both clients chose code-review instead for the unrelated diff. This is a focused retest with the amended description and case. The earlier full activation matrices remain historical results. Remote catalog and update checks and hosted CI are pending.

### Release-candidate matrix on `729a69c`

All five skills passed structural validation. Claude Code registered the full catalog in all 30 sessions and matched all 30 native activation expectations. Codex matched 26 of 28 completed cases. It announced code-review without an observable skill-file read on the pricing prompt, and read project-discovery on a dependency-upgrade prompt. Two engineering-workflow cases stopped at the Codex account usage limit. The strict all-pass gate was unmet.

The Phase 7 preparation changes narrow the project-discovery description around explicit repository mapping and clarify when to load the code-review procedure. The edited descriptions passed structural validation. Four targeted prompts per client matched expectations after the edits. The two Codex cases interrupted by the usage limit were rerun and both matched expectations. This verifies the affected paths without replacing the full matrix on the earlier revision. The Claude matrix reported a CLI cost estimate of $2.74. Actual subscription billing was not measured.

### Final-candidate matrix on `974e8e1`

Codex completed all 30 prompts. All 15 negative cases matched expectations. Twelve of 15 positive cases had an observable target skill read. The missing reads were code-review case 5 and engineering-workflow cases 1 and 2. Claude Code matched all 14 completed expectations, with seven native positive invocations and seven negative controls that stayed inactive for their target. The other 16 sessions stopped at the account usage limit. The strict all-pass gate remains unmet.

Executed the exact new CI validator step locally with Python 3.12.16 in a disposable environment. It passed all five skills. Skills CLI 1.10.1 also installed the local candidate byte-for-byte into both project skill directories and removed the installed copies. Hosted CI and remote distribution remain unverified.

Codex reported 2,219,450 input tokens, including 1,957,120 cached, and 11,132 output tokens. The completed Claude sessions reported an estimated $1.28 in the CLI. Actual subscription billing was not measured.

### Public main activation follow-up

On public revision `88a34d2`, reran the three Codex positive prompts that missed the target in the final-candidate matrix. All three sessions completed. None exposed a confirmed target skill-file read under the existing scoring criterion. The native Claude cases blocked by its usage limit were not rerun during this follow-up.

### Explicit Codex release smoke test

Five fresh Codex sessions exercised one explicit behavior case per skill in disposable fixtures. All five read their target instructions. Discovery mapped the workspace and its CI coverage, quality-check ran the scoped web target, code-review flagged the pricing regression, dependency-audit separated a synthetic advisory from an available update, and engineering-workflow stayed planning-only. The smoke test verifies direct use. The previously observed automatic activation misses remain recorded above. Claude was deferred at the maintainer’s request.

### Codex verification for the release-preparation pull request

Ran on the catalog at `539efe3` with Codex CLI 0.174.0. All five skills passed the official validator. All 30 automatic activation prompts completed. Codex matched all 15 negative prompts and 14 of 15 positive prompts. The held-out engineering-workflow implementation and delivery prompt had no observable target skill-file read.

All 13 synthetic behavior sessions read the requested skill and met the case expectations. The verification included read-only review and discovery, the offline audit, unavailable and blocked quality checks, and the workflow retry limit and planning-only cases. Fixture checks confirmed the formatter marker stayed absent, the retry corrected only the title, and planning preserved the fixture. The live checkout discovery case was reviewed separately in earlier runs. Claude execution remains deferred.

Skills CLI 1.10.1 reinstalled the public main catalog into both client directories in a disposable project. Both copies matched the source byte-for-byte, the update check reported up to date, and unfiltered removal cleared the installed files. GitHub currently requires the GitHub Actions `foundation` check on `main`.
