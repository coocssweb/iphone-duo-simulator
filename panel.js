/* eslint-disable */
import { t, localize } from './i18n.js';

const $ = id => document.getElementById(id);
let mode = 'device',
  zoom = 0,
  scale = 1;

let page, draft, draftZoom, originalFlags;

function appearance() {
  $('device').setAttribute('aria-pressed', mode === 'device');
  $('api').setAttribute('aria-pressed', mode === 'api');
  $('appearance').hidden = mode !== 'device';
  $('hint').textContent =
    mode === 'device'
      ? t('dprHint')
      : t('apiHint');
  $('scaleLabel').textContent = zoom ? Math.round(zoom * 100) + '%' : t('fit');
}

function menu(open) {
  $('menu').hidden = !open;
  $('more').setAttribute('aria-expanded', open);
}

$('more').onclick = () => menu($('menu').hidden);
document.addEventListener('click', event => {
  if (!event.target.closest('#more')) menu(false);
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  if (page) closeEditor(true);
  else menu(false);
});
async function syncFrameRule(tabId, active) {
  if (!tabId || !chrome.declarativeNetRequest?.updateSessionRules) return;
  const update = { removeRuleIds: [tabId] };
  if (active) {
    update.addRules = [
      {
        id: tabId,
        priority: 1,
        action: {
          type: 'modifyHeaders',
          responseHeaders: [
            { header: 'x-frame-options', operation: 'remove' },
            { header: 'content-security-policy', operation: 'remove' },
            {
              header: 'content-security-policy-report-only',
              operation: 'remove',
            },
          ],
        },
        condition: {
          tabIds: [tabId],
          resourceTypes: ['main_frame', 'sub_frame'],
        },
      },
    ];
  }
  await chrome.declarativeNetRequest.updateSessionRules(update).catch(() => {});
}

for (const id of ['device', 'api']) {
  $(id).onclick = async () => {
    if (mode === id) return;
    mode = id;
    zoom = 0;
    appearance();
    if (enabled && tab?.id) await syncFrameRule(tab.id, mode === 'device');
    change(false, true);
  };
}
$('shell').onchange = () => change(false, true);
$('showCornerMask').onchange = () => change(false, true);
const states = ['closed', 'open', 'halfOpen', 'unsupported'];
const angles = [0, 90, 180, 270];
const sides = { top: 'shortTop', right: 'shortRight', bottom: 'shortBottom', left: 'shortLeft' };
let device,
  profile,
  tab,
  origin,
  enabled,
  revision = 0;

// 外屏 1398×2034（@3x -> 466×678），内屏 2007×2853 下采样渲染（@3x -> 669×951），摄像头宽度暂定。
const captured = [
  ...[0, 180].map(rotation => ({
    foldState: 'closed',
    rotation,
    viewport: { width: 466, height: 678, devicePixelRatio: 3 },
    safeAreaInsets: { top: 0, right: 84, bottom: 34, left: 0 },
    blockedAreas: [
      { type: 'occlusion', x: 382, y: 0, width: 84, height: 174 },
      {
        type: 'occlusion',
        x: 399.6666666666667,
        y: 29.333333333333332,
        width: 37,
        height: 37,
      },
    ],
  })),
  ...[0, 180].map(rotation => ({
    foldState: 'open',
    rotation,
    viewport: { width: 669, height: 951, devicePixelRatio: 3 },
    safeAreaInsets: { top: 82, right: 0, bottom: 34, left: 0 },
    blockedAreas: [{ type: 'occlusion', x: 525, y: 0, width: 144, height: 82 }],
  })),
  ...[90, 270].map(rotation => ({
    foldState: 'open',
    rotation,
    viewport: { width: 951, height: 669, devicePixelRatio: 3 },
    safeAreaInsets: { top: 0, right: 84, bottom: 34, left: 0 },
    blockedAreas: [{ type: 'occlusion', x: 867, y: 0, width: 84, height: 124 }],
  })),
];

