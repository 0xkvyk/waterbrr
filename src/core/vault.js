void function initWbSafeStorage(root) {
  if (!root || root.wbSafeStorageLocalV8) {
    return
  }
  root.wbSafeStorageLocalV8 = true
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
        if (keys === null || typeof keys === 'undefined') {
          if (typeof localStorage !== 'undefined') {
            let idx = 0
            while (idx < localStorage.length) {
              const lk = localStorage.key(idx)
              if (lk && lk.startsWith('wb_')) {
                out[lk.slice(3)] = JSON.parse(localStorage.getItem(lk))
              }
              idx += 1
            }
          }
        } else {
          const list = Array.isArray(keys) ? keys : (typeof keys === 'string' ? [keys] : Object.keys(keys || {}))
          for (const k of list) {
            const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('wb_' + k) : null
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
        if (obj && typeof obj === 'object' && typeof localStorage !== 'undefined') {
          for (const k of Object.keys(obj)) {
            localStorage.setItem('wb_' + k, JSON.stringify(obj[k]))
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
        const list = Array.isArray(keys) ? keys : [keys]
        if (typeof localStorage !== 'undefined') {
          for (const k of list) {
            localStorage.removeItem('wb_' + k)
          }
        }
      } catch (e) {}
      if (typeof cb === 'function') {
        cb()
      }
      return Promise.resolve()
    }
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

// Local AES-GCM encrypted IndexedDB vault with conversation isolation and Turn-1 SPA promotion
globalThis.Waterbrr = globalThis.Waterbrr || {}

const DB_NAME = 'waterbrr_vault'
const STORE_NAME = 'handles'

let dbPromise = null
let keyPromise = null
const memoryCache = new Map()
const scopeMap = new Map()
const pendingByHost = new Map()

function readLiveLocation() {
  if (typeof globalThis !== 'undefined' && globalThis.location && globalThis.location.hostname) {
    return globalThis.location
  }
  return null
}

function getActiveScopeKey() {
  const loc = readLiveLocation()
  if (!loc) return 'global'
  const host = String(loc.hostname)
  const rawPath = String(loc.pathname || '/')
  const path = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : '/'
  if (path === '/' || path === '/app' || path === '/new' || path === '/chat') {
    return 'pending::' + host
  }
  return host + '::' + path
}

function recordScope(handle, explicitScope) {
  const scope = explicitScope || getActiveScopeKey()
  scopeMap.set(handle, scope)
  if (scope.startsWith('pending::')) {
    const host = scope.slice(9)
    if (!pendingByHost.has(host)) {
      pendingByHost.set(host, [])
    }
    const list = pendingByHost.get(host)
    if (!list.includes(handle)) {
      list.push(handle)
    }
  }
}

function promotePendingScope() {
  const active = getActiveScopeKey()
  if (active === 'global' || active.startsWith('pending::')) return 0
  const loc = readLiveLocation()
  if (!loc) return 0
  const host = String(loc.hostname)
  const pendingList = pendingByHost.get(host)
  if (!pendingList || pendingList.length === 0) return 0
  let count = 0
  for (const h of pendingList) {
    scopeMap.set(h, active)
    count += 1
  }
  pendingByHost.set(host, [])
  return count
}

function isHandleAccessible(handle) {
  if (!scopeMap.has(handle)) return true
  const recorded = scopeMap.get(handle)
  if (!recorded || recorded === 'global') return true
  const active = getActiveScopeKey()
  if (active === 'global' || recorded === active) return true
  const loc = readLiveLocation()
  if (loc && recorded === 'pending::' + String(loc.hostname)) return true
  return false
}

function openDb() {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'handle' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}

async function getVaultKey() {
  if (keyPromise) return keyPromise
  keyPromise = new Promise((resolve) => {
    globalThis.wbSafeStorageLocal.get(['vaultKeyRaw'], async (res) => {
      let rawBytes
      if (Array.isArray(res.vaultKeyRaw) && res.vaultKeyRaw.length === 32) {
        rawBytes = new Uint8Array(res.vaultKeyRaw)
      } else {
        rawBytes = crypto.getRandomValues(new Uint8Array(32))
        globalThis.wbSafeStorageLocal.set({ vaultKeyRaw: Array.from(rawBytes) })
      }
      const key = await crypto.subtle.importKey(
        'raw',
        rawBytes,
        { name: 'AES-GCM' },
        false,
        ['encrypt', 'decrypt']
      )
      resolve(key)
    })
  })
  return keyPromise
}

async function saveMapping(handle, plainValue, explicitScope) {
  const scope = explicitScope || getActiveScopeKey()
  memoryCache.set(handle, plainValue)
  recordScope(handle, scope)
  try {
    const key = await getVaultKey()
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const encoded = new TextEncoder().encode(plainValue)
    const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded)
    const db = await openDb()
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put({
      handle,
      scope,
      iv: Array.from(iv),
      cipher: Array.from(new Uint8Array(cipherBuf)),
      updatedAt: Date.now()
    })
  } catch (err) {
    // Keep memory cache active even if storage is restricted in incognito
  }
}

async function hydrateFromVault() {
  try {
    const key = await getVaultKey()
    const db = await openDb()
    const rows = await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).getAll()
      req.onsuccess = () => resolve(req.result || [])
      req.onerror = () => resolve([])
    })
    for (const row of rows) {
      if (memoryCache.has(row.handle)) continue
      try {
        const plainBuf = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: new Uint8Array(row.iv) },
          key,
          new Uint8Array(row.cipher)
        )
        memoryCache.set(row.handle, new TextDecoder().decode(plainBuf))
        recordScope(row.handle, row.scope || 'global')
      } catch (e) {}
    }
  } catch (err) {}
}

function lookupSync(handle) {
  if (!memoryCache.has(handle)) return null
  if (!isHandleAccessible(handle)) return null
  return memoryCache.get(handle) || null
}

function findExistingHandle(plainValue) {
  for (const [handle, val] of memoryCache.entries()) {
    if (val === plainValue && isHandleAccessible(handle)) return handle
  }
  return null
}

function nextIndex(prefix) {
  let max = 0
  const re = new RegExp(`^_${prefix}(\\d+)$`)
  for (const key of memoryCache.keys()) {
    const m = key.match(re)
    if (m) {
      const n = parseInt(m.at(1), 10)
      if (n > max) max = n
    }
  }
  return max + 1
}

function resetForTests() {
  memoryCache.clear()
  scopeMap.clear()
  pendingByHost.clear()
}

globalThis.Waterbrr.vault = {
  saveMapping,
  hydrateFromVault,
  lookupSync,
  findExistingHandle,
  nextIndex,
  getActiveScopeKey,
  promotePendingScope,
  resetForTests
}