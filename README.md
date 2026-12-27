# antigravity-elements

English | [简体中文](./README.zh-CN.md)

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-blue.svg)](./LICENSE)

Custom themes, animated wallpapers, particles, and a Gemini catgirl pet for [Antigravity Web](https://antigravity.google.com/). Works on desktop browsers, Android, iPhone/iPad Safari, and iOS Home Screen PWAs.

| 10 Ne · Neon (Dark) | 02 He · Helium (Light) |
| :---: | :---: |
| ![Neon Dark Theme](./docs/screenshots/preview-neon.webp) | ![Helium Light Theme](./docs/screenshots/preview-helium.webp) |

---

## Quick Start (Browser Userscript — 1 Minute)

No server, no proxy, and no coding required. Just install a userscript manager and click a script link.

### 1. Install a userscript extension

- **Desktop (Chrome / Edge / Brave / Arc / Firefox)**: install [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/).
  - *Chrome/Edge note*: on newer Chrome versions, open `chrome://extensions` and turn on **Developer mode** (or **Allow User Scripts** inside Tampermonkey's extension details) once so userscripts can run.
- **Android**: install [Firefox for Android](https://play.google.com/store/apps/details?id=org.mozilla.firefox) (then add **Tampermonkey** or **Violentmonkey** from *Menu → Extensions*) or **Microsoft Edge for Android** (add **Tampermonkey** from *Extensions*). You can also use **Add to Home screen** in Firefox/Edge—extensions keep working there on Android.
- **iPhone / iPad / Mac (Safari)**: install [Userscripts](https://apps.apple.com/app/userscripts/id1463298887) (free) or [Stay](https://apps.apple.com/app/stay-for-safari/id1591620171) from the App Store, then enable the extension for `antigravity.google.com` in Safari Settings.

### 2. Pick a script and click to install

Choose one (don't run both at the same time):

- **Full Edition (`v4.1.0`) — Recommended**
  Themes, solar day/night switch, Agent `/theme`, composer particles & snow, and the Gemini catgirl pet.
  👉 **[Click here to install `antigravity-remote-snow.user.js`](https://raw.githubusercontent.com/12202106/antigravity-elements/main/userscript/antigravity-remote-snow.user.js)**

- **Themes Only (`v2.1.0`) — Lightweight**
  Themes, solar day/night switch, Agent `/theme`, and an optional small status card. No particle canvas.
  👉 **[Click here to install `gemini-chan-elements.user.js`](https://raw.githubusercontent.com/12202106/antigravity-elements/main/userscript/gemini-chan-elements.user.js)**

*(In Tampermonkey/Violentmonkey, clicking the link opens an **Install** prompt right away. In Safari's Userscripts app, save the `.user.js` file into your Userscripts folder.)*

### 3. Open Antigravity

Open or refresh [antigravity.google.com](https://antigravity.google.com/).

- **Switch themes & settings**: click the small theme button at the top-right corner of the message box (Full Edition) or the element badge at the bottom-right corner (Themes Only).
- **Change language**: switch between English and Chinese (`EN / 中文`) inside the menu header.

---

## What's Included

- **4 Built-in Themes**: `Carbon` (`06 C`, dark), `Neon` (`10 Ne`, dark), `Helium` (`02 He`, light), and `Christmas` (`25 Xm`, dark pine & warm gold).
- **Works Over Any Host Mode**: Dark themes adapt cleanly even if Antigravity is set to light mode (and light `Helium` works over dark mode), covering chat, sidebars, file drawer, top bars, Settings, and subpages (`Automations`, `Plugins`, `Remote Control`).
- **Auto Day/Night (Solar)**: Calculates local sunrise and sunset from your timezone—uses light `Helium` during the day and switches to your preferred dark theme after sunset.
- **Animated Wallpapers**: 2K animated SVGs for Carbon / Neon / Helium (full illustration on new chat, minimal orbits while chatting) plus 7 Canvas 2D backdrops (`aurora`, `orbitals`, `starfield`, `rain`, `sakura`, `bubbles`, `christmas`).
- **Agent `/theme`**: Click **Generate theme** or **Tweak theme** in the menu to let Antigravity design a custom theme in chat. When it outputs a `$agyTheme` JSON block, it applies automatically (with an undo button) and can be saved locally (up to 16 custom themes).
- **Particles & Catgirl Pet (Full Edition)**: Theme-matched composer particles (`snow`, `carbon`, `neon`, `helium`, `sakura`, `christmas`), context-usage snow depth with `/compact` burst, and a 6-state interactive Gemini catgirl (`chibi` or `pixel` skin) that reacts to scrolling, streaming, chat keywords, and taps/swipes.

---

## Advanced: iOS / iPadOS Home Screen PWA (Shadowrocket MITM + Cloudflare Workers)

Safari extensions work inside the Safari browser, but iOS disables them when you launch a site as a standalone **Add to Home Screen** PWA. If you want themes inside the iOS Home Screen PWA, you can inject the script with Shadowrocket MITM backed by your own Cloudflare Worker.

### Why a Worker + tiny loader?
Shadowrocket's `NEPacketTunnelProvider` gets terminated by iOS Jetsam around ~50 MB RAM if a MITM script holds large JS bundles. Instead, Shadowrocket only runs a ~1.9 KB loader (`sr-loader.js`) that injects a minimal `<script>` stub reusing the page's existing CSP `nonce`. WebKit itself then fetches the minified engine from your Cloudflare Worker with CORS, `ETag` revalidation, retries, and wake-up recovery (`online` / `pageshow` / `visibilitychange`). Static assets and `/_/` RPC streams are skipped (`max-size=262144`).

### Setup

1. Deploy your own Cloudflare Worker:
   ```bash
   npm install
   npm run deploy:worker
   ```
2. Open `https://<your-worker>.workers.dev/` in Safari to install the Shadowrocket module, or add the URL in Shadowrocket → Config → Module:
   ```text
   https://<your-worker>.workers.dev/antigravity-snow.sgmodule
   https://<your-worker>.workers.dev/gemini-elements.sgmodule
   ```
   You can also open `https://<your-worker>.workers.dev/studio` to preview themes and build parameterized module links.
3. In Shadowrocket, enable **HTTPS Decryption (MITM)** (with your trusted root CA) and turn on **Scripting**.
4. Force-reload the Antigravity Home Screen PWA.

*Static alternative (Cloudflare Pages)*: run `npm run deploy:pages` and replace `YOUR-WORKER.workers.dev` in `public/*.sgmodule` and `public/sr-*loader.js` with your Pages domain.

### Edge URL Parameters (for `.sgmodule` links)

Append query params to set defaults when installing a Shadowrocket module:

```text
https://<your-worker>.workers.dev/antigravity-snow.sgmodule?theme=neon&solar=1&lang=en
```

<details>
<summary>Show all URL parameters</summary>

| Param | Values | Notes |
| --- | --- | --- |
| `theme` | `carbon` \| `neon` \| `helium` \| `christmas` \| `off` | Default theme |
| `solar` | `1` \| `0` | Sunrise/sunset auto day/night switch |
| `wallpaper` | `auto` \| `home` \| `chat` \| `off` | Auto retreat / always character / orbits only / off |
| `particles` | `auto` \| `snow` \| `carbon` \| `neon` \| `helium` \| `sakura` \| `christmas` | Particle style (Full Edition) |
| `lang` | `auto` \| `en` \| `zh` | Menu language |
| `autoApply` | `1` \| `0` | Auto-apply `$agyTheme` JSON after streaming ends |
| `pet` | `1` \| `0` | Small pet status card (Themes Only edition) |
| `cat` | `1` \| `0` | Show catgirl pet (Full Edition) |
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

</details>

### `$agyTheme` JSON Schema

The `/theme` parser uses a strict schema allowlist (hex/rgba colors, numeric opacity, and named effects only—no raw CSS, HTML, or JS injection).

<details>
<summary>Show example <code>$agyTheme</code> JSON</summary>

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

</details>

---

## Development

```text
userscript/
  antigravity-remote-snow.user.js   # Full Edition userscript (v4.1.0)
  gemini-chan-elements.user.js      # Themes Only userscript (v2.1.0)
src/
  worker.js                         # Cloudflare Worker (/, /studio, /health, /themes/*, *.sgmodule, *.js)
  studio-html.js                    # Theme preview & JSON sandbox (/studio)
  generated-assets.js               # Built bundle imported by worker.js
scripts/
  build.mjs                         # Terser minifier & asset generator
  test.mjs                          # Automated test suite
public/                             # Built static outputs
```

```bash
npm install
npm run build
npm test          # Full suite (includes upstream SVG asset checks)
OFFLINE=1 npm test
```

## Credits & License

- **Gemini-chan Elements**: Theme palettes, animated SVG wallpapers, and character artwork originate from [@OrangeOrcaDraws/gemini-chan-theme](https://github.com/OrangeOrcaDraws/gemini-chan-theme) and [@OrangeOrcaDraws/gemini-chan-antigravity-pet](https://github.com/OrangeOrcaDraws/gemini-chan-antigravity-pet) (theme config & SVG animations under MIT; character artwork & wallpapers belong to `@OrangeOrcaDraws` under CC BY-NC-SA 4.0).
- **Code License**: [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE) (`LicenseRef-MITNC-1.0`, from [the-shop/mitnc](https://github.com/the-shop/mitnc)).