function buildProfiles(specs) {
  const profiles = [];
  for (const foldState of states) {
    const [w, h, devicePixelRatio] = specs[foldState];
    for (const rotation of angles) {
      const landscape = rotation % 180 !== 0;
      const [width, height] = landscape ? [h, w] : [w, h];
      const safeAreaInsets = { top: 0, right: 0, bottom: 0, left: 0 };
      safeAreaInsets[['top', 'left', 'bottom', 'right'][rotation / 90]] = 60;
      safeAreaInsets[['bottom', 'right', 'top', 'left'][rotation / 90]] = 20;
      const blockedAreas = [
        {
          type: 'occlusion',
          x: landscape ? (rotation === 90 ? 10 : width - 50) : width / 2 - 40,
          y: landscape ? height / 2 - 40 : rotation === 0 ? 10 : height - 50,
          width: landscape ? 40 : 80,
          height: landscape ? 80 : 40,
        },
      ];
      if (foldState === 'halfOpen') blockedAreas.push(foldArea(width, height));
      profiles.push({
        foldState,
        rotation,
        viewport: { width, height, devicePixelRatio },
        safeAreaInsets,
        blockedAreas,
      });
    }
  }
  return profiles;
}

const defaultProfiles = buildProfiles({
  closed: [466, 678, 3],
  open: [669, 951, 3],
  halfOpen: [669, 951, 3],
  unsupported: [390, 844, 2],
}).map(item => {
  const preset = captured.find(
    p => p.foldState === item.foldState && p.rotation === item.rotation,
  );
  return preset ? structuredClone(preset) : item;
});

const legacyProfiles = [
  ...buildProfiles({
    closed: [390, 844, 2],
    open: [720, 960, 2],
    halfOpen: [720, 960, 2],
    unsupported: [390, 844, 2],
  }),
  ...captured.map(p => ({
    ...p,
    viewport: {
      width: p.viewport.width,
      height: p.foldState === 'closed' ? 844 : p.viewport.height,
      devicePixelRatio: 2,
    },
  })),
];

function sameProfile(a, b) {
  const same = (x, y) => Object.keys(x).every(key => x[key] === y[key]);
  return (
    same(a.viewport, b.viewport) &&
    same(a.safeAreaInsets, b.safeAreaInsets) &&
    a.blockedAreas.length === b.blockedAreas.length &&
    a.blockedAreas.every((area, i) => same(area, b.blockedAreas[i]))
  );
}

// 只迁移未改动的旧内置参数，按字段比较以兼容 Chrome 存储的键顺序。
function upgrade(item) {
  const matches = p =>
    p.foldState === item.foldState && p.rotation === item.rotation;
  const target = defaultProfiles.find(matches);
  if (!target || sameProfile(item, target)) return;
  if (legacyProfiles.some(old => matches(old) && sameProfile(old, item))) {
    return structuredClone(target);
  }
}

function presets(saved) {
  if (!saved) {
    return {
      name: 'Duo 内置参数',
      version: 1,
      profiles: structuredClone(defaultProfiles),
    };
  }
  if (!['Duo 示例参数', 'Duo 内置参数'].includes(saved.name)) return saved;
  saved.profiles = saved.profiles.map(item => upgrade(item) || item);
  saved.name = 'Duo 内置参数';
  return saved;
}

function foldArea(width, height) {
  return width > height
    ? { type: 'fold', x: width / 2 - 10, y: 0, width: 20, height }
    : { type: 'fold', x: 0, y: height / 2 - 10, width, height: 20 };
}

function validate(input) {
  const number = n => Number.isFinite(n) && n >= 0;
  const positive = n => number(n) && n > 0;
  const seen = new Set();
  if (
    input?.version !== 1 ||
    typeof input.name !== 'string' ||
    !Array.isArray(input.profiles) ||
    !input.profiles.length
  )
    return false;
  return input.profiles.every(p => {
    const id = p?.foldState + '/' + p?.rotation;
    if (!p || seen.has(id)) return false;
    seen.add(id);
    return (
      states.includes(p.foldState) &&
      angles.includes(p.rotation) &&
      positive(p.viewport?.width) &&
      positive(p.viewport.height) &&
      positive(p.viewport.devicePixelRatio) &&
      Object.keys(sides).every(k => number(p.safeAreaInsets?.[k])) &&
      Array.isArray(p.blockedAreas) &&
      p.blockedAreas.every(
        a =>
          (a?.type === 'occlusion' ||
            (a?.type === 'fold' && p.foldState === 'halfOpen')) &&
          number(a.x) &&
          number(a.y) &&
          positive(a.width) &&
          positive(a.height),
      )
    );
  });
}

