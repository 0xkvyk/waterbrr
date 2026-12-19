// Splice high token machine strings into compact handles and restore on output
globalThis.Waterbrr = globalThis.Waterbrr || {}

const SPLICE_RULES = [
  { prefix: 't', regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g },
  { prefix: 'u', regex: /https?:\/\/[^\s)>\]"']{18,}/g },
  { prefix: 'i', regex: /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi },
  { prefix: 'h', regex: /\b[0-9a-f]{32,128}\b/gi }
]

const HANDLE_REGEX = /\b_([tuih]\d+)\b/g

function splicePrompt(text) {
  if (!text) return { text: '', savedTokens: 0, count: 0 }

  const vault = globalThis.Waterbrr.vault
  const tokenizer = globalThis.Waterbrr.tokenizer
  const beforeTokens = tokenizer.estimateTokens(text)

  let working = text.replace(/\n{3,}/g, '\n\n')
  let count = 0

  for (const rule of SPLICE_RULES) {
    working = working.replace(rule.regex, (match) => {
      const rawCost = Math.ceil(match.length / 2.4)
      if (rawCost <= 3) return match

      let handle = vault.findExistingHandle(match)
      if (!handle) {
        const idx = vault.nextIndex(rule.prefix)
        handle = `_${rule.prefix}${idx}`
        vault.saveMapping(handle, match)
      }
      count += 1
      return handle
    })
  }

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