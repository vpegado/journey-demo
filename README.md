# Journey demo: account signup and login, Rad 98 style

[![Test](https://github.com/vpegado/journey-demo/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/vpegado/journey-demo/actions/workflows/test.yml?query=branch%3Amain)

An account signup journey with contact details, and a login journey with a code sent by email, running on the [Journey Atlas](https://github.com/vpegado/journey-atlas) **Node engine** and **web renderer**, installed from the packages on the [v0.26.0 release](https://github.com/vpegado/journey-atlas/releases/tag/v0.26.0). The front end uses **Rad 98**, a 90s retro design system made for this demo: bevelled windows on a teal desktop, setup-wizard steps with a block progress meter, message boxes with pixel-art icons, and a taskbar with a clock.

![Clicking through the signup: account details, an empty-field check, contact details, the review, and the welcome window](docs/signup.gif)

### Signup

[J-100](journeys/J-100.json) as the engine runs it: each box is a state, each arrow an event. Rounded boxes are final states, with their outcome.

```mermaid
flowchart TD
    start((Start)) --> account
    account["account-details<br/>Step 1: name, email"]
    contact["contact-details<br/>Step 2: phone, address"]
    review["review<br/>Step 3: check and create"]
    failed["create-failed<br/>Error with Retry"]
    welcome(["welcome<br/>outcome: success"])
    cancelled(["cancelled<br/>outcome: abandoned"])
    abandoned(["abandoned<br/>outcome: abandoned"])
    anystep{{"any step"}}

    account -- "next, if accountIsValid" --> contact
    account -- cancel --> cancelled
    contact -- "next, if contactIsValid" --> review
    contact -- back --> account
    contact -- cancel --> cancelled
    review -- "create: accounts.create" --> welcome
    review -- "create: accounts.create fails" --> failed
    review -- "back, edit-contact" --> contact
    review -- edit-account --> account
    failed -- retry --> review
    anystep -. "7 days without an event" .-> abandoned

    classDef final fill:#c0c0c0,stroke:#000
    classDef good fill:#00a800,color:#fff,stroke:#000
    class welcome good
    class cancelled,abandoned final
```

Back and Cancel have `"checkRequired": false`, so they work with the step's required fields left empty. Notes on the guards and the stand-in accounts service are in [`J-100.md`](journeys/J-100.md).

### Login

[J-101](journeys/J-101.json) logs a member in with a six-digit code instead of a password. Cancel, from step 1 or 2, and 30 minutes without an event end it too.

```mermaid
flowchart TD
    start((Start)) --> email
    email["email<br/>Step 1: email address"]
    code["code, wrong-code<br/>Step 2: six-digit code"]
    checked{"code-checked"}
    renew["new-code-needed<br/>Expired, or 5 wrong codes"]
    failed["send-failed<br/>Error with Retry"]
    loggedin(["logged-in<br/>outcome: success"])

    email -- "next: login.send-code" --> code
    email -- "next: login.send-code fails" --> failed
    failed -- retry --> email
    code -- "check: login.check-code" --> checked
    code -- "resend: login.send-code" --> code
    code -- back --> email
    checked -- right --> loggedin
    checked -- "wrong, attempts left" --> code
    checked -- otherwise --> renew
    renew -- "resend: login.send-code" --> code

    classDef good fill:#00a800,color:#fff,stroke:#000
    class loggedin good
```

The demo sends no email: **the code is printed in the terminal** where `npm start` runs. The rules for codes, and what a real login would add, are in [`J-101.md`](journeys/J-101.md).

## Running it

Needs Node 24 and [mise](https://mise.jdx.dev/), which installs Postgres 18 for the demo's own database.

```sh
npm install
npm run db      # Postgres on localhost:5433, data in .postgres/ (npm run db:stop stops it)
npm start       # builds the design system, then serves http://localhost:4100
```

Open http://localhost:4100 and click Start by a journey. English and Swedish follow the browser's language.

To try the error paths, sign up or log in with an email at `fail.example`: the stand-in services refuse it, and the journey shows an error with Retry.

The [journey inspector](https://github.com/vpegado/journey-atlas/blob/main/web-renderer/README.md#journey-inspector) is at http://localhost:4100/inspector/: each journey's flow chart, and every step drawn in Rad 98 on one of the journey's example contexts ([J-100](journeys/J-100.md#examples), [J-101](journeys/J-101.md#examples)), in either language, without starting one. It shows how the journey works inside, such as its guards and side effects; `INSPECTOR=false` turns it off.

| Command | Does |
| --- | --- |
| `npm run validate` | Checks the journeys against the schemas, copy and handlers, without a database |
| `npm run typecheck` | `tsc`, strict |
| `npm test` | The design system's mapping against its schemas, the examples, the login codes, both journeys end to end through the renderer and the engine, and the inspector (needs `npm run db`) |
| `npm run record` | Records the signup click-through in [`docs/signup.gif`](docs/signup.gif) again (needs `npm run db`, ffmpeg, and Chromium on the `PATH` or in `CHROMIUM`) |

`PORT` (4100), `HOST` (`localhost`), `ENGINE_PORT` (4110), `DATABASE_URL` and `INSPECTOR` (`true`) change the defaults.

### From other devices

By default only this machine can open the demo. To open it from a phone or another computer on your network:

```sh
HOST=0.0.0.0 npm start
```

`npm start` then prints the address to use, such as `http://192.168.1.54:4100`. The device needs to be on the same network, and a firewall on this machine must let it in on that port: pick an open one with `PORT`, or open it, such as `sudo ufw allow from 192.168.1.0/24 to any port 4100 proto tcp`. Only the web front end listens on the network; the engine's API stays on this machine. Anyone on the network can then sign up and, unless `INSPECTOR=false`, open the inspector.

## How it fits together

```
browser ──HTML/htmx──▶ web renderer :4100 ──JSON──▶ engine :4110 ──▶ Postgres :5433
                       Rad 98 mapping              J-100, J-101, guards, services
```

Both run in one process, started by [`src/main.ts`](src/main.ts). The engine knows nothing of Rad 98 beyond its component schemas; the renderer knows nothing of the journey.

| Path | What it is |
| --- | --- |
| [`journeys/J-100.json`](journeys/J-100.json) | The signup journey: account details, contact details, review, then welcome. Notes in [`J-100.md`](journeys/J-100.md) |
| [`journeys/J-101.json`](journeys/J-101.json) | The login journey: email, code, then logged in. Notes in [`J-101.md`](journeys/J-101.md) |
| [`copy/catalog.json`](copy/catalog.json) | Their copy, in English and Swedish |
| [`src/handlers.ts`](src/handlers.ts) | The guards and stand-in services the journeys name |
| [`src/login-codes.ts`](src/login-codes.ts) | The stand-in login service: sends, checks and limits the codes |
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