function message(text, ok = false) {
  $('status').textContent = text;
  $('site').classList.toggle('ok', ok);
}

function fields(container, obj, labels, positive = []) {
  container.replaceChildren();
  for (const [key, title] of Object.entries(labels)) {
    const label = document.createElement('label');
    label.className = 'row';
    label.textContent = title;
    const input = document.createElement('input');
    input.type = 'number';
    input.step = 'any';
    input.min = positive.includes(key) ? '0.01' : '0';
    input.required = true;
    input.value = obj[key];
    input.oninput = () => {
      if (input.validity.valid) obj[key] = input.valueAsNumber;
      preview();
    };
    const wrap = document.createElement('span');
    wrap.className = 'num';
    wrap.append(
      input,
      key === 'devicePixelRatio' ? '' : page === 'screen' ? 'px' : 'pt',
    );
    label.append(wrap);
    container.append(label);
  }
}

function button(parent, title, action) {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = title;
  el.onclick = action;
  parent.append(el);
  return el;
}

function byAngle(angle, state = profile.foldState) {
  return device.profiles.find(
    p => p.foldState === state && p.rotation === angle,
  );
}

function render() {
  $('name').textContent = device.name === 'Duo 内置参数' ? t('builtIn') : device.name;
  const { width, height } = profile.viewport;
  const factor = Math.min(172 / width, 133 / height);
  $('phone').style.width = width * factor + 'px';
  $('phone').style.height = height * factor + 'px';
  $('phone').classList.toggle('half', profile.foldState === 'halfOpen');
  $('phone').classList.toggle('wide', width > height);
  $('size').textContent = width + ' × ' + height;
  $('orientation').textContent =
    '·  ' + profile.rotation + '°  ·  ' + (width > height ? t('landscape') : t('portrait'));
  $('safeValue').textContent =
    Object.keys(sides)
      .filter(k => profile.safeAreaInsets[k])
      .map(k => t(sides[k]) + ' ' + profile.safeAreaInsets[k])
      .join(' · ') || t('none');
  $('count').textContent = String(profile.blockedAreas.length);
  $('states').replaceChildren();
  for (const state of states) {
    const target =
      byAngle(profile.rotation, state) ||
      device.profiles.find(p => p.foldState === state);
    const el = button($('states'), t(state), () => choose(target));
    el.disabled = !target;
    el.setAttribute('aria-pressed', state === profile.foldState);
  }
  $('angles').replaceChildren();
  for (const angle of angles) {
    const target = byAngle(angle);
    const el = button($('angles'), angle + '°', () => choose(target));
    el.disabled = !target;
    el.setAttribute('aria-pressed', angle === profile.rotation);
  }
  for (const [id, step] of [['left', -90], ['right', 90]]) {
    const target = [1, 2, 3]
      .map(n => byAngle((profile.rotation + n * step + 360) % 360))
      .find(Boolean);
    $(id).disabled = !target;
    $(id).onclick = () => choose(target);
  }
}

