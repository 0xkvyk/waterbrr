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

  if (typeof window.showOpenFilePicker === 'function') {
    const origPicker = window.showOpenFilePicker
    window.showOpenFilePicker = async function wbGuardedOpenFilePicker() {
      const handles = await origPicker.apply(this, arguments)
      try {
        const de = document.documentElement
        const bridgeOff = de && de.getAttribute('data-wb-file-dlp') === '0'
        if (!bridgeOff && Array.isArray(handles) && handles.length > 0 && typeof DataTransfer === 'function') {
          const dt = new DataTransfer()
          for (const h of handles) {
            if (h && typeof h.getFile === 'function') {
              const f = await h.getFile()
              if (f) dt.items.add(f)
            }
          }
          if (dt.files && dt.files.length > 0) {
            const box = ensureHolder()
            if (box) {
              const proxyInp = document.createElement('input')
              proxyInp.type = 'file'
              proxyInp.multiple = true
              proxyInp.style.display = 'none'
              box.appendChild(proxyInp)
              proxyInp.files = dt.files
              const cEvt = new Event('change', { bubbles: true, cancelable: true })
              proxyInp.dispatchEvent(cEvt)
              proxyInp.remove()
              if (cEvt.defaultPrevented) {
                throw new DOMException('Held by waterbrr Enterprise DLP', 'AbortError')
              }
            }
          }
        }
      } catch (err) {
        if (err && err.name === 'AbortError') throw err
      }
      return handles
    }
  }

  const CHAT_SEND_URL_RE = /StreamGenerate|BidiGenerateContent|BardFrontendService|GenerateContent|MakerSuiteService|\/rest\/sse\/perplexity_ask|\/rest\/app-chat\/conversations|\/api\/v0\/chat\/completion|\/c\/api\/chat|\/api\/chat\b|\/projects\/[^/]+\/chat\b|\/v1\/chat\b|\/backend-(?:api|anon)\/(?:f\/)?conversation|\/api\/organizations\/[^/]+\/chat_conversations\/|\/chat_conversations\/|\/completion\b|\/append_message\b/i
  const WIRE_HIGH_CONF_SECRET_RE = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----|(?:^|[\s"':=])(?:sk-(?:proj-|ant-|live-|test-)[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{22,}|xox[baprs]-[A-Za-z0-9-]{16,}|(?:AKIA|ASIA)[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{32,})\b|https:\/\/hooks\.slack\.com\/services\/T[A-Z0-9]+\/B[A-Z0-9]+\/[A-Za-z0-9]+|https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+/

  function isDlpSendArmed() {
    const de = document.documentElement
    return Boolean(de && de.getAttribute('data-wb-dlp-armed') === '1')
  }

  function extractWireBodyString(rawBody) {
    if (typeof rawBody === 'string') return rawBody
    if (rawBody && typeof URLSearchParams !== 'undefined' && rawBody instanceof URLSearchParams) {
      return rawBody.toString()
    }
    return ''
  }

  function hasUnbypassedWireSecret(rawBody) {
    const str = extractWireBodyString(rawBody)
    if (!str || str.length < 20 || str.length > 524288) return false
    const de = document.documentElement
    if (de && de.getAttribute('data-wb-secret-dlp') === '0') return false
    const bypassExp = de ? Number(de.getAttribute('data-wb-bypass-exp') || 0) : 0
    if (bypassExp > 0 && Date.now() < bypassExp) return false
    return WIRE_HIGH_CONF_SECRET_RE.test(str)
  }

  window.addEventListener('wb-supersede-instance', () => {
    if (holder && holder.parentElement) {
      try { holder.replaceChildren() } catch (e) {}
    }
  })

  if (typeof window.fetch === 'function') {
    const origFetch = window.fetch
    window.fetch = function wbGuardedFetch(input, reqInit) {
      try {
        const url = typeof input === 'string' ? input : (input && input.url ? input.url : '')
        const method = (reqInit && reqInit.method) || (input && input.method) || 'GET'
        if (String(method).toUpperCase() === 'POST' && CHAT_SEND_URL_RE.test(url)) {
          const bodyCandidate = reqInit && reqInit.body !== undefined ? reqInit.body : ''
          if (isDlpSendArmed() || hasUnbypassedWireSecret(bodyCandidate)) {
            window.dispatchEvent(new CustomEvent('wb-dlp-wire-blocked'))
            return Promise.reject(new DOMException('Blocked by waterbrr Enterprise DLP', 'AbortError'))
          }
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
    XMLHttpRequest.prototype.send = function wbGuardedXhrSend(xhrBody) {
      try {
        if (this.__wbMethod === 'POST' && CHAT_SEND_URL_RE.test(this.__wbUrl || '')) {
          if (isDlpSendArmed() || hasUnbypassedWireSecret(xhrBody)) {
            window.dispatchEvent(new CustomEvent('wb-dlp-wire-blocked'))
            try { this.abort() } catch (err) {}
            return
          }
        }
      } catch (e) {}
      return origSend.apply(this, arguments)
    }
  }
}()