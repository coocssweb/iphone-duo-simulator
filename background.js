/* eslint-disable */
// 旧版已授权站点的脚本只在顶层运行，升级后也需要覆盖设备 iframe。
chrome.runtime.onInstalled.addListener(async () => {
  const scripts = await chrome.scripting.getRegisteredContentScripts();
  const updates = scripts
    .filter(s => !s.allFrames)
    .map(({ id }) => ({ id, allFrames: true }));
  if (updates.length) await chrome.scripting.updateContentScripts(updates);
});

chrome.action.onClicked.addListener(tab => {
  chrome.sidePanel.open({ windowId: tab.windowId });
  chrome.runtime.sendMessage('refresh').catch(() => {
    // 首次打开时侧栏尚未加载，会自行读取当前标签页。
  });
});

// 侧栏销毁后由后台完成清理。按关闭时的窗口查询，兼容拖到其他窗口的标签页。
async function stopWindow({ windowId }) {
  if (!Number.isInteger(windowId)) return;
  const tabs = await chrome.tabs.query({ windowId });
  const keys = tabs.map(tab => 'simulation:' + tab.id);
  const sessions = await chrome.storage.session.get(keys);
  const ids = tabs.filter(tab => sessions['simulation:' + tab.id]).map(tab => tab.id);
  if (!ids.length) return;
  // 先恢复响应头，再让设备模式重新加载页面。
  await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: ids });
  await Promise.all(ids.map(async tabId => {
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        world: 'MAIN',
        func: () => { window.__duoWebViewSimulatorV1?.(null); },
      });
      await chrome.storage.session.remove('simulation:' + tabId);
    } catch (error) {
      // 标签页可能已关闭或导航到未授权页面，不影响其他标签页。
      console.warn('Duo: could not stop simulation', tabId, error);
    }
  }));
}

if (chrome.sidePanel.onClosed) {
  chrome.sidePanel.onClosed.addListener(stopWindow);
} else {
  chrome.runtime.onMessage.addListener((msg, sender, respond) => {
    if (msg?.type !== 'panelClosed') return;
    stopWindow(msg).then(() => respond(true), () => respond(false));
    return true;
  });
}

chrome.tabs.onRemoved.addListener(tabId => {
  chrome.storage.session.remove('simulation:' + tabId);
  chrome.declarativeNetRequest
    ?.updateSessionRules({ removeRuleIds: [tabId] })
    .catch(() => {});
});
