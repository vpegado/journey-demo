# Journey demo: account signup, Rad 98 style

[![Test](https://github.com/vpegado/journey-demo/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/vpegado/journey-demo/actions/workflows/test.yml?query=branch%3Amain)

An account signup journey with contact details, running on the [Journey Atlas](https://github.com/vpegado/journey-atlas) **Node engine** and **web renderer**, installed from the packages on the [v0.3.0 release](https://github.com/vpegado/journey-atlas/releases/tag/v0.3.0). The front end uses **Rad 98**, a 90s retro design system made for this demo: bevelled windows on a teal desktop, setup-wizard steps with a block progress meter, message boxes with pixel-art icons, and a taskbar with a clock.

![Clicking through the signup: account details, an empty-field check, contact details, the review, and the welcome window](docs/signup.gif)

## Running it

Needs Node 24 and [mise](https://mise.jdx.dev/), which installs Postgres 18 for the demo's own database.

```sh
npm install
npm run db      # Postgres on localhost:5433, data in .postgres/ (npm run db:stop stops it)
npm start       # builds the design system, then serves http://localhost:4100
```

Open http://localhost:4100 and click Start. English and Swedish follow the browser's language.

To try the error path, sign up with an email at `fail.example`: the stand-in accounts service refuses it, and the journey shows an error with Retry.

| Command | Does |
| --- | --- |
| `npm run validate` | Checks the journey against the schemas, copy and handlers, without a database |
| `npm run typecheck` | `tsc`, strict |
| `npm test` | The design system's mapping against its schemas, and the journey end to end through the renderer and the engine (needs `npm run db`) |
| `npm run record` | Records the click-through in [`docs/signup.gif`](docs/signup.gif) again (needs `npm run db`, ffmpeg, and Chromium on the `PATH` or in `CHROMIUM`) |

`PORT` (4100), `ENGINE_PORT` (4110) and `DATABASE_URL` change the defaults.

## How it fits together

```
browser ──HTML/htmx──▶ web renderer :4100 ──JSON──▶ engine :4110 ──▶ Postgres :5433
                       Rad 98 mapping              J-100, guards, accounts.create
```

Both run in one process, started by [`src/main.ts`](src/main.ts). The engine knows nothing of Rad 98 beyond its component schemas; the renderer knows nothing of the journey.

| Path | What it is |
| --- | --- |
| [`journeys/J-100.json`](journeys/J-100.json) | The journey: account details, contact details, review, then welcome. Notes in [`J-100.md`](journeys/J-100.md) |
| [`copy/catalog.json`](copy/catalog.json) | Its copy, in English and Swedish |
| [`src/handlers.ts`](src/handlers.ts) | The guards and the stand-in accounts service the journey names |
| [`design-system/schemas/`](design-system/schemas/) | Rad 98's component schemas, which the engine validates views against |
| [`design-system/src/mapping.ts`](design-system/src/mapping.ts) | How each component becomes a `rad-*` element, for the renderer |
| [`design-system/src/`](design-system/src/) | The `rad-*` web components, in Lit, bundled into `design-system/dist/rad.js` by `npm run build` |
| [`design-system/public/rad.css`](design-system/public/rad.css) | The tokens (`--rad-*`), the desktop, and the renderer's page (`--atlas-*`) styled from them |

## Upgrading Journey Atlas

The two packages are installed from release assets, so a new version is a change of URL in `package.json`:

```json
"@journey-atlas/engine": "https://github.com/vpegado/journey-atlas/releases/download/vX.Y.Z/journey-atlas-engine-node-X.Y.Z.tgz",
"@journey-atlas/web-renderer": "https://github.com/vpegado/journey-atlas/releases/download/vX.Y.Z/journey-atlas-web-renderer-X.Y.Z.tgz"
```
