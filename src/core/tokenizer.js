/* wb-iife-scope-guard-open */
void function wbIsolatedFileScope() {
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

// BPE pre-tokenization fertility estimator and Shannon entropy gate with identifier guard
globalThis.Waterbrr = globalThis.Waterbrr || {}

const BPE_PIECE_REGEX = /[A-Z]?[a-z]+|[A-Z]+(?![a-z])|\d+|[^A-Za-z0-9\s]/g
const HANDLE_TOKEN_REGEX = /^_[tuapihekc]\d+$/
const CAMEL_IDENTIFIER_RE = /^(?:[a-z]+|[A-Z][a-z]+)(?:[A-Z][a-z]{2,})+$/

const STRUCTURED_SPLICE_RULES = [
  { prefix: 't', regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g },
  { prefix: 'k', regex: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { prefix: 'k', regex: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|rediss|amqp|amqps):\/\/[^\s"'`<>\x5d)]+:[^\s"'`<>\x5d)@]+@[^\s"'`<>\x5d)]+/gi },
  { prefix: 'u', regex: /https?:\/\/[^\s)>\]"'`]{18,}/g },
  { prefix: 'a', regex: /\b(?:arn:aws[a-z-]*:[a-z0-9-]+:[a-z0-9-]*:\d{0,12}:[^\s"'`)\]]+|sha256:[0-9a-f]{32,64})\b/gi },
  { prefix: 'p', regex: /\b[A-Za-z]:\\(?:[^\s\\/:*?"<>|"'`)\]\x3b]+\\){2,}[^\s\\/:*?"<>|"'`)\]:\x3b]+/g },
  { prefix: 'p', regex: /(?<![:\w])(?:\/|~\/|\.\.?\/)(?:[A-Za-z0-9_@.-]+\/){2,}[A-Za-z0-9_@.-]{2,}/g },
  { prefix: 'p', regex: /\b(?:[A-Za-z0-9_@.-]+\/){2,}[A-Za-z0-9_@.-]+\.[A-Za-z0-9]{1,6}\b/g },
  { prefix: 'i', regex: /(?<![A-Za-z0-9_-])[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?![A-Za-z0-9_-])/gi },
  { prefix: 'h', regex: /(?<![A-Za-z0-9_-])[0-9a-f]{28,128}(?![A-Za-z0-9_-])/gi }
]

const ENTROPY_CANDIDATE_REGEX = /(?<![A-Za-z0-9_])[A-Za-z0-9+/_-]{22,}={0,2}(?![A-Za-z0-9_])/g

function shannonEntropy(str) {
  const len = str ? str.length : 0
  if (len === 0) return 0
  const freq = new Map()
  let i = 0
  while (i < len) {
    const ch = str[i]
    freq.set(ch, (freq.get(ch) || 0) + 1)
    i += 1
  }
  let h = 0
  for (const count of freq.values()) {
    const p = count / len
    h -= p * Math.log2(p)
  }
  return h
}

function estimateWordTokens(word) {
  if (!word) return 0
  if (HANDLE_TOKEN_REGEX.test(word)) return 2
  if (word.length <= 4 && /^[A-Za-z]+$/.test(word)) return 1

  const pieces = word.match(BPE_PIECE_REGEX)
  if (!pieces) return Math.ceil(word.length / 4)

  let count = 0
  for (const seg of pieces) {
    const first = seg.charCodeAt(0)
    const isDigit = first >= 48 && first <= 57
    const isAlpha = (first >= 65 && first <= 90) || (first >= 97 && first <= 122)
    if (isDigit) {
      count += Math.ceil(seg.length / 2.8)
    } else if (isAlpha) {
      count += seg.length <= 6 ? 1 : Math.ceil(seg.length / 4.5)
    } else {
      count += 1
    }
  }
  return Math.max(1, count)
}

function estimateTokens(text) {
  if (!text) return 0
  const words = text.trim().split(/\s+/).filter(Boolean)
  let total = 0
  for (const word of words) {
    total += estimateWordTokens(word)
  }
  const extraNewlines = (text.match(/\n{2,}/g) || []).length
  return total + extraNewlines
}

const VENDOR_SECRET_PREFIX_RE = /^(?:sk|pk|rk|ak|whsec|gh[pousr]|glpat|xox[baprs]?|eyJ|AKIA|ASIA|pplx|gsk|lin_api|hf|npm|r8)[-_]/
const ANY_DICT_SEG_RE = /^(?:[a-z]+|[A-Z]+|[A-Z][a-z]+)$/
const WORD_DICT_SEG_RE = /^(?:[a-z]{2,}|[A-Z]{2,}|[A-Z][a-z]+)$/

function isNaturalSegmentedCompound(token) {
  if (token.indexOf('-') === -1 && token.indexOf('_') === -1) return false
  if (VENDOR_SECRET_PREFIX_RE.test(token)) return false
  const segs = token.split(/[-_]+/).filter(Boolean)
  if (segs.length < 2) return false
  if (!segs.every((s) => ANY_DICT_SEG_RE.test(s))) return false
  const wordCnt = segs.filter((s) => WORD_DICT_SEG_RE.test(s)).length
  return wordCnt >= 2 && (wordCnt * 2 >= segs.length)
}

function isHighEntropyMachineToken(token) {
  if (!token || token.length < 22) return false
  if (/^_[tuapihekc]\d+$/.test(token) || /_[tuapihekc]\d+/.test(token)) return false
  if (/^[a-z_-]+$/.test(token)) return false
  if (/^[A-Z_-]+$/.test(token)) return false
  if (CAMEL_IDENTIFIER_RE.test(token) || isNaturalSegmentedCompound(token)) return false
  const hasDigitOrPad = /[0-9+/=]/.test(token)
  const hasMixedCase = /[a-z]/.test(token) && /[A-Z]/.test(token)
  if (!hasDigitOrPad && !hasMixedCase) return false
  if (token.includes('/') && !hasDigitOrPad) return false
  const h = shannonEntropy(token)
  if (h < 3.7) return false
  return estimateWordTokens(token) >= 7
}

function simulateSplice(text) {
  if (!text) return { text: '', changed: false }
  let working = text.replace(/\n{3,}/g, '\n\n')
  let changed = working !== text

  for (const rule of STRUCTURED_SPLICE_RULES) {
    working = working.replace(rule.regex, (match) => {
      if (match.length < 20 || estimateWordTokens(match) <= 4) return match
      changed = true
      return '_' + rule.prefix + '1'
    })
  }

  working = working.replace(ENTROPY_CANDIDATE_REGEX, (match) => {
    if (!isHighEntropyMachineToken(match)) return match
    changed = true
    return '_k1'
  })

  return { text: working, changed }
}

function estimateTrimmableTokens(text) {
  if (!text) return 0
  const api = globalThis.Waterbrr && globalThis.Waterbrr.tokenizer
  const estFn = api && api.estimateTokens ? api.estimateTokens : estimateTokens
  const before = estFn(text)
  const sim = simulateSplice(text)
  if (!sim.changed) return 0
  const contractOverhead = typeof document !== 'undefined' ? 28 : 0
  const after = estFn(sim.text) + contractOverhead
  const net = before - after
  return net >= 4 ? net : 0
}

globalThis.Waterbrr.tokenizer = {
  STRUCTURED_SPLICE_RULES,
  ENTROPY_CANDIDATE_REGEX,
  shannonEntropy,
  estimateWordTokens,
  estimateTokens,
  isHighEntropyMachineToken,
  estimateTrimmableTokens
}

void function calibrateWaterbrrTokenizer(root) {
  const wb = root && root.Waterbrr ? root.Waterbrr : null
  const api = wb && wb.tokenizer ? wb.tokenizer : (root && root.waterbrrTokenizer ? root.waterbrrTokenizer : null)
  if (!api) {
    return
  }
  const PRETOKEN_RE = /_[a-z]\d+\b|https?:\/\/|[A-Za-z]+|\d+|==|!=|<=|>=|->|--|[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]|[\uac00-\ud7af\u0e00-\u0eff\u1780-\u17ff]+|[\p{L}\p{M}]+|[^\sA-Za-z\d]/gu
  const NON_ASCII_LETTER_RE = /^\p{L}/u
  api.estimateTokens = function calibratedEstimateTokens(text) {
    if (!text || typeof text !== 'string') {
      return 0
    }
    const parts = text.match(PRETOKEN_RE)
    if (!parts) {
      return 0
    }
    let total = 0
    for (const part of parts) {
      const c0 = part.charCodeAt(0)
      if (c0 === 95 && part.length >= 3 && part.length <= 5) {
        total += 2
      } else if (part.startsWith('http://') || part.startsWith('https://')) {
        total += 2
      } else if ((c0 >= 65 && c0 <= 90) || (c0 >= 97 && c0 <= 122)) {
        let flips = 0
        let prevUpper = c0 >= 65 && c0 <= 90
        let idx = 1
        while (idx < part.length) {
          const code = part.charCodeAt(idx)
          const isUpper = code >= 65 && code <= 90
          if (idx > 1 && isUpper !== prevUpper) {
            flips += 1
          }
          prevUpper = isUpper
          idx += 1
        }
        if (flips >= 2) {
          total += Math.max(1, Math.ceil(part.length / 2.2))
        } else {
          total += part.length <= 9 ? 1 : Math.ceil(part.length / 5.5)
        }
      } else if (c0 >= 48 && c0 <= 57) {
        total += Math.ceil(part.length / 3)
      } else if (c0 > 127) {
        if ((c0 >= 0x3040 && c0 <= 0x30ff) || (c0 >= 0x3400 && c0 <= 0x9fff) || (c0 >= 0xf900 && c0 <= 0xfaff)) {
          total += 1
        } else if ((c0 >= 0xac00 && c0 <= 0xd7af) || (c0 >= 0x0e00 && c0 <= 0x0eff) || (c0 >= 0x1780 && c0 <= 0x17ff)) {
          total += Math.ceil(part.length * 0.75)
        } else if (NON_ASCII_LETTER_RE.test(part)) {
          total += Math.ceil(part.length / 3.2)
        } else {
          total += 1
        }
      } else {
        total += 1
      }
    }
    const indentRuns = text.match(/\n[ \t\u00A0]*/g)
    if (indentRuns) {
      for (const run of indentRuns) {
        total += 1 + Math.floor((run.length - 1) / 4)
      }
    }
    const padRuns = text.match(/(?<=\S)[ \t]{3,}/g)
    if (padRuns) {
      for (const pad of padRuns) {
        total += Math.floor(pad.length / 3)
      }
    }
    return total
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

void function attachWaterbrrDlpShield(root) {
  if (!root) return
  root.Waterbrr = root.Waterbrr || {}

  const PEM_RE = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----[\s\S]+?-----END [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----/g
  const JWT_RE = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g
  const AWS_KEY_RE = /\b(?:AKIA|ASIA|AGPA|AIDA|AROA|AIPA|ANPA|ANVA)[0-9A-Z]{16}\b/g
  const VENDOR_KEY_RE = /\b(?:https:\/\/(?:hooks\.slack\.com\/services\/T[A-Z0-9]+\/B[A-Z0-9]+\/[A-Za-z0-9]+|(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+)|sk[-_](?:live|test|proj|ant[-_a-z0-9]*)[-_A-Za-z0-9]{12,}|sk-[A-Za-z0-9]{16,}|rk[-_](?:live|test)[-_A-Za-z0-9]{12,}|whsec_[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{18,}|glpat-[A-Za-z0-9_-]{12,}|xox[baprs]-[A-Za-z0-9-]{12,}|AIza[0-9A-Za-z_-]{28,}|hf_[A-Za-z0-9]{16,}|npm_[A-Za-z0-9]{16,}|SG\.[A-Za-z0-9_-]{14,}\.[A-Za-z0-9_-]{14,}|(?:secret|ntn)_[A-Za-z0-9]{20,}|dapi[0-9a-f]{32}|lin_api_[A-Za-z0-9]{20,}|pplx-[A-Za-z0-9]{20,}|gsk_[A-Za-z0-9]{20,}|r8_[A-Za-z0-9]{20,}|\d{8,11}:[A-Za-z0-9_-]{30,45})\b/g
  const CRED_URI_RE = /(?:https?|sftp|ftp|ssh|postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|redis|rediss|amqp|amqps):\/\/[^/\s:?#@]+:[^/\s?#@]+@[^\s"'<>]+/gi
  const BEARER_CTX_RE = /(\b(?:(?:Authorization\s*:\s*)?Bearer|Authorization\s*:\s*Basic)\s+)([A-Za-z0-9._~+/=-]{8,})(?![A-Za-z0-9._~+/=-])/gi
  const HEADER_KEY_RE = /(\b(?:x-api-key|x-auth-token|api-key)\s*:\s*["']?)([^\s"',\x3b<>]{6,})(["']?)/gi
  const CURL_AUTH_RE = /(\bcurl\b[^\n]*?\s(?:-u|--user)\s+["']?[^/\s:"']+:)(?!\[REDACTED)([^\s"']{4,})(["']?)/gi

  const STRONG_QUOTED_RE = /(["']?\b(?:[A-Za-z0-9_]*(?:password|passwd|pwd|passphrase|passcode|secret|apikey|pin|otp)[A-Za-z0-9_]*|(?:api|secret|private|access|auth|bearer|client|master|signing|encryption|webhook|session|refresh|bot)[\s_-]+(?:key|token|secret|password))\b["']?\s*(?:[:=]|\bis\b)\s*)(["'])([^"'\r\n]{4,})\2/gi
  const STRONG_UNQUOTED_RE = /(\b(?:[A-Za-z0-9_]*(?:password|passwd|pwd|passphrase|passcode|secret|apikey|pin|otp)[A-Za-z0-9_]*|(?:api|secret|private|access|auth|bearer|client|master|signing|encryption|webhook|session|refresh|bot)[\s_-]+(?:key|token|secret|password))\b\s*(?:[:=]|\bis\b)\s*)(?!["'])([^\s"',.?!}\x3b<>]{4,})/gi

  const GENERIC_QUOTED_RE = /(["']?\b(?:key|token|pass|cred|auth)\b["']?\s*(?:[:=]|\bis\b)\s*)(["'])([^"'\r\n]{6,})\2/gi
  const GENERIC_UNQUOTED_RE = /(\b(?:(?:my|the|our)\s+)?(?:key|token|pass|cred)\b\s*(?:[:=]|\bis\b)\s*)(?!["'])([^\s"',.?!}\x3b<>]{6,})/gi

  const PLACEHOLDERS = new Set([
    'none', 'null', 'true', 'false', 'undefined', 'changeme', 'redacted',
    'your_api_key', 'your_password', 'your_token', 'your_key', 'example',
    'password', 'secret', 'default', 'placeholder', 'string', 'number', 'required',
    'invalid', 'valid', 'wrong', 'incorrect', 'correct', 'missing', 'expired',
    'empty', 'blank', 'unset', 'leaked', 'revoked', 'blocked', 'rejected', 'working',
    'broken', 'strong', 'weak', 'short', 'long', 'reset', 'changed', 'updated'
  ])

  const fallbackSecByScope = new Map()
  const fallbackRawSecByScope = new Map()
  const fallbackSeqByScope = new Map()

  function getFallbackSecScope() {
    if (root.location && root.location.hostname) {
      return String(root.location.hostname) + '::' + String(root.location.pathname || '/')
    }
    return 'global'
  }

  function resolveDlpVault() {
    const v = root.Waterbrr && root.Waterbrr.vault
    if (!v || typeof v !== 'object') return null
    if (typeof v.getOrCreateHandle === 'function' || (typeof v.findExistingHandle === 'function' && typeof v.nextIndex === 'function' && typeof v.saveMapping === 'function')) {
      return v
    }
    return null
  }

  function findCommittedSecretHandle(rawVal) {
    const v = resolveDlpVault()
    if (v && typeof v.findExistingHandle === 'function') {
      return v.findExistingHandle(rawVal)
    }
    const sc = getFallbackSecScope()
    const m = fallbackSecByScope.get(sc)
    return m && m.has(rawVal) ? m.get(rawVal) : null
  }

  function lookupDlpHandleUnified(handle) {
    const v = root.Waterbrr && root.Waterbrr.vault
    if (v && typeof v.lookupSync === 'function') {
      const hit = v.lookupSync(handle)
      if (typeof hit === 'string') return hit
    }
    const sc = getFallbackSecScope()
    const m = fallbackRawSecByScope.get(sc)
    return m && m.has(handle) ? m.get(handle) : undefined
  }

  function resetSessionDlp() {
    fallbackSecByScope.clear()
    fallbackRawSecByScope.clear()
    fallbackSeqByScope.clear()
    const ent = root.Waterbrr && root.Waterbrr.enterpriseDlp
    if (ent && typeof ent.resetFallbackPii === 'function') {
      ent.resetFallbackPii()
    }
  }

  function allocDlpHandle(prefix, rawVal, commitToVault) {
    const existing = findCommittedSecretHandle(rawVal)
    if (existing) return existing
    const v = resolveDlpVault()
    if (v) {
      if (commitToVault) {
        if (typeof v.getOrCreateHandle === 'function') {
          return v.getOrCreateHandle(prefix, rawVal)
        }
        const h = '_' + prefix + v.nextIndex(prefix)
        v.saveMapping(h, rawVal)
        return h
      }
      return '_' + prefix + v.nextIndex(prefix)
    }
    const sc = getFallbackSecScope()
    const seqKey = sc + '::' + prefix
    let nextNum = (fallbackSeqByScope.get(seqKey) || 0) + 1
    const rawMap = fallbackRawSecByScope.get(sc)
    let candidate = '_' + prefix + nextNum
    while (rawMap && rawMap.has(candidate)) {
      nextNum += 1
      candidate = '_' + prefix + nextNum
    }
    if (commitToVault) {
      fallbackSeqByScope.set(seqKey, nextNum)
      if (!fallbackSecByScope.has(sc)) fallbackSecByScope.set(sc, new Map())
      if (!fallbackRawSecByScope.has(sc)) fallbackRawSecByScope.set(sc, new Map())
      fallbackSecByScope.get(sc).set(rawVal, candidate)
      fallbackRawSecByScope.get(sc).set(candidate, rawVal)
    }
    return candidate
  }

  function isSkippedPlaceholder(val) {
    const v = String(val || '').trim().replace(/[.?!]+$/, '')
    if (v.length < 4) return true
    if (/^_[tuapihekc]\d+$/i.test(v)) return true
    if (/^\[REDACTED/i.test(v)) return true
    if (/^(?:\*+|\.+|x+|-+)$/i.test(v)) return true
    if (PLACEHOLDERS.has(v.toLowerCase())) return true
    return false
  }

  function isCodeReference(val) {
    if (/^(?:process\.env|os\.environ|os\.getenv|config\.|settings\.|req\.|self\.|this\.|env\.|window\.|globalThis\.|import\.meta)/i.test(val)) {
      return true
    }
    if (val.includes('(') || val.includes(')') || val.includes('[')) return true
    if (val.includes('.') && /^[A-Za-z_$][\w$.]*$/.test(val)) return true
    return false
  }

  function isInsideMarkupTag(wholeStr, offset) {
    const sliceBefore = wholeStr.slice(Math.max(0, offset - 120), offset)
    return sliceBefore.lastIndexOf('<') > sliceBefore.lastIndexOf('>')
  }

  function isValidStrongSecret(val, isQuoted) {
    if (isSkippedPlaceholder(val)) return false
    if (isQuoted) return true
    if (isCodeReference(val)) return false
    if (/^[a-z_]+$/.test(val) || /^[A-Z_]+$/.test(val) || /^[a-z]+(?:[A-Z][a-z]+)+$/.test(val)) {
      return false
    }
    return true
  }

  function isValidGenericKeySecret(val, isQuoted) {
    if (isSkippedPlaceholder(val) || val.length < 6) return false
    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return false
    if (/^https?:\/\//i.test(val)) return false
    if (!isQuoted) {
      if (isCodeReference(val)) return false
      if (/^[a-z_]+$/.test(val)) return false
      if (/^[A-Z_]+$/.test(val)) return false
      if (/^[a-z]+(?:[A-Z][a-z]+)+$/.test(val)) return false
      if (/^[A-Za-z]+(?:[-_./:][A-Za-z0-9]+)+$/.test(val) && !/\d{4}/.test(val)) return false
      if (!/\d/.test(val)) return false
      if (/^[#vV]?\d+(?:\.\d+)*$/.test(val)) return false
    }
    if (/secret|pass|priv|auth|tok/i.test(val) && val.length >= 7) return true
    if (/^[A-Za-z_-]+$/.test(val) && val.length < 18) return false
    if (/^[a-z]+-\d{1,3}$/i.test(val)) return false
    return /\d/.test(val) || val.length >= 16 || (/[^A-Za-z0-9_]/.test(val) && /[A-Za-z]/.test(val))
  }

  function vaultSecrets(input, commitToVault) {
    let working = String(input || '')
    if (!working) return { text: working, secretCount: 0 }

    const localMap = new Map()
    const localSeq = {}
    const v = resolveDlpVault()
    const getHandle = (prefix, rawVal) => {
      if (commitToVault) return allocDlpHandle(prefix, rawVal, true)
      const known = findCommittedSecretHandle(rawVal)
      if (known) return known
      if (localMap.has(rawVal)) return localMap.get(rawVal)
      if (typeof localSeq[prefix] !== 'number') {
        localSeq[prefix] = (v && typeof v.nextIndex === 'function')
          ? (v.nextIndex(prefix) - 1)
          : (fallbackSeqByScope.get(getFallbackSecScope() + '::' + prefix) || 0)
      }
      localSeq[prefix] += 1
      let h = '_' + prefix + localSeq[prefix]
      while (working.includes(h)) {
        localSeq[prefix] += 1
        h = '_' + prefix + localSeq[prefix]
      }
      localMap.set(rawVal, h)
      return h
    }

    let secretCount = 0
    const replaceDirect = (re, prefix) => {
      re.lastIndex = 0
      working = working.replace(re, (match) => {
        if (/^_[tuapihekc]\d+$/.test(match)) return match
        secretCount += 1
        return getHandle(prefix, match)
      })
    }

    replaceDirect(PEM_RE, 'k')
    replaceDirect(CRED_URI_RE, 'k')
    replaceDirect(JWT_RE, 't')
    replaceDirect(AWS_KEY_RE, 'k')
    replaceDirect(VENDOR_KEY_RE, 'k')

    BEARER_CTX_RE.lastIndex = 0
    working = working.replace(BEARER_CTX_RE, (full, pre, val) => {
      const isProseIs = /\bis\s+$/i.test(pre)
      if (!isValidStrongSecret(val, false)) return full
      secretCount += 1
      return pre + getHandle('t', val)
    })

    HEADER_KEY_RE.lastIndex = 0
    working = working.replace(HEADER_KEY_RE, (full, pre, val, post) => {
      const isProseIs = /\bis\s+$/i.test(pre)
      if (!isValidStrongSecret(val, false)) return full
      secretCount += 1
      return pre + getHandle('k', val) + post
    })

    CURL_AUTH_RE.lastIndex = 0
    working = working.replace(CURL_AUTH_RE, (full, pre, val, post) => {
      if (isSkippedPlaceholder(val)) return full
      secretCount += 1
      return pre + getHandle('k', val) + post
    })

    STRONG_QUOTED_RE.lastIndex = 0
    working = working.replace(STRONG_QUOTED_RE, (full, pre, q, val) => {
      if (!isValidStrongSecret(val, true)) return full
      secretCount += 1
      return pre + q + getHandle('k', val) + q
    })

    STRONG_UNQUOTED_RE.lastIndex = 0
    working = working.replace(STRONG_UNQUOTED_RE, (full, pre, val) => {
      const isProseIs = /\bis\s+$/i.test(pre)
      if (!isValidStrongSecret(val, false)) return full
      secretCount += 1
      return pre + getHandle('k', val)
    })

    GENERIC_QUOTED_RE.lastIndex = 0
    working = working.replace(GENERIC_QUOTED_RE, (full, pre, q, val, offset, wholeStr) => {
      if (isInsideMarkupTag(wholeStr, offset)) return full
      if (!isValidGenericKeySecret(val, true)) return full
      secretCount += 1
      return pre + q + getHandle('k', val) + q
    })

    GENERIC_UNQUOTED_RE.lastIndex = 0
    working = working.replace(GENERIC_UNQUOTED_RE, (full, pre, val) => {
      if (!isValidGenericKeySecret(val, false)) return full
      secretCount += 1
      return pre + getHandle('k', val)
    })

    return { text: working, secretCount }
  }

  function countRawSecrets(input) {
    return vaultSecrets(String(input || ''), false).secretCount
  }

  function redactExtraSecrets(input) {
    let working = String(input || '')
    if (!working) return { text: '', count: 0 }
    let count = 0

    PEM_RE.lastIndex = 0
    working = working.replace(PEM_RE, () => {
      count += 1
      return '[REDACTED_PRIVATE_KEY]'
    })

    CRED_URI_RE.lastIndex = 0
    working = working.replace(CRED_URI_RE, (uri) => {
      if (uri.includes('[REDACTED')) return uri
      count += 1
      return uri.replace(/:([^/\s@]+)@/, ':[REDACTED_PASSWORD]@')
    })

    JWT_RE.lastIndex = 0
    working = working.replace(JWT_RE, () => {
      count += 1
      return '[REDACTED_JWT]'
    })

    AWS_KEY_RE.lastIndex = 0
    working = working.replace(AWS_KEY_RE, () => {
      count += 1
      return '[REDACTED_AWS_KEY]'
    })

    VENDOR_KEY_RE.lastIndex = 0
    working = working.replace(VENDOR_KEY_RE, () => {
      count += 1
      return '[REDACTED_API_KEY]'
    })

    BEARER_CTX_RE.lastIndex = 0
    working = working.replace(BEARER_CTX_RE, (full, pre, val) => {
      const isProseIs = /\bis\s+$/i.test(pre)
      if (!isValidStrongSecret(val, false)) return full
      count += 1
      return pre + '[REDACTED_BEARER_TOKEN]'
    })

    HEADER_KEY_RE.lastIndex = 0
    working = working.replace(HEADER_KEY_RE, (full, pre, val, post) => {
      const isProseIs = /\bis\s+$/i.test(pre)
      if (!isValidStrongSecret(val, false)) return full
      count += 1
      return pre + '[REDACTED_HEADER_KEY]' + post
    })

    CURL_AUTH_RE.lastIndex = 0
    working = working.replace(CURL_AUTH_RE, (full, pre, val, post) => {
      if (isSkippedPlaceholder(val)) return full
      count += 1
      return pre + '[REDACTED_PASSWORD]' + post
    })

    STRONG_QUOTED_RE.lastIndex = 0
    working = working.replace(STRONG_QUOTED_RE, (full, pre, q, val) => {
      if (!isValidStrongSecret(val, true)) return full
      count += 1
      return pre + q + '[REDACTED_SECRET]' + q
    })

    STRONG_UNQUOTED_RE.lastIndex = 0
    working = working.replace(STRONG_UNQUOTED_RE, (full, pre, val) => {
      const isProseIs = /\bis\s+$/i.test(pre)
      if (!isValidStrongSecret(val, false)) return full
      count += 1
      return pre + '[REDACTED_SECRET]'
    })

    GENERIC_QUOTED_RE.lastIndex = 0
    working = working.replace(GENERIC_QUOTED_RE, (full, pre, q, val, offset, wholeStr) => {
      if (isInsideMarkupTag(wholeStr, offset)) return full
      if (!isValidGenericKeySecret(val, true)) return full
      count += 1
      return pre + q + '[REDACTED_SECRET]' + q
    })

    GENERIC_UNQUOTED_RE.lastIndex = 0
    working = working.replace(GENERIC_UNQUOTED_RE, (full, pre, val) => {
      if (!isValidGenericKeySecret(val, false)) return full
      count += 1
      return pre + '[REDACTED_SECRET]'
    })

    return { text: working, count }
  }

  root.Waterbrr.dlp = {
    isRealSecretLiteral: (v) => isValidStrongSecret(v, false),
    countRawSecrets,
    vaultSecrets,
    redactExtraSecrets,
    resetSessionDlp,
    lookupSessionHandle: lookupDlpHandleUnified
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

/* wb-v180-o200k-calib-start */
void function refineJsonTableEstimatorV18(root) {
  const wb = root && root.Waterbrr
  const api = wb && wb.tokenizer
  if (!api) return
  const prevEst = api.__wbBaseCalibratedEst || api.estimateTokens.bind(api)
  api.__wbBaseCalibratedEst = prevEst
  const TOON_MARKER_RE = /(?:^|\n)[A-Za-z_]\w*\x5b\d+/
  const INVARIANT_MERGE_RE = /":|"[A-Za-z_]{2,}|,[A-Za-z_]{2,}|\/[A-Za-z0-9_-]{2,}|\.[a-z]{2,4}\b/g
  api.estimateTokens = function o200kAlignedEstimateTokens(text) {
    const base = prevEst(text)
    if (!text || typeof text !== 'string' || text.length < 48) return base
    if (text.indexOf('":') === -1 && text.indexOf('://') === -1 && !TOON_MARKER_RE.test(text)) {
      return base
    }
    const hits = text.match(INVARIANT_MERGE_RE)
    if (!hits || hits.length < 4) return base
    const credit = Math.round(hits.length * 0.82)
    return Math.max(1, base - credit)
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
/* wb-v180-o200k-calib-end */
}()
/* wb-iife-scope-guard-close */

/* wb-url-embedded-secret-scanner-guard */
void function wbExposeEmbeddedUrlCredentialsToScanner() {
  const tk = globalThis.Waterbrr && globalThis.Waterbrr.tokenizer
  if (!tk || tk.__wbUrlCredScannerReady) return
  const URL_RE = /https?:\/\/[^\s"'<>)\]]+/gi
  const EMBED_CRED_RE = /(?:sk-(?:proj-|ant-|live-|test-)[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{22,}|xox[baprs]-[A-Za-z0-9-]{16,}|(?:AKIA|ASIA)[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{32,}|eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})/

  function unmaskCredInsideUrlForScan(rawText) {
    if (typeof rawText !== 'string' || rawText.indexOf('http') === -1) return rawText
    return rawText.replace(URL_RE, (u) => {
      if (/^https:\/\/(?:hooks\.slack\.com\/services\/|(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/)/i.test(u)) {
        return u
      }
      const m = EMBED_CRED_RE.exec(u)
      if (!m) return u
      const preLen = m.index
      const postLen = u.length - (preLen + m[0].length)
      return ' '.repeat(preLen) + m[0] + ' '.repeat(Math.max(0, postLen))
    })
  }

  const keys = Object.keys(tk)
  let i = 0
  while (i < keys.length) {
    const k = keys[i]
    if (typeof tk[k] === 'function' && /secret|cred|leak|sensitive/i.test(k)) {
      const orig = tk[k].bind(tk)
      tk[k] = function wbUrlAwareSecretScan(inputStr, a2, a3) {
        return orig(unmaskCredInsideUrlForScan(inputStr), a2, a3)
      }
    }
    i += 1
  }
  tk.__wbUrlCredScannerReady = true
}()
