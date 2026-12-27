# antigravity-elements

[English](./README.md) | 简体中文

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-blue.svg)](./LICENSE)

为 [Antigravity 网页版](https://antigravity.google.com/) 提供元素主题、动态壁纸、输入框粒子与 Gemini 猫娘桌宠。支持桌面浏览器、Android、iPhone/iPad Safari 以及 iOS 主屏幕 PWA。

| 10 Ne · Neon（暗色） | 02 He · Helium（浅色） |
| :---: | :---: |
| ![Neon 暗色主题](./docs/screenshots/preview-neon.webp) | ![Helium 浅色主题](./docs/screenshots/preview-helium.webp) |

---

## 快速上手（油猴脚本 · 1 分钟搞定）

不需要服务器，不需要折腾代理，装一个脚本管理器点一下链接就能用。

### 1. 安装脚本管理器

- **桌面端（Chrome / Edge / Brave / Arc / Firefox）**：安装 [Tampermonkey](https://www.tampermonkey.net/) 或 [Violentmonkey](https://violentmonkey.github.io/)。
  - *Chrome / Edge 提示*：新版浏览器需要先打开 `chrome://extensions`，打开右上角「开发者模式」（或在 Tampermonkey 扩展详情页开启「允许运行用户脚本」）。
- **Android 手机 / 平板**：安装 [Firefox for Android](https://play.google.com/store/apps/details?id=org.mozilla.firefox)（在「菜单 → 扩展」中直接安装 **Tampermonkey** 或 **Violentmonkey**），或用 **Microsoft Edge 安卓版** 安装 **Tampermonkey**。用 Firefox / Edge「添加到主屏幕」后扩展同样生效。
- **iPhone / iPad / Mac（Safari）**：在 App Store 安装免费的 [Userscripts](https://apps.apple.com/app/userscripts/id1463298887) 或 [Stay](https://apps.apple.com/app/stay-for-safari/id1591620171)，然后在 Safari 扩展设置里对 `antigravity.google.com` 勾选允许。

### 2. 二选一，点击直接安装

两个版本选一个安装即可（不要同时开两个）：

- **完整版（`v4.1.0`）— 推荐**
  全部主题、日出日落自动昼夜、Agent `/theme`、输入框粒子/积雪、Gemini 猫娘桌宠。
  👉 **[点此安装 `antigravity-remote-snow.user.js`](https://raw.githubusercontent.com/12202106/antigravity-elements/main/userscript/antigravity-remote-snow.user.js)**

- **纯主题轻量版（`v2.1.0`）**
  全部主题、日出日落自动昼夜、Agent `/theme` 和可选小状态卡，不加载粒子画布。
  👉 **[点此安装 `gemini-chan-elements.user.js`](https://raw.githubusercontent.com/12202106/antigravity-elements/main/userscript/gemini-chan-elements.user.js)**

*（装了 Tampermonkey / Violentmonkey 直接点链接就会弹出「安装」按钮；用 Safari 的 Userscripts 时把 `.user.js` 保存到你设置的脚本目录即可。）*

### 3. 打开 Antigravity

打开或刷新 [antigravity.google.com](https://antigravity.google.com/) 即可生效：

- **切主题 / 调设置**：完整版点输入框右上角的小按钮，轻量版点右下角元素徽标。
- **切语言**：菜单顶部可以直接在 `中文 / EN` 之间切换。

---

## 功能一览

- **4 套内置主题**：`Carbon`（`06 C` 暗色）、`Neon`（`10 Ne` 暗色）、`Helium`（`02 He` 浅色）和 `Christmas`（`25 Xm` 松林暖金暗色）。
- **跨深浅色全站适配**：原站开白底黑字也能直接套暗色主题（黑底白字也能套浅色 `Helium`），覆盖聊天区、左右边栏、顶栏、设置页以及 `Automations` / `Plugins` / `Remote Control` 子页。
- **日出日落自动昼夜**：按本地时区自动计算当日日出日落时间，白天用浅色 `Helium`，日落后自动切回你选的暗色主题。
- **动态壁纸**：Carbon / Neon / Helium 带 2K 动态 SVG（新对话显示立绘，进对话自动退让为纯轨道），另内置 7 种 Canvas 2D 背景（`aurora`、`orbitals`、`starfield`、`rain`、`sakura`、`bubbles`、`christmas`）。
- **Agent `/theme` 编主题**：在面板点「让 Agent 生成主题」或「微调当前主题」，Agent 回复 `$agyTheme` JSON 后自动生效（带撤销提示），支持本地保存最多 16 套自定义主题。
- **粒子与猫娘桌宠（完整版）**：输入框粒子随主题切换（`snow`、`carbon`、`neon`、`helium`、`sakura`、`christmas`），积雪高度随上下文长度变化（`/compact` 时爆散清雪），猫娘支持 6 态立绘和像素皮肤，会响应滑屏、流式输出、对话关键词和点击滑动手势。

---

## 进阶用法：iOS / iPadOS 主屏幕 PWA（Shadowrocket MITM + Cloudflare Workers）

Safari 浏览器里可以直接用上面的油猴脚本，但苹果限制了**添加到主屏幕的独立 PWA** 无法加载 Safari 扩展。如果你想在主屏幕 PWA 里也用上主题，可以通过 Shadowrocket MITM + 自建 Cloudflare Worker 注入。

### 为什么需要 Worker + 极简引导脚本？
Shadowrocket 的 `NEPacketTunnelProvider` 内存上限大约 50 MB，把大体积 JS 直接塞进 MITM 很容易触发 iOS Jetsam 杀后台。这里让 Shadowrocket 只运行约 1.9 KB 的引导脚本（`sr-loader.js`），复用页面原有 CSP `nonce` 注入极短代码，真正的压缩引擎由 WebKit 独立进程向 Worker 拉取（带 CORS、`ETag` 校验、超时重试以及切回前台/断网恢复），同时跳过静态资源与 `/_/` RPC 流（`max-size=262144`）。

### 部署步骤

1. 部署到自己的 Cloudflare Workers：
   ```bash
   npm install
   npm run deploy:worker
   ```
2. 在 Safari 打开 `https://<your-worker>.workers.dev/` 安装模块，或在 Shadowrocket → 配置 → 模块 中添加：
   ```text
   https://<your-worker>.workers.dev/antigravity-snow.sgmodule
   https://<your-worker>.workers.dev/gemini-elements.sgmodule
   ```
   也可以打开 `https://<your-worker>.workers.dev/studio` 预览主题并生成带参数的模块链接。
3. 在 Shadowrocket 中开启 **HTTPS 解密（MITM，需信任自签证书）** 和 **脚本开关**。
4. 重启并刷新主屏幕上的 Antigravity PWA。

*静态部署备用方案（Cloudflare Pages）*：运行 `npm run deploy:pages`，将 `public/*.sgmodule` 和 `public/sr-*loader.js` 中的 `YOUR-WORKER.workers.dev` 替换成你的域名即可。

### 模块 URL 预设参数

在 `.sgmodule` 链接后追加查询参数即可指定默认配置：

```text
https://<your-worker>.workers.dev/antigravity-snow.sgmodule?theme=neon&solar=1&lang=zh
```

<details>
<summary>展开查看全部 URL 参数</summary>

| 参数 | 可选值 | 说明 |
| --- | --- | --- |
| `theme` | `carbon` \| `neon` \| `helium` \| `christmas` \| `off` | 默认主题 |
| `solar` | `1` \| `0` | 按时区日出日落自动切换昼夜主题 |
| `wallpaper` | `auto` \| `home` \| `chat` \| `off` | 自动退让 / 常驻立绘 / 仅轨道 / 关闭 |
| `particles` | `auto` \| `snow` \| `carbon` \| `neon` \| `helium` \| `sakura` \| `christmas` | 粒子风格（完整版） |
| `lang` | `auto` \| `zh` \| `en` | 面板语言 |
| `autoApply` | `1` \| `0` | `$agyTheme` JSON 流式结束后是否自动投用 |
| `pet` | `1` \| `0` | 迷你猫娘状态卡（仅纯主题轻量版） |
| `cat` | `1` \| `0` | 开关猫娘桌宠（完整版） |
| `catStyle` | `chibi` \| `pixel` | 猫娘皮肤 |
| `catSize` | `sm` \| `md` \| `lg` | 猫娘尺寸 |
| `catRoll` | `1` \| `0` | 随滑屏与对话内容翻滚 |
| `catBubbles` | `1` \| `0` | 台词气泡 |
| `depth` | `0.6` – `2.6` | 积雪厚度倍率 |
| `fps` | `60` \| `14` | 帧率上限 |
| `frost` | `1` \| `0` | 输入框边角霜花 |
| `snow` | `1` \| `0` | 飘雪与积雪开关（可关闭仅保留主题/猫娘） |
| `puffs` | `1` \| `0` | 打字或触碰雪脊时的抖雪粒子 |
| `cap` | `16000` – `2000000` | 无原生上下文环时的估算上下文上限 |

</details>

### `$agyTheme` JSON 格式

`/theme` 解析器采用严格白名单校验（仅接受合法色值、透明度与枚举动效名，不注入原始 CSS / HTML / JS）。

<details>
<summary>展开查看 <code>$agyTheme</code> JSON 示例</summary>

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

- `wallpaper.bgEffect` / `chatEffect`：`none`、`aurora`、`orbitals`、`starfield`、`rain`、`sakura`、`bubbles`、`christmas`
- `wallpaper.preset`：`none`、`carbon`、`neon`、`helium`、`christmas`
- `particles`：`auto`、`snow`、`carbon`、`neon`、`helium`、`sakura`、`christmas`

</details>

---

## 本地开发与目录结构

```text
userscript/
  antigravity-remote-snow.user.js   # 完整版油猴脚本（v4.1.0）
  gemini-chan-elements.user.js      # 纯主题轻量版油猴脚本（v2.1.0）
src/
  worker.js                         # Cloudflare Worker（/、/studio、/health、/themes/*、*.sgmodule、*.js）
  studio-html.js                    # 主题预览与 JSON 沙盒页面（/studio）
  generated-assets.js               # 构建生成的内联资源模块
scripts/
  build.mjs                         # Terser 压缩与产物构建脚本
  test.mjs                          # 自动化测试脚本
public/                             # 构建输出
```

```bash
npm install
npm run build
npm test          # 完整测试（含上游 SVG 资源校验）
OFFLINE=1 npm test
```

## 致谢与许可

- **Gemini-chan Elements**：主题配色、动态 SVG 壁纸与立绘源自 [@OrangeOrcaDraws/gemini-chan-theme](https://github.com/OrangeOrcaDraws/gemini-chan-theme) 与 [@OrangeOrcaDraws/gemini-chan-antigravity-pet](https://github.com/OrangeOrcaDraws/gemini-chan-antigravity-pet)（主题配置与 SVG 动画遵循 MIT 许可；美术立绘与壁纸版权归 `@OrangeOrcaDraws` 所有，遵循 CC BY-NC-SA 4.0）。
- **代码许可**：本项目代码采用 [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE)（`LicenseRef-MITNC-1.0`，源自 [the-shop/mitnc](https://github.com/the-shop/mitnc)）。
