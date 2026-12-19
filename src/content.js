// Await async composer replacement on pill click, Enter key, and Send click
const state = {
  enabled: true,
  savedTotal: 0,
  lastActionNote: '',
  pill: null,
  bypassNextSend: false,
  isInternalWrite: false
}

function renderPill(text, trimmable) {
  if (!state.pill) return
  if (!state.enabled) {
    state.pill.textContent = 'waterbrr · off'
    state.pill.style.color = '#64748b'
    return
  }
  const clean = (text || '').trim()
  const tokens = globalThis.Waterbrr.tokenizer.estimateTokens(clean)
  if (tokens === 0) {
    if (state.lastActionNote) {
      state.pill.textContent = `waterbrr · ${state.lastActionNote}`
      state.pill.style.color = '#4ade80'
    } else if (state.savedTotal > 0) {
      state.pill.textContent = `waterbrr · saved ${state.savedTotal} tok`
      state.pill.style.color = '#cbd5e1'
    } else {
      state.pill.textContent = 'waterbrr · ready'
      state.pill.style.color = '#cbd5e1'
    }
    return
  }
  if (trimmable > 0) {
    state.pill.textContent = `waterbrr · ${tokens} tok (-${trimmable} ready)`
    state.pill.style.color = '#38bdf8'
  } else if (state.lastActionNote) {
    state.pill.textContent = `waterbrr · ${tokens} tok (${state.lastActionNote})`
    state.pill.style.color = '#4ade80'
  } else {
    state.pill.textContent = `waterbrr · ${tokens} tok`
    state.pill.style.color = '#cbd5e1'
  }
}

function refreshStats() {
  const el = globalThis.Waterbrr.adapters.findComposer()
  const raw = globalThis.Waterbrr.adapters.readComposerText(el)
  const trimmable = globalThis.Waterbrr.tokenizer.estimateTrimmableTokens(raw)
  renderPill(raw, trimmable)
}

async function applySpliceToComposer() {
  if (!state.enabled || state.isInternalWrite) return false
  const adapters = globalThis.Waterbrr.adapters
  const el = adapters.findComposer()
  if (!el) return false

  const raw = adapters.readComposerText(el).trimEnd()
  const res = globalThis.Waterbrr.splicer.splicePrompt(raw)
  if (res.savedTokens <= 0 || res.text === raw) return false

  state.isInternalWrite = true
  try {
    await adapters.writeComposerText(el, res.text)
    state.savedTotal += res.savedTokens
    state.lastActionNote = `-${res.savedTokens} spliced`
    chrome.storage.local.set({ savedTokens: state.savedTotal })
    renderPill(res.text, 0)
  } finally {
    setTimeout(() => {
      state.isInternalWrite = false
    }, 60)
  }
  return true
}

function findSendButton() {
  const selectors = [
    'button[data-testid="send-button"]',
    '#composer-submit-button',
    'button[aria-label*="Send"]',
    'button[aria-label*="send"]',
    'button.send-button'
  ]
  for (const sel of selectors) {
    const btn = document.querySelector(sel)
    if (btn && !btn.disabled) return btn
  }
  return null
}

