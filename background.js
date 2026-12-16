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

// 标签页关闭时清理该标签页的设备模拟响应头规则。
chrome.tabs.onRemoved.addListener(tabId => {
  chrome.declarativeNetRequest
    ?.updateSessionRules({ removeRuleIds: [tabId] })
    .catch(() => {});
});
