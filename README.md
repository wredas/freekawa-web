# ROASTWORKS · WREDAS

[Open ROASTWORKS](https://wredas.github.io/freekawa-web/roastworks/) · [Roadmap](ROADMAP.md) · [Feature inventory](docs/studio-feature-inventory.md)

ROASTWORKS is an independent fork of [FreeKawa](https://github.com/tylergunderson/freekawa-web) by Tyler Gunderson. The original work is distributed under the [MIT license](LICENSE). ROASTWORKS uses the FreeKawa protocol and Web Bluetooth packages.

## What it does

- Create and edit IKAWA Home profiles manually or with Guided suggestions.
- Explore IKAWA Home recipes and save local variants.
- Transfer profiles and monitor live readings over Web Bluetooth.
- Review roast history and export recipes, measurements and batch details.

## Browser Support

Direct Bluetooth control requires:

- `https` or `localhost`
- a Chromium-based desktop browser with Web Bluetooth support
  - Chrome
  - Edge

iPhone and iPad Safari are not currently supported direct-Bluetooth targets.

## Safety

This app can write profiles directly to a connected roaster. Mid-roast profile updates can take effect immediately at the current roast time. Treat it as experimental control software and validate changes carefully on real hardware.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:5173/freekawa-web/roastworks/`.

## GitHub Pages Deployment

This repo is configured for GitHub Pages deployment from the `main` branch via GitHub Actions.

Expected repository settings:

- Pages source: `GitHub Actions`
- Repository name: `freekawa-web`
- Published site URL: `https://wredas.github.io/freekawa-web/roastworks/`

The previous `/freekawa-web/` entry redirects to the new address. Browser storage keys and exported JSON format identifiers remain unchanged.

Manual verification after deploy:

- open the published site over `https`
- verify the editor loads
- verify the proto assets load correctly under the `/freekawa-web/` base path
- verify direct Bluetooth still works in a supported Chromium browser

## Packages

ROASTWORKS uses the following packages.

- `@freekawa/ikawa-home-protocol`
- `@freekawa/ikawa-home-web-bluetooth`

## License

MIT
