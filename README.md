# Duo · WebView 调试器 (iPhone Duo Simulator)

<p align="center">
  <img src="./icons/icon128.png" width="96" height="96" alt="Duo WebView 调试器图标" />
</p>

<p align="center">
  <strong>面向折叠屏 WebView 与移动端适配的 Chrome 侧边栏调试扩展（Manifest V3）</strong><br />
  无需构建 · 无需修改业务代码 · 支持 <code>localhost</code> 与任意外部 HTTP/HTTPS 站点调试
</p>

---

## 核心功能

- **全站点跨站调试（支持外部线上 / 测试环境）**：基于 `optional_host_permissions` 按需授权，并在启用「设备模拟」时通过 `declarativeNetRequest` 为**当前调试标签页**动态移除 `X-Frame-Options` 与 `Content-Security-Policy` 响应头，突破外部站点禁止同源 `iframe` 嵌入的限制；关闭模拟或关闭标签页后自动清理规则。
- **四种设备姿态 & 360° 方向切换**：一键切换 **折叠 / 展开 / 半折叠 / 普通手机** 及 **0° / 90° / 180° / 270°**，内置基于真机实拍校准的外屏（`466 × 678 @3x`）与内屏（`669 × 951 @3x`）视口参数。
- **双模式运行（独立视口预览 + Native Bridge 模拟）**：
  - **外部普通站点 / 线上回归**：无需存在 `window.native`，即可直接完成布局视口、圆角外框、状态栏、摄像头开孔、遮挡区域与 `:root` CSS 安全区变量（`--sat` / `--sar` / `--sab` / `--sal`）预览。
  - **WebView 业务开发**：当页面检测到 `window.native.mock === true` 时，自动接管 `System.getFoldState` 与 `System.getSafeAreaInsets`，并在姿态变化时实时推送 `System.onFoldStateChange` 事件。
- **可视化安全区 & 遮挡区域编辑器**：实时拖动/输入数值并即时预览安全区蓝框、系统遮挡红框与半折叠铰链橙框，支持 JSON 配置导入/导出与团队共享。

---

## 效果预览

### 1. 外部 HTTPS 站点跨站调试（折叠外屏 466 × 678 · 0°）

即使目标站点返回了 `X-Frame-Options: DENY` 与严格 CSP（如 `developer.mozilla.org`），开启「设备模拟」后仍可流畅渲染外屏视口、摄像头开孔、状态栏与安全区遮挡参考层：

![折叠外屏跨站调试效果](./docs/screenshots/01-folded-external-site.png)

### 2. 展开横屏预览（展开内屏 951 × 669 · 90°）

一键切换「展开」姿态并旋转 90°，实时验证大屏横屏响应式排版与右侧系统遮挡区避让（以 `github.com` 为例）：

![展开横屏调试效果](./docs/screenshots/02-unfolded-landscape.png)

### 3. 半折叠铰链与 Native Bridge 实时联调（半折叠 669 × 951 · 0°）

在接入 `window.native.mock === true` 的页面中，自动拦截折叠状态查询与事件推送，同步注入 `--sat` / `--sar` / `--sab` / `--sal` CSS 变量，并叠加橙色折叠铰链辅助层：

![半折叠与 Native Bridge 联调效果](./docs/screenshots/03-halfopen-native-bridge.png)

### 4. 可视化安全区与遮挡区域配置

在侧边栏进入「安全区」或「遮挡区域」编辑页，可直观查看各方向边距图示并自定义调整，支持一键恢复当前姿态预设或导出 JSON 配置文件：

![安全区可视化编辑页](./docs/screenshots/04-safe-area-editor.png)

---

## 快速安装

### 方式一：本地加载（开发者模式）

适用于 **Chrome 116 及以上版本**（或 Chromium 内核浏览器）：

