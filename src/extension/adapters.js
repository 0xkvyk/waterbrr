/* wb-iife-scope-guard-open */
void function wbIsolatedFileScope() {
globalThis.Waterbrr = globalThis.Waterbrr || {}

const HOST_SELECTORS = {
  'chatgpt.com': [
    'div#prompt-textarea[contenteditable="true"]',
    'textarea#prompt-textarea',
    'div.ProseMirror[contenteditable="true"]',
    'textarea'
  ],
  'chat.openai.com': [
    'div#prompt-textarea[contenteditable="true"]',
    'textarea#prompt-textarea',
    'textarea'
  ],
  'claude.ai': [
    'div.ProseMirror[contenteditable="true"]',
    '[data-testid="chat-input"][contenteditable="true"]',
    'fieldset [contenteditable="true"]'
  ],
  'gemini.google.com': [
    'rich-textarea .ql-editor[contenteditable="true"]',
    'div.ql-editor[contenteditable="true"]',
    'rich-textarea [contenteditable="true"]',
    '[contenteditable="true"][role="textbox"]'
  ],
  'aistudio.google.com': [
    'ms-prompt-input-wrapper textarea',
    'textarea.ms-autosize-textarea',
    'textarea[aria-label*="prompt" i]',
    'textarea'
  ],
  'perplexity.ai': [
    '#ask-input[contenteditable="true"]',
    'div[data-lexical-editor="true"][contenteditable="true"]',
    'div[contenteditable="true"][role="textbox"]',
    'textarea[placeholder*="Ask" i]',
    'textarea'
  ],
  'www.perplexity.ai': [
    '#ask-input[contenteditable="true"]',
    'div[data-lexical-editor="true"][contenteditable="true"]',
    'div[contenteditable="true"][role="textbox"]',
    'textarea[placeholder*="Ask" i]',
    'textarea'
  ],
  'chat.deepseek.com': [
    'textarea#chat-input',
    'textarea[placeholder*="DeepSeek" i]',
    'textarea'
  ],
  'grok.com': [
    'div.ProseMirror[contenteditable="true"]',
    'div[contenteditable="true"][role="textbox"]',
    'textarea[aria-label*="Ask" i]',
    'textarea'
  ],
  'copilot.microsoft.com': [
    'textarea#userInput',
    'textarea[placeholder*="Message" i]',
    'div[contenteditable="true"][role="textbox"]',
    'textarea'
  ],
  'v0.dev': [
    'textarea[placeholder*="Ask" i]',
    'div.ProseMirror[contenteditable="true"]',
    'textarea'
  ],
  'bolt.new': [
    'textarea[placeholder*="Bolt" i]',
    'textarea'
  ],
  'lovable.dev': [
    'textarea[placeholder*="Lovable" i]',
    'div.ProseMirror[contenteditable="true"]',
    'textarea'
  ]
}

let activeComposer = null

function isDocumentConnectedNode(el) {
  if (!el || !el.isConnected) return false
  if (typeof document !== 'undefined' && document) {
    if (typeof document.contains === 'function' && !document.contains(el)) {
      return false
    }
    if (typeof el.getRootNode === 'function') {
      const rootNode = el.getRootNode()
      if (rootNode && rootNode !== document) return false
    }
  }
  return true
}

function isVisibleEditable(el) {
  if (!el || !el.isConnected) return false
  if (el.closest && el.closest('#waterbrr-host')) return false
  const style = window.getComputedStyle(el)
  if (style.display === 'none' || style.visibility === 'hidden') return false
  const rect = el.getBoundingClientRect()
  return rect.width > 20 && rect.height > 10
}

function trackEditableTarget(node) {
  const base = node instanceof Element ? node : (node && node.parentElement ? node.parentElement : null)
  if (!base) return null
  if (base.closest && base.closest('#waterbrr-host')) return null
  const candidate = base.closest('[contenteditable="true"], textarea')
  if (candidate && isVisibleEditable(candidate)) {
    activeComposer = candidate
    return candidate
  }
  return null
}

function findComposer() {
  const fromFocus = trackEditableTarget(document.activeElement)
  if (fromFocus) return fromFocus
  if (activeComposer && isVisibleEditable(activeComposer)) return activeComposer
  const host = location.hostname
  const selectors = (HOST_SELECTORS[host] || []).concat([
    '[contenteditable="true"][role="textbox"]',
    'div.ProseMirror[contenteditable="true"]',
    '[contenteditable="true"]',
    'textarea'
  ])
  for (const selector of selectors) {
    const nodes = document.querySelectorAll(selector)
    for (const el of nodes) {
      if (isVisibleEditable(el)) {
        activeComposer = el
        return el
      }
    }
  }
  return null
}

function resolveLiveComposer(el) {
  if (el && el.isConnected) return el
  activeComposer = null
  return findComposer()
}

function normalizeEditorString(s) {
  return String(s || '').replace(/[\u200B\uFEFF]/g, '').replace(/\u00A0/g, ' ').replace(/\r\n/g, '\n')
}

function readComposerText(el) {
  const live = (el && el.isConnected) ? el : (el ? (findComposer() || el) : null)
  if (!live) return ''
  if (live.tagName === 'TEXTAREA' || live.tagName === 'INPUT') {
    return normalizeEditorString(live.value || '')
  }
  const kids = live.children
  if (kids && kids.length > 0) {
    let allSimpleBlocks = true
    let idx = -1
    while ((idx += 1) < kids.length) {
      const blkEl = kids.item ? kids.item(idx) : kids[idx]
      const tag = blkEl ? blkEl.tagName : ''
      if (tag !== 'P' && tag !== 'DIV') {
        allSimpleBlocks = false
        break
      }
    }
    if (allSimpleBlocks) {
      const lines = []
      let k = -1
      while ((k += 1) < kids.length) {
        const blk = kids.item ? kids.item(k) : kids[k]
        const rawLine = normalizeEditorString(blk.innerText || blk.textContent || '').replace(/\n$/, '')
        lines.push(rawLine)
      }
      return lines.join('\n')
    }
  }
  return normalizeEditorString(live.innerText || live.textContent || '')
}

function countNonEmptyLines(str) {
  if (!str) return 0
  const parts = normalizeEditorString(str).split('\n')
  let cnt = 0
  let i = 0
  while (i < parts.length) {
    if (parts[i].trim().length > 0) cnt += 1
    i += 1
  }
  return cnt
}

function isRichWriteVerified(actualStr, targetStr) {
  const normA = normalizeEditorString(actualStr)
  const normB = normalizeEditorString(targetStr)
  if (normA.trim() === normB.trim()) return true
  const sqA = normA.replace(/\s+/g, '')
  const sqB = normB.replace(/\s+/g, '')
  if (sqA !== sqB) return false
  const targetLines = countNonEmptyLines(normB)
  const actualLines = countNonEmptyLines(normA)
  if (targetLines >= 2 && actualLines < targetLines) return false
  return true
}

function waitTick(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function selectAllEditorContents(el) {
  if (!isDocumentConnectedNode(el)) return false
  try {
    const sel = window.getSelection ? window.getSelection() : null
    if (!sel || typeof document.createRange !== 'function') return false
    const range = document.createRange()
    range.selectNodeContents(el)
    if (!isDocumentConnectedNode(el)) return false
    sel.removeAllRanges()
    sel.addRange(range)
    return true
  } catch (e) {
    return false
  }
}

function collapseCaretToEnd(el) {
  const live = resolveLiveComposer(el)
  if (!isDocumentConnectedNode(live)) return false
  try {
    const sel = window.getSelection ? window.getSelection() : null
    if (!sel || typeof document.createRange !== 'function') return false
    const range = document.createRange()
    range.selectNodeContents(live)
    range.collapse(false)
    if (!isDocumentConnectedNode(live)) return false
    sel.removeAllRanges()
    sel.addRange(range)
    return true
  } catch (e) {
    return false
  }
}

function hasLexicalOrSlateAttr(node) {
  if (!node || typeof node.getAttribute !== 'function') return false
  return node.getAttribute('data-lexical-editor') === 'true' || node.getAttribute('data-slate-editor') === 'true'
}

function isLexicalOrSlateEditor(el) {
  if (!el) return false
  if (hasLexicalOrSlateAttr(el)) return true
  if (typeof el.closest === 'function') {
    const anc = el.closest('[data-lexical-editor="true"], [data-slate-editor="true"]')
    if (hasLexicalOrSlateAttr(anc)) return true
  }
  return false
}

async function clearRichSelection(el) {
  let cur = resolveLiveComposer(el)
  if (!cur) return null
  if (typeof cur.focus === 'function') cur.focus()
  selectAllEditorContents(cur)
  if (typeof document.execCommand === 'function') {
    document.execCommand('selectAll', false, null)
  }
  await waitTick(25)
  cur = resolveLiveComposer(cur)
  if (!cur) return null
  if (typeof document.execCommand === 'function' && readComposerText(cur).length > 0) {
    if (typeof cur.focus === 'function') cur.focus()
    document.execCommand('delete', false, null)
    await waitTick(15)
  }
  cur = resolveLiveComposer(cur)
  if (!cur) return null
  if (typeof document.execCommand === 'function' && readComposerText(cur).trim().length > 0) {
    if (typeof cur.focus === 'function') cur.focus()
    selectAllEditorContents(cur)
    document.execCommand('selectAll', false, null)
    await waitTick(25)
    cur = resolveLiveComposer(cur)
    if (!cur) return null
    document.execCommand('delete', false, null)
    await waitTick(15)
  }
  return resolveLiveComposer(cur)
}

async function writeComposerText(initialEl, nextText) {
  let el = resolveLiveComposer(initialEl)
  if (!el) return false
  const target = normalizeEditorString(nextText)
  if (typeof el.focus === 'function') el.focus()
  if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
    const proto = Object.getPrototypeOf(el)
    const desc = proto ? Object.getOwnPropertyDescriptor(proto, 'value') : null
    if (desc && desc.set) {
      desc.set.call(el, target)
    } else {
      el.value = target
    }
    el.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  }

  const isVirtualRich = isLexicalOrSlateEditor(el)
  const isMultiline = target.indexOf('\n') !== -1
  const hasActiveList = Boolean(el.querySelector && el.querySelector('ol, ul'))

  // Path 1: Fast single-shot execCommand('insertText') when editor is not virtual-multiline
  if (!hasActiveList && !(isVirtualRich && isMultiline) && typeof document.execCommand === 'function') {
    try {
      selectAllEditorContents(el)
      document.execCommand('selectAll', false, null)
      await waitTick(15)
      el = resolveLiveComposer(el)
      if (el) {
        if (typeof el.focus === 'function') el.focus()
        const ok = document.execCommand('insertText', false, target)
        await waitTick(15)
        el = resolveLiveComposer(el)
        if (ok && el && isRichWriteVerified(readComposerText(el), target)) {
          collapseCaretToEnd(el)
          return true
        }
      }
    } catch (e) {}
  }

  // Path 2: Native Blink C++ line-by-line insertText + insertLineBreak (Lexical / Perplexity primary path)
  if (isMultiline && typeof document.execCommand === 'function') {
    try {
      el = await clearRichSelection(el)
      if (el) {
        if (typeof el.focus === 'function') el.focus()
        const rawLines = target.split('\n')
        let li = 0
        while (li < rawLines.length) {
          const seg = rawLines[li]
          if (seg.length > 0) {
            document.execCommand('insertText', false, seg)
          }
          if (li < rawLines.length - 1) {
            const brOk = document.execCommand('insertLineBreak', false, null)
            if (!brOk) {
              document.execCommand('insertParagraph', false, null)
            }
          }
          li += 1
        }
        await waitTick(25)
        el = resolveLiveComposer(el)
        if (el && isRichWriteVerified(readComposerText(el), target)) {
          collapseCaretToEnd(el)
          return true
        }
      }
    } catch (e) {}
  }

  // Path 3: Synthetic ClipboardEvent('paste') fallback
  if (isMultiline && typeof DataTransfer === 'function' && typeof ClipboardEvent === 'function') {
    try {
      el = await clearRichSelection(el)
      if (el) {
        const dt = new DataTransfer()
        dt.setData('text/plain', target)
        const pEvt = new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt })
        el.dispatchEvent(pEvt)
        await waitTick(22)
        el = resolveLiveComposer(el)
        if (el && isRichWriteVerified(readComposerText(el), target)) {
          collapseCaretToEnd(el)
          return true
        }
      }
    } catch (e) {}
  }

  el = resolveLiveComposer(el)
  if (!el) return false
  if (isVirtualRich && typeof document.execCommand === 'function') {
    return isRichWriteVerified(readComposerText(el), target)
  }

  // Path 4: Plain contenteditable <p> replacement fallback
  const lines = target.split('\n')
  const nodes = lines.map((ln) => {
    const p = document.createElement('p')
    if (ln) {
      p.textContent = ln
    } else if (typeof p.appendChild === 'function') {
      p.appendChild(document.createElement('br'))
    }
    return p
  })
  if (typeof el.replaceChildren === 'function') {
    el.replaceChildren(...nodes)
  } else {
    el.textContent = target
  }
  el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: target }))
  await waitTick(10)
  el = resolveLiveComposer(el)
  if (!el) return false
  collapseCaretToEnd(el)
  return isRichWriteVerified(readComposerText(el), target)
}

function resetComposerCache() {
  activeComposer = null
}

globalThis.Waterbrr.adapters = {
  getSupportedHosts: () => Object.keys(HOST_SELECTORS),
  isDocumentConnectedNode,
  resetComposerCache,
  findComposer,
  trackEditableTarget,
  readComposerText,
  writeComposerText
}
}()
/* wb-iife-scope-guard-close */