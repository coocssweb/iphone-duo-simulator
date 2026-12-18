const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

function setup(modern) {
  const events = {};
  const event = name => ({ addListener(fn) { events[name] = fn; } });
  const state = { 'simulation:1': true, 'simulation:2': true, 'simulation:4': true };
  const stopped = [], removed = [];
  const chrome = {
    runtime: { onInstalled: event('install'), onMessage: event('message') },
    action: { onClicked: event('click') },
    sidePanel: modern ? { onClosed: event('close') } : {},
    tabs: {
      onRemoved: event('removed'),
      query: async ({ windowId }) => windowId === 10 ? [{id:1},{id:2},{id:3}] : [{id:4}],
    },
    storage: { session: {
      get: async () => state,
      remove: async keys => { for (const k of [keys].flat()) delete state[k]; },
    } },
    declarativeNetRequest: {
      updateSessionRules: async ({removeRuleIds}) => removed.push(...removeRuleIds),
    },
    scripting: { executeScript: async ({target, func}) => {
      assert(removed.includes(target.tabId));
      vm.runInNewContext('(' + func + ')()', { window: {
        __duoWebViewSimulatorV1(value) {
          if (value === null) stopped.push(target.tabId);
          return { config: {} };
        },
      } });
    } },
  };
  vm.runInNewContext(fs.readFileSync('background.js', 'utf8'), { chrome, console });
  return {events, state, stopped, removed};
}

for (const modern of [true, false]) {
  test(modern ? 'panel close' : 'legacy panel unload', async () => {
    const {events,state,stopped,removed} = setup(modern);
    if (modern) await events.close({windowId:10});
    else {
      events.message({type:'panelClosed',windowId:10}, {}, () => {});
      await new Promise(resolve => setImmediate(resolve));
    }
    assert.deepEqual(stopped.sort(), [1,2]);
    assert.deepEqual(removed.sort(), [1,2]);
    assert.deepEqual(state, {'simulation:4':true});
  });
}

for (const mode of ['device', 'api']) {
  test('stop clears ' + mode + ' page state', () => {
    const key = '__duoWebViewSimulatorV1';
    const saved = new Map([[key, JSON.stringify({mode, viewport:{width:400,height:800}})]]);
    const send = () => {};
    const window = {addEventListener(){}, native:{mock:true,send,trigger(){}}};
    let reloads = 0;
    const element = () => ({style:{},append(child){child.parentElement=this;}});
    const context = {
      window, top:window, innerWidth:1000, innerHeight:900, devicePixelRatio:1,
      location:{href:'https://example.org/',reload(){reloads++;}},
      sessionStorage:{getItem:k=>saved.get(k),removeItem:k=>saved.delete(k)},
      document:{open(){},write(){},close(){},body:element(),createElement:element,addEventListener(){}},
      setTimeout:fn=>fn(), clearTimeout(){},
    };
    vm.runInNewContext(fs.readFileSync('inject.js','utf8'), context);
    if (mode === 'api') assert.notEqual(window.native.send, send);
    window[key](null);
    assert(!saved.has(key));
    assert.equal(reloads, mode === 'device' ? 1 : 0);
    assert.equal(window.native.send,send);
  });
}