function preview() {
  const { width, height } = draft.viewport;
  const ratio = Math.min(
    236 / width,
    ($('diagram').clientWidth - 60) / width,
    166 / height,
  );
  $('outline').style.width = width * ratio + 'px';
  $('outline').style.height = height * ratio + 'px';
  $('regions').replaceChildren();
  function rect(x, y, w, h, color) {
    const el = document.createElement('div');
    Object.assign(el.style, {
      left: x * ratio + 'px',
      top: y * ratio + 'px',
      width: w * ratio + 'px',
      height: h * ratio + 'px',
      background: color,
    });
    $('regions').append(el);
  }
  const { top, right, bottom, left } = draft.safeAreaInsets;
  $('safeNote').textContent = t('safeNote');
  for (const [index, id] of [
    'top',
    'rightInset',
    'bottom',
    'leftInset',
  ].entries()) {
    const value = [top, right, bottom, left][index];
    $(id).hidden = page !== 'safe';
    $(id).textContent = Math.round(value * 10) / 10;
    $(id).classList.toggle('zero', !value);
  }
  if (page !== 'areas' && $('safe').checked) {
    const blue = '#90ccff';
    rect(0, 0, width, top, blue);
    rect(0, 0, left, height, blue);
    rect(width - right, 0, right, height, blue);
  }
  if (page !== 'safe' && $('areas').checked) {
    for (const a of draft.blockedAreas)
      rect(
        a.x,
        a.y,
        a.width,
        a.height,
        a.type === 'fold' ? '#ffb24f' : '#f48b86',
      );
  }
}

function renderDetail() {
  preview();
  if (page === 'screen') {
    fields(
      $('viewport'),
      draft.viewport,
      { width: t('width'), height: t('height'), devicePixelRatio: 'DPR' },
      ['width', 'height', 'devicePixelRatio'],
    );
  } else if (page === 'safe') {
    fields($('insets'), draft.safeAreaInsets, {
      top: t('top'),
      right: t('right'),
      bottom: t('bottom'),
      left: t('left'),
    });
  } else if (page === 'zoom') {
    $('scales').replaceChildren();
    for (const value of [0, 0.5, 0.75, 1, 1.25]) {
      const el = button($('scales'), value ? value * 100 + '%' : t('fit'), () =>
        adjust(value),
      );
      el.className = 'row';
      el.setAttribute('aria-pressed', value === draftZoom);
    }
    $('fit').textContent = draftZoom
      ? Math.round(draftZoom * 100) + '% · ' + t('resetZoom')
      : t('fit');
  } else {
    $('fold').disabled = draft.foldState !== 'halfOpen';
    $('blocks').replaceChildren();
    draft.blockedAreas.forEach((area, index) => {
      const box = document.createElement('article');
      box.className = 'group';
      const head = document.createElement('div');
      head.className = 'row';
      head.textContent =
        (area.type === 'fold' ? t('hinge') : t('systemArea')) + ' · ' + (index + 1);
      button(head, t('remove'), () => {
        draft.blockedAreas.splice(index, 1);
        renderDetail();
      }).className = 'danger';
      const inputs = document.createElement('div');
      fields(
        inputs,
        area,
        { x: t('x'), y: t('y'), width: t('width'), height: t('height') },
        ['width', 'height'],
      );
      box.append(head, inputs);
      $('blocks').append(box);
    });
  }
}

for (const entry of document.querySelectorAll('[data-page]')) {
  entry.onclick = () => {
    page = entry.dataset.page;
    draft = structuredClone(profile);
    draftZoom = zoom;
    originalFlags = { safe: $('safe').checked, areas: $('areas').checked };
    $('title').textContent = t(page);
    $('home').hidden = true;
    $('editor').hidden = false;
    for (const id of ['screen', 'zoom', 'safe', 'areas'])
      $(id + 'Page').hidden = id !== page;
    $('diagram').hidden = page === 'zoom';
    renderDetail();
    window.scrollTo(0, 0);
  };
}

function closeEditor(cancel) {
  if (!page) return;
  if (cancel) {
    $('safe').checked = originalFlags.safe;
    $('areas').checked = originalFlags.areas;
  }
  for (const id of ['viewport', 'insets', 'blocks']) $(id).replaceChildren();
  page = null;
  $('editor').hidden = true;
  $('home').hidden = false;
  window.scrollTo(0, 0);
}

