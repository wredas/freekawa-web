# ROASTWORKS · WREDAS

[Open ROASTWORKS](https://wredas.github.io/roastworks/) · [Roadmap](ROADMAP.md) · [Feature inventory](docs/studio-feature-inventory.md)

ROASTWORKS is an independent fork of [FreeKawa](https://github.com/tylergunderson/freekawa-web) by Tyler Gunderson. The original work is distributed under the [MIT license](LICENSE). ROASTWORKS uses the FreeKawa protocol and Web Bluetooth packages.

## What it does

- Create and edit IKAWA Home profiles manually or with Guided suggestions.
- Explore IKAWA Home recipes and save local variants.
- Transfer profiles and monitor live readings over Web Bluetooth.
- Review roast history and export recipes, measurements and batch details.

## Early beta

Open **Beta · Quick guide** at the bottom of the page. Enter actual weights when logging a batch. If desired, choose a model under **Roaster connection → Info** after connecting. This optional label is remembered per Bluetooth device in this browser and included in batch exports. It never changes weight limits, recipes or transfers. Export important batches before clearing browser storage.

## Browser Support

For experimental Bluetooth access, open the HTTPS link on your phone.

- **Android** — Try Chrome.
- **iPhone** — Try Bluefy.

You can also edit recipes without Bluetooth. Local saves stay in the browser you used.

iPhone and iPad Safari are not currently supported direct-Bluetooth targets.

## Safety

Experimental hardware support. Only send while physically idle, with Live stopped. Stay with the roaster through cooling. A write during roasting could immediately change the active profile.

Send asks for confirmation, then reads status. It requires a numeric state, zero clock, heater and fan, and zero measured fan RPM if present. These conservative checks may block a genuinely idle machine. They cannot establish idle on every firmware. If blocked, record the idle readings for review. Never bypass the check. A matching readback reports stored settings only.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:5173/roastworks/`.

## GitHub Pages Deployment

This repo is configured for GitHub Pages deployment from the `main` branch via GitHub Actions.

Expected repository settings:

- Pages source: `GitHub Actions`
- Repository name: `roastworks`
- Published site URL: `https://wredas.github.io/roastworks/`

Browser storage keys and exported JSON format identifiers remain unchanged.

Manual verification after deploy:

- open the published site over `https`
- verify the editor loads
- verify the proto assets load correctly under the `/roastworks/` base path
- check Bluetooth on Android with Chrome and on iPhone with Bluefy using the hardware checklist

## Packages

ROASTWORKS uses the following packages.

- `@freekawa/ikawa-home-protocol`
- `@freekawa/ikawa-home-web-bluetooth`

## License

MIT
