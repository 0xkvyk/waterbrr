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
const HANDLE_TOKEN_REGEX = /^_[tuapihek]\d+$/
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

function isHighEntropyMachineToken(token) {
  if (!token || token.length < 22) return false
  if (/^_[tuapihek]\d+$/.test(token) || /_[tuapihek]\d+/.test(token)) return false
  if (/^[a-z_]+$/.test(token) || /^[A-Z_]+$/.test(token)) return false
  if (CAMEL_IDENTIFIER_RE.test(token)) return false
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
      return `_${rule.prefix}1`
    })
  }

  working = working.replace(ENTROPY_CANDIDATE_REGEX, (match) => {
    if (!isHighEntropyMachineToken(match)) return match
    changed = true
    return '_e1'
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
  const PRETOKEN_RE = /_[a-z]\d+\b|https?:\/\/|[A-Za-z]+|\d+|==|!=|<=|>=|->|--|[^\sA-Za-z\d]/g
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
