// Local AES-GCM 256-bit encrypted IndexedDB vault with O(1) scoped indexes, AAD binding, and zero plaintext key fallback
globalThis.Waterbrr = globalThis.Waterbrr || {}

void function initWaterbrrUnifiedVault(root) {
  if (!root) return
  root.Waterbrr = root.Waterbrr || {}

  if (root.wbSafeStorageLocal && typeof root.wbSafeStorageLocal.remove === 'function') {
    try { root.wbSafeStorageLocal.remove(['vaultKeyRaw']) } catch (e) {}
  }

  const DB_NAME = 'waterbrr_vault'
  const STORE_NAME = 'handles'
  const KEY_META_HANDLE = '__wb_master_crypto_key__'
  const HANDLE_PARSE_RE = /^_([a-z])(\d+)$/i

  let dbPromise = null
  let keyPromise = null
  const scopedMemory = new Map()
  const reverseByScope = new Map()
  const maxSeqByScopePrefix = new Map()
  const pendingByHost = new Map()

  function readLiveLocation() {
    if (root.location && root.location.hostname) return root.location
    if (typeof globalThis !== 'undefined' && globalThis.location && globalThis.location.hostname) {
      return globalThis.location
    }
    return null
  }

  function isEphemeralBenchPage() {
    const loc = readLiveLocation()
    if (!loc) return false
    const proto = String(loc.protocol || '').toLowerCase()
    const path = String(loc.pathname || '').toLowerCase()
    return proto === 'chrome-extension:' && /\/(?:stress-suite|workbench)\.html$/.test(path)
  }

  function getActiveScopeKey() {
    const loc = readLiveLocation()
    if (!loc) return 'global'
    const host = String(loc.hostname)
    const rawPath = String(loc.pathname || '/')
    const path = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : '/'
    if (path === '/' || path === '/app' || path === '/new' || path === '/chat' || path === '/prompts/new_chat') {
      return 'pending::' + host
    }
    return host + '::' + path
  }

  function makeScopedId(scope, handle) {
    return (!scope || scope === 'global') ? handle : (scope + '::' + handle)
  }

  function getCandidateScopes() {
    const active = getActiveScopeKey()
    if (active === 'global') return Array.of('global')
    const list = Array.of(active)
    const loc = readLiveLocation()
    if (loc) {
      const pend = 'pending::' + String(loc.hostname)
      if (pend !== active) list.push(pend)
    }
    list.push('global')
    return list
  }

  function indexMemoryWrite(scope, bareHandle, plainValue) {
    const normScope = scope || 'global'
    const storageId = makeScopedId(normScope, bareHandle)
    scopedMemory.set(storageId, plainValue)

    let revMap = reverseByScope.get(normScope)
    if (!revMap) {
      revMap = new Map()
      reverseByScope.set(normScope, revMap)
    }
    if (!revMap.has(plainValue)) {
      revMap.set(plainValue, bareHandle)
    }

    const hm = String(bareHandle || '').match(HANDLE_PARSE_RE)
    if (hm) {
      const pfx = hm.at(1)
      const seqNum = parseInt(hm.at(2), 10)
      const seqKey = normScope + '::' + pfx
      const curMax = maxSeqByScopePrefix.get(seqKey) || 0
      if (seqNum > curMax) {
        maxSeqByScopePrefix.set(seqKey, seqNum)
      }
    }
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

  async function deleteScopedIdFromDb(storageId) {
    if (isEphemeralBenchPage() || typeof indexedDB === 'undefined') return
    try {
      const db = await openDb()
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const st = tx.objectStore(STORE_NAME)
      if (st && typeof st.delete === 'function') {
        st.delete(storageId)
      }
    } catch (e) {}
  }

  function promotePendingScope(explicitTargetScope, explicitHost) {
    const active = explicitTargetScope || getActiveScopeKey()
    if (active === 'global' || active.startsWith('pending::')) return 0
    const loc = readLiveLocation()
    const host = explicitHost || (loc ? String(loc.hostname) : '')
    if (!host) return 0
    const pendingScope = 'pending::' + host
    const pendingList = pendingByHost.get(host)
    if (!pendingList || pendingList.length === 0) return 0

    const pendRev = reverseByScope.get(pendingScope)
    let count = 0
    for (const h of pendingList) {
      const oldKey = makeScopedId(pendingScope, h)
      if (scopedMemory.has(oldKey)) {
        const plainVal = scopedMemory.get(oldKey)
        scopedMemory.delete(oldKey)
        if (pendRev && pendRev.get(plainVal) === h) {
          pendRev.delete(plainVal)
        }
        indexMemoryWrite(active, h, plainVal)
        saveMapping(h, plainVal, active)
        deleteScopedIdFromDb(oldKey)
        count += 1
      }
    }
    pendingByHost.set(host, new Array())
    return count
  }

  function stageHandlesForNewChat(capsuleText, opts) {
    if (typeof capsuleText !== 'string' || capsuleText.indexOf('_') === -1) return 0
    const loc = readLiveLocation()
    const host = (opts && opts.host) ? String(opts.host) : (loc && loc.hostname ? String(loc.hostname) : '')
    if (!host) return 0
    const fromScope = opts && opts.fromScope ? String(opts.fromScope) : ''
    const targetPending = 'pending::' + host
    const matches = capsuleText.match(/\b_[tuapihekc]\d+\b/g)
    if (!matches || matches.length === 0) return 0
    const uniq = Array.from(new Set(matches))
    let staged = 0
    for (const h of uniq) {
      let val = null
      if (fromScope) {
        const sid = makeScopedId(fromScope, h)
        if (scopedMemory.has(sid)) val = scopedMemory.get(sid)
      } else {
        val = lookupSync(h)
      }
      if (typeof val === 'string' && val.length > 0) {
        saveMapping(h, val, targetPending)
        staged += 1
      }
    }
    return staged
  }

  function openDb() {
    if (dbPromise) return dbPromise
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined' || !indexedDB || typeof indexedDB.open !== 'function') {
        reject(new Error('IndexedDB unavailable'))
        return
      }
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
      let generated = null
      if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.generateKey === 'function') {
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
          generated = await crypto.subtle.generateKey(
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
          } catch (putErr) {}
          return generated
        } catch (idbErr) {
          if (!generated) {
            generated = await crypto.subtle.generateKey(
              { name: 'AES-GCM', length: 256 },
              false,
              ['encrypt', 'decrypt']
            )
          }
          return generated
        }
      }
      throw new Error('WebCrypto AES-GCM unavailable')
    })()
    return keyPromise
  }

  async function saveMapping(handle, plainValue, explicitScope) {
    const scope = explicitScope || getActiveScopeKey()
    indexMemoryWrite(scope, handle, plainValue)
    recordPendingHandle(scope, handle)
    if (isEphemeralBenchPage()) return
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
      const storageId = makeScopedId(scope, handle)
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
    if (isEphemeralBenchPage()) return
    try {
      const key = await getVaultKey()
      const db = await openDb()
      const rows = await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly')
        const req = tx.objectStore(STORE_NAME).getAll()
        req.onsuccess = () => resolve(req.result || new Array())
        req.onerror = () => resolve(new Array())
      })
      const MAX_VAULT_RECORDS = 2000
      const activeSet = new Set(getCandidateScopes())
      let validRows = rows.filter((r) => r && r.handle !== KEY_META_HANDLE && Array.isArray(r.iv) && Array.isArray(r.cipher))
      if (validRows.length > MAX_VAULT_RECORDS) {
        validRows.sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0))
        const keptRows = []
        const staleIds = []
        for (const vr of validRows) {
          if (keptRows.length < MAX_VAULT_RECORDS || activeSet.has(vr.scope || 'global')) {
            keptRows.push(vr)
          } else if (vr.handle) {
            staleIds.push(vr.handle)
          }
        }
        validRows = keptRows
        if (staleIds.length > 0) {
          try {
            const pTx = db.transaction(STORE_NAME, 'readwrite')
            const pStore = pTx.objectStore(STORE_NAME)
            if (pStore && typeof pStore.delete === 'function') {
              for (const sid of staleIds) pStore.delete(sid)
            }
          } catch (e) {}
        }
      }
      for (const row of validRows) {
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
          const plainStr = new TextDecoder().decode(plainBuf)
          indexMemoryWrite(scope, bareHandle, plainStr)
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

  function findExistingHandle(plainValue, expectedPrefix) {
    const pfxGuard = expectedPrefix ? ('_' + String(expectedPrefix).replace(/^_/, '')) : ''
    const scopes = getCandidateScopes()
    for (const sc of scopes) {
      const revMap = reverseByScope.get(sc)
      if (revMap && revMap.has(plainValue)) {
        const h = revMap.get(plainValue)
        if (!pfxGuard || h.startsWith(pfxGuard)) return h
      }
    }
    return null
  }

  function nextIndex(prefix) {
    const cleanPfx = String(prefix || 'k').replace(/^_/, '')
    let max = 0
    const scopes = getCandidateScopes()
    for (const sc of scopes) {
      const cur = maxSeqByScopePrefix.get(sc + '::' + cleanPfx) || 0
      if (cur > max) max = cur
    }
    return max + 1
  }

  function getOrCreateHandle(prefix, plainValue) {
    const raw = String(plainValue || '')
    if (!raw) return null
    const cleanPfx = String(prefix || 'k').replace(/^_/, '')
    const existing = findExistingHandle(raw, cleanPfx) || findExistingHandle(raw)
    if (existing) return existing
    const idx = nextIndex(cleanPfx)
    const handle = '_' + cleanPfx + idx
    saveMapping(handle, raw)
    return handle
  }

  function resetForTests() {
    scopedMemory.clear()
    reverseByScope.clear()
    maxSeqByScopePrefix.clear()
    pendingByHost.clear()
  }

  root.Waterbrr.vault = {
    saveMapping,
    hydrateFromVault,
    lookupSync,
    findExistingHandle,
    nextIndex,
    getOrCreateHandle,
    allocateHandle: getOrCreateHandle,
    getActiveScopeKey,
    promotePendingScope,
    stageHandlesForNewChat,
    resetForTests
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
