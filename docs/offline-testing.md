# Offline web regression checks

Use Node 24. Run from the repository root.

```sh
npm ci
npx playwright-core install chromium --only-shell
npm run typecheck
npm test
npm run build
```

On Linux CI add `--with-deps` to the browser install. To use a preinstalled Chromium, set `CHROMIUM_PATH` to its executable instead of installing the browser.

The Node tests decode the 60 template links and exercise the web encoder and point helpers. The Chromium tests launch a loopback-only Vite server with test aliases for the Bluetooth adapter and command client. Web Bluetooth is also hidden in the test page. The application still uses its actual profile mapper and React event handlers. The production build has no test aliases. Never pair a device for this suite.

## Interpreting results

- No-write checks watch the client boundary. A simulated successful reply does not establish that firmware accepted a profile. No live device or IKAWA Home import is exercised.
- A timeout means the write outcome is unknown. Tests check the immediate command sequence. They do not guarantee what happens after reconnecting.
- A fourth airflow point is a diagnostic case only. The test observes eligibility and never presses Send. The three-point Home rule does not establish firmware capacity.
- A resolved negative reply can still populate the loaded recipe from the local draft. The suite checks for duplicate writes and reports missing error feedback. Require a separate fix and test for rejection handling and readback before calling this state verified.
- A profile carrying only a farm name in nested metadata loses that origin on import. The executable TODO records the expected value. Remove the TODO when fixing the importer.
- Template cooldown normalization currently changes 20 source values. Nineteen durations below 70 seconds become 70 seconds and one raw fan value of 179 becomes 180. Check the diagnostic list when changing templates or validation. Preserve the distinction between source data and editor defaults.

## Later hardware verification

1. Record model and firmware where available. Keep identifiers and recipe tokens out of shared logs.
2. Begin with read-only checks. Compare a known Home recipe against the profile read from the idle machine, including times, sensor, temperature, airflow and cooldown. Check that the draft stays independent.
3. Inspect status, telemetry and disconnect behavior. Document which states are actually reported before designing write gates.
4. Defer any write to a separate supervised check with a known supported recipe and confirmed idle state. Compare an independent readback with the intended profile. Stop on an ambiguous response. Do not probe limits, automatically resend or modify an active roast.

See the [feature inventory](studio-feature-inventory.md) for the broader migration checklist.
