# Working on FreeKawa Studio

Use English for code, documentation and UI text. Review [the feature inventory](docs/studio-feature-inventory.md) when replacing an existing workflow. Preserve existing functionality unless the change is intentional and documented. Keep observed behavior, proposed changes and hardware evidence separate.

## Device boundary

- Automated tests must run offline with respect to the roaster. Use the fake client and transport from [the test setup](docs/offline-testing.md). Never pair a real roaster or send real commands in CI.
- Keep simulation out of production builds. Exercise the actual profile mapper when checking time, temperature, airflow and cooldown values.
- Importing, editing, connecting and exporting must not initiate a profile write. Cover explicit writes and failures with regression tests. Avoid silent recipe changes and automatic write retries.
- Treat UI eligibility, a command response, device readback and physical behavior as different evidence. Do not infer firmware limits from the editor or claim hardware verification from mocks.
- Keep changes to device communication separate from visual refactors. Document remaining physical checks and use a supervised session for any hardware validation.

## Checks and contributions

Use Node 24 and the setup in [offline testing](docs/offline-testing.md). Add regression coverage before refactoring behavior. Run `npm run typecheck`, `npm test` and `npm run build` before completing a change. Report failed, pending or unrun checks explicitly.

Keep reusable fixes separate from Studio-specific work so they can be reviewed independently. Preserve compatibility with the published libraries where possible. Obtain the project owner's approval before submitting anything upstream.
