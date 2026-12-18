// Wire live prompt inspection and toggle state into the shadow pill
const state = {
  enabled: true,
  pill: null,
  boundEl: null
}

function renderPill(text, trimmable) {
  if (!state.pill) return
  if (!state.enabled) {
    state.pill.textContent = 'waterbrr · off'
    state.pill.style.color = '#64748b'
    return
  }
  const tokens = globalThis.Waterbrr.tokenizer.estimateTokens(text)
  if (tokens === 0) {
    state.pill.textContent = 'waterbrr · ready'
    state.pill.style.color = '#cbd5e1'
    return
  }
  if (trimmable > 0) {
    state.pill.textContent = `waterbrr · ${tokens} tok (-${trimmable} ready)`
    state.pill.style.color = '#38bdf8'
  } else {
    state.pill.textContent = `waterbrr · ${tokens} tok`
    state.pill.style.color = '#cbd5e1'
  }
}

function refreshStats() {
  const el = globalThis.Waterbrr.adapters.findComposer()
  if (el && el !== state.boundEl) {
    state.boundEl = el
    el.addEventListener('input', refreshStats)
  }
  const raw = globalThis.Waterbrr.adapters.readComposerText(el)
  const trimmable = globalThis.Waterbrr.tokenizer.estimateTrimmableTokens(raw)
  renderPill(raw, trimmable)
}

function mountPill() {
  if (document.getElementById('waterbrr-host')) return

  const host = document.createElement('div')
  host.id = 'waterbrr-host'
  const shadow = host.attachShadow({ mode: 'closed' })

  const pill = document.createElement('button')
  pill.type = 'button'
  pill.title = 'Click to toggle waterbrr'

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

  pill.addEventListener('click', () => {
    state.enabled = !state.enabled
    chrome.storage.local.set({ enabled: state.enabled })
    refreshStats()
  })

  state.pill = pill
  shadow.appendChild(pill)
  document.body.appendChild(host)

  chrome.storage.local.get(['enabled'], (res) => {
    if (typeof res.enabled === 'boolean') {
      state.enabled = res.enabled
    }
    refreshStats()
  })

  const observer = new MutationObserver(() => {
    if (!state.boundEl || !document.contains(state.boundEl)) {
      refreshStats()
    }
  })
  observer.observe(document.body, { childList: true, subtree: true })
}

if (document.body) {
  mountPill()
} else {
  window.addEventListener('DOMContentLoaded', mountPill, { once: true })
}