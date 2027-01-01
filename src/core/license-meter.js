/* wb-iife-scope-guard-open */
void function wbIsolatedFileScope() {
globalThis.Waterbrr = globalThis.Waterbrr || {}

void function initWaterbrrLicenseMeter(root) {
  if (!root) return
  root.Waterbrr = root.Waterbrr || {}
  if (root.Waterbrr.licenseMeter && root.Waterbrr.licenseMeter._v180) return

  const CTRP_FREE_LIMIT = 250000
  const CTRP_ROOT_PUB_JWK = {
    kty: 'EC',
    crv: 'P-256',
    x: '4wfCPiaRfRVlTl4H9VwRjYhhBr--W3oxe3UkhVvrTEc',
    y: 'nwb-jHGTdOu9IQ_YMvTFgNXyMB8JIj5iZXceMfpkAX4',
    ext: true
  }

  let cachedState = {
    checked: false,
    valid: false,
    plan: 'Free Tier',
    sub: '',
    exp: 0,
    reason: 'Free Tier'
  }
  let pubKeyCache = null

  function decodeBase64Url(b64u) {
    if (typeof b64u !== 'string' || !b64u) return null
    if (!/^[A-Za-z0-9_-]+$/.test(b64u)) return null
    const std = b64u.replace(/-/g, '+').replace(/_/g, '/')
    const mod = std.length % 4
    if (mod === 1) return null
    const pad = mod === 0 ? '' : '='.repeat(4 - mod)
    try {
      const bin = atob(std + pad)
      const out = new Uint8Array(bin.length)
      let i = 0
      while (i < bin.length) {
        out[i] = bin.charCodeAt(i)
        i += 1
      }
      return out
    } catch (e) {
      return null
    }
  }

  function getSubtle() {
    if (root.crypto && root.crypto.subtle) return root.crypto.subtle
    if (typeof crypto !== 'undefined' && crypto && crypto.subtle) return crypto.subtle
    return null
  }

  function importVerifyKey(jwkObj) {
    const subtle = getSubtle()
    if (!subtle || typeof subtle.importKey !== 'function') return Promise.resolve(null)
    if (jwkObj === CTRP_ROOT_PUB_JWK && pubKeyCache) return pubKeyCache
    const p = subtle.importKey(
      'jwk',
      jwkObj,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    ).catch(() => null)
    if (jwkObj === CTRP_ROOT_PUB_JWK) pubKeyCache = p
    return p
  }

  async function verifyLicenseKey(keyStr, customPubJwk) {
    if (!keyStr || typeof keyStr !== 'string') {
      return { valid: false, reason: 'Empty license key', payload: null }
    }
    const clean = keyStr.trim()
    if (clean.length < 32 || clean.length > 2048) {
      return { valid: false, reason: 'Invalid key length', payload: null }
    }
    const parts = clean.split('.')
    if (parts.length !== 3 || parts[0] !== 'CTRP1') {
      return { valid: false, reason: 'Expected CTRP1.<payload>.<signature>', payload: null }
    }
    const payloadBytes = decodeBase64Url(parts[1])
    const sigBytes = decodeBase64Url(parts[2])
    if (!payloadBytes || !sigBytes || sigBytes.byteLength !== 64) {
      return { valid: false, reason: 'Malformed payload or 64-byte P-256 signature', payload: null }
    }
    let payload = null
    try {
      payload = JSON.parse(new TextDecoder('utf-8').decode(payloadBytes))
    } catch (e) {
      return { valid: false, reason: 'Invalid payload JSON', payload: null }
    }
    if (!payload || typeof payload !== 'object') {
      return { valid: false, reason: 'Invalid payload object', payload: null }
    }
    if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp) || Date.now() > payload.exp) {
      return { valid: false, reason: 'License expired', payload }
    }
    const subtle = getSubtle()
    if (!subtle || typeof subtle.verify !== 'function') {
      return { valid: false, reason: 'WebCrypto ECDSA unavailable', payload }
    }
    const useJwk = (customPubJwk && typeof customPubJwk === 'object') ? customPubJwk : CTRP_ROOT_PUB_JWK
    const pubKey = await importVerifyKey(useJwk)
    if (!pubKey) {
      return { valid: false, reason: 'Invalid verification public key', payload }
    }
    const signedBytes = new TextEncoder().encode(parts[0] + '.' + parts[1])
    let ok = false
    try {
      ok = await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pubKey, sigBytes, signedBytes)
    } catch (e) {
      ok = false
    }
    if (!ok) {
      return { valid: false, reason: 'Signature mismatch', payload }
    }
    return {
      valid: true,
      reason: 'Active ' + String(payload.plan || 'CTRP-PASS'),
      payload
    }
  }

  function refreshLicenseState(cb) {
    const done = (nextSt) => {
      cachedState = nextSt
      if (typeof cb === 'function') cb(nextSt)
    }
    const evalKey = (rawKey) => {
      if (!rawKey || typeof rawKey !== 'string' || !rawKey.trim()) {
        done({ checked: true, valid: false, plan: 'Free Tier', sub: '', exp: 0, reason: 'Free Tier' })
        return
      }
      verifyLicenseKey(rawKey).then((res) => {
        if (res.valid && res.payload) {
          done({
            checked: true,
            valid: true,
            plan: String(res.payload.plan || 'CTRP-PASS'),
            sub: String(res.payload.sub || ''),
            exp: Number(res.payload.exp || 0),
            reason: res.reason
          })
        } else {
          done({ checked: true, valid: false, plan: 'Free Tier', sub: '', exp: 0, reason: res.reason || 'Invalid' })
        }
      }).catch(() => {
        done({ checked: true, valid: false, plan: 'Free Tier', sub: '', exp: 0, reason: 'Error' })
      })
    }
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.managed) {
      try {
        chrome.storage.managed.get(['ctrpEnterpriseLicenseKey'], (mRes) => {
          const mKey = mRes && typeof mRes.ctrpEnterpriseLicenseKey === 'string' ? mRes.ctrpEnterpriseLicenseKey.trim() : ''
          if (mKey) {
            evalKey(mKey)
            return
          }
          const st = root.wbSafeStorageLocal
          if (st && typeof st.get === 'function') st.get(['ctrpLicenseKey'], (r) => evalKey(r && r.ctrpLicenseKey))
          else evalKey('')
        })
        return
      } catch (e) {}
    }
    const st = root.wbSafeStorageLocal
    if (st && typeof st.get === 'function') st.get(['ctrpLicenseKey'], (r) => evalKey(r && r.ctrpLicenseKey))
    else evalKey('')
  }

  async function activateLicenseKey(rawKey) {
    const clean = String(rawKey || '').trim()
    const st = root.wbSafeStorageLocal
    if (!clean) {
      if (st && typeof st.remove === 'function') await st.remove(['ctrpLicenseKey'])
      cachedState = { checked: true, valid: false, plan: 'Free Tier', sub: '', exp: 0, reason: 'Cleared' }
      return { valid: false, reason: 'Cleared' }
    }
    const check = await verifyLicenseKey(clean)
    if (check.valid && check.payload) {
      if (st && typeof st.set === 'function') await st.set({ ctrpLicenseKey: clean })
      cachedState = {
        checked: true,
        valid: true,
        plan: String(check.payload.plan || 'CTRP-PASS'),
        sub: String(check.payload.sub || ''),
        exp: Number(check.payload.exp || 0),
        reason: check.reason
      }
    }
    return check
  }

  async function inspectTokenUsage() {
    const st = root.wbSafeStorageLocal
    let saved = 0
    let storedKey = ''
    if (st && typeof st.get === 'function') {
      const res = await new Promise((resolve) => st.get(['savedTokens', 'ctrpLicenseKey'], resolve))
      saved = Number(res && res.savedTokens) || 0
      storedKey = res && typeof res.ctrpLicenseKey === 'string' ? res.ctrpLicenseKey : ''
    }
    const lic = storedKey ? await verifyLicenseKey(storedKey) : { valid: false, payload: null, reason: 'Free Tier' }
    return {
      savedTotal: saved,
      limit: lic.valid ? Infinity : CTRP_FREE_LIMIT,
      remaining: lic.valid ? Infinity : Math.max(0, CTRP_FREE_LIMIT - saved),
      isLicensed: lic.valid,
      plan: lic.valid && lic.payload ? String(lic.payload.plan || 'CTRP-PASS') : 'Free Tier',
      exhausted: !lic.valid && saved >= CTRP_FREE_LIMIT,
      reason: lic.reason
    }
  }

  function isCompressionQuotaExhaustedSync(savedTotal, orgPolicy) {
    if (orgPolicy && orgPolicy.enterpriseForceDlp) return false
    if (cachedState && cachedState.valid && (!cachedState.exp || Date.now() <= cachedState.exp)) {
      return false
    }
    return Number(savedTotal || 0) >= CTRP_FREE_LIMIT
  }

  refreshLicenseState()

  root.Waterbrr.licenseMeter = {
    _v180: true,
    FREE_LIMIT: CTRP_FREE_LIMIT,
    PUB_JWK: Object.assign({}, CTRP_ROOT_PUB_JWK),
    verifyLicenseKey,
    activateLicenseKey,
    refreshLicenseState,
    inspectTokenUsage,
    isCompressionQuotaExhaustedSync,
    getCachedLicenseState: () => Object.assign({}, cachedState)
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
}()
/* wb-iife-scope-guard-close */