// Set initial local state when the extension is first installed
chrome.runtime.onInstalled.addListener(() => {
  (globalThis.wbSafeStorageLocal || (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local ? chrome.storage.local : null)).set({ enabled: true, savedTokens: 0 })
})