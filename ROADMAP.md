# ROASTWORKS roadmap

**Status · 2027-01-02** · [ROASTWORKS](https://wredas.github.io/roastworks/)

## Community beta plan

1. [x] Introduce the beta, local storage, browser choices and FreeKawa on first visit. Reopen from Roast.
2. [x] Add physical confirmation and fresh activity checks before sending. Reject ambiguous write replies and ignore late Live samples.
3. [x] Add manual capacity selection and batch-specific weight defaults. Exercise reconnects and exports in a mobile-sized Chromium window with simulated Bluetooth.
4. [ ] Freeze feature work. Check idle readings, one normal roast through cooldown, then a separate supervised transfer. Repeat on the actual mobile browser. Record model and firmware before inviting hardware testers.

**Next with the Home roaster — read only first.** [Check Home capacity](#home-capacity) first. Record firmware, profile and status, then observe a normal roast through cooldown. Verify transfers separately using the [hardware checklist](docs/offline-testing.md#later-hardware-verification).

| Phase | Status | Current scope and remaining work |
| --- | --- | --- |
| 0 · Foundation | Complete | Fork, GitHub Pages, automated builds and recipe tests are in place. |
| 0.5 · Reliability | In progress | Readback comparison, diagnostics, missing-temperature handling and editor checks are in place. [Remaining checks](#phase-05-fix-list) include device behavior and validation. |
| 1 · Studio design | Shipped | Roast, Library, Editor and History use the Studio design, with Bluetooth feedback, graph/table editing, time controls and first-crack metrics. [Design reference](https://github.com/wredas/roastworks/tree/734d5c86bb5d516a511e621218c761975b7b28d0/design/studio-v1). |
| 2 · Functional migration | Core shipped | Recipe creation, import, editing, PRO simplification, Bluetooth transfer and Live are wired up. Recheck the [legacy inventory](docs/studio-feature-inventory.md) against current scope. Home app link export was intentionally retired. |
| 3 · Hardware verification | Pending device checks | Confirm transfer replies, sensor identity, session boundaries, cooling behavior and the start target. Earlier connection or send success covers only part of this phase. |
| 4 · Roast export | Chromium checked · phone pending | History exports the full saved batch (JSON), readings (CSV or per-run JSON), or recipe (JSON). Verify download after reload on mobile. |
| 5 · Recipe library | Shipped | Local save, edit, duplicate, Save as, unique names, Manual, Guided and Explore are available. |
| 6 · Roast history | Core shipped | Local batch snapshots, first crack, development time, DTR, weights, weight loss in grams and percent, notes, score, repeat and linked or unlinked Live recordings. Confirm batch boundaries on hardware. |
| 7 · Advanced analytics | Planned | History can inspect one trace. Cross-roast comparisons and validated tracking error remain open. |

## Library and Guided

- [x] Bundle 60 Home templates and 99 distinct [original curves](src/data/originals.ts) from 45 coffees. Four ambiguous starts are preview-only. Twelve originals need a cooling adjustment for Studio. Preserve source values and show the adjustment.
- [x] Group experimental methods in Explore and filter by variety, brew method and search terms.
- [x] Offer [Guided suggestions](src/utils/guided.ts) using documented coffee attributes and a taste-based starting point. Show incomplete matches and keep Manual available.
- [ ] Evaluate suggestions against recorded roasts and cupping notes before treating them as predictions.

## Phase 0.5 fix list

Local review on 2027-01-02 passed 61 tests, TypeScript checks and the production build. Hardware evidence is tracked separately below.

### High priority

- [x] **Transfer handling.** Capture the reply, compare an independent readback with sent settings and report differences or an unconfirmed transfer.
- [x] Simulate rejection, timeout, disconnect, activity and mismatch. No automatic retry.
- [ ] **Transfer verification.** Confirm [reply semantics](#phase-3-profile-transfer-replies) on hardware.
- [x] **Missing temperatures.** Preserve missing or invalid tempBelow and setpoint as null while retaining explicit zero.
- [ ] **Other readings.** Audit remaining fields through decoding, chart gaps, calculations and export. Verify physical sensor labels before interpreting “Actual” or computing tracking error.

### Medium priority

- [x] **Separate Live sessions.** Diagnostics associate snapshots and readbacks with sessions. A new session resets the rolling chart and starts a separate recording.
- [ ] **Verify physical batches.** Check device clock resets, cooling, reconnects and repeated batches against the linked recordings.
- [x] **Missing cooldown.** Editor validation now blocks Send when temperature, airflow or cooling points are missing.
- [ ] **Unify validation.** Test editor and device mapping against the same required fields and time limits, including the 720 s boundary. Keep format-specific rules explicit.
- [x] **Stale Home share links.** Closed by removal of the outgoing Home link workflow. Incoming recipe links remain supported.
- [x] **Monitoring restart races.** Tested Stop and disconnect during delayed first status. The interval skips queued commands. No command completion restarts it.

### Lower priority

- [x] **Duplicate timestamps.** Editor validation rejects non-increasing temperature and airflow times. Explore blocks opening the four ambiguous originals in the editor.
- [ ] **Rounding.** Check for collisions after conversion to device units and verify device behavior before relaxing validation.
- [ ] **Split up AppController.** Sessions, recordings and recipe utilities have separate modules. Extract remaining validation and transfer orchestration independently of behavior changes.

## Phase 4 · Batch export

- [x] Separate the rolling 120-sample chart from [IndexedDB recording storage](src/ble/recordings.ts). Snapshot the loaded profile when available, record gaps and expose [JSON export per recording](src/components/RecordingView.tsx). Keep [diagnostics](docs/offline-testing.md#local-diagnostics) separate.
- [x] Offline spot check with 180 synthetic samples, an in-memory writer and JSON serialization. First and last readings survived, zero remained distinct from missing and invalid values, and a later profile edit left the snapshot unchanged.
- [x] Chromium mobile layout with a mock client. Reloaded after 180 committed IndexedDB samples and downloaded full JSON, CSV and recipe JSON. First and last values and saved recipe survived. A forced early reload produced a partial recording with an interruption warning. Pending writes now request a browser navigation prompt.
- [ ] Verify on the physical phone and through a complete cooldown. Forced termination can still lose pending writes.
- [x] [Full roast JSON](src/utils/roastExport.ts) uses saved loaded-profile snapshots, linked Live segments, timestamps, units, first crack, development, DTR, weights, loss, rating and notes. Exclude current drafts, device tokens and share IDs. Mark missing or interrupted data. Linked recordings may extend beyond batch boundaries.
- [x] Store loss with new or edited batches. Recalculate from green and roasted weights for existing records. Leave unknown loss empty.
- [x] [Offline tests](tests/roastExport.test.mjs) cover 800 simulated samples across two segments, missing recordings, unchanged snapshots, CSV and redaction.
- [x] Offer readings CSV and recipe-only JSON separately.
- [ ] Evaluate Artisan compatibility separately.

## Later compatibility check

- [ ] Retest desktop Bluetooth with a physical Home after mobile verification. Start with Windows Chrome and Edge. Record OS, browser and firmware versions, device discovery, connection, profile read and Live status separately. Compare against a phone on the same roaster. Keep desktop out of connection recommendations until verified. No profile write needed.

## Home capacity

Phase 3 · Home 1.0 (50 g) and Home 2.0 (100 g) · Manual selection available

- [ ] **At the roaster** — Confirm capacity from the label or original documentation if possible. Connect while idle, select **Info**, then open **Roaster response (debug)**. Record `type_`, `variant` and `profile_schema` alongside the known capacity. Mark uncertain models unconfirmed. Keep machine IDs private. No profile write or roast is needed.
- [ ] Compare both models using [FreeKawa issue #12](https://github.com/tylergunderson/freekawa-web/issues/12). Check whether type and variant reliably distinguish capacities across units before enabling automatic selection.
- [x] **Offline implementation** — Offer Unknown, Home 1.0 (50 g) and Home 2.0 (100 g). Remember an editable choice locally per browser Bluetooth device ID. Show capacity on connection. Leave unknown weights blank and never reuse another device’s selection.
- [x] Use capacity for green weight defaults and input limits. Keep actual weights editable. Save model and capacity per batch in History and JSON/CSV exports. Preserve older weights without inferring the model. Leave recipe curves unchanged.
- [ ] **On connection** — Read machine information when idle. Apply only verified mappings, respect manual overrides and keep manual selection available if the read fails or is ambiguous.
- [x] Offline checks for both capacities, unknown devices, reconnects, switching machines and legacy exports. 100 g in and 86 g out yields 14% loss.

## Phase 3 profile transfer replies

- [ ] During a supervised, user-initiated transfer of a known recipe, log the firmware version, outgoing profile, exact `setProfile` reply (or lack of one) and subsequent `getProfile` readback. Compare the sent and stored points and record any rounding or other adjustments.
- [ ] Map observed replies to outcomes before deciding when Studio can show “Verified on roaster”. Do not assume that `OK` confirms storage. Document which outcomes remain unobserved, including rejection if applicable. Keep ambiguous results unverified.

## Phase 3 research — Can IKAWA Home finish cooling early?

Investigate whether a **Finish cooling** button could safely shorten the wait between batches. Ending a roast starts cooling. The question here is whether the roaster can end cooling once it has started.

- Check IKAWA Home documentation and app behavior for a supported command that FreeKawa may be missing. The editor’s 70–180 second range alone establishes no firmware limits.
- Observe normal cooldowns under supervision using read-only telemetry. Record firmware version, programmed duration, elapsed time, temperatures and state transitions. Check whether the machine signals readiness and whether time, temperature or both govern completion.
- Document the evidence and remaining unknowns. Only propose a control if the machine explicitly supports the request and enforces its own safety limits. Keep all protections intact and require device confirmation before showing completion. If support remains unclear, keep cooling read-only.

## Upstream follow-up

- [ ] [Upstream PR #10](https://github.com/tylergunderson/freekawa-web/pull/10) was open at review. Recheck its editor constraints before adopting changes. Verify hardware assumptions separately.\n- [ ] Reproduce nested farm-name loss on import without share IDs and isolate a fix for upstream.

## Phase 3 · Identify the temperature signals

History currently labels a reading “Actual”. Treat that label as provisional until the Home signal is identified. The protocol library calls tempBelow beanTempC. That name alone does not identify the physical sensor. [IKAWA Home describes inlet air](https://ikawahome.com/blogs/home/how-does-the-ikawa-home-roasting-system-work) without specifying the Bluetooth field.

- During a supervised normal roast, use read-only monitoring of a known profile. Record tempSensor from profile readback, pidSensor, tempAbove, tempBelow, filtered variants, state, device time and setpoint where present. Seek independent confirmation of the sensor mapping. Correlation alone cannot identify the control input.
- Compare setpoint with the linear estimate from the readback at the same device times, both at knots and between them. Report timing offsets, rounding and residuals by roast phase. Separate preheat and cooling. Repeat on a different curve before generalizing.
- Keep sensor readings, reported setpoint and estimated recipe values separate. Only present a tracking error when the controlled measurement and reference are established.

## Phase 3 · Verify IKAWA Home start temperature

- [ ] **Check whether the first temperature target can differ from 50 °C.** All 60 templates start at 00:00 and 50 °C. Four Home originals also specify a second temperature at 00:00. This does not establish how firmware handles them. The original editor uses this convention for Home share links. A firmware requirement remains unconfirmed.
- [ ] **Offline first.** Inspect older saved profiles and exports for other first targets. Distinguish the point at 00:00 from the first editable point and the measured temperature.
- [ ] **On the Home roaster.** Read the stored profile before changing anything. Compare the original recipe, device readback and observed preheat setpoint. Record any differences before revisiting the editor lock. Track start airflow separately.

## Backlog · IKAWA PRO profiles (low priority)

- [ ] Review the [official PRO library](https://www.ikawacoffee.com/pro-sample-roaster-profiles/) and classify profiles by control sensor (inlet, exhaust or unknown), batch size, preheat and manual stop requirements. Compare 50 g inlet profiles with Home curves and look for paired inlet and exhaust logs.
- [ ] Audit the existing PRO import before enabling adapted recipes for roasting. Simplifying points does not translate exhaust targets into inlet targets. Keep proposed PRO library entries reference-only until compatibility is verified on Home hardware.
