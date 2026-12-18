const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('corner mask only hides red fills in the top-right status area', () => {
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
  vm.runInNewContext(fs.readFileSync('inject.js', 'utf8'), {
    window, top: window, innerWidth: 466, innerHeight: 678, devicePixelRatio: 3,
    document: { documentElement: root, createElement: element, createElementNS: element },
    sessionStorage: { getItem() {}, setItem() {} },
    setTimeout() {}, clearTimeout() {},
  });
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
  const draw = window.__duoWebViewSimulatorV1;
  const red = () => layers.filter(css => css.includes('#f03e3e99'));
  draw(config);
  assert.equal(red().length, 3);
  draw({ ...config, hideCornerMask: true });
  assert.equal(red().length, 1);
  assert.match(red()[0], /left:10px/);
  assert(layers.some(css => css.includes('#ff990088')));
  const [time, signal] = status.children;
  assert.match(time.textContent, /^\d{2}:\d{2}$/);
  assert.equal(signal.innerHTML.match(/<circle\b/g)?.length, 4);
  assert(layers.some(css => css.includes('#08090d')));
  assert.deepEqual(data, original);
  draw({ ...config, hideCornerMask: false });
  assert.equal(red().length, 3);
});
