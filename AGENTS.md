# Working on FreeKawa Studio

## Before starting work

Read the [roadmap](ROADMAP.md) to identify the current phase and scope. Check for a relevant product requirements document (PRD) in the repository or linked from the task. If one exists, read it and use its acceptance criteria when planning and verifying the change. If none exists, proceed from the task and roadmap without requiring a new PRD. Update the roadmap when an agreed priority or milestone changes.

Use English for code, documentation and UI text. Review [the feature inventory](docs/studio-feature-inventory.md) when replacing an existing workflow. Preserve existing functionality unless the change is intentional and documented. Keep observed behavior, proposed changes and hardware evidence separate.

## Device boundary

- Automated tests must run offline with respect to the roaster. Never pair a real roaster or send real commands in CI.
- Keep simulation out of production builds. Exercise the actual profile mapper when checking time, temperature, airflow and cooldown values.
- Importing, editing, connecting and exporting must not initiate a profile write. Avoid silent recipe changes and automatic write retries.
- Treat UI eligibility, a command response, device readback and physical behavior as different evidence. Do not infer firmware limits from the editor or claim hardware verification from mocks.
- Keep changes to device communication separate from visual refactors. Document remaining physical checks and use a supervised session for any hardware validation.

## Checks and contributions

Use Node 24 and the setup in [offline testing](docs/offline-testing.md). Keep recipe checks independent of the UI. Run `npm run typecheck`, `npm test` and `npm run build` before completing a change. Report failed, pending or unrun checks explicitly.

Keep reusable fixes separate from Studio-specific work so they can be reviewed independently. Preserve compatibility with the published libraries where possible. Obtain the project owner's approval before submitting anything upstream.

## Explaining changes to the project owner

For each substantive code change, explain in plain language what changed and why. Walk through a short excerpt from the actual change using a roasting example where helpful. Explain unfamiliar programming terms. Identify risks and edge cases, describe what was tested and give the results, including any checks still needed on the roaster. Flag significant risks when discovered, even outside the immediate task. Distinguish reproduced failures from suspected issues.
