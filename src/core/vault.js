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

// Local AES-GCM encrypted IndexedDB vault with AAD binding, multi-tab scope slots, and Turn-1 SPA promotion
globalThis.Waterbrr = globalThis.Waterbrr || {}

const DB_NAME = 'waterbrr_vault'
const STORE_NAME = 'handles'
const KEY_META_HANDLE = '__wb_master_crypto_key__'

let dbPromise = null
let keyPromise = null
const scopedMemory = new Map()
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

function makeScopedId(scope, handle) {
  return (!scope || scope === 'global') ? handle : (scope + '::' + handle)
}

function getCandidateScopes() {
  const active = getActiveScopeKey()
  if (active === 'global') {
    return Array.of('global')
  }
  const list = Array.of(active)
  const loc = readLiveLocation()
  if (loc) {
    const pend = 'pending::' + String(loc.hostname)
    if (pend !== active) list.push(pend)
  }
  list.push('global')
  return list
}

function recordPendingHandle(scope, handle) {
  if (!scope || !scope.startsWith('pending::')) return
  const host = scope.slice(9)
  if (!pendingByHost.has(host)) {
    pendingByHost.set(host, new Array())
  }
  const list = pendingByHost.get(host)
  if (!list.includes(handle)) {
    list.push(handle)
  }
}

function promotePendingScope() {
  const active = getActiveScopeKey()
  if (active === 'global' || active.startsWith('pending::')) return 0
  const loc = readLiveLocation()
  if (!loc) return 0
  const host = String(loc.hostname)
  const pendingScope = 'pending::' + host
  const pendingList = pendingByHost.get(host)
  if (!pendingList || pendingList.length === 0) return 0
  let count = 0
  for (const h of pendingList) {
    const oldKey = makeScopedId(pendingScope, h)
    if (scopedMemory.has(oldKey)) {
      const plainVal = scopedMemory.get(oldKey)
      scopedMemory.delete(oldKey)
      scopedMemory.set(makeScopedId(active, h), plainVal)
      saveMapping(h, plainVal, active)
      count += 1
    }
  }
  pendingByHost.set(host, new Array())
  return count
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
  keyPromise = (async () => {
    try {
      const db = await openDb()
      const rows = await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly')
        const req = tx.objectStore(STORE_NAME).getAll()
        req.onsuccess = () => resolve(req.result || new Array())
        req.onerror = () => resolve(new Array())
      })
      const metaRow = rows.find((r) => r && r.handle === KEY_META_HANDLE && r.cryptoKey)
      if (metaRow && metaRow.cryptoKey && metaRow.cryptoKey.type === 'secret') {
        return metaRow.cryptoKey
      }
      if (typeof crypto.subtle.generateKey === 'function') {
        const generated = await crypto.subtle.generateKey(
          { name: 'AES-GCM', length: 256 },
          false,
          ['encrypt', 'decrypt']
        )
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite')
          tx.objectStore(STORE_NAME).put({
            handle: KEY_META_HANDLE,
            cryptoKey: generated,
            updatedAt: Date.now()
          })
          const verifyRows = await new Promise((resolve) => {
            const vTx = db.transaction(STORE_NAME, 'readonly')
            const vReq = vTx.objectStore(STORE_NAME).getAll()
            vReq.onsuccess = () => resolve(vReq.result || new Array())
            vReq.onerror = () => resolve(new Array())
          })
          const checkMeta = verifyRows.find((r) => r && r.handle === KEY_META_HANDLE && r.cryptoKey)
          if (checkMeta && checkMeta.cryptoKey && checkMeta.cryptoKey.type === 'secret') {
            return checkMeta.cryptoKey
          }
        } catch (cloneErr) {}
      }
    } catch (idbErr) {}

    return new Promise((resolve) => {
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
  })()
  return keyPromise
}

async function saveMapping(handle, plainValue, explicitScope) {
  const scope = explicitScope || getActiveScopeKey()
  const storageId = makeScopedId(scope, handle)
  scopedMemory.set(storageId, plainValue)
  recordPendingHandle(scope, handle)
  try {
    const key = await getVaultKey()
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const aad = new TextEncoder().encode(scope)
    const encoded = new TextEncoder().encode(plainValue)
    const cipherBuf = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: aad },
      key,
      encoded
    )
    const db = await openDb()
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put({
      handle: storageId,
      rawHandle: handle,
      scope,
      aadBound: true,
      iv: Array.from(iv),
      cipher: Array.from(new Uint8Array(cipherBuf)),
      updatedAt: Date.now()
    })
  } catch (err) {}
}

async function hydrateFromVault() {
  try {
    const key = await getVaultKey()
    const db = await openDb()
    const rows = await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).getAll()
      req.onsuccess = () => resolve(req.result || new Array())
      req.onerror = () => resolve(new Array())
    })
    for (const row of rows) {
      if (!row || row.handle === KEY_META_HANDLE || !Array.isArray(row.iv) || !Array.isArray(row.cipher)) {
        continue
      }
      const scope = row.scope || 'global'
      const bareHandle = row.rawHandle || row.handle
      const storageId = makeScopedId(scope, bareHandle)
      if (scopedMemory.has(storageId)) continue
      try {
        const params = { name: 'AES-GCM', iv: new Uint8Array(row.iv) }
        if (row.aadBound) {
          params.additionalData = new TextEncoder().encode(scope)
        }
        const plainBuf = await crypto.subtle.decrypt(params, key, new Uint8Array(row.cipher))
        scopedMemory.set(storageId, new TextDecoder().decode(plainBuf))
        recordPendingHandle(scope, bareHandle)
      } catch (e) {}
    }
  } catch (err) {}
}

function lookupSync(handle) {
  const scopes = getCandidateScopes()
  for (const sc of scopes) {
    const id = makeScopedId(sc, handle)
    if (scopedMemory.has(id)) {
      return scopedMemory.get(id)
    }
  }
  return null
}

function findExistingHandle(plainValue) {
  const scopes = getCandidateScopes()
  for (const sc of scopes) {
    const prefix = sc === 'global' ? '' : (sc + '::')
    for (const [id, val] of scopedMemory.entries()) {
      if (val !== plainValue) continue
      if (sc === 'global' && !id.includes('::')) {
        return id
      }
      if (prefix && id.startsWith(prefix)) {
        return id.slice(prefix.length)
      }
    }
  }
  return null
}

function nextIndex(prefix) {
  let max = 0
  const re = new RegExp(`(?:^|::)_${prefix}(\\d+)$`)
  const scopes = getCandidateScopes()
  for (const key of scopedMemory.keys()) {
    const matchesScope = scopes.some((sc) => (sc === 'global' ? !key.includes('::') : key.startsWith(sc + '::')))
    if (!matchesScope) continue
    const m = key.match(re)
    if (m) {
      const n = parseInt(m.at(1), 10)
      if (n > max) max = n
    }
  }
  return max + 1
}

function resetForTests() {
  scopedMemory.clear()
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
