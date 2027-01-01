void function initWbSafeStorage(root) {
  if (!root || root.wbSafeStorageLocalV8) {
    return
  }
  root.wbSafeStorageLocalV8 = true
  const memItems = new Map()
  const memFallback = {
    get length() {
      return memItems.size
    },
    key(i) {
      return Array.from(memItems.keys()).at(i) || null
    },
    getItem(k) {
      return memItems.has(k) ? memItems.get(k) : null
    },
    setItem(k, v) {
      memItems.set(k, String(v))
    },
    removeItem(k) {
      memItems.delete(k)
    }
  }
  function getBackingStore() {
    try {
      if (root && root.localStorage && typeof root.localStorage.getItem === 'function') {
        return root.localStorage
      }
      if (typeof localStorage !== 'undefined' && localStorage && typeof localStorage.getItem === 'function') {
        return localStorage
      }
    } catch (e) {}
    return memFallback
  }
  root.wbSafeStorageLocal = {
    get(keys, cb) {
      try {
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
          if (typeof cb === 'function') {
            chrome.storage.local.get(keys, (res) => cb(res || {}))
            return Promise.resolve({})
          }
          return chrome.storage.local.get(keys)
        }
      } catch (e) {}
      const out = {}
      try {
        const store = getBackingStore()
        if (keys === null || typeof keys === 'undefined') {
          let idx = 0
          while (idx < store.length) {
            const lk = store.key(idx)
            if (lk && lk.startsWith('wb_')) {
              out[lk.slice(3)] = JSON.parse(store.getItem(lk))
            }
            idx += 1
          }
        } else {
          const list = Array.isArray(keys) ? keys : (typeof keys === 'string' ? [keys] : Object.keys(keys || {}))
          for (const k of list) {
            const raw = store.getItem('wb_' + k)
            if (raw !== null) {
              out[k] = JSON.parse(raw)
            } else if (keys && typeof keys === 'object' && !Array.isArray(keys) && k in keys) {
              out[k] = keys[k]
            }
          }
        }
      } catch (e) {}
      if (typeof cb === 'function') {
        cb(out)
      }
      return Promise.resolve(out)
    },
    set(obj, cb) {
      try {
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
          if (typeof cb === 'function') {
            chrome.storage.local.set(obj, cb)
            return Promise.resolve()
          }
          return chrome.storage.local.set(obj)
        }
      } catch (e) {}
      try {
        if (obj && typeof obj === 'object') {
          const store = getBackingStore()
          for (const k of Object.keys(obj)) {
            store.setItem('wb_' + k, JSON.stringify(obj[k]))
          }
        }
      } catch (e) {}
      if (typeof cb === 'function') {
        cb()
      }
      return Promise.resolve()
    },
    remove(keys, cb) {
      try {
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
          if (typeof cb === 'function') {
            chrome.storage.local.remove(keys, cb)
            return Promise.resolve()
          }
          return chrome.storage.local.remove(keys)
        }
      } catch (e) {}
      try {
        const store = getBackingStore()
        const list = Array.isArray(keys) ? keys : [keys]
        for (const k of list) {
          store.removeItem('wb_' + k)
        }
      } catch (e) {}
      if (typeof cb === 'function') {
        cb()
      }
      return Promise.resolve()
    }
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

const WB_CONTENT_BUNDLE = [
  'src/extension/dlp-early-shield.js',
  'src/core/license-meter.js',
  'src/core/tokenizer.js',
  'src/core/pdf-dlp-engine.js',
  'src/core/enterprise-dlp.js',
  'src/core/vault.js',
  'src/core/router.js',
  'src/core/submod-operon.js',
  'src/engines/xylem.js',
  'src/engines/chromamorph.js',
  'src/core/lossless-pack.js',
  'src/engines/pruner.js',
  'src/engines/splicer.js',
  'src/engines/differ.js',
  'src/engines/chrysalis.js',
  'src/engines/imagepack.js',
  'src/extension/adapters.js',
  'src/extension/content.js'
]