$('cancel').onclick = () => closeEditor(true);
$('editor').onsubmit = e => {
  e.preventDefault();
  const visual = JSON.stringify(draft) === JSON.stringify(profile);
  profile = Object.assign(byAngle(draft.rotation), draft);
  zoom = draftZoom;
  closeEditor(false);
  appearance();
  render();
  change(false, visual);
};
$('restore').onclick = () => {
  const preset = presets().profiles.find(
    p => p.foldState === draft.foldState && p.rotation === draft.rotation,
  );
  draft.safeAreaInsets = preset.safeAreaInsets;
  renderDetail();
};
$('safe').onchange = $('areas').onchange = preview;
window.addEventListener('resize', () => {
  if (page) preview();
});
function adjust(value) {
  draftZoom = value;
  renderDetail();
}
$('fit').onclick = () => adjust(0);
$('minus').onclick = () => adjust(Math.max(0.1, (draftZoom || scale) - 0.1));
$('plus').onclick = () => adjust(Math.min(3, (draftZoom || scale) + 0.1));
$('camera').onclick = () => {
  draft.blockedAreas.push({
    type: 'occlusion',
    x: 0,
    y: 0,
    width: 40,
    height: 50,
  });
  renderDetail();
};
$('fold').onclick = () => {
  draft.blockedAreas.push(
    foldArea(draft.viewport.width, draft.viewport.height),
  );
  renderDetail();
};
$('auto').onchange = () => {
  $('push').hidden = $('auto').checked;
};
$('push').onclick = () => change(true);
function choose(next) {
  profile = next;
  render();
  change();
}

function config() {
  const { foldState, rotation, safeAreaInsets, blockedAreas } = profile;
  return {
    data: { foldState, rotation, safeAreaInsets, blockedAreas },
    viewport: profile.viewport,
    previewTitle: t('previewTitle'),
    frameTitle: t('frameTitle'),
    mode,
    zoom,
    shell: $('shell').checked,
    safe: $('safe').checked,
    areas: $('areas').checked,
    hideCornerMask: !$('showCornerMask').checked,
  };
}

async function execute(target, next, notify = false) {
  const [response] = await chrome.scripting.executeScript({
    target: { tabId: target.id },
    injectImmediately: true,
    world: 'MAIN',
    func: (url, args) =>
      location.origin === url
        ? window.__duoWebViewSimulatorV1?.(...args)
        : null,
    args: [
      new URL(target.url).origin,
      next === undefined ? [] : [next, notify],
    ],
  });
  return response.result;
}

function showTarget() {
  // Chrome omits the URL when the extension lacks access to this tab.
  const needsAccess = tab?.id != null && !tab.url;
  $('site').textContent = origin
    ? new URL(origin).host
    : t(needsAccess ? 'authorize' : 'unsupportedPage');
  $('toggle').querySelector('span').textContent = t(
    enabled ? 'stop' : needsAccess ? 'identifySite' : 'toggle',
  );
  $('toggle').disabled = !origin && !needsAccess;
  if (needsAccess) message(t('tabAccessHint'));
}

function display(result) {
  enabled = !!result?.config;
  $('toggle').classList.toggle('stopping', enabled);
  $('closeHint').hidden = !enabled;
  showTarget();
  $('push').hidden = $('auto').checked;
  $('push').disabled = !enabled;
  $('reload').disabled = !enabled || !!result?.loading;
  if (result?.loading || result?.blocked) {
    $('metrics').textContent = '';
    if (result.loading) {
      const stamp = revision;
      setTimeout(() => {
        if (stamp === revision) refresh();
      }, 800);
      return message(t('reloading'));
    }
    return message(t('loading'));
  }
  scale = result?.scale || 1;
  $('metrics').textContent = result
    ? `${t('actual')} ${result.width} × ${result.height} · DPR ${result.dpr}`
    : '';
  if (!enabled) {
    if (origin || tab?.url) message(t('disabled'));
  } else if (result.connected)
    message(
      mode === 'device' ? t('connectedDevice') : t('connectedApi'),
      true,
    );
  else if (mode === 'device')
    message(t('noNative'), true);
  else message(t('noMock'));
}

async function change(force = false, visual = false) {
  if (!$('editor').reportValidity()) return;
  const stamp = ++revision;
  try {
    await chrome.storage.local.set({ device });
    if (!enabled || stamp !== revision) return;
    const result = await execute(
      tab,
      config(),
      !visual && (force || $('auto').checked),
    );
    if (stamp === revision) display(result);
  } catch {
    message(t('updateError'));
  }
}

