# Chrome Web Store 上架资料（Duo · WebView 调试器 v1.3.0）

> 开发者后台地址：`https://chrome.google.com/webstore/devconsole`  
> 上传安装包：`dist/duo-webview-debugger-v1.3.0.zip`

---

## 1. 商店商品详情（Store Listing）

- **扩展名称（Name）**：`Duo · WebView 调试器`（注：避免在商店标题中使用 "iPhone" 商标词，可显著降低商标审核驳回风险）
- **简短说明（Summary，≤132字）**：
  `折叠屏 WebView 与移动端视口调试器，支持跨站点设备预览、折叠姿态/旋转切换、安全区、系统遮挡与 Native 事件模拟。`
- **分类（Category）**：Developer Tools（开发者工具）
- **语言（Language）**：中文（简体）

### 详细说明（Description）

```text
Duo · WebView 调试器是一款面向前端与移动端开发者的 Chrome 侧边栏调试扩展（Manifest V3），无需修改业务代码、无需构建即可在任意 HTTP/HTTPS 页面中模拟折叠屏设备形态与 WebView 环境。

核心特性：
• 跨站点设备预览：支持 localhost 以及任意测试/线上 HTTPS 站点。启用设备模式时仅对当前调试标签页动态放行 iframe 嵌入限制（X-Frame-Options / CSP），关闭模拟或关闭标签页后自动恢复。
• 四种折叠姿态 & 全方向旋转：一键切换「折叠」「展开」「半折叠」「普通手机」及 0° / 90° / 180° / 270° 屏幕方向，还原真实外屏（466×678 @3x）与内屏（669×951 @3x）布局视口。
• 可视化安全区与系统遮挡：自动注入 :root CSS 变量（--sat / --sar / --sab / --sal），在设备画面上叠加真实状态栏、摄像头开孔、系统遮挡区与半折叠铰链区（不拦截点击事件）。
• Native Bridge 事件模拟：当页面存在 Mock 模式的 window.native（window.native.mock === true）时，自动接管 System.getFoldState、System.getSafeAreaInsets，并在切换姿态时推送 System.onFoldStateChange 事件。
• 自定义配置与 JSON 导入导出：支持自定义视口尺寸、安全区边距、遮挡区域坐标，支持 JSON 导出与团队共享。

隐私与安全：
• 最小权限原则：所有站点权限均通过按需授权（optional_host_permissions）获取，仅在您主动点击「启用模拟」并确认后生效。
• 零数据上传：所有配置仅保存在本地浏览器存储（chrome.storage.local 与 sessionStorage），不收集、不传输任何用户数据。
```

---

## 2. 视觉素材清单（`store-assets/`）

| 素材类型 | 规格要求 | 本地文件路径 |
| --- | --- | --- |
| 商店图标（Store Icon） | 128×128 PNG | `icons/icon128.png` |
| 商店截图 1（折叠外屏跨站调试） | 1280×800 PNG | `docs/screenshots/01-folded-external-site.png` |
| 商店截图 2（展开横屏跨站调试） | 1280×800 PNG | `docs/screenshots/02-unfolded-landscape.png` |
| 商店截图 3（半折叠铰链与 Native 桥接） | 1280×800 PNG | `docs/screenshots/03-halfopen-native-bridge.png` |
| 商店截图 4（可视化安全区编辑器） | 1280×800 PNG | `docs/screenshots/04-safe-area-editor.png` |
| 小型宣传图块（Small Promo Tile） | 440×280 PNG | `store-assets/promo-small-440x280.png` |

---

## 3. 隐私与权限说明（Privacy Practices — 审核必填）

### Single Purpose Description（单一用途说明）
> Provide a Chrome Side Panel developer tool to simulate foldable mobile device viewports, safe area insets, system occlusion/fold overlays, and mock WebView fold-state bridge APIs on user-authorized web pages.

### 权限理由（Permission Justifications）

- **`sidePanel`**：用于在 Chrome 侧边栏中展示设备形态切换、视口、安全区与遮挡区域控制面板，方便开发者边看页面边调试。
- **`activeTab`**：仅在用户主动点击扩展图标时读取当前活动标签页的来源（origin），以确定待调试站点并展示当前域名。
- **`scripting`**：在用户主动点击「启用模拟」并授予对应站点权限后，向该站点注入调试脚本 `inject.js`，用于创建设备视口框架、叠加非交互遮挡辅助层、设置 `--sat/--sar/--sab/--sal` CSS 变量及拦截 Mock 模式的 `window.native`。
- **`storage`**：仅用于在本地 `chrome.storage.local` 持久化用户自定义的设备视口、安全区与遮挡区预设参数。
- **`declarativeNetRequestWithHostAccess`**：在用户主动启用「设备模拟」模式时，仅针对当前调试的单个标签页（`tabIds` 作用域会话规则）临时移除 `X-Frame-Options` 与 `Content-Security-Policy` 响应头，使带有禁止嵌入响应头的外部测试/线上站点也能在同源设备预览 iframe 中正常渲染；关闭模拟或关闭标签页时立即删除该会话规则。
- **Host Permissions (`optional_host_permissions: http://*/*, https://*/*`)**：扩展默认不持有任何网站权限，仅当用户在目标测试站点点击「启用模拟」时按域名动态申请授权，确保仅在开发者指定的调试站点生效。
- **Remote Code（是否使用远程代码）**：**No**（所有代码全部打包在扩展包内，不加载任何远程脚本）。
- **Data Usage（用户数据收集）**：不收集、不传输、不出售任何用户数据。
