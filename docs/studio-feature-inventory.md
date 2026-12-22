# FreeKawa Studio feature inventory

This is the migration checklist for the web app. It records behavior found in [main at e7a564d](https://github.com/wredas/freekawa-web/tree/e7a564d84ff181c1dc145a5ff06b8d7ff74d1702) before the Studio redesign. The source review covers the UI and calls into the two published FreeKawa packages pinned to 0.1.0 in [package.json](../package.json). Browser, firmware and IKAWA Home app behavior remain unverified.

Keep the workflows below accessible even if their layout changes. Start regression coverage with recipe values, the two delivery paths and the separation between the editor and the roaster. The checks below are proposed tests, not results.

## Create, import and edit

| ID | Existing behavior to preserve | Acceptance check for Studio |
| --- | --- | --- |
| UI-01 | Welcome screen, New Recipe and Parse Ikawa Link, Editor and Roaster tabs, connection/activity badge, one light theme for the app and Studio. | Switch tabs with an unfinished edit and return to it. Check that the app stays light with a dark system preference and a previously saved dark theme. Do not assume recipe persistence. |
| NEW-01 | The picker selects among 60 bundled templates by process, filter/espresso, roast degree and development time. | Check all 2 × 2 × 5 × 3 combinations against the template IDs and ensure a missing selection cannot create a recipe. |
| NEW-02 | Creation decodes the template, assigns a fresh device token, carries over origin/farm context, aligns final airflow and supplies or clamps cooldown. | Create the same template twice. Compare curve values, check distinct device tokens and ensure no synthetic share or short IDs are added. |
| IN-01 | Import accepts a share URL or Base64. Parsing depends on the protobuf schema. The dialog offers clear, validation feedback and an optional wire-format fallback for some inputs. | Load a known Home link and its bare payload. Compare decoded points and metadata. Try malformed input and a missing schema. Keep guessed data distinguishable from a normal decode. |
| IN-02 | A Pro share link offers View Recipe or Convert Pro → Home. Conversion forces a 0 s / 50 °C start, adjusts an early point, reduces points, aligns airflow, clamps cooldown, updates the name and selects the Home link base. | Use a dense Pro curve. Viewing must not apply conversion. After conversion check the start, point counts, final airflow time, cooldown and Home URL. This is profile import, not support for Pro hardware. |
| ED-01 | Edit coffee name and origin. Inspect decoded profile data and display roast stages when present. | Edit one field at a time. Compare the rest of the recipe before and after. Check marker labels and times separately from export. |
| ED-02 | Temperature and airflow can be edited through the chart and tables. Add/remove points, fixed starting controls, distinct cooldown point, °C/°F, optional snapping and high-temperature shading are part of the editor. | Compare a drag with an equivalent numeric edit. Switch units twice without modifying stored points. Move the final temperature point and inspect airflow alignment and cooldown. Check the first point and cooldown removal controls. |
| ED-03 | With one airflow point, Add creates a midpoint and an endpoint in one action. Airflow display uses rounded percentages. | Start with a single point. Check all three times and values. Merely displaying a percentage must not quantize the raw value. |

Sources — [template data](../src/data/newProfileTemplates.ts), [picker](../src/components/modals/NewProfileDialog.tsx), [controller](../src/AppController.tsx#L555-L843), [editor](../src/components/sections/ProfileEditor.tsx), [drag handling](../src/hooks/useChartDrag.ts), [theme](../src/main.tsx).

## Validation and delivery

These are [web app rules](../src/rules.ts) and [eligibility checks](../src/AppController.tsx#L1538-L1628). They describe what the UI allows. Firmware acceptance requires independent verification.

| ID | Rule | Boundary to check |
| --- | --- | --- |
| VAL-01 | Time and temperature are stored in tenths of a second and tenths of °C. Up to 7 temperature points, time 0–720 s and temperature 0–285 °C. The warning threshold is 265 °C. | Compare 7 vs 8 points and raw 2850 vs 2851. Keep warning and rejection distinct. |
| VAL-02 | Normal airflow values use raw 0–255. Home export allows up to 3 normal airflow points. Direct send skips that count check. | For an otherwise valid four-point airflow profile, expect Home opening disabled and direct send eligible when connected and idle. Check without transmitting. |
| VAL-03 | The first cooldown meta point, when present, must be within the 720 s timeline and at most 180 s after the final temperature point. With `_cooldownMinEnforced`, the minimum gap is 70 s and raw airflow must be 180–225. | Test 69/70 and 180/181 s gaps, both flag states and the absolute time limit. A 651 s roast cannot fit a 70 s cooldown inside 720 s. |
| OUT-01 | Legacy export shows the link and token source, Copy Link and Open In App. A Pro link needs conversion for Home opening. Edited profiles are re-encoded with supported metadata. | Decode the generated link independently and compare name, origin/farm, time, temperature, airflow and cooldown against expected values. Include unchanged and edited input. |
| OUT-02 | Direct Roaster allows connecting and explicitly sending a valid recipe. The controller requests support info, selects the reported or fallback schema, maps the profile and calls `setProfile`. | With a fake client, assert zero writes during import, editing and opening the dialog. Assert one mapped write on a single Send. Check disconnected, busy and invalid states. |

Sources — [link encoding](../src/utils/encode.ts), [delivery dialog](../src/components/modals/OpenInAppDialog.tsx), [send handler](../src/AppController.tsx#L1809-L1851).

## Roaster and live monitoring

| ID | Existing behavior to preserve | Acceptance check for Studio |
| --- | --- | --- |
| BLE-01 | Web Bluetooth availability feedback, device selection, connect/disconnect, device name and MTU. Connection attempts an initial profile read. | Simulate unsupported Bluetooth, cancellation and a connected device with no readable profile. Connection alone must not imply a loaded recipe. |
| BLE-02 | Info reads bootloader, type, ID and support details. Status requests machine and error status. Profile refreshes the machine copy. Response details are available for debugging. | Mock each response and a rejected command. Check that a subsequent command can still run. |
| BLE-03 | Use In Editor explicitly copies the loaded recipe. Live tracking uses the roaster profile state independently of editor changes. | Load A from the device while editing B. Check that B remains editable and tracking references A. Copy A into the editor and edit it without changing the tracking reference. |
| LIVE-01 | Live requests an initial status, then polls at 500 ms intervals with a 1500 ms status timeout and a rolling 120-sample history. Commands are queued. Selected operations pause polling and resume it afterward. | Use fake timers and delayed responses. Check no overlapping requests, error reporting, bounded history and recovery. Stop ends polling. Disconnect clears the loaded profile and stops the interval. |
| LIVE-02 | The tracking chart and readouts cover elapsed time, bean temperature, recipe, setpoint, deviations, airflow actual/target, heater and current position. | Supply known samples with and without a loaded recipe. Check values, units and missing data. Live/Stop controls monitoring only. |

Sources — [queue and disconnect](../src/AppController.tsx#L403-L539), [device operations](../src/AppController.tsx#L1677-L1919), [Roaster panel](../src/components/sections/BlePanel.tsx), [browser requirements](../README.md).

## Behaviors to review before treating them as requirements

- **Sent vs verified.** After a resolved write the controller copies the editor profile into the loaded state. It does not explicitly check a positive response or read back the profile in that handler. The overlay can therefore reflect a local assumption. Test negative replies and mismatched readback separately. Keep any change to device behavior in a separate review.
- **Legacy link edge cases.** Copy Link remains available when Open In App is disabled in the dialog. If encoding fails, the controller can fall back to the original token. Check for stale links after edits before promising that a copied link represents the current draft.
- **Metadata and markers.** The encoder maps selected fields. Visible stage markers are not explicitly included in `toProtoProfile`. Avoid assuming lossless preservation of arbitrary fields.
- **Hardware evidence.** Use synthetic fixtures for automated checks. Verify real connection, machine responses, profile readback and live readings separately on IKAWA Home. Neither a simulated response nor a matching readback proves physical temperature tracking.

A simulator, persistent recipe library, roast history and new analytics are outside this baseline. No protocol package change is required to start testing the web app.