async function refresh() {
  closeEditor(true);
  menu(false);
  const stamp = ++revision;
  const [current] = await chrome.tabs.query({
    active: true,
    currentWindow: true,
  });
  if (stamp !== revision) return;
  tab = current;
  origin = /^https?:/.test(tab?.url) ? new URL(tab.url).origin : '';
  display(null);
  const stored = await chrome.storage.local.get('device');
  if (stamp !== revision) return;
  device = presets(stored.device);
  profile = device.profiles[0];
  $('safe').checked = $('areas').checked = true;
  $('showCornerMask').checked = true;
  mode = 'device';
  zoom = 0;
  $('shell').checked = true;
  appearance();
  render();
  if (!origin) return;
  let result = await execute(tab).catch(() => null);
  // 扩展重新加载后，已打开的业务页仍可能使用旧版蒙层。
  if (
    stamp === revision &&
    result?.config &&
    !result.blocked &&
    !result.supportsCornerMask
  ) {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true },
      world: 'MAIN',
      files: ['inject.js'],
    });
    if (stamp !== revision) return;
    result = await execute(tab).catch(() => null);
  }
  // 顶层预览容器先于业务页面加载完成；仅在 iframe 尚未就绪或页面仍在加载时短暂等待。
  if (result?.config) {
    await chrome.storage.session.set({ ['simulation:' + tab.id]: true });
    if (stamp !== revision) return;
  }
  if (result?.config?.mode === 'device') {
    await syncFrameRule(tab.id, true);
  }
  for (
    let i = 0;
    result?.config?.mode === 'device' &&
    (result.blocked || (!result.connected && !result.ready)) &&
    i < 30;
    i++
  ) {
    if (!i) message(t('waiting'));
    await new Promise(resolve => setTimeout(resolve, 250));
    if (stamp !== revision) return;
    result = await execute(tab).catch(() => null);
  }
  if (stamp !== revision || !result) return;
  if (result.config) {
    const { data, safe, areas } = result.config;
    mode = result.config.mode || 'api';
    zoom = result.config.zoom || 0;
    $('shell').checked = result.config.shell !== false;
    appearance();
    const match = device.profiles.find(
      p => p.foldState === data.foldState && p.rotation === data.rotation,
    );
    const snapshot = { ...data, viewport: result.config.viewport };
    $('safe').checked = safe;
    $('areas').checked = areas;
    $('showCornerMask').checked = !result.config.hideCornerMask;
    if (match && device.name === 'Duo 内置参数' && upgrade(snapshot)) {
      profile = match;
      result = await execute(tab, config(), $('auto').checked);
      if (stamp !== revision || !result) return;
    } else if (match) profile = Object.assign(match, snapshot);
    else {
      profile = snapshot;
      device.profiles.push(profile);
    }
    render();
  }
  display(result);
  if (result.blocked)
    message(t('blocked'));
}

$('reload').onclick = async () => {
  const stamp = ++revision;
  $('reload').disabled = true;
  message(t('reloading'));
  try {
    if (mode === 'device') {
      await syncFrameRule(tab.id, true);
      const [response] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        world: 'MAIN',
        func: url => {
          const frame = document.getElementById('duo-webview-preview');
          if (location.origin !== url || !frame?.contentDocument) return false;
          // 保留业务页面当前路由，避免重置为 iframe 最初的地址。
          frame.contentWindow.location.reload();
          return true;
        },
        args: [origin],
      });
      if (!response.result) throw new Error(t('accessError'));
    } else {
      await chrome.tabs.reload(tab.id);
    }
    if (stamp === revision) display({ config: config(), loading: true });
  } catch {
    if (stamp !== revision) return;
    $('reload').disabled = false;
    message(t('reloadError'));
  }
};

