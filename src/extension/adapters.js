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
  ]
}

let activeComposer = null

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

function normalizeEditorString(s) {
  return String(s || '').replace(/[\u200B\uFEFF]/g, '').replace(/\u00A0/g, ' ').replace(/\r\n/g, '\n')
}

function readComposerText(el) {
  if (!el) return ''
  if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
    return normalizeEditorString(el.value || '')
  }

  const kids = el.children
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

  return normalizeEditorString(el.innerText || el.textContent || '')
}

function waitTick(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function collapseCaretToEnd(el) {
  try {
    const sel = window.getSelection ? window.getSelection() : null
    if (!sel) return
    const range = document.createRange()
    range.selectNodeContents(el)
    range.collapse(false)
    sel.removeAllRanges()
    sel.addRange(range)
  } catch (e) {}
}

async function writeComposerText(el, nextText) {
  if (!el || !el.isConnected) return false
  const target = normalizeEditorString(nextText)
  el.focus()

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

  const hasActiveList = Boolean(el.querySelector && el.querySelector('ol, ul'))
  if (!hasActiveList) {
    try {
      document.execCommand('selectAll', false, null)
      await waitTick(10)
      const ok = document.execCommand('insertText', false, target)
      await waitTick(15)
      if (ok && readComposerText(el).trim() === target.trim()) {
        collapseCaretToEnd(el)
        return true
      }
    } catch (e) {}
  }

  const lines = target.split('\n')
  const nodes = lines.map((ln) => {
    const p = document.createElement('p')
    if (ln) {
      p.textContent = ln
    } else {
      p.appendChild(document.createElement('br'))
    }
    return p
  })
  el.replaceChildren(...nodes)
  el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: target }))
  await waitTick(10)
  collapseCaretToEnd(el)
  return readComposerText(el).trim() === target.trim()
}

function resetComposerCache() {
  activeComposer = null
}

globalThis.Waterbrr.adapters = {
  resetComposerCache,
  findComposer,
  trackEditableTarget,
  readComposerText,
  writeComposerText
}
}()
/* wb-iife-scope-guard-close */
