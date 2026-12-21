# FreeKawa Studio roadmap

**Next up — Studio design.** The first release should let an IKAWA Home user create, edit, transfer and monitor a recipe in the new interface while retaining the workflows in the [feature inventory](docs/studio-feature-inventory.md).

| Phase | Status | Outcome |
| --- | --- | --- |
| 0 · Foundation | Complete | Our fork has its own [Pages site](https://wredas.github.io/freekawa-web/), recipe checks, automated builds and migration notes. |
| 1 · Studio design | Next | Use the [Studio reference](https://github.com/wredas/freekawa-web/tree/734d5c86bb5d516a511e621218c761975b7b28d0/design/studio-v1) for navigation, typography, the recipe editor, charts and live view. Design for desktop and mobile, with clear feedback when Bluetooth is unavailable. |
| 2 · Functional migration | Planned | Reconnect existing editor, import, conversion, export and roaster workflows. Reuse the current libraries. Check the inventory and prepare full-session capture for phase 4. |
| 3 · Hardware verification | Planned | Start with read-only checks on IKAWA Home. Verify profile values and telemetry, then check transfer and readback under supervision using the [hardware checklist](docs/offline-testing.md#later-hardware-verification). |
| 4 · Roast export | Planned after v1 | Export the recipe, measured data or both together for one roast. |
| 5 · Recipe library | Future | Save, organize and duplicate recipes. |
| 6 · Roast history | Future | Keep past sessions with their recipe, measurements, notes and results. |
| 7 · Advanced analytics | Future | Compare roasts and investigate how measured curves differ from targets. |

## Prepare for roast export during phase 2

The current live view retains 120 samples. At the nominal 500 ms polling interval that covers about one minute. Keep chart rendering separate from session storage so a rolling chart cannot discard earlier measurements needed for export.

- Keep a snapshot of the recipe associated with the roast, including temperature, airflow, cooldown and metadata. Distinguish the editor draft from a profile read from the machine.
- Retain every received sample from session start through cooldown with timestamps, units and available readings. Preserve gaps and flag incomplete recordings. Keep targets distinguishable from measurements.
- Check with a session longer than 120 samples. The export must still contain the first and last samples, and later edits must leave the session recipe unchanged.
- Candidate formats include CSV for analysis and JSON for a complete session. Evaluate Artisan compatibility separately.

## Phase 3 research — Can IKAWA Home finish cooling early?

Investigate whether a **Finish cooling** button could safely shorten the wait between batches. Ending a roast starts cooling. The question here is whether the roaster can end cooling once it has started.

- Check IKAWA Home documentation and app behavior for a supported command that FreeKawa may be missing. The editor’s 70–180 second range alone establishes no firmware limits.
- Observe normal cooldowns under supervision using read-only telemetry. Record firmware version, programmed duration, elapsed time, temperatures and state transitions. Check whether the machine signals readiness and whether time, temperature or both govern completion.
- Document the evidence and remaining unknowns. Only propose a control if the machine explicitly supports the request and enforces its own safety limits. Keep all protections intact and require device confirmation before showing completion. If support remains unclear, keep cooling read-only.

## Alongside the redesign

Track [upstream PR #10](https://github.com/tylergunderson/freekawa-web/pull/10) before changing editor constraints. Review hardware assumptions separately. Keep the farm-name import fix independent of the redesign so it can be proposed upstream.