$('toggle').onclick = async () => {
  const target = tab;
  if (!origin) {
    if (target?.id == null || target.url) return;
    try {
      if (await chrome.permissions.request({ permissions: ['tabs'] }))
        return refresh();
      if (target === tab) message(t('tabAccessDenied'));
    } catch (error) {
      if (target === tab) message(t('tabAccessHint') + ' ' + error.message);
    }
    return;
  }
  const stamp = ++revision;
  try {
    if (enabled) {
      await syncFrameRule(target.id, false);
      const result = await execute(target, null);
      await chrome.storage.session.remove('simulation:' + target.id);
      if (stamp === revision) {
        display(result);
        message(t('stopped'));
      }
      return;
    }
    if (!$('editor').reportValidity()) return;
    const url = new URL(target.url);
    const match = url.protocol + '//' + url.hostname + '/*';
    if (!(await chrome.permissions.request({ origins: [match] })))
      return message(t('denied'));
    const scripts = await chrome.scripting.getRegisteredContentScripts();
    const existing = scripts.find(s => s.matches.includes(match));
    if (existing && !existing.allFrames) {
      await chrome.scripting.updateContentScripts([
        { id: existing.id, allFrames: true },
      ]);
    } else if (!existing) {
      await chrome.scripting.registerContentScripts([
        {
          id: 'duo-' + crypto.randomUUID(),
          matches: [match],
          js: ['inject.js'],
          allFrames: true,
          world: 'MAIN',
          runAt: 'document_start',
        },
      ]);
    }
    if (stamp !== revision) return;
    await chrome.storage.session.set({ ['simulation:' + target.id]: true });
    if (stamp !== revision) return;
    await syncFrameRule(target.id, mode === 'device');
    await chrome.scripting.executeScript({
      target: { tabId: target.id },
      world: 'MAIN',
      files: ['inject.js'],
    });
    const result = await execute(target, config(), true);
    if (stamp === revision) display(result);
  } catch (error) {
    message(t('failed') + ' ' + error.message);
  }
};

$('reset').onclick = () => {
  device = presets();
  choose(device.profiles[0]);
};
$('save').onclick = () => {
  if (!$('editor').reportValidity()) return;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(device, null, 2)], { type: 'application/json' }),
  );
  link.download = 'duo-profiles.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
$('load').onclick = () => $('file').click();
$('file').onchange = async e => {
  try {
    const input = JSON.parse(await e.target.files[0].text());
    if (!validate(input)) throw new Error();
    device = input;
    choose(device.profiles[0]);
  } catch {
    message(t('invalid'));
  }
  e.target.value = '';
};
const languageSheet = $('languageSheet');
const languages = [...languageSheet.querySelectorAll('button[value]')];
function applyLanguage(value) {
  const selected = languages.find(button => button.value === value) || languages[0];
  localize(selected.value);
  for (const button of languages)
    button.setAttribute('aria-pressed', button === selected);
}
applyLanguage(localStorage.getItem('language'));
$('language').onclick = () => {
  languageSheet.showModal();
  languageSheet.querySelector('[aria-pressed="true"]').focus();
};
$('cancelLanguage').onclick = () => languageSheet.close();
languageSheet.onclick = event => {
  if (event.target === languageSheet) return languageSheet.close();
  const button = event.target.closest('button[value]');
  if (!button) return;
  languageSheet.close();
  if (button.getAttribute('aria-pressed') === 'true') return;
  localStorage.setItem('language', button.value);
  applyLanguage(button.value);
  showTarget();
  if (!device) return;
  appearance();
  render();
  if (!enabled) return display(null);
  const stamp = revision;
  execute(tab, config()).then(result => {
    if (stamp === revision) display(result);
  }).catch(() => {
    if (stamp === revision) message(t('updateError'));
  });
};

// 旧版 Chrome 没有 sidePanel.onClosed，隐藏标签页或切换焦点不触发 pagehide。
if (!chrome.sidePanel.onClosed) {
  window.addEventListener('pagehide', () => {
    if (tab) chrome.runtime.sendMessage({ type: 'panelClosed', windowId: tab.windowId });
  });
}

chrome.runtime.onMessage.addListener(msg => {
  if (msg === 'refresh') refresh();
});
chrome.tabs.onActivated.addListener(refresh);
chrome.tabs.onUpdated.addListener((id, info) => {
  if (id === tab?.id && info.status === 'complete') refresh();
});
refresh();
