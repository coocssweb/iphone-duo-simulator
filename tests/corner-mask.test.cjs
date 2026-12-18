const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function createOverlay() {
  const window = {};
  let layers, status;
  const element = () => ({
    style: {}, children: [], remove() {}, setAttribute() {},
    append(...nodes) { this.children.push(...nodes); },
    attachShadow() {
      layers = [];
      status = undefined;
      return { append(el) {
        layers.push(el.style.cssText);
        if (el.children.length) status = el;
      } };
    },
  });
  const root = element();
  root.style = { getPropertyValue() {}, getPropertyPriority() {}, setProperty() {} };
  let tick;
  let backgroundColor = 'rgb(0, 0, 0)';
  vm.runInNewContext(fs.readFileSync('inject.js', 'utf8'), {
    window, top: window, innerWidth: 466, innerHeight: 678, devicePixelRatio: 3,
    document: { documentElement: root, createElement: element, createElementNS: element,
      elementsFromPoint: () => [root] },
    getComputedStyle: () => ({ backgroundColor, colorScheme: 'normal' }),
    sessionStorage: { getItem() {}, setItem() {} },
    setTimeout(fn) { tick = fn; }, clearTimeout() {},
  });
  return {
    draw: window.__duoWebViewSimulatorV1,
    get layers() { return layers; },
    get status() { return status; },
    setBackground(color) { backgroundColor = color; tick(); },
  };
}

test('corner mask only hides red fills in the top-right status area', () => {
  const overlay = createOverlay();
  const data = {
    safeAreaInsets: { top: 0, right: 84, bottom: 34, left: 0 },
    blockedAreas: [
      { type: 'occlusion', x: 382, y: 0, width: 84, height: 174 },
      { type: 'occlusion', x: 400, y: 29, width: 37, height: 37 },
      { type: 'occlusion', x: 10, y: 10, width: 30, height: 30 },
      { type: 'fold', x: 0, y: 340, width: 466, height: 4 },
    ],
  };
  const original = structuredClone(data);
  const config = { mode: 'api', areas: true, viewport: { width: 466 }, data };
  const { draw } = overlay;
  const red = () => overlay.layers.filter(css => css.includes('#f03e3e99'));
  draw(config);
  assert.equal(red().length, 3);
  draw({ ...config, hideCornerMask: true });
  const { layers, status } = overlay;
  assert.equal(red().length, 1);
  assert.match(red()[0], /left:10px/);
  assert(layers.some(css => css.includes('#ff990088')));
  const [time, signal] = status.children;
  assert.equal(status.style.color, '#fff');
  overlay.setBackground('rgb(255, 255, 255)');
  assert.equal(status.style.color, '#101014');
  assert.match(time.textContent, /^\d{2}:\d{2}$/);
  assert.equal(signal.innerHTML.match(/<circle\b/g)?.length, 4);
  assert(layers.some(css => css.includes('#08090d')));
  assert.deepEqual(data, original);
  draw({ ...config, hideCornerMask: false });
  assert.equal(red().length, 3);
});

test('unfolded landscape keeps the clock and signal with an empty obstruction list', () => {
  const overlay = createOverlay();
  for (const rotation of [90, 270]) {
    const data = {
      foldState: 'open', rotation, blockedAreas: [],
      safeAreaInsets: { top: 0, right: 84, bottom: 34, left: 0 },
    };
    for (const hideCornerMask of [true, false]) {
      overlay.draw({ mode: 'api', areas: true, viewport: { width: 951, height: 669 }, data, hideCornerMask });
      const [time, signal] = overlay.status.children;
      assert.match(time.textContent, /^\d{2}:\d{2}$/);
      assert.match(signal.innerHTML, /<circle/);
      const red = overlay.layers.filter(css => css.includes('#f03e3e99'));
      assert.equal(red.length, hideCornerMask ? 0 : 1);
      if (!hideCornerMask) assert.match(red[0], /left:867px;top:0px;width:84px;height:124px/);
      assert.deepEqual(data.blockedAreas, []);
    }
  }
});
