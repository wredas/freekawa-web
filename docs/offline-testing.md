# Offline recipe checks

Use Node 24. From the repository root run the following commands.

```sh
npm ci
npm run typecheck
npm test
npm run build
```

The five recipe tests cover the 60 template combinations, legacy encoding of curve data, endpoint alignment and cooldown normalization. They are independent of the UI and require no browser or roaster. They do not exercise the interactive editor, device commands or firmware.

## Observations for Studio

- Template normalization currently raises 19 cooldown durations to 70 seconds and one raw fan value from 179 to 180. Review the diagnostic list when changing template or cooldown rules.
- The existing importer can lose a nested farm name without a share ID. The controller can also display a locally sent draft as loaded without readback. These are observations from the earlier UI review, outside the current suite.
- [Upstream PR #10](https://github.com/tylergunderson/freekawa-web/pull/10) addresses the editor's Add control at three airflow points. This alone does not establish device limits or validate imported profiles for direct transmission.

## Later hardware verification

1. Record model and firmware where available. Keep identifiers and recipe tokens out of shared logs.
2. Begin with read-only checks. Compare a known Home recipe against the profile read from the idle machine, including times, sensor, temperature, airflow and cooldown. Check that the draft stays independent.
3. Inspect status, telemetry and disconnect behavior. Document which states are actually reported before designing write gates.
4. Defer any write to a separate supervised check with a known supported recipe and confirmed idle state. Compare an independent readback with the intended profile. Stop on an ambiguous response. Do not probe limits, automatically resend or modify an active roast.

See the [feature inventory](studio-feature-inventory.md) for the broader migration checklist.

## Local diagnostics

Open **Roaster → Export diagnostics** before refreshing or closing the tab. The app keeps the latest 12,000 events in memory across reconnects. Counters describe only retained events. Each device picker attempt has a new connection number. Review the JSON before sharing. It contains timings, numerical recipe curves, decoded sensor fields and selected response fields. Recipe names, origin, farm and marker labels are included. Device IDs, Bluetooth names, share tokens and exception messages are excluded. No automatic uploads occur.

Live counts include only issued polling commands. A reply without a status payload differs from a status missing tempBelow, a timeout, a decode error and an explicit zero. Gaps use browser receipt times and can include command pauses. Recipe estimates use linear interpolation within the read curve only. Bootloader information is available when Info is requested and is not necessarily the firmware version.

On a supervised, intentional Send, the app records the mapped settings, decoded reply code and sequence, then requests one profile readback after a reply. The comparison covers schema, sensor, temperature points, fan points and cooldown in device units. A match describes settings observed at readback time. It cannot establish that a write caused them or that the machine will follow the curve physically. Failure never triggers a second write. Keep hardware checks separate from offline tests.

### Reading a v2 export

- Join each poll's `sessionId` to `sessions[].id`. IDs are local to this tab. The session's `recipe.transferId` links to the send, readback and comparison events when available. A session is a segment of Live monitoring. A session alone does not prove that beans were roasted.
- `recipe.editor` captures the editor at Send, after any earlier import conversions. The editor stores x in tenths of seconds, temperature y in tenths of °C and fan y in device units regardless of the display unit. `sent` contains mapped settings. `readback` contains device values. Names are separate from the numerical comparison.
- `settings-match` and `settings-differ` compare the fields returned after sending. `read-only` means the reference came from a device read without a linked write. `unknown` means there is no usable readback for that transfer or connection. Check timestamps before drawing conclusions. Another controller could change the recipe.
- Start Live before roasting and leave it running through cooling. Stop and restart Live between roasts or use **Mark new batch** just before the next batch if Live stays on. Neither starts a physical roast. A transfer, changed profile or reconnect can also split a recording. A drop of at least 10 seconds to the first 5 seconds of device time is labelled `possible-clock-reset`. Validate this heuristic against real hardware, especially around cooling.
- `truncated` flags sessions whose first poll has rolled out of the log. Fully evicted sessions disappear. Remaining sessions retain their recipe snapshots. Check dropped events, failed requests and time gaps even when the start is retained.
