/* eslint-disable */
(() => {
  const key = '__duoWebViewSimulatorV1';
  const frameId = 'duo-webview-preview';
  const host = window === top;
  if (!host && (parent !== top || window.frameElement?.id !== frameId)) return;
  let config = null;
  try {
    config = JSON.parse(sessionStorage.getItem(key) || 'null');
  } catch {
    config = null;
  }
  const preview = host && config?.mode === 'device';
  if (window[key]) {
    // 保留顶层设备容器，业务页先让旧脚本撤销蒙层和 Native 拦截。
    if (preview || window[key]().landscapeStatus) return;
    if (config) {
      window[key](null);
      sessionStorage.setItem(key, JSON.stringify(config));
    }
  }
  let frame, scale;

  function layout() {
    document.title = config.previewTitle || 'Duo · Device preview';
    frame.title = config.frameTitle || 'Duo page preview';
    const { width, height } = config.viewport;
    const margin = 26;
    scale =
      config.zoom ||
      Math.max(
        0.01,
        Math.min(
          1,
          (innerWidth - margin * 2) / width,
          (innerHeight - margin * 2) / height,
        ),
      );
    // 仅缩放外观，内部布局视口始终使用配置的 CSS 像素。
    frame.style.width = width + 'px';
    frame.style.height = height + 'px';
    frame.style.transform = 'scale(' + scale + ')';
    frame.style.borderRadius = config.shell ? '34px' : '0';
    frame.style.boxShadow = config.shell
      ? '0 0 0 9px #151a22,0 0 0 11px #68707b,0 18px 42px #13203744'
      : 'none';
    frame.parentElement.style.width = width * scale + 'px';
    frame.parentElement.style.height = height * scale + 'px';
  }

  function mount() {
    const body = document.body;
    const stage = document.createElement('div');
    body.style.cssText =
      'margin:0;display:flex;min-height:100vh;min-width:max-content;background:#e5eaf1';
    stage.style.cssText =
      'margin:auto;position:relative;overflow:clip;overflow-clip-margin:24px;border:24px solid transparent';
    body.append(stage);
    frame = document.createElement('iframe');
    frame.id = frameId;
    frame.name = 'Duo WebView';
    frame.style.cssText =
      'position:absolute;border:0;transform-origin:top left;background:white';
    frame.src = location.href;
    stage.append(frame);
    layout();
    window.addEventListener('resize', layout);
  }
  let bridge, original, wrapper, overlay, previous;
  const names = {
    top: '--sat',
    right: '--sar',
    bottom: '--sab',
    left: '--sal',
  };
  const event = 'System.onFoldStateChange';

  let clockTimer;

  // 站点皮肤可能独立于系统主题，优先取状态栏下方的实际背景。
  function statusColor(x, y) {
    let remaining = 1;
    const rgb = [0, 0, 0];
    const stack = document.elementsFromPoint(x, y);
    // 根元素透明时，浏览器会把 body 背景铺满画布，即使 body 本身未覆盖采样点。
    if (document.body && !stack.includes(document.body) &&
        getComputedStyle(document.documentElement).backgroundColor === 'rgba(0, 0, 0, 0)') {
      stack.push(document.body);
    }
    for (const el of stack) {
      const color = getComputedStyle(el).backgroundColor;
      if (!color.startsWith('rgb')) continue;
      const channels = color.match(/[\d.]+/g).map(Number);
      const alpha = channels[3] ?? 1;
      for (let i = 0; i < 3; i++) rgb[i] += remaining * alpha * channels[i];
      remaining *= 1 - alpha;
      if (!remaining) break;
    }
    const scheme = getComputedStyle(document.documentElement).colorScheme;
    const dark = scheme === 'dark' ||
      (scheme.includes('dark') && matchMedia('(prefers-color-scheme: dark)').matches);
    const [r, g, b] = rgb.map(channel => (channel + (dark ? 0 : remaining * 255)) / 255);
    return 0.2126 * r ** 2.2 + 0.7152 * g ** 2.2 + 0.0722 * b ** 2.2 < 0.2
      ? '#fff' : '#101014';
  }

  function drawStatus(shadow, areas) {
    const [region, camera] = areas.filter(area => area.type === 'occlusion');
    if (!region?.width || !region.height) return;
    const { x, y, width, height } = region;
    const vertical = height > width;
    const lens =
      vertical &&
      camera &&
      camera.width === camera.height &&
      camera.x >= x &&
      camera.x + camera.width <= x + width &&
      camera.y >= y &&
      camera.y + camera.height <= y + height;
    const center = lens
      ? camera.x + camera.width / 2
      : x + width * (vertical ? 0.44 : 0.5);
    const start = lens ? camera.y + camera.height : y;
    const space = y + height - start;
    const scale = Math.min(
      1,
      width / (vertical ? 60 : 128),
      space / (vertical ? 88 : 54),
    );
    const status = document.createElement('div');
    const centerY = start + space * (vertical ? 0.44 : 0.55);
    status.style.cssText =
      `position:absolute;left:${center}px;top:${centerY}px;` +
      `display:flex;flex-direction:${
        vertical ? 'column' : 'row'
      };align-items:center;gap:10px;` +
      `transform:translate(-50%,-50%) scale(${scale});width:max-content;direction:ltr;` +
      'font:600 15px/18px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-variant-numeric:tabular-nums';
    if (lens) {
      const hole = document.createElement('div');
      hole.style.cssText =
        `position:absolute;left:${camera.x}px;top:${camera.y}px;width:${camera.width}px;height:${camera.height}px;` +
        'border-radius:50%;background:radial-gradient(circle at 56% 54%,#333747 0%,#10111a 6%,#08090d 32%,#111216 90%)';
      shadow.append(hole);
    }
    const time = document.createElement('span');
    function tick() {
      const label = new Date().toTimeString().slice(0, 5);
      if (time.textContent !== label) time.textContent = label;
      status.style.color = statusColor(center, centerY);
      clockTimer = setTimeout(tick, 500);
    }
    tick();
    // 实拍中电量弧围绕 Wi-Fi，底部四点表示信号。
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('width', '40');
    icon.setAttribute('height', '40');
    icon.innerHTML = `
      <g stroke="currentColor" fill="none" stroke-linecap="round">
        <path d="M4.4 29 A18 18 0 1 1 35.6 29" stroke-width="3" opacity=".32"/>
        <path d="M4.4 29 A18 18 0 0 1 5.3 9.6" stroke-width="3"/>
        <path d="M12 17 Q20 10.5 28 17 M15 20.5 Q20 16.5 25 20.5" stroke-width="2.3"/>
      </g>
      <path fill="currentColor" d="M17.4 23.6 Q20 21.2 22.6 23.6 L20 26.3Z"/>
      <g fill="currentColor" opacity=".85">
        <circle cx="10.5" cy="35" r="1.8"/><circle cx="16.7" cy="37.6" r="1.8"/>
        <circle cx="23.3" cy="37.6" r="1.8"/><circle cx="29.5" cy="35" r="1.8"/>
      </g>`;
    status.append(time, icon);
    shadow.append(status);
  }

  function visualAreas() {
    const { blockedAreas, foldState, safeAreaInsets } = config.data;
    const { width, height } = config.viewport;
    if (blockedAreas.length || foldState !== 'open' || width <= height)
      return blockedAreas;
    // 展开横屏允许清空业务遮挡数据，状态栏仍按右侧安全区定位。
    const right = Math.min(width, safeAreaInsets.right || 84);
    return [{
      type: 'occlusion', x: width - right, y: 0,
      width: right, height: Math.min(height, 124),
    }];
  }

  function draw() {
    clearTimeout(clockTimer);
    overlay?.remove();
    const root = document.documentElement;
    if (!root) return;
    const style = root.style;
    if (!config) {
      for (const [name, value, priority] of previous || [])
        style.setProperty(name, value, priority);
      previous = null;
      return;
    }
    previous ||= Object.values(names).map(name => [
      name,
      style.getPropertyValue(name),
      style.getPropertyPriority(name),
    ]);
    overlay = document.createElement('div');
    overlay.style.cssText =
      'all:initial!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important;overflow:hidden!important';
    const shadow = overlay.attachShadow({ mode: 'closed' });
    function rect(css, color) {
      const el = document.createElement('div');
      el.style.cssText =
        'position:absolute;pointer-events:none;background:' + color + ';' + css;
      shadow.append(el);
    }
    for (const [side, name] of Object.entries(names)) {
      const size = config.data.safeAreaInsets[side] + 'px';
      style.setProperty(name, size);
    }
    if (config.areas) {
      const areas = visualAreas();
      // 只跳过右上角及其内部摄像头的红色底色，保留状态栏和原始遮挡数据。
      const corner = config.hideCornerMask && areas.find(
        a => a.type === 'occlusion' && a.y === 0 && a.x + a.width >= config.viewport.width,
      );
      for (const area of areas) {
        const { x, y, width, height, type } = area;
        if (
          corner && type === 'occlusion' && x >= corner.x &&
          x + width <= corner.x + corner.width && y + height <= corner.height
        ) continue;
        rect(
          `left:${x}px;top:${y}px;width:${width}px;height:${height}px`,
          type === 'fold' ? '#ff990088' : '#f03e3e99',
        );
      }
      drawStatus(shadow, areas);
    }
    rect(
      'bottom:8px;left:50%;transform:translateX(-50%);width:134px;height:5px;border-radius:3px;box-shadow:0 0 1px #fff',
      '#111',
    );
    root.append(overlay);
  }

  function bind(native) {
    if (
      !native?.mock ||
      typeof native.send !== 'function' ||
      typeof native.trigger !== 'function'
    )
      return;
    bridge = native;
    original = bridge.send;
    wrapper = function(request, ...args) {
      if (
        config &&
        (request?.key === 'System.getFoldState' ||
          request?.key === 'System.getSafeAreaInsets')
      ) {
        const result =
          request.key === 'System.getFoldState'
            ? config.data
            : config.data.safeAreaInsets;
        return Promise.resolve({ code: 200, data: structuredClone(result) });
      }
      return original.call(this, request, ...args);
    };
    bridge.send = wrapper;
  }

  // 首屏脚本同步创建 Native 后就可能查询折叠状态。
  let setter;
  function start() {
    if ('native' in window) return bind(window.native);
    Object.defineProperty(window, 'native', {
      configurable: true,
      set(value) {
        Object.defineProperty(window, 'native', {
          value,
          configurable: true,
          writable: true,
          enumerable: true,
        });
        bind(value);
      },
    });
    setter = Object.getOwnPropertyDescriptor(window, 'native').set;
  }

  window[key] = (next, notify) => {
    if (host && next !== undefined && preview !== (next?.mode === 'device')) {
      if (next) sessionStorage.setItem(key, JSON.stringify(next));
      else sessionStorage.removeItem(key);
      let url;
      try {
        url = frame?.contentDocument?.URL;
      } catch {}
      if (url && new URL(url).origin === location.origin)
        history.replaceState(null, '', url);
      setTimeout(() => location.reload(), 50);
      return { config: next, loading: true };
    }
    if (preview) {
      if (next) {
        config = next;
        sessionStorage.setItem(key, JSON.stringify(next));
        layout();
      }
      let api;
      try {
        api = frame?.contentDocument?.defaultView?.[key];
      } catch {}
      if (!api) return { config, blocked: true };
      return { ...api(next, notify), scale };
    }
    if (next !== undefined) {
      if (next) {
        sessionStorage.setItem(key, JSON.stringify(next));
        if (!config || (!bridge && window.native)) start();
      } else {
        sessionStorage.removeItem(key);
        if (bridge && bridge.send === wrapper) bridge.send = original;
        if (
          Object.getOwnPropertyDescriptor(window, 'native')?.set === setter &&
          setter
        )
          delete window.native;
        bridge = null;
      }
      config = next;
      draw();
      if (notify && config && bridge)
        bridge.trigger(event, { key: event, ...structuredClone(config.data) });
    }
    return {
      config,
      hasStatusBar: true,
      supportsCornerMask: true,
      landscapeStatus: true,
      connected: !!bridge,
      ready: document.readyState === 'complete',
      width: innerWidth,
      height: innerHeight,
      dpr: devicePixelRatio,
    };
  };
  if (preview) {
    // 让预览文档正常完成解析和首帧绘制，应用只在 iframe 中启动。
    document.open();
    document.write('<!doctype html><html><head></head><body></body></html>');
    document.close();
    mount();
  } else if (config) {
    start();
    draw();
    if (!document.documentElement)
      document.addEventListener('DOMContentLoaded', draw, { once: true });
  }
})();
