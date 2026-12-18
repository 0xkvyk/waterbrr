// Host DOM selectors and safe editor read and write helpers
globalThis.Waterbrr = globalThis.Waterbrr || {}

const HOST_SELECTORS = {
  'chatgpt.com': [
    '#prompt-textarea',
    'div.ProseMirror[contenteditable="true"]',
    'textarea[name="prompt-textarea"]'
  ],
  'claude.ai': [
    'div.ProseMirror[contenteditable="true"]',
    '[data-testid="chat-input"]',
    'fieldset [contenteditable="true"]'
  ],
  'gemini.google.com': [
    'div.ql-editor[contenteditable="true"]',
    'rich-textarea [contenteditable="true"]',
    '[contenteditable="true"][role="textbox"]'
  ]
}

function findComposer() {
  const host = location.hostname
  const list = HOST_SELECTORS[host] || ['[contenteditable="true"]', 'textarea']
  for (const selector of list) {
    const el = document.querySelector(selector)
    if (el) return el
  }
  return null
}

function readComposerText(el) {
  if (!el) return ''
  if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
    return el.value || ''
  }
  return el.innerText || ''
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
  const sel = window.getSelection()
  const range = document.createRange()
  range.selectNodeContents(el)
  sel.removeAllRanges()
  sel.addRange(range)
  const ok = document.execCommand('insertText', false, nextText)
  if (!ok) {
    el.textContent = nextText
    el.dispatchEvent(new InputEvent('input', { bubbles: true }))
  }
  return true
}

globalThis.Waterbrr.adapters = {
  findComposer,
  readComposerText,
  writeComposerText
}