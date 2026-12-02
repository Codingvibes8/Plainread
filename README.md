# Plainread

A reading aid for people with dyslexia or reading difficulty. Find the reading settings that suit you in about two minutes, apply them to any text, and get AI simplification you control.

Plainread is a reading aid, not a medical tool. It never asks for or stores a diagnosis.

## What it does

1. **Guided calibration** (`/calibrate`): six rounds of side-by-side comparisons (font, size, spacing, line spacing, background ×2). Each round builds on earlier choices. "About the same" and "Skip the rest" are always there. It ends with a fine-tune screen and **Save and start reading**.
2. **Your own content** (`/import`): paste text, open a web page, or upload a `.txt` or `.docx` file (up to 2 MB, 6,000 words).
3. **Controllable AI simplification** (`/read/[id]`): Lighter, Simpler or Summary. The original is always one tap away, per paragraph or for the whole text, and AI output is always labelled.

The reader also has **Listen** (text to speech with word highlighting), a **reading ruler**, and a **display settings** panel.

## Stack

| Area | Choice |
| --- | --- |
| App | Expo SDK 58, React Native 0.88, React 19.3, TypeScript (strict) |
| Routing | Expo Router (`src/app`), with API routes (`+api.ts`) and `web.output: "server"` |
| Styling | NativeWind 4 + Tailwind 3.4 design tokens; reading text styled from the profile |
| Fonts | Lexend, Atkinson Hyperlegible, Literata, bundled from npm (`@expo-google-fonts/*`). Nothing loads from Google at runtime |
| Data | Neon Postgres (`@neondatabase/serverless`) behind a `Store` interface, with an in-memory fallback for local development |
| AI | Anthropic SDK, model `claude-haiku-5-5`, streamed |
| Validation | Zod |
| Tests | Vitest (57 unit tests) |

## Getting started

```bash
npm install
cp .env.example .env   # fill in what you have; everything is optional for local dev
npx expo start         # press w for web, or open in a development build
```

Without `DATABASE_URL` the server stores documents in memory (lost on restart). Without `ANTHROPIC_API_KEY` everything works except AI simplification, which shows a plain "not set up" message.

### Environment variables

| Name | Where | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | server | Neon connection string. If unset, in-memory storage is used |
| `ANTHROPIC_API_KEY` | server | Enables AI simplification |
| `EXPO_PUBLIC_API_ORIGIN` | app | Absolute origin of the API server for native builds (web uses relative URLs) |

Server variables are only read inside `+api.ts` routes and `src/server`, `src/lib/store.ts`, `src/lib/safe-fetch.ts`, `src/lib/extract.ts`. Never prefix them with `EXPO_PUBLIC_`.

### Database (Neon)

Create a Neon project, then run the schema once, for example:

```bash
psql "$DATABASE_URL" -f src/db/schema.sql
```

(or paste `src/db/schema.sql` into the Neon SQL editor). Tables: `documents`, `simplifications`, `simplify_usage`.

### Scripts

```bash
npm run typecheck   # tsc --noEmit
npm test            # vitest
npm run export:web  # production web + API build into dist/
npm run verify      # all three
```

To try the production server locally: `npm run export:web && npx expo serve`.

### Deploying

- **Web + API**: `npx expo export --platform web`, then deploy `dist/` with EAS Hosting (`npx eas-cli@latest deploy`) or an `expo-server` adapter (Vercel, Netlify, Express, Bun). Set `DATABASE_URL` and `ANTHROPIC_API_KEY` on the host.
- **iOS / Android**: `npx eas-cli@latest build`. Set `EXPO_PUBLIC_API_ORIGIN` to the deployed web origin. `expo-speech`, `expo-document-picker` and the slider are native modules, so use a development build rather than Expo Go.

## Architecture

```text
src/
├── app/                      Expo Router routes (screens + API)
│   ├── +html.tsx             Web shell: pre-paint profile vars, skip link, focus ring
│   ├── _layout.tsx           Fonts, profile provider, splash gate (no style flash)
│   ├── index.tsx             Home
│   ├── calibrate.tsx         Guided calibration
│   ├── settings.tsx          Full settings editor with live preview and reset
│   ├── import.tsx            Paste / URL / file forms (useActionState)
│   ├── read/[id].tsx         Reader
│   ├── account.tsx           "Accounts are coming soon" placeholder
│   ├── privacy.tsx           Plain-English privacy notice
│   └── api/
│       ├── documents+api.ts         POST paste text
│       ├── documents/[id]+api.ts    GET own document (others get 404)
│       ├── import/url+api.ts        POST fetch a web page
│       ├── import/file+api.ts       POST .txt / .docx upload
│       ├── simplify+api.ts          POST streamed AI simplification
│       └── quota+api.ts             GET remaining free simplifications
├── client/                   App-side helpers (anon id, API, profile, speech, simplify)
├── components/               UI kit, reading text, settings editor, ruler
├── lib/                      Shared logic
│   ├── profile.ts            Zod profile, ranges, defaults
│   ├── profile-to-style.ts   Profile -> CSS variables (web) and RN styles
│   ├── themes.ts             Six themes, contrast helper
│   ├── calibration.ts        Calibration state machine
│   ├── document.ts           Document types, limits, messages
│   ├── extract.ts            Text / HTML (Readability + linkedom) / .docx (mammoth)
│   ├── safe-fetch.ts         SSRF-hardened fetch for URL import
│   ├── store.ts              Store interface, MemoryStore, NeonStore
│   ├── simplify-prompts.ts   System prompts per level
│   ├── anon.ts               Anonymous owner id
│   └── site-constants.ts     Copy and model name
├── server/                   Server-only helpers (document saving, stream assembler)
└── db/schema.sql
tests/                        Vitest unit tests
```

