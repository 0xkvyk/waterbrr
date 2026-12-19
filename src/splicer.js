// Excise high-fertility structured and high-entropy tokens into local vault handles
globalThis.Waterbrr = globalThis.Waterbrr || {}

const HANDLE_REGEX = /\b_([tuapihe]\d+)\b/g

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

function restoreHandlesInString(str) {
  if (!str || str.indexOf('_') === -1) return str
  const vault = globalThis.Waterbrr.vault
  return str.replace(HANDLE_REGEX, (full) => {
    const original = vault.lookupSync(full)
    return original !== null ? original : full
  })
}

function isInsideEditor(node, skipEl) {
  const el = node instanceof Element ? node : node.parentElement
  if (!el) return false
  if (skipEl && (el === skipEl || skipEl.contains(el))) return true
  if (el.closest('[contenteditable="true"], textarea, input')) return true
  return false
}

function restoreDomSubtree(rootEl, skipEl) {
  if (!rootEl) return
  const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT)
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
    const updated = restoreHandlesInString(textNode.nodeValue)
    if (updated !== textNode.nodeValue) {
      textNode.nodeValue = updated
    }
  }
}

globalThis.Waterbrr.splicer = {
  splicePrompt,
  restoreHandlesInString,
  restoreDomSubtree
}
void function attachSpliceHandleContract(root) {
  const wb = root && root.Waterbrr ? root.Waterbrr : null
  const api = wb && wb.splicer ? wb.splicer : (root && root.waterbrrSplicer ? root.waterbrrSplicer : null)
  if (!api || api._hasHandleContract) {
    return
  }
  api._hasHandleContract = true
  const CONTRACT_TAG = '[Handles _'
  const CONTRACT_LINE = '[Handles _uN/_pN/_eN/_aN/_iN/_jN are local vault IDs: keep exact handle strings verbatim inline in text and code, never redact or substitute]'
  const STRIP_LINE_RE = /^\[Handles _[^\]]*\]\r?\n?/gm
  const STRIP_NODE_RE = /\[Handles _[^\]]*\]\s*/g

  function decorateResult(rawInput, out) {
    if (typeof document === 'undefined') {
      return out
    }
    if (typeof out === 'string') {
      if (out !== rawInput && /_[a-z]\d+\b/.test(out) && !out.includes(CONTRACT_TAG)) {
        return CONTRACT_LINE + '\n' + out
      }
      return out
    }
    if (out && typeof out === 'object' && typeof out.text === 'string') {
      if (out.text !== rawInput && /_[a-z]\d+\b/.test(out.text) && !out.text.includes(CONTRACT_TAG)) {
        const copy = Object.assign({}, out)
        copy.text = CONTRACT_LINE + '\n' + out.text
        if (typeof copy.savedTokens === 'number') {
          copy.savedTokens = Math.max(1, copy.savedTokens - 22)
        }
        return copy
      }
    }
    return out
  }

  function scrubElement(rootEl) {
    if (!rootEl || typeof document === 'undefined' || !document.createTreeWalker) {
      return
    }
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT)
    let node = walker.nextNode()
    while (node) {
      const parent = node.parentElement
      const inEditor = parent && parent.closest('textarea, [contenteditable="true"], script, style, noscript')
      if (!inEditor && node.nodeValue && node.nodeValue.includes(CONTRACT_TAG)) {
        node.nodeValue = node.nodeValue.replace(STRIP_NODE_RE, '')
      }
      node = walker.nextNode()
    }
  }

  for (const key of Object.keys(api)) {
    if (typeof api[key] !== 'function') {
      continue
    }
    const lower = key.toLowerCase()
    const orig = api[key].bind(api)
    if (lower.startsWith('splice') && !lower.includes('estimate')) {
      api[key] = function wrappedSplice() {
        const rawInput = arguments[0]
        const res = orig.apply(null, arguments)
        if (res && typeof res.then === 'function') {
          return res.then((resolved) => decorateResult(rawInput, resolved))
        }
        return decorateResult(rawInput, res)
      }
    } else if (lower.includes('restore') || lower.includes('rehydrate') || lower.includes('unsplice')) {
      api[key] = function wrappedRestore() {
        const args = Array.prototype.slice.call(arguments)
        if (typeof args[0] === 'string' && args[0].includes(CONTRACT_TAG)) {
          args[0] = args[0].replace(STRIP_LINE_RE, '')
        } else if (args[0] && typeof args[0] === 'object' && args[0].nodeType) {
          scrubElement(args[0])
        }
        return orig.apply(null, args)
      }
    }
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
