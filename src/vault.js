// Local AES-GCM encrypted IndexedDB vault for spliced token handles
globalThis.Waterbrr = globalThis.Waterbrr || {}

const DB_NAME = 'waterbrr_vault'
const STORE_NAME = 'handles'
let dbPromise = null
let keyPromise = null
const memoryCache = new Map()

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
    (globalThis.wbSafeStorageLocal || (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local ? chrome.storage.local : null)).get(['vaultKeyRaw'], async (res) => {
      let rawBytes
      if (Array.isArray(res.vaultKeyRaw) && res.vaultKeyRaw.length === 32) {
        rawBytes = new Uint8Array(res.vaultKeyRaw)
      } else {
        rawBytes = crypto.getRandomValues(new Uint8Array(32))
        (globalThis.wbSafeStorageLocal || (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local ? chrome.storage.local : null)).set({ vaultKeyRaw: Array.from(rawBytes) })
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

async function saveMapping(handle, plainValue) {
  memoryCache.set(handle, plainValue)
  try {
    const key = await getVaultKey()
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const encoded = new TextEncoder().encode(plainValue)
    const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded)
    const db = await openDb()
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put({
      handle,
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
      } catch (e) {
      }
    }
  } catch (err) {
  }
}

function lookupSync(handle) {
  return memoryCache.get(handle) || null
}

function findExistingHandle(plainValue) {
  for (const [handle, val] of memoryCache.entries()) {
    if (val === plainValue) return handle
  }
  return null
}

function nextIndex(prefix) {
  let max = 0
  const re = new RegExp(`^_${prefix}(\\d+)$`)
  for (const key of memoryCache.keys()) {
    const m = key.match(re)
    if (m) {
      const n = parseInt(m[1], 10)
      if (n > max) max = n
    }
  }
  return max + 1
}

globalThis.Waterbrr.vault = {
  saveMapping,
  hydrateFromVault,
  lookupSync,
  findExistingHandle,
  nextIndex
}