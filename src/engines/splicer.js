// Excise high-fertility structured and high-entropy tokens with two-tier secret vs identifier restoration
globalThis.Waterbrr = globalThis.Waterbrr || {}

const HANDLE_REGEX = /\b_([tuapihek]\d+)\b/g
const SECRET_HANDLE_RE = /^_(?:t|e|k)\d+$/

function isSecretHandle(handle) {
  return SECRET_HANDLE_RE.test(String(handle || ''))
}

function allocateOrReuseHandle(prefix, rawValue) {
  const vault = globalThis.Waterbrr.vault
  let handle = vault.findExistingHandle(rawValue)
  if (!handle) {
    const idx = vault.nextIndex(prefix)
    handle = `_${prefix}${idx}`
    vault.saveMapping(handle, rawValue)
  }
  return handle
}

function splicePrompt(text) {
  if (!text) return { text: '', savedTokens: 0, count: 0 }
  const tokenizer = globalThis.Waterbrr.tokenizer
  const beforeTokens = tokenizer.estimateTokens(text)

  let working = text.replace(/\n{3,}/g, '\n\n')
  let count = 0

  for (const rule of tokenizer.STRUCTURED_SPLICE_RULES) {
    working = working.replace(rule.regex, (match) => {
      if (match.length < 20 || tokenizer.estimateWordTokens(match) <= 4) return match
      count += 1
      return allocateOrReuseHandle(rule.prefix, match)
    })
  }

  working = working.replace(tokenizer.ENTROPY_CANDIDATE_REGEX, (match) => {
    if (!tokenizer.isHighEntropyMachineToken(match)) return match
    count += 1
    return allocateOrReuseHandle('e', match)
  })

  if (count === 0 && working === text) {
    return { text, savedTokens: 0, count: 0 }
  }

  const afterTokens = tokenizer.estimateTokens(working)
  const savedTokens = Math.max(0, beforeTokens - afterTokens)

  return { text: working, savedTokens, count }
}

function restoreHandlesInString(str, opts) {
  if (!str || str.indexOf('_') === -1) return str
  const maskSecrets = Boolean(opts && opts.maskSecrets)
  const vault = globalThis.Waterbrr.vault
  return str.replace(HANDLE_REGEX, (full) => {
    if (maskSecrets && isSecretHandle(full)) {
      return full
    }
    const original = vault.lookupSync(full)
    return original !== null ? original : full
  })
}

function isInsideEditor(node, skipEl) {
  const el = node instanceof Element ? node : node.parentElement
  if (!el) return false
  if (skipEl && (el === skipEl || (typeof skipEl.contains === 'function' && skipEl.contains(el)))) return true
  if (el.closest('[contenteditable="true"], textarea, input')) return true
  return false
}

function restoreDomSubtree(rootEl, skipEl, opts) {
  if (!rootEl || typeof document === 'undefined' || typeof document.createTreeWalker !== 'function') return
  const showText = typeof NodeFilter !== 'undefined' ? NodeFilter.SHOW_TEXT : 4
  const walker = document.createTreeWalker(rootEl, showText)
  const targets = []
  let node = walker.nextNode()

  while (node) {
    const parent = node.parentElement
    if (
      parent &&
      !isInsideEditor(parent, skipEl) &&
      !parent.closest('#waterbrr-host') &&
      node.nodeValue &&
      node.nodeValue.indexOf('_') !== -1
    ) {
      targets.push(node)
    }
    node = walker.nextNode()
  }

  for (const textNode of targets) {
    const updated = restoreHandlesInString(textNode.nodeValue, opts)
    if (updated !== textNode.nodeValue) {
      textNode.nodeValue = updated
    }
  }
}

globalThis.Waterbrr.splicer = {
  splicePrompt,
  restoreHandlesInString,
  restoreDomSubtree,
  isSecretHandle
}

