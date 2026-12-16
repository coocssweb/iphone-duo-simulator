// Chrome localizes the manifest. The panel also supports a manual override.
const catalogs = {};
await Promise.all(['en', 'zh_CN'].map(async locale => {
  const response = await fetch(`_locales/${locale}/messages.json`);
  catalogs[locale] = await response.json();
}));

let locale;
export function t(key) {
  return (catalogs[locale][key] ?? catalogs.en[key]).message;
}

export function localize(preference) {
  const browser = /^zh\b/i.test(chrome.i18n.getUILanguage()) ? 'zh_CN' : 'en';
  locale = preference === 'auto' ? browser : preference;
  document.documentElement.lang = locale.replace('_', '-');
  for (const el of document.querySelectorAll('[data-i18n]'))
    el.textContent = t(el.dataset.i18n);
  for (const el of document.querySelectorAll('[data-tooltip], [data-label]')) {
    const label = t(el.dataset.tooltip || el.dataset.label);
    if (el.dataset.tooltip) el.title = label;
    el.setAttribute('aria-label', label);
  }
}
