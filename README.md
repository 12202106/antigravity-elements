# antigravity-snow-pwa

English | [简体中文](./README.zh-CN.md)

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-blue.svg)](./LICENSE)

Themes, composer particles, and a Gemini catgirl pet for [Antigravity](https://antigravity.google.com/) on desktop browsers, Safari, and iOS/iPadOS Home Screen PWAs.

Works as a regular userscript (Tampermonkey / Userscripts / Stay) or via Shadowrocket MITM + Cloudflare Workers for iOS PWAs where Safari extensions don't load.

| 10 Ne · Neon (Dark) | 02 He · Helium (Light) |
| :---: | :---: |
| ![Neon Dark Theme](./docs/screenshots/preview-neon.webp) | ![Helium Light Theme](./docs/screenshots/preview-helium.webp) |

## Editions

- **All-in-One (`v4.1.0`)**: `userscript/antigravity-remote-snow.user.js` / `/antigravity-snow.sgmodule`
  - Themes, Agent `/theme` auto-apply, composer particles & frost, context-driven snow ridge, and the 6-state Gemini catgirl pet.
- **Standalone Elements (`v2.1.0`)**: `userscript/gemini-chan-elements.user.js` / `/gemini-elements.sgmodule`
  - Themes, solar day/night switching, Agent `/theme` auto-apply, and an optional compact pet status card—no canvas particle layer.

## Features

### Themes & Full-Site Readability
- **Built-in themes**: `Carbon` (`06 C`, dark), `Neon` (`10 Ne`, dark), `Helium` (`02 He`, light), and `Christmas` (`25 Xm`, dark pine & warm gold).
- **Cross-mode adaptation**: Applies dark themes cleanly over a light host UI (and light Helium over a dark host UI) across chat, sidebars, right-hand file drawer, top bars, modals, settings, and subpages (`Automations`, `Plugins`, `Remote Control`).
- **Solar auto day/night**: Calculates local sunrise and sunset from your timezone to switch between Helium during the day and your chosen dark theme at night (`?solar=1`).
- **Wallpapers**: Animated 2K SVGs for Carbon/Neon/Helium (full character on new chat, orbits only once chatting) and procedural Canvas 2D backdrops (`aurora`, `orbitals`, `starfield`, `rain`, `sakura`, `bubbles`, `christmas`).
- **Bilingual compact menu**: English and Chinese UI (`EN / 中文`), grouped into tabs.

### Agent `/theme`
- Click **Generate theme** or **Tweak theme** in the panel to insert a `$agyTheme` prompt into the composer.
- When an agent replies with a valid `$agyTheme` JSON block, an action bar (`Apply` / `Save` / `Copy JSON`) is attached to the code block. With `autoApply` enabled, the theme applies once streaming ends with an undo toast.
- Strictly schema-validated (colors, opacity, and allowlisted effect names only—no raw CSS, HTML, or JS injection). Up to 16 custom themes are saved in `localStorage` and shared between both editions.

### Particles, Snow & Pet (All-in-One)
- **Mode-linked particles**: Follows the active theme automatically or switches manually between `snow`, `carbon`, `neon`, `helium`, `sakura`, and `christmas`. Non-snow modes drop the white snow ridge and frost.
- **Context-driven snow**: Reads the native context usage indicator (with DOM fallback) to scale snow depth and triggers a clear-out animation on `/compact`.
- **Catgirl pet**: 6-state WebP sprite sheet (`chibi`) plus a `pixel` skin. Reacts to scrolling, agent streaming/completion, chat keywords, and taps/swipes.

### iOS PWA Architecture (Cloudflare Workers + Shadowrocket)
iOS Home Screen PWAs don't run Safari extensions, and Shadowrocket's `NEPacketTunnelProvider` gets killed by iOS Jetsam around ~50 MB RAM if a MITM script holds large bundles.

To stay well under that limit, Shadowrocket only runs a ~1.9 KB loader (`sr-loader.js`) that injects a tiny `<script>` stub reusing the page's existing CSP `nonce`. The browser process itself fetches the minified engine from your Cloudflare Worker with CORS, `ETag` revalidation, retries, and wake-up recovery (`online` / `pageshow` / `visibilitychange`). Static assets and `/_/` RPC streams are skipped (`max-size=262144`).

## Installation

### Browser / Safari (Userscript)

1. Install **Tampermonkey**, **Userscripts**, or **Stay**.
2. Click to install directly:
   - [All-in-One (`v4.1.0`)](https://raw.githubusercontent.com/12202106/antigravity-snow-pwa/main/userscript/antigravity-remote-snow.user.js) (themes + particles + catgirl pet)
   - [Standalone Elements (`v2.1.0`)](https://raw.githubusercontent.com/12202106/antigravity-snow-pwa/main/userscript/gemini-chan-elements.user.js) (themes only)
3. Open `https://antigravity.google.com/`.

### iOS / iPadOS PWA (Cloudflare Workers + Shadowrocket)

1. Deploy your own Worker:
   ```bash
   npm install
   npm run deploy:worker
   ```
2. Open `https://<your-worker>.workers.dev/` in Safari and install the module into Shadowrocket, or add the module URL directly:
   ```text
   https://<your-worker>.workers.dev/antigravity-snow.sgmodule
   https://<your-worker>.workers.dev/gemini-elements.sgmodule
   ```
   You can also open `https://<your-worker>.workers.dev/studio` to preview themes and build parameterized module links.
3. Enable HTTPS Decryption (MITM) with your trusted CA certificate and turn on Scripting in Shadowrocket.
4. Reload the Antigravity PWA.

### Cloudflare Pages (Static)

```bash
npm install
npm run deploy:pages
```

Replace the placeholder `YOUR-WORKER.workers.dev` origin in the generated `public/*.sgmodule` and `public/sr-*loader.js` files with your Pages domain.

## URL Parameters

Append query parameters to `.sgmodule` URLs to set defaults:

```text
https://<your-worker>.workers.dev/antigravity-snow.sgmodule?theme=christmas&solar=1&lang=en
```

| Param | Values | Notes |
| --- | --- | --- |
| `theme` | `carbon` \| `neon` \| `helium` \| `christmas` \| `off` | Default theme |
| `solar` | `1` \| `0` | Sunrise/sunset auto day/night switch |
| `wallpaper` | `auto` \| `home` \| `chat` \| `off` | Auto retreat / always character / orbits only / off |
| `particles` | `auto` \| `snow` \| `carbon` \| `neon` \| `helium` \| `sakura` \| `christmas` | Particle style (All-in-One) |
| `lang` | `auto` \| `en` \| `zh` | Panel language |
| `autoApply` | `1` \| `0` | Auto-apply `$agyTheme` JSON after streaming ends |
| `pet` | `1` \| `0` | Compact pet status card (Standalone Elements only) |
| `cat` | `1` \| `0` | Show catgirl pet (All-in-One) |
| `catStyle` | `chibi` \| `pixel` | Pet skin |
| `catSize` | `sm` \| `md` \| `lg` | Pet size |
| `catRoll` | `1` \| `0` | Scroll/chat rolling physics |
| `catBubbles` | `1` \| `0` | Speech bubbles |
| `depth` | `0.6` – `2.6` | Snow depth multiplier |
| `fps` | `60` \| `14` | Target frame rate |
| `frost` | `1` \| `0` | Composer corner frost |
| `snow` | `1` \| `0` | Snowfall & ridge (disable to keep only theme/pet) |
| `puffs` | `1` \| `0` | Typing/touch snow puffs |
| `cap` | `16000` – `2000000` | Fallback context window cap when native ring is absent |

## `$agyTheme` Schema

```json
{
  "$agyTheme": 1,
  "id": "deep-aurora",
  "label": "Deep Aurora",
  "mode": "dark",
  "particles": "snow",
  "seeds": {
    "background": "#070c18",
    "foreground": "#f1f5f9",
    "primary": "#7dd3fc",
    "sidebar": "#0b1120",
    "card": "#0f172a"
  },
  "palette": {
    "brand": "#7dd3fc",
    "accent": "#a78bfa",
    "secondary": "#38bdf8",
    "spectrum": ["#7dd3fc", "#a78bfa", "#34d399"]
  },
  "wallpaper": {
    "preset": "none",
    "bgEffect": "aurora",
    "chatEffect": "orbitals",
    "opacity": 0.92
  },
  "elementCard": {
    "num": "79",
    "symbol": "Au",
    "name": "AURORA"
  }
}
```

- `wallpaper.bgEffect` / `chatEffect`: `none`, `aurora`, `orbitals`, `starfield`, `rain`, `sakura`, `bubbles`, `christmas`
- `wallpaper.preset`: `none`, `carbon`, `neon`, `helium`, `christmas`
- `particles`: `auto`, `snow`, `carbon`, `neon`, `helium`, `sakura`, `christmas`

## Project Layout

```text
userscript/
  antigravity-remote-snow.user.js   # All-in-One userscript (v4.1.0)
  gemini-chan-elements.user.js      # Standalone Elements userscript (v2.1.0)
src/
  worker.js                         # Cloudflare Worker (routes: /, /studio, /health, /themes/*, *.sgmodule, *.js)
  studio-html.js                    # Interactive theme & JSON sandbox (/studio)
  generated-assets.js               # Generated bundle imported by worker.js
scripts/
  build.mjs                         # Terser minifier & asset generator
  test.mjs                          # Automated verification suite
public/                             # Built static outputs (minified JS, loaders, modules)
```

## Development

```bash
npm install
npm run build
npm test          # Full suite (includes upstream SVG asset checks)
OFFLINE=1 npm test
```

## Credits & License

- **Gemini-chan Elements**: Theme palettes, animated SVG wallpapers, and character artwork originate from [@OrangeOrcaDraws/gemini-chan-theme](https://github.com/OrangeOrcaDraws/gemini-chan-theme) and [@OrangeOrcaDraws/gemini-chan-antigravity-pet](https://github.com/OrangeOrcaDraws/gemini-chan-antigravity-pet) (theme config & SVG animations under MIT; character artwork & wallpapers belong to `@OrangeOrcaDraws` under CC BY-NC-SA 4.0).
- **Code License**: [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE) (`LicenseRef-MITNC-1.0`, from [the-shop/mitnc](https://github.com/the-shop/mitnc)).