function reinjectOpenAiTabs() {
  if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.scripting || typeof chrome.scripting.executeScript !== 'function') return
  chrome.tabs.query(
    {
      url: [
                'https://chatgpt.com/*',
        'https://chat.openai.com/*',
        'https://claude.ai/*',
        'https://gemini.google.com/*',
        'https://aistudio.google.com/*',
        'https://perplexity.ai/*',
        'https://www.perplexity.ai/*',
        'https://chat.deepseek.com/*',
        'https://grok.com/*',
        'https://copilot.microsoft.com/*',
        'https://v0.dev/*',
        'https://bolt.new/*',
        'https://lovable.dev/*'
      ]
    },
    (tabs) => {
      const err = chrome.runtime && chrome.runtime.lastError
      if (err || !Array.isArray(tabs)) return
      for (const tab of tabs) {
        if (tab && typeof tab.id === 'number') {
          chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['src/extension/file-hook-main.js'],
            world: 'MAIN'
          }).catch(() => {})
          chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: WB_CONTENT_BUNDLE
          }).catch(() => {})
        }
      }
    }
  )
}

chrome.runtime.onInstalled.addListener((details) => {
  const defaults = {
    enabled: true,
    savedTokens: 0,
    compressionMode: 'balanced',
    maskSecretsInDom: true
  }
  if (!details || details.reason === 'install') {
    globalThis.wbSafeStorageLocal.set(defaults)
  } else if (details.reason === 'update') {
    globalThis.wbSafeStorageLocal.get(Object.keys(defaults), (existing) => {
      const patch = {}
      for (const k of Object.keys(defaults)) {
        if (typeof existing[k] === 'undefined') {
          patch[k] = defaults[k]
        }
      }
      if (Object.keys(patch).length > 0) {
        globalThis.wbSafeStorageLocal.set(patch)
      }
    })
  }
  reinjectOpenAiTabs()
})

void function attachEnterpriseOffscreenBridge(root) {
  if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.onMessage || root.__wbOffscreenOcrBridge) return
  root.__wbOffscreenOcrBridge = true

  let creatingOffscreen = null
  async function ensureOffscreenReady() {
    if (!chrome.offscreen || typeof chrome.offscreen.createDocument !== 'function') return false
    if (typeof chrome.offscreen.hasDocument === 'function') {
      const exists = await chrome.offscreen.hasDocument()
      if (exists) return true
    }
    if (creatingOffscreen) {
      const pendingOk = await creatingOffscreen
      return Boolean(pendingOk)
    }
    creatingOffscreen = chrome.offscreen.createDocument({
      url: 'src/extension/offscreen.html',
      reasons: ['BLOBS'],
      justification: 'Local zero-cloud OCR bounding-box detection on pasted images and scanned PDFs'
    }).then(() => true).catch(async () => {
      if (typeof chrome.offscreen.hasDocument === 'function') {
        return Boolean(await chrome.offscreen.hasDocument().catch(() => false))
      }
      return false
    })
    const readyOk = await creatingOffscreen
    creatingOffscreen = null
    return Boolean(readyOk)
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || msg.type !== 'WB_RUN_OFFSCREEN_OCR') return false
    ensureOffscreenReady()
      .then((ok) => {
        if (!ok) {
          sendResponse({ supported: false, boxes: [] })
          return
        }
        chrome.runtime.sendMessage(
          { target: 'wb-offscreen', type: 'WB_OCR_DETECT', dataUrl: msg.dataUrl },
          (reply) => {
            const err = chrome.runtime.lastError
            sendResponse(err || !reply ? { supported: false, boxes: [] } : reply)
          }
        )
      })
      .catch(() => sendResponse({ supported: false, boxes: [] }))
    return true
  })
}(typeof globalThis !== 'undefined' ? globalThis : self)

void function wbEnsureMainWorldFirewallOnTabs() {
  if (typeof chrome === 'undefined' || !chrome.scripting || !chrome.tabs) return
  const WB_MAIN_HOST_RE = /^https:\/\/(?:chatgpt\.com|chat\.openai\.com|claude\.ai|gemini\.google\.com|aistudio\.google\.com|perplexity\.ai|www\.perplexity\.ai|chat\.deepseek\.com|grok\.com|copilot\.microsoft\.com|v0\.dev|bolt\.new|lovable\.dev)\//i
  if (chrome.tabs.onUpdated && typeof chrome.tabs.onUpdated.addListener === 'function') {
    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      const u = (changeInfo && changeInfo.url) || (tab && tab.url) || ''
      if (!tabId || !WB_MAIN_HOST_RE.test(String(u))) return
      if (changeInfo && (changeInfo.status === 'loading' || changeInfo.status === 'complete')) {
        try {
          const p = chrome.scripting.executeScript({
            target: { tabId },
            files: ['src/extension/file-hook-main.js'],
            world: 'MAIN'
          })
          if (p && typeof p.catch === 'function') p.catch(() => {})
        } catch (_e) {}
      }
    })
  }
}()
