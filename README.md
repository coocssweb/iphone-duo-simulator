# Duo · 折叠屏模拟器与 WebView 调试器

**简体中文** | [English](README.en.md)

Duo 是一款用于移动网页（H5）响应式布局测试和 WebView 调试的 Chrome 扩展。在侧栏切换折叠屏的外屏、内屏和半折叠状态，检查导航是否换位、按钮是否被铰链遮挡。

Duo is a Chrome extension for testing responsive layouts on foldable devices and debugging WebViews. Preview safe area insets and hinge overlap in the side panel.

**普通网站无需接入 Native。** 打开网页，启用设备模拟，就能切换视口尺寸和横竖屏，检查安全区、铰链等区域是否遮挡内容。侧栏显示「未检测到 Mock Native」是正常的，不影响布局预览。

**[下载扩展](https://github.com/coocssweb/iphone-duo-simulator/releases/latest)　·　[观看 20 秒演示](https://raw.githubusercontent.com/coocssweb/iphone-duo-simulator/main/docs/duo-studio.mp4)　·　[安装与使用](#安装与使用)**

[![AiDot 首页的半折叠横屏预览，橙色铰链穿过 Learn More 按钮，左侧红色区域与 Lounge 标签重叠](docs/screenshots/04-hinge.png)](https://raw.githubusercontent.com/coocssweb/iphone-duo-simulator/main/docs/duo-studio.mp4)

**按钮居中了，为什么还要挪？** 在这个半折叠预设里，橙色铰链正好穿过 **Learn More**。左侧的红色系统遮挡区也盖住了第一个房间标签。只看页面宽度，很容易漏掉这两处问题。

## 界面语言

[最新发布包](https://github.com/coocssweb/iphone-duo-simulator/releases/latest)已包含简体中文和英文界面。

侧栏默认跟随 Chrome 的界面语言。点首页顶部的地球图标，在底部弹出的列表中选择 **简体中文**、**English** 或 **跟随浏览器**。选择会自动保存。扩展名称和工具栏提示始终跟随 Chrome。

## 安装与使用

1. 使用 Chrome 116 或更高版本。从 [Releases](https://github.com/coocssweb/iphone-duo-simulator/releases/latest) 下载 `duo-webview-debugger-*.zip` 并解压。
2. 打开 `chrome://extensions/`，开启 **开发者模式**，点 **加载已解压的扩展程序**，选择含有 `manifest.json` 的目录。
3. 打开自己的本地或测试页面，点工具栏里的 **Duo**。确认侧栏显示的站点正确，保存未提交的内容，再点 **启用模拟** 并允许访问。设备模式会重新加载页面。
4. 依次选择 **展开 → 90° → 半折叠**。对照下图，检查导航是否换位、按钮是否被遮挡，再打开 **安全区** 核对边距。

| 折叠 · 466 × 678 | 展开 · 669 × 951 |
| --- | --- |
| ![折叠外屏，工具栏沿右侧排列](docs/screenshots/01-folded.png) | ![展开内屏，工具栏移到顶端，底部出现导航栏](docs/screenshots/02-portrait.png) |
| 右侧工具栏从红色区域下方开始。 | 工具栏移到顶部，底部导航横向排列。 |

| 展开横屏 · 951 × 669 | 半折叠横屏 · 安全区 |
| --- | --- |
| ![旋转后，查看设备卡片和右侧工具栏](docs/screenshots/03-landscape.png) | ![安全区编辑器显示左侧 60、右侧 20](docs/screenshots/05-insets.png) |
| 检查最右侧卡片的操作按钮是否仍能点到。 | 蓝色表示边缘留白。中间的铰链需单独在 **遮挡区域** 里设置。 |

演示录自 `localhost:3000` 上登录后的 AiDot 首页。视频中的立体折叠效果为后期制作，用来展示铰链位置。上面的尺寸是预设视口，单位为 CSS 像素。

**结束调试**前请保存未提交的内容。点主界面的 **关闭模拟** 只停止当前标签页。点侧栏 **×** 会停止该窗口中正在模拟的所有标签页。设备模式退出时会重新加载页面。要让同事复现相同布局，用 **··· → 导出配置** 分享 `duo-profiles.json`，对方通过 **导入配置** 加载。

## 让页面响应安全区变化

Duo 在页面根元素上写入 `--sat`、`--sar`、`--sab`、`--sal`，分别对应上、右、下、左。比如，让固定在右下角的按钮始终与安全区边缘相隔 16px，可以这样写：

```css
.floating-action {
  position: fixed;
  right: calc(16px + var(--sar, env(safe-area-inset-right, 0px)));
  bottom: calc(16px + var(--sab, env(safe-area-inset-bottom, 0px)));
}
```

在 **安全区** 里调整右侧数值，观察按钮是否随之左移。退出模拟后，示例会回退到浏览器提供的安全区值。Duo 不改写浏览器的 `env()` 和 `screen.orientation`。

<details>
<summary><strong>可选：用 Mock Native 联调 WebView 接口和折叠事件</strong></summary>

只有在测试页面如何通过 Native 接口读取折叠状态、安全区或接收姿态变化事件时，才需要 Mock Native。前端可以在 Chrome 中完成联调，无需启动原生 App。

页面需提供 `window.native`，设置 `mock: true`，并实现 `send` 和 `trigger` 方法。侧栏显示 **已连接 Native** 后，在 DevTools 控制台选中设备预览的 iframe，读取当前状态：

```js
const { data } = await window.native.send({ key: 'System.getFoldState' });
console.log(data.foldState, data.rotation);
console.log(await window.native.send({ key: 'System.getSafeAreaInsets' }));
```

如果项目的桥接层提供 `on` 和 `off`，可以监听姿态变化：

```js
const logFold = payload => console.log('折叠状态变化', payload);
await window.native.on('System.onFoldStateChange', logFold);
// 保持「自动推送」开启，切换姿态。测试结束后单独执行下一行。
// await window.native.off('System.onFoldStateChange', logFold);
```

已有 DevTools 设备视口时，可以在 **··· → 仅模拟接口** 下测试桥接逻辑。

</details>

## 站点权限与限制

支持按站点授权的 HTTP 和 HTTPS 页面，包括 localhost。跨域登录跳转或主动跳出 iframe 的页面可能无法预览，建议先在原页面完成登录。

切换标签页后，如果侧栏显示「尚未识别当前站点」，可点击工具栏 Duo 图标临时授权当前页。也可以在侧栏点击「识别当前站点」，授予可选的 `tabs` 权限。该权限允许读取各标签页的网址和标题，Duo 用它识别当前站点。确认站点后再点「启用模拟」，单独允许访问该站点。

> **只在可信且获准调试的站点启用设备模拟。** 为允许嵌入，扩展会在当前标签页内对具有访问权限的主框架和子框架请求临时移除 `X-Frame-Options`、`Content-Security-Policy` 和 `Content-Security-Policy-Report-Only` 响应头。这会影响整份 CSP。关闭模拟或关闭标签页会清理规则，已授予的站点权限可在扩展详情页撤销。

预设用于发现布局问题。折痕位置、触控反馈和系统行为仍需在目标设备上验证。

## 许可证

MIT
