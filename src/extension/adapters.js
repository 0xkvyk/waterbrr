// Host DOM adapters with async leaf selection so Quill updates savedRange before delete
globalThis.Waterbrr = globalThis.Waterbrr || {}

const HOST_SELECTORS = {
  'chatgpt.com': [
    'div#prompt-textarea[contenteditable="true"]',
    'div.ProseMirror[contenteditable="true"]',
    '#prompt-textarea',
    'textarea'
  ],
  'claude.ai': [
    'div.ProseMirror[contenteditable="true"]',
    '[data-testid="chat-input"][contenteditable="true"]',
    'fieldset [contenteditable="true"]'
  ],
  'gemini.google.com': [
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

function readComposerText(el) {
  if (!el) return ''
  if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
    return (el.value || '').replace(/\u200B/g, '')
  }
  return (el.innerText || el.textContent || '').replace(/\u200B/g, '')
}

function selectAllLeafText(el) {
  el.focus()
  const sel = window.getSelection()
  if (sel && typeof document.createTreeWalker === 'function') {
    const walker = document.createTreeWalker(el, typeof NodeFilter !== 'undefined' ? NodeFilter.SHOW_TEXT : 4)
    const first = walker.nextNode()
    let last = first
    let cur = first
    while (cur) {
      last = cur
      cur = walker.nextNode()
    }
    if (first && last) {
      const range = document.createRange()
      range.setStart(first, 0)
      range.setEnd(last, last.nodeValue ? last.nodeValue.length : 0)
      sel.removeAllRanges()
      sel.addRange(range)
      return
    }
  }
  document.execCommand('selectAll', false, null)
}

function waitTick(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function writeComposerText(el, nextText) {
  if (!el) return false
  el.focus()
  if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
    const proto = Object.getPrototypeOf(el)
    const desc = Object.getOwnPropertyDescriptor(proto, 'value')
    if (desc && desc.set) {
      desc.set.call(el, nextText)
    } else {
      el.value = nextText
    }
    el.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  }

  selectAllLeafText(el)
  await waitTick(25)

  document.execCommand('delete', false, null)
  await waitTick(15)

  if (readComposerText(el).trim().length > 0) {
    el.replaceChildren()
    await waitTick(10)
  }

  document.execCommand('insertText', false, nextText)
  await waitTick(10)

  if (readComposerText(el).trim() !== nextText.trim()) {
    const lines = String(nextText).split('\n')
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
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: nextText }))
  }
  try {
    const sel = window.getSelection()
    if (sel) {
      const range = document.createRange()
      range.selectNodeContents(el)
      range.collapse(false)
      sel.removeAllRanges()
      sel.addRange(range)
    }
  } catch (e) {}
  return true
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