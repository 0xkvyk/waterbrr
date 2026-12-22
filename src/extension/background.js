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

// Initialize defaults on install (defaulting to Safe mode) and backfill missing keys on update
chrome.runtime.onInstalled.addListener((details) => {
  const defaults = {
    enabled: true,
    savedTokens: 0,
    compressionMode: 'balanced',
    maskSecretsInDom: true
  }
  if (!details || details.reason === 'install') {
    globalThis.wbSafeStorageLocal.set(defaults)
    return
  }
  if (details.reason === 'update') {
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
})
