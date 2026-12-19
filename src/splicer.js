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