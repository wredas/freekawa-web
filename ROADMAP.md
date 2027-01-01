# FreeKawa Studio roadmap

**Next up — Reliability checks before the Studio redesign.** The first release should let an IKAWA Home user create, edit, transfer and monitor a recipe in the new interface while retaining the workflows in the [feature inventory](docs/studio-feature-inventory.md).

| Phase | Status | Outcome |
| --- | --- | --- |
| 0 · Foundation | Complete | Our fork has its own [Pages site](https://wredas.github.io/freekawa-web/), recipe checks, automated builds and migration notes. |
| 0.5 · Reliability | Next | [Reproduce and fix reliability issues](#phase-05-fix-list) offline. Carry hardware checks into phase 3. |
| 1 · Studio design | Planned | Use the [Studio reference](https://github.com/wredas/freekawa-web/tree/734d5c86bb5d516a511e621218c761975b7b28d0/design/studio-v1) for navigation, the recipe editor, charts and live view. Use type specimen 04 (Space Grotesk Medium for headings and controls, Regular for body copy, DM Mono for readings and WREDAS). Design for desktop and mobile, with clear feedback when Bluetooth is unavailable. |
| 2 · Functional migration | Planned | Reconnect existing editor, import, conversion, export and roaster workflows. Reuse the current libraries. Check the inventory and prepare full-session capture for phase 4. |
| 3 · Hardware verification | Planned | Start with read-only checks on IKAWA Home. Verify profile values and telemetry, then check transfer and readback under supervision using the [hardware checklist](docs/offline-testing.md#later-hardware-verification). |
| 4 · Roast export | Planned after v1 | Export the recipe, measured data or both together for one roast. |
| 5 · Recipe library | Future | Save, organize and duplicate recipes. |
| 6 · Roast history | Future | Keep past sessions with their recipe, measurements, notes and results. |
| 7 · Advanced analytics | Future | Compare roasts and investigate how measured curves differ from targets. |

## Phase 0.5 fix list

Start each fix with a failing offline test where possible. The observations below come from code review and synthetic inputs. Record supervised device results separately in phase 3.

### High priority

Offline diagnostics now capture profile replies, readbacks and live temperature gaps. See [local diagnostics](docs/offline-testing.md#local-diagnostics). Hardware reply semantics, other missing sensor fields and full session separation remain open.

- [ ] **Verify profile transfers.** The handler now records the reply and compares a separate readback. Validate this on hardware. Compare the intended curve, airflow and cooldown in device units. Test rejection, timeout, disconnect and mismatch. Never label the draft as verified on failure or retry a write automatically. Keep confirmation rules provisional until we [record actual transfer replies in phase 3](#phase-3-profile-transfer-replies).
- [ ] **Preserve missing measurements.** The live readout now preserves missing bean temperatures and setpoints separately from zero. Keep missing or invalid readings distinct from zero through decoding, display, charts, calculations and export. Test all three cases and show gaps without inventing samples.

### Medium priority

- [ ] **Separate live sessions.** Diagnostics v2 links session IDs to editor snapshots and readback evidence. The rolling chart resets on new sessions. Verify clock resets, cooling, reconnects and repeated batches on hardware before treating Live segments as physical roasts.
- [ ] **Unify recipe validation.** An offline test showed that a missing cooldown point passes editor validation but fails device mapping. Show the reason before Send. Share required checks while preserving format-specific rules. Test missing points and time limits, including the 720 s boundary.
- [ ] **Prevent stale share links.** If encoding an edited recipe fails, block copying or opening the old link as the current draft. Test failure followed by successful re-encoding.
- [ ] **Check monitoring restart races.** Simulate Stop or disconnect during the first status request and during a command that pauses polling. A late completion must not restart monitoring. An intentional restart should create only one polling loop.

### Lower priority

- [ ] **Resolve duplicate timestamps.** Test equal times within each curve, including after rounding. Determine supported behavior before changing validation. Explain rejected points and avoid silent edits.
- [ ] **Split up AppController.** During phase 2, move validation, transfer and session handling into separate testable modules. Keep structural changes separate from intentional behavior changes.

## Prepare for roast export during phase 2

The current live view retains 120 samples. At the nominal 500 ms polling interval that covers about one minute. Keep chart rendering separate from session storage so a rolling chart cannot discard earlier measurements needed for export.

- Keep a snapshot of the recipe associated with the roast, including temperature, airflow, cooldown and metadata. Distinguish the editor draft from a profile read from the machine.
- Retain every received sample from session start through cooldown with timestamps, units and available readings. Preserve gaps and flag incomplete recordings. Keep targets distinguishable from measurements.
- Check with a session longer than 120 samples. The export must still contain the first and last samples, and later edits must leave the session recipe unchanged.
- Candidate formats include CSV for analysis and JSON for a complete session. Evaluate Artisan compatibility separately.

## Phase 3 profile transfer replies

- [ ] During a supervised, user-initiated transfer of a known recipe, log the firmware version, outgoing profile, exact `setProfile` reply (or lack of one) and subsequent `getProfile` readback. Compare the sent and stored points and record any rounding or other adjustments.
- [ ] Map observed replies to outcomes before deciding when Studio can show “Verified on roaster”. Do not assume that `OK` confirms storage. Document which outcomes remain unobserved, including rejection if applicable. Keep ambiguous results unverified.

## Phase 3 research — Can IKAWA Home finish cooling early?

Investigate whether a **Finish cooling** button could safely shorten the wait between batches. Ending a roast starts cooling. The question here is whether the roaster can end cooling once it has started.

- Check IKAWA Home documentation and app behavior for a supported command that FreeKawa may be missing. The editor’s 70–180 second range alone establishes no firmware limits.
- Observe normal cooldowns under supervision using read-only telemetry. Record firmware version, programmed duration, elapsed time, temperatures and state transitions. Check whether the machine signals readiness and whether time, temperature or both govern completion.
- Document the evidence and remaining unknowns. Only propose a control if the machine explicitly supports the request and enforces its own safety limits. Keep all protections intact and require device confirmation before showing completion. If support remains unclear, keep cooling read-only.

## Alongside the redesign

Track [upstream PR #10](https://github.com/tylergunderson/freekawa-web/pull/10) before changing editor constraints. Review hardware assumptions separately. Keep the farm-name import fix independent of the redesign so it can be proposed upstream.

## Phase 3 · Identify the temperature signals

Before using Actual, Target or Deviation, establish what the Home reports. The protocol library calls tempBelow beanTempC. That name alone does not identify the physical sensor. [IKAWA Home describes inlet air](https://ikawahome.com/blogs/home/how-does-the-ikawa-home-roasting-system-work) without specifying the Bluetooth field.

- During a supervised normal roast, use read-only monitoring of a known profile. Record tempSensor from profile readback, pidSensor, tempAbove, tempBelow, filtered variants, state, device time and setpoint where present. Seek independent confirmation of the sensor mapping. Correlation alone cannot identify the control input.
- Compare setpoint with the linear estimate from the readback at the same device times, both at knots and between them. Report timing offsets, rounding and residuals by roast phase. Separate preheat and cooling. Repeat on a different curve before generalizing.
- Keep sensor readings, reported setpoint and estimated recipe values separate. Only present a tracking error when the controlled measurement and reference are established.

## Phase 3 · Verify IKAWA Home start temperature

- [ ] **Check whether the first temperature target can differ from 50 °C.** All 60 bundled templates start at 00:00 and 50 °C. The original editor uses this convention for Home share links. A firmware requirement remains unconfirmed.
- [ ] **Offline first.** Inspect older saved profiles and exports for other first targets. Distinguish the point at 00:00 from the first editable point and the measured temperature.
- [ ] **On the Home roaster.** Read the stored profile before changing anything. Compare the original recipe, device readback and observed preheat setpoint. Record any differences before revisiting the editor lock. Track start airflow separately.

## Backlog · IKAWA PRO profiles (low priority)

- [ ] Review the [official PRO library](https://www.ikawacoffee.com/pro-sample-roaster-profiles/) and classify profiles by control sensor (inlet, exhaust or unknown), batch size, preheat and manual stop requirements. Compare 50 g inlet profiles with Home curves and look for paired inlet and exhaust logs.
- [ ] Audit the existing PRO import before enabling adapted recipes for roasting. Simplifying points does not translate exhaust targets into inlet targets. Keep proposed PRO library entries reference-only until compatibility is verified on Home hardware.