function installInterceptors() {
  const onEditorActivity = (e) => {
    if (state.isInternalWrite) return
    if (e && e.target) {
      globalThis.Waterbrr.adapters.trackEditableTarget(e.target)
    }
    state.lastActionNote = ''
    refreshStats()
  }

  document.addEventListener('input', onEditorActivity, true)
  document.addEventListener('keyup', onEditorActivity, true)
  document.addEventListener('focusin', refreshStats, true)
  document.addEventListener(
    'paste',
    (e) => {
      if (state.isInternalWrite) return
      if (e && e.target) {
        globalThis.Waterbrr.adapters.trackEditableTarget(e.target)
      }
      state.lastActionNote = ''
      setTimeout(refreshStats, 25)
      setTimeout(refreshStats, 120)
    },
    true
  )

  document.addEventListener(
    'keydown',
    (e) => {
      if (!state.enabled || state.bypassNextSend || state.isInternalWrite) return
      if (e.key !== 'Enter' || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return

      const adapters = globalThis.Waterbrr.adapters
      const el = adapters.trackEditableTarget(e.target) || adapters.findComposer()
      if (!el || !el.contains(e.target)) return

      const raw = adapters.readComposerText(el).trimEnd()
      const trimmable = globalThis.Waterbrr.tokenizer.estimateTrimmableTokens(raw)
      if (trimmable <= 0) return

      e.preventDefault()
      e.stopImmediatePropagation()
      applySpliceToComposer().then(() => {
        state.bypassNextSend = true
        const btn = findSendButton()
        if (btn) {
          btn.click()
        } else {
          el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }))
        }
        setTimeout(() => {
          state.bypassNextSend = false
          refreshStats()
        }, 90)
      })
    },
    true
  )

  document.addEventListener(
    'click',
    (e) => {
      if (!state.enabled || state.bypassNextSend || state.isInternalWrite) return
      const target = e.target instanceof Element ? e.target : null
      if (!target) return
      const btn = target.closest('button[data-testid="send-button"], #composer-submit-button, button[aria-label*="Send"], button[aria-label*="send"], button.send-button')
      if (!btn) return

      const adapters = globalThis.Waterbrr.adapters
      const el = adapters.findComposer()
      const raw = adapters.readComposerText(el).trimEnd()
      if (globalThis.Waterbrr.tokenizer.estimateTrimmableTokens(raw) <= 0) return

      e.preventDefault()
      e.stopImmediatePropagation()
      applySpliceToComposer().then(() => {
        state.bypassNextSend = true
        const liveBtn = findSendButton() || btn
        liveBtn.click()
        setTimeout(() => {
          state.bypassNextSend = false
          refreshStats()
        }, 90)
      })
    },
    true
  )

  document.addEventListener('copy', (e) => {
    const sel = window.getSelection()
    if (!sel) return
    const raw = sel.toString()
    const restored = globalThis.Waterbrr.splicer.restoreHandlesInString(raw)
    if (restored !== raw && e.clipboardData) {
      e.clipboardData.setData('text/plain', restored)
      e.preventDefault()
    }
  })
}

function mountPill() {
  if (document.getElementById('waterbrr-host')) return

  const host = document.createElement('div')
  host.id = 'waterbrr-host'
  const shadow = host.attachShadow({ mode: 'closed' })

  const pill = document.createElement('button')
  pill.type = 'button'
  pill.title = 'waterbrr v0.2.2 · Click to splice · Shift+Click to toggle'

  Object.assign(pill.style, {
    position: 'fixed',
    right: '16px',
    bottom: '16px',
    zIndex: '2147483647',
    padding: '5px 11px',
    borderRadius: '999px',
    backgroundColor: '#0b0f19',
    color: '#cbd5e1',
    border: '1px solid #1e293b',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    fontSize: '12px',
    fontWeight: '500',
    letterSpacing: '0.2px',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.28)',
    cursor: 'pointer',
    userSelect: 'none'
  })

  pill.addEventListener('mousedown', (e) => {
    e.preventDefault()
  })

  pill.addEventListener('click', async (e) => {
    if (e.shiftKey) {
      state.enabled = !state.enabled
      chrome.storage.local.set({ enabled: state.enabled })
      refreshStats()
      return
    }
    const didSplice = await applySpliceToComposer()
    if (!didSplice) {
      state.enabled = !state.enabled
      chrome.storage.local.set({ enabled: state.enabled })
      refreshStats()
    }
  })

  state.pill = pill
  shadow.appendChild(pill)
  document.body.appendChild(host)

  globalThis.Waterbrr.vault.hydrateFromVault().then(() => {
    const composer = globalThis.Waterbrr.adapters.findComposer()
    globalThis.Waterbrr.splicer.restoreDomSubtree(document.body, composer)
  })

  chrome.storage.local.get(['enabled', 'savedTokens'], (res) => {
    if (typeof res.enabled === 'boolean') state.enabled = res.enabled
    if (typeof res.savedTokens === 'number') state.savedTotal = res.savedTokens
    refreshStats()
  })

  installInterceptors()

  let restoreScheduled = false
  const observer = new MutationObserver(() => {
    if (!restoreScheduled && state.enabled && !state.isInternalWrite) {
      restoreScheduled = true
      requestAnimationFrame(() => {
        restoreScheduled = false
        const composer = globalThis.Waterbrr.adapters.findComposer()
        globalThis.Waterbrr.splicer.restoreDomSubtree(document.body, composer)
      })
    }
  })
  observer.observe(document.body, { childList: true, subtree: true, characterData: true })
}

if (document.body) {
  mountPill()
} else {
  window.addEventListener('DOMContentLoaded', mountPill, { once: true })
}