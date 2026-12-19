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
  const api = root && root.waterbrrSplicer ? root.waterbrrSplicer : null
  if (!api) {
    return
  }
  const HANDLE_CONTRACT_LINE = '[Handles _uN/_pN/_eN/_aN/_iN/_jN are local vault IDs: keep exact handle strings verbatim inline, never substitute]'
  const CONTRACT_TOKEN_COST = 19
  const STRIP_TEXT_RE = /^\[Handles _uN\/[^\]]*\]\r?\n?/gm
  const STRIP_NODE_RE = /\[Handles _uN\/[^\]]*\]\s*/g
  const origEstimate = api.estimateSpliceSavings.bind(api)
  const origSplice = api.spliceTextWithVault.bind(api)
  const origRestoreText = api.restoreHandlesInText.bind(api)
  const origRestoreEl = api.restoreHandlesInElement ? api.restoreHandlesInElement.bind(api) : null

  api.estimateSpliceSavings = function contractAwareEstimate(text) {
    const base = origEstimate(text)
    if (!base || base.count === 0) {
      return { count: 0, savedTokens: 0 }
    }
    const overhead = text.includes('[Handles _uN/') ? 0 : CONTRACT_TOKEN_COST
    const net = base.savedTokens - overhead
    if (net < 6) {
      return { count: 0, savedTokens: 0 }
    }
    return { count: base.count, savedTokens: net }
  }

  api.spliceTextWithVault = async function contractAwareSplice(text) {
    const check = api.estimateSpliceSavings(text)
    if (check.savedTokens < 6) {
      return { text, replacements: [], savedTokens: 0 }
    }
    const res = await origSplice(text)
    if (!res || !res.replacements || res.replacements.length === 0) {
      return res
    }
    if (!res.text.includes('[Handles _uN/')) {
      return {
        text: HANDLE_CONTRACT_LINE + '\n' + res.text,
        replacements: res.replacements,
        savedTokens: Math.max(1, res.savedTokens - CONTRACT_TOKEN_COST)
      }
    }
    return res
  }

  api.restoreHandlesInText = async function contractAwareRestoreText(text, handleSet) {
    if (!text || typeof text !== 'string') {
      return text
    }
    const cleaned = text.replace(STRIP_TEXT_RE, '')
    return origRestoreText(cleaned, handleSet)
  }

  if (origRestoreEl) {
    api.restoreHandlesInElement = async function contractAwareRestoreEl(rootEl, handleSet, adapter) {
      if (rootEl && typeof document !== 'undefined') {
        const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT)
        let node = walker.nextNode()
        while (node) {
          const parent = node.parentElement
          const inComposer = parent && parent.closest('textarea, [contenteditable="true"], script, style, noscript')
          if (!inComposer && node.nodeValue && node.nodeValue.includes('[Handles _uN/')) {
            node.nodeValue = node.nodeValue.replace(STRIP_NODE_RE, '')
          }
          node = walker.nextNode()
        }
      }
      return origRestoreEl(rootEl, handleSet, adapter)
    }
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