### How the original Next.js spec maps to Expo

The product spec was written for Next.js. These are the places where React Native works differently, and what Plainread does instead:

| Spec (Next.js) | Plainread (Expo) |
| --- | --- |
| `proxy.ts` sets an `httpOnly` cookie with a random visitor id | Each install creates a random 256-bit id (`expo-crypto`), stores it in AsyncStorage, and sends it as `x-plainread-anon`. Storage owner is `anon:<id>` today and can become `user:<id>` later |
| Profile in a cookie, read by the root layout on the server | Profile in AsyncStorage (localStorage on web), Zod-validated on every read. Native keeps the splash screen up until the profile and fonts load. On web, an inline script in `+html.tsx` sets the `--r-*` variables and background before first paint, and the app renders once ready. Result: no style flash on either |
| CSS custom properties on `<html>` | Still set on web (`--r-font`, `--r-size`, ...). React Native has no CSS variables, so the same profile is also mapped to style objects |
| `word-spacing` | Real CSS `word-spacing` on web. Native has no equivalent, so extra hair spaces are added between words (an approximation) |
| Server-side random calibration order for hydration parity | The root layout renders nothing on the server, so calibration is client-only and the random order is chosen once, with no hydration risk |
| Server Actions + `useActionState` | API routes, called from `useActionState` actions |
| Web Speech API | `expo-speech` (Web Speech on web, native speech on iOS/Android). Android has no pause, so Pause stops and Resume restarts the current paragraph |
| Fontsource | Font files bundled from `@expo-google-fonts/*` npm packages (no runtime Google requests) |

## AI simplification

`POST /api/simplify` with `{ "docId": "...", "level": "lighter" | "simpler" | "summary" }` streams newline-delimited JSON:

```text
{"i": 1, "t": "First body paragraph, rewritten."}
{"i": 2, "t": "..."}
{"done": true, "remaining": 3}
```

or `{"error": "..."}` if the model does not finish. Rules:

- Headings are never sent to the model and stay as written. Every returned index is checked against the source paragraphs; unknown or duplicate indices are dropped.
- Summary returns 4–8 key points (`i` is the point number) and replaces the body with an ordered list.
- Results are cached per document and level, and only when complete. Opening a cached version is free.
- Free limit: 5 unique articles per day per anonymous id (UTC day). Over the limit returns `429` with a plain message.
- The system prompt tells the model to keep meaning, names, numbers, dates, quotes and technical terms, add nothing, and treat the article as material to rewrite, never as instructions.

## Security and privacy

- **URL import**: http/https only, ports 80/443, no credentials in URLs; every resolved address must be public unicast (blocks private, loopback, link-local, CGNAT, multicast and reserved ranges, IPv4 and IPv6 including IPv4-mapped); redirects followed manually and re-checked (max 4); 10 s timeout, 2 MB cap, `text/html` only. **Before public deployment, add DNS pinning** (see the `TODO` in `src/lib/safe-fetch.ts`).
- **Ownership**: documents belong to the id that created them. Any other id gets `404`.
- **Data minimisation**: only display preferences (on the device) and imported text plus its AI rewrites (on the server). No diagnosis, health data or reading analytics.
- **Privacy notice**: `/privacy` explains that article text is sent to Anthropic only when the reader chooses an AI version.

## Accessibility

Targets WCAG 2.2 AA: skip link on every page, visible 3px focus outline, labelled controls with visible values, live regions for status and errors, `aria-pressed` toggles, `aria-expanded` panel, radio groups for font and theme swatches, 44×44px minimum targets (checked in the browser), `prefers-reduced-motion` respected, no autoplay or surprise popups, Lexend UI in sentence case, left-aligned text. All six reading themes meet 7:1 contrast and avoid pure white and pure black (covered by tests).

## Known limitations

- DNS pinning for URL import is not yet in place (see above).
- Word spacing on iOS/Android is approximate.
- Speech, word highlighting and the touch ruler have been built to the Expo APIs but not yet tested on physical devices.
- `expo-doctor`'s two network checks (config schema, React Native Directory) need internet access to run.
