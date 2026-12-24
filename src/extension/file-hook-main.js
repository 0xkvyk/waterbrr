void function initWaterbrrMainWorldFirewall() {
  if (typeof window === 'undefined') return
  if (window.__wbMainFirewallActive) return
  window.__wbMainFirewallActive = true

  let holder = null
  function ensureHolder() {
    if (holder && holder.isConnected) return holder
    const rootEl = document.documentElement || document.body
    if (!rootEl) return null
    holder = document.createElement('div')
    holder.setAttribute('data-wb-file-bridge', 'true')
    holder.hidden = true
    holder.style.display = 'none'
    rootEl.appendChild(holder)
    return holder
  }

  if (typeof HTMLInputElement !== 'undefined') {
    const origClick = HTMLInputElement.prototype.click
    HTMLInputElement.prototype.click = function wbPatchedInputClick() {
      try {
        if (this && this.type === 'file' && !this.isConnected) {
          const box = ensureHolder()
          if (box) {
            this.style.display = 'none'
            box.appendChild(this)
          }
        }
      } catch (e) {}
      return origClick.apply(this, arguments)
    }
  }

  const CHAT_SEND_URL_RE = /StreamGenerate|BardFrontendService|\/backend-(?:api|anon)\/(?:f\/)?conversation|\/api\/organizations\/[^/]+\/chat_conversations\/|\/chat_conversations\/|\/completion\b|\/append_message\b/i

  function isDlpSendArmed() {
    const de = document.documentElement
    return Boolean(de && de.getAttribute('data-wb-dlp-armed') === '1')
  }

  if (typeof window.fetch === 'function') {
    const origFetch = window.fetch
    window.fetch = function wbGuardedFetch(input, init) {
      try {
        const url = typeof input === 'string' ? input : (input && input.url ? input.url : '')
        const method = (init && init.method) || (input && input.method) || 'GET'
        if (String(method).toUpperCase() === 'POST' && CHAT_SEND_URL_RE.test(url) && isDlpSendArmed()) {
          window.dispatchEvent(new CustomEvent('wb-dlp-wire-blocked'))
          return Promise.reject(new DOMException('Blocked by waterbrr Enterprise DLP', 'AbortError'))
        }
      } catch (e) {}
      return origFetch.apply(this, arguments)
    }
  }

  if (typeof XMLHttpRequest !== 'undefined') {
    const origOpen = XMLHttpRequest.prototype.open
    const origSend = XMLHttpRequest.prototype.send

    XMLHttpRequest.prototype.open = function wbGuardedXhrOpen(method, url) {
      try {
        this.__wbMethod = String(method || 'GET').toUpperCase()
        this.__wbUrl = String(url || '')
      } catch (e) {}
      return origOpen.apply(this, arguments)
    }

    XMLHttpRequest.prototype.send = function wbGuardedXhrSend() {
      try {
        if (this.__wbMethod === 'POST' && CHAT_SEND_URL_RE.test(this.__wbUrl || '') && isDlpSendArmed()) {
          window.dispatchEvent(new CustomEvent('wb-dlp-wire-blocked'))
          try { this.abort() } catch (err) {}
          return
        }
      } catch (e) {}
      return origSend.apply(this, arguments)
    }
  }
}()
