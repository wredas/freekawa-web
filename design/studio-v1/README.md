# FreeKawa Studio · FK–01

A mobile interface experiment for [Tyler Gunderson’s FreeKawa](https://github.com/tylergunderson/freekawa-web), built around the IKAWA Home. The aim is to make three things easy to tell apart on a small screen — the profile on the roaster, the copy you are editing and what the sensors are measuring.

**This is a simulation.** You can try it without a roaster. It cannot connect over Bluetooth, change a real profile or start a roast. Values are illustrative and edits disappear on reload. This is an independent community project.

## Try the demo

1. [Download the design branch as a ZIP](https://github.com/wredas/freekawa-web/archive/refs/heads/design/mobile-studies.zip) and extract it.
2. Open `design/studio-v1/demo/index.html` in a browser. Keep the fonts and image next to the HTML file. No installation or account is required.
3. Choose **Connect roaster → Edit copy**. Drag a point or select it and tap **−** or **+**. Switch between **Temperature** and **Airflow**.
4. Choose **Load copy → Run demo** to replay a roast at 15× speed. **Data** reveals airflow and heater power. **Expand +** opens the larger chart.

For a quick look, choose **Live** to jump to a paused sample at 04:15. **Play** resumes the simulation. The tabs are shortcuts for reviewing the design.

[Demo source](demo/index.html) · [Implementation brief](STARTPROMPT.md) · [Existing Bluetooth app](https://github.com/wredas/freekawa-web/tree/main) · [License](../../LICENSE)

## Feedback from home roasters

What would you want to see at a glance during a roast? Can you tell which profile you are editing? If a control is hard to use, please include your device, browser, screen name and the action you expected. The demo has been exercised in desktop Chrome. Its layout and touch controls still need testing in Bluefy on iPhone.

## Design brief · v1.0

Keep the feel of a compact physical instrument. Use English throughout, including accessibility labels, tooltips, warnings and developer documentation. Keep the interface independent of any coffee brand. Use FreeKawa for the app and IKAWA Home for the machine.

| Inspiration | Keep | Avoid |
| --- | --- | --- |
| Studio · Teenage Engineering and Braun | Matte gray enclosure, mechanical keys, monospaced readings and restrained orange accents | Generic cards, glossy gradients and decorative switches |
| Optics · Leica | Dark inset display, quiet hierarchy and large, steady readings | Two pointers for one reading or a dial with no scale |
| Dot · Nothing | Light plotting area with faint, broken gridlines | Dot patterns that compromise legibility |

### Materials and type

- **Barlow Condensed Bold 700** for the model mark, headings and key states. **DM Mono Regular 400** for numerical readings, units, labels and key legends. **IBM Plex Sans Regular 400** for short instructions. Bundle fonts locally with the [Barlow](demo/barlow-condensed-license.txt), [DM Mono](demo/dm-mono-license.txt) and [IBM Plex Sans](demo/ibm-plex-sans-license.txt) licenses.
- The reference canvas measures 380 × 714 with 20-unit side margins. Use responsive HTML controls in the working app. Aim for at least 44 × 44 CSS pixels per touch target. Allow for long names, text scaling, keyboard focus and safe areas.
- Keep the thin seams and shallow relief. The [AI-generated chamber illustration](demo/chamber.png) is decorative. The glass reflection can respond to movement. Respect reduced motion and avoid implying the image is a camera feed or live device status.
- Use short key legends, 4–6 px corner radii, a recessed surround, a thin highlight and a visible lower edge. The reference key travels about 3 px in 80 ms. Pair symbols with words. Reserve orange for the primary action and graph emphasis. Use graphite for toggles and pale keys for secondary actions. Show selected states without relying on color alone.

| Surface | Reference colors |
| --- | --- |
| Enclosure | #EEEEE9 to #D6D7D1 |
| Text and secondary labels | #20231F and #585E58 |
| Display | #161B19 to #30342F |
| Signal orange and display digits | #FB581E and #FF763E |
| Plot and grid | #FFFFFC and #D8DCD4 |
| Graphite key | #434641 to #2C2F2C |
| Pale key | #FFFFFF to #E7E7DF |
| Orange key | #FF7236 to #FB5818 |

### Applying the design to the working app

Keep the current navigation and feature set. Map the following guidance only to existing controls and states. Never infer device behavior from the demo.

| Reference screen | Priority |
| --- | --- |
| Start | Give the Bluetooth action a visible label such as **Connect roaster**. |
| Profile | Identify the profile loaded on the roaster. Distinguish **Read profile**, **Edit copy** and **Send to roaster**. |
| Curve | Make the selected point, time, value and units obvious. Preserve existing tables, editing tools and point controls. |
| Live | Lead with measured temperature, time and the chart. Show target, difference and time left when available. Keep airflow, power and diagnostics accessible. |
| Cool and Done | Use only real states and values the app already exposes. Do not add a summary feature as part of the redesign. |

Aim for a chart occupying about 40% of the live view where space allows. Use a solid orange line for measured temperature and a dashed dark line for the profile. Label axes and units. Preserve the distinction between the profile, the machine setpoint and measured values. Keep existing sensor names accurate. Avoid a redundant pointer for the same measurement.

Sending a profile and starting a roast are separate actions. **Stop live updates** should describe stopping telemetry polling only. Preserve warnings and explain their scope, including the three-point airflow limit for IKAWA Home export. A software export limit does not establish hardware limits.

### Implementation boundaries and checks

1. Inventory the current features. Preserve Bluetooth, protocol commands, validation, calculations, state transitions, polling, storage, import/export and diagnostics. Leave history, synchronization, undo, new editing tools, automatic monitoring, RoR and extra debug modes for separate work.
2. Verify the loaded profile and editable draft remain distinct. Check that existing controls, warning states, error messages and disabled states still work.
3. Check layouts at 320, 390 and 430 px, landscape and desktop. Test long profile names, validation messages and expanded diagnostics.
4. Run type checking, build and available tests. Report browser checks separately from real hardware testing. Do not send commands to a physical roaster during UI review.
5. Submit the implementation on a new branch based on current main for review. Keep this demo, main and existing deployments unchanged.

### Reference files

The canonical design lives in [design/studio-v1](https://github.com/wredas/freekawa-web/tree/design/mobile-studies/design/studio-v1). Earlier studies are in the parent folder. Run `sha256sum -c SHA256SUMS.txt` here to verify the eight [demo assets](SHA256SUMS.txt). The demo includes its own fonts and image. The source is available under the repository’s MIT license, with separate font licenses as listed above.