1. 克隆本仓库或从 [Releases](https://github.com/coocssweb/iphone-duo-simulator/releases) 下载最新压缩包并解压。
2. 在浏览器地址栏打开 `chrome://extensions/`，开启右上角 **开发者模式**。
3. 点击 **加载已解压的扩展程序**，选择包含 `manifest.json` 的项目根目录即可。

### 方式二：Chrome Web Store

- 项目已完成 Chrome Web Store 上架打包与素材准备（详见 [`store-assets/STORE_LISTING.md`](./store-assets/STORE_LISTING.md)），发布审核通过后可直接从 Chrome 应用商店一键安装。

---

## 使用指南

### 1. 启用模拟与站点授权

1. 打开任意 `http://` 或 `https://` 页面（本地 `localhost`、测试环境或线上站点均可）。
2. 点击浏览器工具栏中的 **Duo 调试器** 图标，打开右侧 Side Panel 侧边栏。
3. 点击 **「启用模拟」**，在 Chrome 弹出的权限提示中允许当前域名授权。
   - **仅按需授权**：权限仅对您主动点击授权的域名生效；可在 `chrome://extensions/` 随时撤销。
   - **设备模拟模式（默认）**：自动刷新一次页面并将目标页装入同源设备 `iframe`（进入或退出前请先保存表单中未提交的内容）。

### 2. 切换姿态、旋转与外观

- **折叠姿态**：点击顶部分段按钮切换 `折叠` / `展开` / `半折叠` / `普通手机`。
- **屏幕旋转**：点击设备缩略图两侧的旋转图标，或直接点击 `0°` / `90°` / `180°` / `270°`。
- **显示比例与外框**：支持 `自适应` 或自定义缩放比例（50% ~ 300%），可随时开关「设备外框」。
- **页面刷新**：点击侧栏右上角刷新按钮，会在保留当前路由的前提下重新加载设备内部页面。
- **仅模拟接口模式**：若某些站点有特殊跳转或希望配合 DevTools 原生设备工具栏使用，可在右上角 `···` 菜单中切换为 **「仅模拟接口」**。

### 3. 安全区、遮挡区域与配置共享

- 点击 **「视口设置」「安全区」「遮挡区域」** 进入二级编辑页，修改数值即时预览；点击 **「完成」** 应用，点击 **「取消」** 或按 `Esc` 放弃。
- 右上角 `···` 菜单支持 **导入配置 / 导出配置 / 恢复预设 / 关闭模拟**。
- 关闭侧边栏不会停止当前页面的模拟；调试结束后请点击 **「关闭模拟」** 并刷新页面。

---

## 内置真机参数说明

| 姿态 | 方向 | 逻辑视口（CSS px） | DPR | 安全区（上 / 右 / 下 / 左） | 数据来源 |
| --- | --- | --- | --- | --- | --- |
| 折叠（`closed`） | `0°` / `180°` | `466 × 678`（物理 `1398 × 2034`） | `3` | `0 / 84 / 34 / 0` | 真机实拍校准 |
| 展开（`open`） | `0°` / `180°` | `669 × 951`（下采样渲染） | `3` | `82 / 0 / 34 / 0` | 真机实拍校准 |
| 展开（`open`） | `90°` / `270°` | `951 × 669` | `3` | `0 / 84 / 34 / 0` | 真机实拍校准 |
| 半折叠（`halfOpen`） | `0°` ~ `270°` | `669 × 951` / `951 × 669` | `3` | 示例 + 居中折叠区 | 可按需自定义 |
| 普通手机（`unsupported`） | `0°` ~ `270°` | `390 × 844` / `844 × 390` | `2` | 示例 | 可按需自定义 |

> 提示：先点击 `···` → **「导出配置」** 获取 `duo-profiles.json`，再按业务真机测量值修改 `profiles` 数组并导入即可团队共享。

---

## Native Bridge 联调验证

在「设备模拟」模式下打开 F12 控制台，在顶部上下文下拉框中选择 **`Duo WebView`** 对应的 `iframe`，运行以下代码并在侧栏切换姿态即可验证事件推送与查询返回值：

```js
const onFold = payload => console.log('折叠状态变化', payload);
await window.native.on('System.onFoldStateChange', onFold);
await window.native.send({ key: 'System.getFoldState' });
```

移除监听：

```js
await window.native.off('System.onFoldStateChange', onFold);
```

### CSS 变量与边界说明

- 插件会自动向 `:root` 写入 `--sat`、`--sar`、`--sab`、`--sal`（单位 `px`，假定原生 `1 pt = 1 CSS px`），不改写浏览器原生 CSS `env()` 或 `screen.orientation`。
- 辅助层使用封闭 Shadow DOM 且设置 `pointer-events: none`，不会拦截页面点击与滑动事件。
- 仅接管 `window.native.mock === true` 的实例；外部非 Mock 页面同样可正常使用视口、外框、状态栏、遮挡层与 CSS 安全区变量模拟。
- 若页面内存在 JS 主动跳出框架（Frame-busting）或跨域登录跳转，可临时切换至「仅模拟接口」模式配合 DevTools 调试。

---

## 目录结构

```text
iphone-duo-simulator/
├── manifest.json          # Chrome Manifest V3 清单
├── background.js          # Service Worker（侧边栏入口、脚本升级与标签页规则清理）
├── inject.js              # 注入脚本（设备壳层、遮挡/状态栏绘制、Native Bridge 拦截）
├── panel.html             # Side Panel 控制面板结构
├── panel.css              # Side Panel 样式
├── panel.js               # Side Panel 交互、预设管理与 DNR 会话规则控制
├── icons/                 # 扩展多尺寸图标（16 / 32 / 48 / 128）
├── docs/screenshots/      # README 功能截图
└── store-assets/          # Chrome Web Store 上架素材与审核说明
```

## License

MIT
