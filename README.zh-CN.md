# antigravity-elements

[English](./README.md) | 简体中文

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-blue.svg)](./LICENSE)

为桌面浏览器、Safari 及 iOS / iPadOS 主屏幕 PWA 上的 [Antigravity](https://antigravity.google.com/) 提供主题、输入框粒子特效和 Gemini 猫娘桌宠。

支持普通油猴脚本（Tampermonkey / Userscripts / Stay），也提供 Shadowrocket MITM + Cloudflare Workers 方案，用来解决 iOS 主屏幕 PWA 无法加载 Safari 扩展的问题。

| 10 Ne · Neon（暗色） | 02 He · Helium（浅色） |
| :---: | :---: |
| ![Neon 暗色主题](./docs/screenshots/preview-neon.webp) | ![Helium 浅色主题](./docs/screenshots/preview-helium.webp) |

## 两个版本

- **完整版（`v4.1.0`）**：`userscript/antigravity-remote-snow.user.js` / `/antigravity-snow.sgmodule`
  - 包含全部主题、Agent `/theme` 自动投用、输入框粒子与霜花、上下文驱动积雪以及 6 态 Gemini 猫娘桌宠。
- **独立主题版（`v2.1.0`）**：`userscript/gemini-chan-elements.user.js` / `/gemini-elements.sgmodule`
  - 只保留主题、日出日落昼夜切换、Agent `/theme` 自动投用与可选迷你猫娘卡片，不加载粒子画布。

## 功能说明

### 主题与全站可读性适配
- **内置主题**：`Carbon`（`06 C`，暗色）、`Neon`（`10 Ne`，暗色）、`Helium`（`02 He`，浅色）和 `Christmas`（`25 Xm`，松林暖金暗色）。
- **跨深浅色适配**：原站处于白底黑字时切暗色主题（或黑底白字时切 Helium 浅色），会自动统一聊天区、左侧边栏、右侧文件栏、顶部工具栏、弹窗、设置页以及 `Automations` / `Plugins` / `Remote Control` 子页的表面与文字对比度。
- **日出日落自动昼夜**：按本地时区计算当日日出日落时间，白天自动切 `Helium`，日落后切回你选的暗色主题（`?solar=1`）。
- **背景壁纸**：Carbon / Neon / Helium 使用 2K 动态 SVG（新对话显示立绘，进入对话后退让为纯轨道），另内置 7 种 Canvas 2D 动态背景（`aurora`、`orbitals`、`starfield`、`rain`、`sakura`、`bubbles`、`christmas`）。
- **中英双语紧凑菜单**：支持中文 / 英文切换，按标签页分组收纳。

### Agent `/theme` 编主题
- 在面板中点击「让 Agent 生成主题」或「微调当前主题」，会自动往输入框填入 `$agyTheme` 协议提示词。
- Agent 回复合法的 `$agyTheme` JSON 代码块后，会在代码块上方挂载「投用 / 收藏 / 复制 JSON」操作条；开启 `autoApply` 时流式输出结束即自动应用，并带撤销提示。
- 严格按白名单校验字段（仅接受色值、透明度与枚举动效名，不注入原始 CSS / HTML / JS）。本地 `localStorage` 最多保存 16 套自定义主题，完整版与独立版互通。

### 粒子、积雪与猫娘（完整版）
- **随主题联动的粒子**：默认跟随当前主题，也可手动切换 `snow`、`carbon`、`neon`、`helium`、`sakura`、`christmas`。切到非下雪模式时不再显示白色积雪和霜花。
- **上下文驱动积雪**：读取原生上下文使用率指示器（缺失时降级估算）调整积雪厚度，触发 `/compact` 时清雪爆散。
- **猫娘桌宠**：内置 6 态 WebP 立绘（`chibi`）与像素猫猫（`pixel`）两套皮肤，响应页面滚动、Agent 流式状态、对话关键词以及点击/滑动手势。

### iOS PWA 低内存注入架构
iOS 主屏幕 PWA 不运行 Safari 扩展，而 Shadowrocket 的 `NEPacketTunnelProvider` 内存上限约 50 MB，MITM 脚本塞入大体积 JS 很容易触发 Jetsam 被系统杀掉。

这里的做法是让 Shadowrocket 只执行约 1.9 KB 的引导脚本（`sr-loader.js`），复用页面原有 CSP `nonce` 注入一段极短的加载代码；真正的压缩引擎由 WebKit 独立进程向 Cloudflare Worker 拉取，并带 CORS、`ETag` 校验、超时重试以及切回前台/断网恢复机制。规则跳过静态资源和 `/_/` RPC 流，响应体上限 `max-size=262144`。

## 安装

### 浏览器 / Safari（油猴脚本）

1. 安装 **Tampermonkey**、**Userscripts** 或 **Stay**。
2. 点击直接安装：
   - [完整版（`v4.1.0`）](https://raw.githubusercontent.com/12202106/antigravity-elements/main/userscript/antigravity-remote-snow.user.js)（主题 + 粒子 + 猫娘桌宠）
   - [独立主题版（`v2.1.0`）](https://raw.githubusercontent.com/12202106/antigravity-elements/main/userscript/gemini-chan-elements.user.js)（纯主题）
3. 打开 `https://antigravity.google.com/` 即可生效。

### iOS / iPadOS PWA（Cloudflare Workers + Shadowrocket）

1. 部署到自己的 Cloudflare Workers：
   ```bash
   npm install
   npm run deploy:worker
   ```
2. 在 Safari 打开 `https://<your-worker>.workers.dev/` 安装模块，或直接在 Shadowrocket 中添加模块链接：
   ```text
   https://<your-worker>.workers.dev/antigravity-snow.sgmodule
   https://<your-worker>.workers.dev/gemini-elements.sgmodule
   ```
   也可以访问 `https://<your-worker>.workers.dev/studio` 预览效果并生成带参数的模块链接。
3. 在 Shadowrocket 中开启 HTTPS 解密（MITM，需信任自签 CA 证书）与脚本开关。
4. 刷新主屏幕上的 Antigravity PWA。

### Cloudflare Pages 静态部署

```bash
npm install
npm run deploy:pages
```

将构建产物 `public/*.sgmodule` 和 `public/sr-*loader.js` 中的占位域名 `YOUR-WORKER.workers.dev` 替换为你的 Pages 域名即可。

## URL 参数

在 `.sgmodule` 链接后追加查询参数即可指定默认配置：

```text
https://<your-worker>.workers.dev/antigravity-snow.sgmodule?theme=christmas&solar=1&lang=zh
```

| 参数 | 可选值 | 说明 |
| --- | --- | --- |
| `theme` | `carbon` \| `neon` \| `helium` \| `christmas` \| `off` | 默认主题 |
| `solar` | `1` \| `0` | 按时区日出日落自动切换昼夜主题 |
| `wallpaper` | `auto` \| `home` \| `chat` \| `off` | 自动退让 / 常驻立绘 / 仅轨道 / 关闭 |
| `particles` | `auto` \| `snow` \| `carbon` \| `neon` \| `helium` \| `sakura` \| `christmas` | 粒子风格（完整版） |
| `lang` | `auto` \| `zh` \| `en` | 面板语言 |
| `autoApply` | `1` \| `0` | `$agyTheme` JSON 流式结束后是否自动投用 |
| `pet` | `1` \| `0` | 迷你猫娘状态卡（仅独立主题版） |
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

## `$agyTheme` JSON 格式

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

## 目录结构

```text
userscript/
  antigravity-remote-snow.user.js   # 完整版油猴脚本（v4.1.0）
  gemini-chan-elements.user.js      # 独立主题版油猴脚本（v2.1.0）
src/
  worker.js                         # Cloudflare Worker（/、/studio、/health、/themes/*、*.sgmodule、*.js）
  studio-html.js                    # 主题预览与 JSON 沙盒页面（/studio）
  generated-assets.js               # 构建生成的内联资源模块
scripts/
  build.mjs                         # Terser 压缩与产物构建脚本
  test.mjs                          # 自动化测试脚本
public/                             # 构建输出（压缩脚本、引导脚本、模块文件）
```

## 本地开发与测试

```bash
npm install
npm run build
npm test          # 完整测试（含上游 SVG 资源校验）
OFFLINE=1 npm test
```

## 致谢与许可

- **Gemini-chan Elements**：主题配色、动态 SVG 壁纸与立绘源自 [@OrangeOrcaDraws/gemini-chan-theme](https://github.com/OrangeOrcaDraws/gemini-chan-theme) 与 [@OrangeOrcaDraws/gemini-chan-antigravity-pet](https://github.com/OrangeOrcaDraws/gemini-chan-antigravity-pet)（主题配置与 SVG 动画遵循 MIT 许可；美术立绘与壁纸版权归 `@OrangeOrcaDraws` 所有，遵循 CC BY-NC-SA 4.0）。
- **代码许可**：本项目代码采用 [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE)（`LicenseRef-MITNC-1.0`，源自 [the-shop/mitnc](https://github.com/the-shop/mitnc)）。
