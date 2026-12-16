# Duo · WebView 调试器

Chrome Web Store 上架资料 · v1.3.0
安装包 `dist/duo-webview-debugger-v1.3.0.zip` · 开发者工具 · 简体中文

## 商店简介

在 Chrome 侧栏切换折叠、展开和半折叠，检查网页按钮是否撞上铰链或系统遮挡区。支持安全区编辑与 WebView 折叠事件联调。

## 详细介绍

手机展开后，底部导航会不会挡住列表？横屏时，居中的按钮会不会刚好落在折痕上？

打开要调试的网页，点击 Duo 并允许访问当前站点。现在可以在 Chrome 侧栏切换姿态和方向，直接对照页面布局。普通网页无需接入 Native 接口。

• 检查布局。切换普通手机、折叠外屏、展开内屏与半折叠，观察卡片如何换行、工具栏如何换位。
• 找出遮挡。红色标出系统遮挡，橙色标出铰链。可按目标设备的实测值调整视口、边距和遮挡范围。
• 验证交互。已接入 Mock Native 的页面可读取折叠状态和安全区，切换姿态时还能接收折叠事件。使用 DevTools 自带视口时，可选择“仅模拟接口”。
• 复现问题。导出 JSON 配置，与同事共享同一组视口和遮挡参数。

支持 localhost 和经授权的 HTTP、HTTPS 站点。设备模拟会重新加载网页，并在当前标签页临时移除授权页面的嵌入限制和内容安全策略响应头。请仅在可信的调试环境使用。结束时从更多菜单选择“关闭模拟”，再刷新页面。

## 视觉素材

| 内容 | 文件 |
| --- | --- |
| 扩展图标 · 128 × 128 | `icons/icon128.png` |
| 半折叠时的铰链遮挡 | `docs/screenshots/04-hinge.png` |
| 折叠外屏 | `docs/screenshots/01-folded.png` |
| 展开内屏 | `docs/screenshots/02-portrait.png` |
| 横屏布局 | `docs/screenshots/03-landscape.png` |
| 安全区编辑 | `docs/screenshots/05-insets.png` |
| 小型宣传图 · 440 × 280 | `store-assets/promo-small-440x280.png` |

五张截图均为 1280 × 800 PNG。[16 秒演示视频](../docs/duo-demo.mp4) 与截图均使用登录后的 AiDot 本地页面，房间及设备名已替换为示例名称。

## 隐私与权限说明（Privacy Practices — 审核必填）

### Single Purpose Description（单一用途说明）
> Provide a Chrome Side Panel developer tool to simulate foldable mobile device viewports, safe area insets, system occlusion/fold overlays, and mock WebView fold-state bridge APIs on user-authorized web pages.

### 权限理由（Permission Justifications）

- **`sidePanel`**：用于在 Chrome 侧边栏中展示设备形态切换、视口、安全区与遮挡区域控制面板，方便开发者边看页面边调试。
- **`activeTab`**：仅在用户主动点击扩展图标时读取当前活动标签页的来源（origin），以确定待调试站点并展示当前域名。
- **`scripting`**：在用户主动点击「启用模拟」并授予对应站点权限后，向该站点注入调试脚本 `inject.js`，用于创建设备视口框架、叠加非交互遮挡辅助层、设置 `--sat/--sar/--sab/--sal` CSS 变量及拦截 Mock 模式的 `window.native`。
- **`storage`**：仅用于在本地 `chrome.storage.local` 持久化用户自定义的设备视口、安全区与遮挡区预设参数。
- **`declarativeNetRequestWithHostAccess`**：在用户主动启用「设备模拟」模式时，仅针对当前调试的单个标签页（`tabIds` 作用域会话规则）对有访问权限的主框架及子框架请求临时移除 `X-Frame-Options`、`Content-Security-Policy` 和 `Content-Security-Policy-Report-Only` 响应头，使带有禁止嵌入响应头的外部测试/线上站点也能在同源设备预览 iframe 中正常渲染；关闭模拟或关闭标签页时立即删除该会话规则。
- **Host Permissions (`optional_host_permissions: http://*/*, https://*/*`)**：扩展默认不持有任何网站权限，仅当用户在目标测试站点点击「启用模拟」时按域名动态申请授权，确保仅在开发者指定的调试站点生效。
- **Remote Code（是否使用远程代码）**：**No**（所有代码全部打包在扩展包内，不加载任何远程脚本）。
- **Data Usage（用户数据收集）**：不收集、不传输、不出售任何用户数据。
