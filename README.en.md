# Duo · Foldable Device Simulator and WebView Debugger

[简体中文](README.md) | **English**

Duo is a Chrome extension for testing responsive mobile websites and debugging WebViews. Switch between the cover screen, inner screen, and half-open posture in Chrome’s side panel to see how navigation moves and whether the hinge obscures a button.

**You can test any standard website without a Native bridge.** Start device simulation, resize or rotate the viewport, and check whether the hinge or system overlays cover any content. If the panel says “Mock Native unavailable,” you can still preview the layout.

**[Download the extension](https://github.com/coocssweb/iphone-duo-simulator/releases/latest) · [Watch the 20-second demo](https://raw.githubusercontent.com/coocssweb/iphone-duo-simulator/main/docs/duo-studio.mp4) · [Get started](#get-started)**

[![AiDot in half-open landscape mode. The orange hinge crosses the Learn More button and the red overlay on the left covers part of the Lounge tab.](docs/screenshots/04-hinge.png)](https://raw.githubusercontent.com/coocssweb/iphone-duo-simulator/main/docs/duo-studio.mp4)

**Why move a perfectly centered button?** In this half-open preset, the orange hinge runs straight through **Learn More**. The red system overlay on the left also covers the first room tab. Checking viewport width alone can miss both issues.

## Interface language

The [latest release](https://github.com/coocssweb/iphone-duo-simulator/releases/latest) includes both English and Simplified Chinese.

The panel follows Chrome’s language by default. Click the globe at the top of the home screen and choose **English**, **简体中文**, or **Browser default** from the sheet at the bottom. Duo remembers your choice. The extension name and toolbar tooltip always follow Chrome’s language.

## Get started

1. Use Chrome 116 or later. Download `duo-webview-debugger-*.zip` from [Releases](https://github.com/coocssweb/iphone-duo-simulator/releases/latest) and unzip it.
2. Open `chrome://extensions/`, turn on **Developer mode**, click **Load unpacked**, and select the folder containing `manifest.json`.
3. Open your local or test page and click **Duo** in the toolbar. Check the site shown in the panel and save any unsaved work. Click **Start simulation** and grant site access. Device simulation reloads the page.
4. Select **Open**, rotate the viewport **90°**, then select **Half-open**. Compare the views below. Check where the navigation moves and whether any buttons are obscured. Open **Safe area** to inspect the insets.

| Folded · 466 × 678 | Open · 669 × 951 |
| --- | --- |
| ![Cover screen with a vertical toolbar on the right](docs/screenshots/01-folded.png) | ![Inner screen with a toolbar at the top and navigation at the bottom](docs/screenshots/02-portrait.png) |
| The toolbar on the right starts below the red overlay. | The toolbar moves to the top and the navigation runs across the bottom. |

| Open in landscape · 951 × 669 | Half-open in landscape · Safe area |
| --- | --- |
| ![Device cards and right-hand toolbar after rotation](docs/screenshots/03-landscape.png) | ![Safe area editor with a left inset of 60 and a right inset of 20](docs/screenshots/05-insets.png) |
| Check that you can still tap the controls on the rightmost card. | Blue shows the edge insets. Configure the center hinge separately under **Obstructions**. |

The demo shows the AiDot home page after sign-in on `localhost:3000`. The 3D folding effect was added in post-production to highlight the hinge position. The preset viewport dimensions above are in CSS pixels.

**Save your work before stopping.** Click **Stop simulation** in the main panel to stop the current tab. Closing the side panel with **×** stops all simulated tabs in that window. Exiting device mode reloads the page. To share a layout with a teammate, choose **··· → Export profiles** and send them `duo-profiles.json`. They can load it with **Import profiles**.

## Respond to safe area changes

Duo sets four CSS custom properties on the page’s root element. `--sat`, `--sar`, `--sab`, and `--sal` represent the top, right, bottom, and left insets, respectively. To keep a floating button 16px inside the bottom-right corner of the safe area, use the following CSS.

```css
.floating-action {
  position: fixed;
  right: calc(16px + var(--sar, env(safe-area-inset-right, 0px)));
  bottom: calc(16px + var(--sab, env(safe-area-inset-bottom, 0px)));
}
```

Increase the right inset under **Safe area** and check that the button moves left. When simulation ends, this example falls back to the browser’s safe area values. Duo leaves the browser’s `env()` and `screen.orientation` unchanged.

<details>
<summary><strong>Optional — Test WebView APIs and fold events with Mock Native</strong></summary>

Use Mock Native when you want to test how your page reads the fold state or safe area insets through a Native bridge, or how it handles posture changes. You can run these tests in Chrome without launching the native app.

Your page must expose `window.native` with `mock: true` and implement both `send` and `trigger`. Once the panel shows **Native connected**, select the device preview iframe in the DevTools console and read the current state.

```js
const { data } = await window.native.send({ key: 'System.getFoldState' });
console.log(data.foldState, data.rotation);
console.log(await window.native.send({ key: 'System.getSafeAreaInsets' }));
```

If your bridge provides `on` and `off`, you can also listen for posture changes.

```js
const logFold = payload => console.log('Fold state changed', payload);
await window.native.on('System.onFoldStateChange', logFold);
// Keep “Send events automatically” on and switch postures.
// When finished, run the next line separately to unsubscribe.
// await window.native.off('System.onFoldStateChange', logFold);
```

If you already use a device viewport in DevTools, choose **··· → API only** to test the bridge.

</details>

## Site permissions and limitations

If the panel shows “Current site unknown” after switching tabs, click Duo in the toolbar for temporary access to the current tab. Alternatively, click “Identify current site” to grant the optional `tabs` permission. This allows reading URLs and titles across tabs. Duo uses it to identify the active site. Confirm the site, then click “Start simulation” to grant site access separately.

Duo supports HTTP and HTTPS pages, including localhost. You grant access per site. Cross-origin sign-in redirects and pages that break out of iframes can disrupt the preview. Try signing in on the original page first.

> **Only enable device simulation on sites you trust and have permission to debug.** To allow embedding, Duo temporarily removes the `X-Frame-Options`, `Content-Security-Policy`, and `Content-Security-Policy-Report-Only` response headers for main-frame and subframe requests in the current tab where Duo has site access. This affects the entire CSP. Stopping simulation or closing the tab removes these rules. You can revoke site access on the extension’s details page.

Use the presets to spot layout issues. Verify the crease position, touch feedback, and system behavior on the target device.

## License

MIT
