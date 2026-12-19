// Host DOM selectors and atomic paragraph replacement for Quill and ProseMirror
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

function writeComposerText(el, nextText) {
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

  const lines = nextText.replace(/\r\n/g, '\n').split('\n')
  const paragraphs = lines.map((line) => {
    const p = document.createElement('p')
    if (line.length > 0) {
      p.textContent = line
    } else {
      p.appendChild(document.createElement('br'))
    }
    return p
  })

  el.replaceChildren(...paragraphs)

  const lastP = paragraphs[paragraphs.length - 1]
  const sel = window.getSelection()
  if (sel && lastP) {
    const range = document.createRange()
    range.selectNodeContents(lastP)
    range.collapse(false)
    sel.removeAllRanges()
    sel.addRange(range)
  }

  el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText', data: nextText }))
  return true
}

globalThis.Waterbrr.adapters = {
  findComposer,
  trackEditableTarget,
  readComposerText,
  writeComposerText
}