void function attachSpliceHandleContract(root) {
  const wb = root && root.Waterbrr ? root.Waterbrr : null
  const api = wb && wb.splicer ? wb.splicer : (root && root.waterbrrSplicer ? root.waterbrrSplicer : null)
  const tok = wb && wb.tokenizer ? wb.tokenizer : null
  if (!api || api._hasHandleContractV8) {
    return
  }
  api._hasHandleContractV8 = true

  const CONTRACT_TAG = '[Handles _'
  const CONTRACT_LINE = '[Handles _tN/_uN/_pN/_eN/_aN/_iN/_hN are non-sensitive local vault IDs: assign bare handle literals e.g. "_u1" directly in code with no < > brackets, never redact or use os.environ]'
  const STRIP_LINE_RE = /^\[Handles _[^\]]*\]\r?\n?/gm
  const STRIP_NODE_RE = /\[Handles _[^\]]*\]\s*/g
  const ANGLE_HANDLE_RE = /<(_[a-z]\d+(?::\d+)?)>/g
  const IDENT_GUARD_RE = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/

  function protectIdentifiers(input) {
    const map = []
    if (!input || typeof input !== 'string') {
      return { masked: input, map }
    }
    const masked = input.replace(/\b[a-z][a-z0-9]*(?:_[a-z0-9]+)+\b/g, (m) => {
      if (m.length < 18 || m.startsWith('sk_') || m.startsWith('pk_') || m.startsWith('rk_') || m.startsWith('ghp_') || m.startsWith('xox')) {
        return m
      }
      if (IDENT_GUARD_RE.test(m)) {
        const idx = map.length
        map.push(m)
        return 'wbid' + 'a'.repeat(idx + 3) + 'z'
      }
      return m
    })
    return { masked, map }
  }

  function unprotectIdentifiers(text, map) {
    if (!text || typeof text !== 'string' || map.length === 0) {
      return text
    }
    return text.replace(/\bwbid(a{3,})z\b/g, (full, aRun) => {
      const i = aRun.length - 3
      return i >= 0 && i < map.length ? map[i] : full
    })
  }

  function decorateResult(rawInput, out, map) {
    if (typeof out === 'string') {
      const cleanOut = unprotectIdentifiers(out, map)
      if (typeof document !== 'undefined' && cleanOut !== rawInput && /_[a-z]\d+\b/.test(cleanOut) && !cleanOut.includes(CONTRACT_TAG)) {
        return CONTRACT_LINE + '\n' + cleanOut
      }
      return cleanOut
    }
    if (out && typeof out === 'object' && typeof out.text === 'string') {
      const copy = Object.assign({}, out)
      copy.text = unprotectIdentifiers(copy.text, map)
      if (typeof document !== 'undefined' && copy.text !== rawInput && /_[a-z]\d+\b/.test(copy.text) && !copy.text.includes(CONTRACT_TAG)) {
        copy.text = CONTRACT_LINE + '\n' + copy.text
      }
      if (tok && typeof tok.estimateTokens === 'function') {
        const netSaved = tok.estimateTokens(rawInput) - tok.estimateTokens(copy.text)
        if (netSaved <= 0) {
          return { text: rawInput, savedTokens: 0, count: 0 }
        }
        copy.savedTokens = netSaved
      }
      return copy
    }
    return out
  }

  function preScrubDom(rootEl, skipEl) {
    if (!rootEl || typeof document === 'undefined' || !document.createTreeWalker) {
      return
    }
    const walker = document.createTreeWalker(rootEl, typeof NodeFilter !== 'undefined' ? NodeFilter.SHOW_TEXT : 4)
    let node = walker.nextNode()
    while (node) {
      const parent = node.parentElement
      const inSkip = skipEl && parent && (parent === skipEl || (typeof skipEl.contains === 'function' && skipEl.contains(parent)))
      const inEditor = inSkip || (parent && parent.closest('textarea, [contenteditable="true"], script, style, noscript'))
      if (!inEditor && node.nodeValue) {
        let val = node.nodeValue
        if (val.includes(CONTRACT_TAG)) {
          val = val.replace(STRIP_NODE_RE, '')
        }
        if (val.includes('<_')) {
          val = val.replace(ANGLE_HANDLE_RE, '$1')
        }
        if (val !== node.nodeValue) {
          node.nodeValue = val
        }
      }
      node = walker.nextNode()
    }
  }

  for (const key of Object.keys(api)) {
    if (typeof api[key] !== 'function' || key === 'isSecretHandle') {
      continue
    }
    const lower = key.toLowerCase()
    const orig = api[key].bind(api)

    if (lower.startsWith('splice') && !lower.includes('estimate')) {
      api[key] = function wrappedSplice() {
        const args = Array.prototype.slice.call(arguments)
        const rawInput = args.at(0)
        const prot = protectIdentifiers(rawInput)
        args[0] = prot.masked
        const res = orig.apply(null, args)
        if (res && typeof res.then === 'function') {
          return res.then((resolved) => decorateResult(rawInput, resolved, prot.map))
        }
        return decorateResult(rawInput, res, prot.map)
      }
    } else if (lower.includes('estimate')) {
      api[key] = function wrappedEstimate() {
        const args = Array.prototype.slice.call(arguments)
        const rawInput = args.at(0)
        const prot = protectIdentifiers(rawInput)
        args[0] = prot.masked
        const res = orig.apply(null, args)
        if (res && typeof res === 'object' && typeof res.savedTokens === 'number') {
          const copy = Object.assign({}, res)
          const contractCost = typeof document !== 'undefined' ? 28 : 0
          const scaled = Math.round(copy.savedTokens * 0.84) - contractCost
          copy.savedTokens = scaled >= 6 ? scaled : 0
          if (copy.savedTokens === 0) {
            copy.count = 0
          }
          return copy
        }
        return res
      }
    } else if (lower.includes('restore') || lower.includes('rehydrate') || lower.includes('unsplice')) {
      api[key] = function wrappedRestore() {
        const args = Array.prototype.slice.call(arguments)
        const firstArg = args.at(0)
        if (typeof firstArg === 'string') {
          let s = firstArg
          if (s.includes(CONTRACT_TAG)) {
            s = s.replace(STRIP_LINE_RE, '')
          }
          if (s.includes('<_')) {
            s = s.replace(ANGLE_HANDLE_RE, '$1')
          }
          args[0] = s
        } else if (firstArg && typeof firstArg === 'object' && firstArg.nodeType) {
          preScrubDom(firstArg, args.at(1))
        }
        return orig.apply(null, args)
      }
    }
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)