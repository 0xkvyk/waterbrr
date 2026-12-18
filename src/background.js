// Set initial local state when the extension is first installed
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({ enabled: true, savedTokens: 0 })
})