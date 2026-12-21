void function initWbSafeStorage(root) {
  if (!root || root.wbSafeStorageLocalV8) {
    return
  }
  root.wbSafeStorageLocalV8 = true
  root.wbSafeStorageLocal = {
    get(keys, cb) {
      try {
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
          if (typeof cb === 'function') {
            chrome.storage.local.get(keys, (res) => cb(res || {}))
            return Promise.resolve({})
          }
          return chrome.storage.local.get(keys)
        }
      } catch (e) {}
      const out = {}
      try {
        if (keys === null || typeof keys === 'undefined') {
          if (typeof localStorage !== 'undefined') {
            let idx = 0
            while (idx < localStorage.length) {
              const lk = localStorage.key(idx)
              if (lk && lk.startsWith('wb_')) {
                out[lk.slice(3)] = JSON.parse(localStorage.getItem(lk))
              }
              idx += 1
            }
          }
        } else {
          const list = Array.isArray(keys) ? keys : (typeof keys === 'string' ? [keys] : Object.keys(keys || {}))
          for (const k of list) {
            const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('wb_' + k) : null
            if (raw !== null) {
              out[k] = JSON.parse(raw)
            } else if (keys && typeof keys === 'object' && !Array.isArray(keys) && k in keys) {
              out[k] = keys[k]
            }
          }
        }
      } catch (e) {}
      if (typeof cb === 'function') {
        cb(out)
      }
      return Promise.resolve(out)
    },
    set(obj, cb) {
      try {
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
          if (typeof cb === 'function') {
            chrome.storage.local.set(obj, cb)
            return Promise.resolve()
          }
          return chrome.storage.local.set(obj)
        }
      } catch (e) {}
      try {
        if (obj && typeof obj === 'object' && typeof localStorage !== 'undefined') {
          for (const k of Object.keys(obj)) {
            localStorage.setItem('wb_' + k, JSON.stringify(obj[k]))
          }
        }
      } catch (e) {}
      if (typeof cb === 'function') {
        cb()
      }
      return Promise.resolve()
    },
    remove(keys, cb) {
      try {
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
          if (typeof cb === 'function') {
            chrome.storage.local.remove(keys, cb)
            return Promise.resolve()
          }
          return chrome.storage.local.remove(keys)
        }
      } catch (e) {}
      try {
        const list = Array.isArray(keys) ? keys : [keys]
        if (typeof localStorage !== 'undefined') {
          for (const k of list) {
            localStorage.removeItem('wb_' + k)
          }
        }
      } catch (e) {}
      if (typeof cb === 'function') {
        cb()
      }
      return Promise.resolve()
    }
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

const state = {
  enabled: true,
  compressionMode: 'balanced',
  maskSecretsInDom: true,
  savedTotal: 0,
  lastActionNote: '',
  pill: null,
  undoBtn: null,
  compactBtn: null,
  undoRaw: null,
  undoSaved: 0,
  undoReturnHref: null,
  bypassNextSend: false,
  isInternalWrite: false,
  isInternalUpload: false,
  imageNoteUntil: 0,
  pendingSentRaw: null,
  lastOptimizedSnapshot: '',
  lastSeenHref: typeof location !== 'undefined' && location ? location.href : ''
}

const DOT = ' \u00B7 '
const FENCE_SIG = String.fromCharCode(96, 96, 96)
const WEB_DOM_SIGNAL_RE = /<(?:table|nav|footer|aside|header|article|main|th|td|h[1-6])\b|aria-hidden\s*=\s*["']?true|display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\D|$)|font-size\s*:\s*0(?:px|em|rem|%|\b)|utm_(?:source|medium|campaign)=/i
const HIDDEN_CSS_THREAT_RE = /aria-hidden\s*=\s*["']?true|display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\D|$)|font-size\s*:\s*0(?:px|em|rem|%|\b)/i
const IDE_CLIPBOARD_RE = /vscode-editor-data|urn:schemas-microsoft-com:office/i

function shouldInterceptHtmlClipboard(htmlClip, plainClip) {
  const pt = String(plainClip || '').trim()
  if (pt.startsWith(FENCE_SIG) || /^[\x5b\x7b][\s\S]*[\x5d\x7d]$/.test(pt)) return false
  if (/^data:text\/html/i.test(pt) || /<(?:nav|article|footer|table|div\s+style=)/i.test(pt)) return true
  if (!htmlClip || htmlClip.length < 80 || IDE_CLIPBOARD_RE.test(htmlClip)) return false
  if (/<pre\b/i.test(htmlClip) && !/<table\b/i.test(htmlClip)) return false
  return WEB_DOM_SIGNAL_RE.test(htmlClip)
}
function normComposerText(s) {
  return String(s || '').replace(/[\u200B-\u200F\uFEFF\u00A0\s]+/g, ' ').trim()
}

function syncRouteSessionPromotion() {
  if (typeof location === 'undefined' || !location) return
  if (location.href !== state.lastSeenHref) {
    state.lastSeenHref = location.href
    const v = globalThis.Waterbrr && globalThis.Waterbrr.vault
    if (v && typeof v.promotePendingScope === 'function') {
      v.promotePendingScope()
    }
  }
}

function computeCombinedTrimmable(raw) {
  if (!raw) return 0
  if (state.lastOptimizedSnapshot && raw.trim() === state.lastOptimizedSnapshot) {
    return 0
  }
  const before = globalThis.Waterbrr.tokenizer.estimateTokens(raw)
  const pruned = globalThis.Waterbrr.pruner.pruneText(raw, { mode: state.compressionMode }).text
  const diffRes = globalThis.Waterbrr.differ.previewDiff(pruned)
  const afterDiff = diffRes.savedTokens > 0 ? diffRes.text : pruned
  const spliceSavings = globalThis.Waterbrr.tokenizer.estimateTrimmableTokens(afterDiff)
  const afterAll = globalThis.Waterbrr.tokenizer.estimateTokens(afterDiff) - spliceSavings
  return Math.max(0, before - Math.max(1, afterAll))
}

function syncUndoChip() {
  if (!state.undoBtn) return
  state.undoBtn.style.display = (state.enabled && state.undoRaw !== null) ? 'inline-flex' : 'none'
}

function syncChrysalisChip() {
  if (!state.compactBtn) return
  if (!state.enabled || !globalThis.Waterbrr.chrysalis) {
    state.compactBtn.style.display = 'none'
    return
  }
  const audit = globalThis.Waterbrr.chrysalis.inspectCurrentThread(document, location.hostname)
  if (audit && audit.eligible) {
    state.compactBtn.textContent = 'Compact -' + audit.reductionPct + '%'
    state.compactBtn.title = 'Chrysalis: Distill ' + audit.turnCount + ' messages (-' + audit.savedTokens + ' tok) into a fresh Turn-1 chat'
    state.compactBtn.style.display = 'inline-flex'
  } else {
    state.compactBtn.style.display = 'none'
  }
}

function renderPill(text, trimmable) {
  if (!state.pill) return
  syncUndoChip()
  if (!state.enabled) {
    state.pill.textContent = 'waterbrr' + DOT + 'off'
    state.pill.style.color = '#64748b'
    if (state.compactBtn) state.compactBtn.style.display = 'none'
    return
  }

  const clean = (text || '').trim()
  const tokens = globalThis.Waterbrr.tokenizer.estimateTokens(clean)

  if (tokens === 0) {
    if (state.lastActionNote) {
      state.pill.textContent = 'waterbrr' + DOT + state.lastActionNote
      state.pill.style.color = '#4ade80'
    } else if (state.savedTotal > 0) {
      state.pill.textContent = 'waterbrr' + DOT + 'saved ' + state.savedTotal + ' tok'
      state.pill.style.color = '#cbd5e1'
    } else {
      state.pill.textContent = 'waterbrr' + DOT + 'ready'
      state.pill.style.color = '#cbd5e1'
    }
    return
  }

  if (trimmable > 0) {
    state.pill.textContent = 'waterbrr' + DOT + tokens + ' tok (-' + trimmable + ' ready)'
    state.pill.style.color = '#38bdf8'
  } else if (state.lastActionNote) {
    state.pill.textContent = 'waterbrr' + DOT + tokens + ' tok (' + state.lastActionNote + ')'
    state.pill.style.color = '#4ade80'
  } else {
    state.pill.textContent = 'waterbrr' + DOT + tokens + ' tok'
    state.pill.style.color = '#cbd5e1'
  }
}

function refreshStats() {
  syncRouteSessionPromotion()
  const el = globalThis.Waterbrr.adapters.findComposer()
  const raw = globalThis.Waterbrr.adapters.readComposerText(el)
  const trimmable = computeCombinedTrimmable(raw)
  renderPill(raw, trimmable)
  syncChrysalisChip()
}

async function commitWithFailOpenGuard(adapters, el, targetText, fallbackRaw) {
  let timedOut = false
  let timerId = null
  try {
    await Promise.race([
      Promise.resolve(adapters.writeComposerText(el, targetText)),
      new Promise((resolve) => {
        timerId = setTimeout(() => {
          timedOut = true
          resolve()
        }, 150)
      })
    ])
  } finally {
    if (timerId !== null) {
      clearTimeout(timerId)
    }
  }
  if (timedOut) return false
  const actual = adapters.readComposerText(el)
  if (!actual || !actual.trim()) {
    await Promise.resolve(adapters.writeComposerText(el, fallbackRaw))
    return false
  }
  const nActual = normComposerText(actual)
  return nActual === normComposerText(targetText) || nActual !== normComposerText(fallbackRaw)
}

async function optimizeComposerNow(commitToHistory) {
  if (!state.enabled || state.isInternalWrite) return false
  syncRouteSessionPromotion()
  const adapters = globalThis.Waterbrr.adapters
  const el = adapters.findComposer()
  if (!el) return false

  const raw = adapters.readComposerText(el).trimEnd()
  if (!raw) return false

  if (state.lastOptimizedSnapshot && raw.trim() === state.lastOptimizedSnapshot) {
    if (commitToHistory) {
      globalThis.Waterbrr.differ.recordSentPrompt(state.pendingSentRaw || raw)
      state.pendingSentRaw = null
      state.lastOptimizedSnapshot = ''
      state.undoRaw = null
      state.undoSaved = 0
      syncUndoChip()
    }
    return false
  }

  const beforeTokens = globalThis.Waterbrr.tokenizer.estimateTokens(raw)
  const pruneRes = globalThis.Waterbrr.pruner.pruneText(raw, { mode: state.compressionMode })
  let working = pruneRes.text

  const diffRes = globalThis.Waterbrr.differ.previewDiff(working)
  if (diffRes.savedTokens > 0) {
    working = diffRes.text
  }

  const spliceRes = globalThis.Waterbrr.splicer.splicePrompt(working)
  if (spliceRes.savedTokens > 0) {
    working = spliceRes.text
  }

  const afterTokens = globalThis.Waterbrr.tokenizer.estimateTokens(working)
  const totalSaved = Math.max(0, beforeTokens - afterTokens)

  if (totalSaved <= 0 || working === raw) {
    return false
  }

  state.isInternalWrite = true
  let committedOk = false
  try {
    committedOk = await commitWithFailOpenGuard(adapters, el, working, raw)
    if (committedOk) {
      if (commitToHistory) {
        globalThis.Waterbrr.differ.recordSentPrompt(state.pendingSentRaw || raw)
        state.pendingSentRaw = null
        state.lastOptimizedSnapshot = ''
        state.undoRaw = null
        state.undoSaved = 0
      } else {
        state.pendingSentRaw = raw
        state.lastOptimizedSnapshot = working.trim()
        state.undoRaw = raw
        state.undoSaved = totalSaved
        state.undoReturnHref = null
      }
      state.savedTotal += totalSaved
      let label = 'trimmed'
      if (diffRes.savedTokens > 0) label = 'diffed'
      else if (spliceRes.savedTokens > 0) label = 'spliced'
      state.lastActionNote = '-' + totalSaved + ' ' + label
      globalThis.wbSafeStorageLocal.set({ savedTokens: state.savedTotal })
      renderPill(working, 0)
    } else if (commitToHistory) {
      globalThis.Waterbrr.differ.recordSentPrompt(raw)
    }
  } finally {
    setTimeout(() => {
      state.isInternalWrite = false
    }, 80)
  }

  return committedOk
}

async function handleUndoClick() {
  if (state.undoRaw === null || state.isInternalWrite) return
  const adapters = globalThis.Waterbrr.adapters
  const el = adapters.findComposer()
  if (!el) return

  const restoreTarget = state.undoRaw
  const returnHref = state.undoReturnHref
  const rollbackSaved = state.undoSaved || 0

  state.undoRaw = null
  state.undoSaved = 0
  state.undoReturnHref = null
  state.pendingSentRaw = null
  state.lastOptimizedSnapshot = ''
  state.lastActionNote = ''
  state.savedTotal = Math.max(0, state.savedTotal - rollbackSaved)
  globalThis.wbSafeStorageLocal.set({ savedTokens: state.savedTotal })

  state.isInternalWrite = true
  try {
    await adapters.writeComposerText(el, restoreTarget)
    refreshStats()
    if (returnHref && returnHref !== location.href) {
      location.href = returnHref
    }
  } finally {
    setTimeout(() => {
      state.isInternalWrite = false
    }, 80)
  }
}

function findNewChatControl() {
  const selectors = [
    '[data-testid="create-new-chat-button"]',
    '[data-test-id="new-chat-button"]',
    '[data-test-id="expanded-button"]',
    'button[aria-label*="New chat" i]',
    'a[aria-label*="New chat" i]',
    'a[href="/app"]',
    'a[href="/new"]',
    'a[href="/"]'
  ]
  for (const sel of selectors) {
    const el = document.querySelector(sel)
    if (el && typeof el.click === 'function') {
      return el
    }
  }
  return null
}

let injectingChrysalis = false

function tryInjectPendingChrysalis(oldEditorRef) {
  if (injectingChrysalis) return
  globalThis.wbSafeStorageLocal.get(['pendingChrysalis'], async (res) => {
    const item = res && res.pendingChrysalis
    if (!item || !item.capsule || Date.now() - item.ts > 25000) {
      return
    }
    if (item.sourceHref && location.href === item.sourceHref && Date.now() - item.ts < 1800) {
      return
    }
    const adapters = globalThis.Waterbrr.adapters
    if (typeof adapters.resetComposerCache === 'function') {
      adapters.resetComposerCache()
    }
    const el = adapters.findComposer()
    if (!el || (oldEditorRef && el === oldEditorRef && location.href === item.sourceHref)) {
      return
    }
    injectingChrysalis = true
    state.isInternalWrite = true
    try {
      const prevText = adapters.readComposerText(el)
      const followUpReady = item.capsule + '\n\nFollow-up question: '
      await adapters.writeComposerText(el, followUpReady)
      const verifyNow = adapters.readComposerText(el).trim()
      if (!verifyNow) {
        return
      }
      await globalThis.wbSafeStorageLocal.remove(['pendingChrysalis'])
      state.undoRaw = prevText || ''
      state.undoSaved = item.savedTokens || 0
      state.undoReturnHref = item.sourceHref || null
      state.savedTotal += (item.savedTokens || 0)
      state.lastOptimizedSnapshot = followUpReady.trim()
      state.lastActionNote = '-' + (item.savedTokens || 0) + ' compacted'
      globalThis.wbSafeStorageLocal.set({ savedTokens: state.savedTotal })
      renderPill(followUpReady, 0)
      syncChrysalisChip()
    } finally {
      setTimeout(() => {
        state.isInternalWrite = false
        injectingChrysalis = false
      }, 120)
    }
  })
}

function handleCompactThreadClick() {
  if (!state.enabled || !globalThis.Waterbrr.chrysalis) return
  const audit = globalThis.Waterbrr.chrysalis.inspectCurrentThread(document, location.hostname)
  if (!audit || !audit.eligible || !audit.capsule) return

  const readyPrompt = audit.capsule + '\n\nFollow-up question: '
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(readyPrompt).catch(() => {})
  }

  const adapters = globalThis.Waterbrr.adapters
  const oldEditorRef = adapters.findComposer()
  const sourceHref = location.href
  const payload = {
    capsule: audit.capsule,
    savedTokens: audit.savedTokens,
    sourceHref,
    ts: Date.now()
  }

  globalThis.wbSafeStorageLocal.set({ pendingChrysalis: payload }, () => {
    const newChatEl = findNewChatControl()
    if (newChatEl) {
      newChatEl.click()
      let step = 1
      while (step <= 14) {
        const delay = step * 280
        setTimeout(() => tryInjectPendingChrysalis(oldEditorRef), delay)
        step += 1
      }
    } else {
      tryInjectPendingChrysalis(null)
    }
  })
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

function findImageFileInput() {
  const inputs = document.querySelectorAll('input[type="file"]:not([disabled])')
  for (const inp of inputs) {
    const accept = (inp.getAttribute('accept') || '').toLowerCase()
    if (!accept || accept.includes('image') || accept.includes('png') || accept.includes('*')) {
      return inp
    }
  }
  return null
}

function attachFileToHost(file, targetEl) {
  const fileInput = findImageFileInput()
  if (fileInput) {
    const dt = new DataTransfer()
    dt.items.add(file)
    state.isInternalUpload = true
    fileInput.files = dt.files
    fileInput.dispatchEvent(new Event('change', { bubbles: true }))
    setTimeout(() => {
      state.isInternalUpload = false
    }, 350)
    return true
  }
  if (targetEl) {
    const dt = new DataTransfer()
    dt.items.add(file)
    state.isInternalUpload = true
    targetEl.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt }))
    setTimeout(() => {
      state.isInternalUpload = false
    }, 350)
    return true
  }
  return false
}

function extractClipboardImage(clipboardData) {
  if (!clipboardData || !clipboardData.items) return null
  let i = 0
  while (i < clipboardData.items.length) {
    const item = clipboardData.items[i]
    if (item.kind === 'file' && item.type && item.type.startsWith('image/')) {
      return item.getAsFile()
    }
    i += 1
  }
  return null
}

function installInterceptors() {
  globalThis._wbContentOwnsPaste = true
  document.addEventListener(
    'input',
    (e) => {
      if (state.isInternalWrite || state.isInternalUpload) return
      if (e && e.target) {
        globalThis.Waterbrr.adapters.trackEditableTarget(e.target)
      }
      state.lastOptimizedSnapshot = ''
      state.undoRaw = null
      state.undoSaved = 0
      if (Date.now() > state.imageNoteUntil) {
        state.lastActionNote = ''
      }
      refreshStats()
    },
    true
  )

  document.addEventListener(
    'keyup',
    (e) => {
      if (state.isInternalWrite || state.isInternalUpload) return
      if (e && e.target) {
        globalThis.Waterbrr.adapters.trackEditableTarget(e.target)
      }
      refreshStats()
    },
    true
  )

  document.addEventListener('focusin', refreshStats, true)

  document.addEventListener(
    'paste',
    (e) => {
      if (state.isInternalWrite || state.isInternalUpload) return
      const targetEl = (e && e.target && globalThis.Waterbrr.adapters.trackEditableTarget(e.target)) || globalThis.Waterbrr.adapters.findComposer()

      if (state.enabled && e.clipboardData) {
        const imgFile = extractClipboardImage(e.clipboardData)
        if (imgFile) {
          e.preventDefault()
          e.stopImmediatePropagation()
          state.imageNoteUntil = Date.now() + 1200
          globalThis.Waterbrr.imagepack.optimizeImageFile(imgFile).then((res) => {
            if (res.changed && res.savedTokens > 0) {
              state.savedTotal += res.savedTokens
              state.lastActionNote = '-' + res.savedTokens + ' img tok'
              globalThis.wbSafeStorageLocal.set({ savedTokens: state.savedTotal })
            } else {
              state.lastActionNote = 'img optimal (0 margin)'
            }
            attachFileToHost(res.file, targetEl)
            refreshStats()
          })
          return
        }

        if (
          targetEl &&
          typeof e.clipboardData.getData === 'function' &&
          globalThis.Waterbrr.xylem &&
          typeof globalThis.Waterbrr.xylem.extractSemanticText === 'function'
        ) {
          const htmlClip = e.clipboardData.getData('text/html') || ''
          const plainClip = e.clipboardData.getData('text/plain') || ''
          if (shouldInterceptHtmlClipboard(htmlClip, plainClip)) {
            const ptTrim = plainClip.trim()
            const plainIsRawHtml = /^data:text\/html/i.test(ptTrim) || /<(?:nav|article|footer|table|div\s+style=)/i.test(ptTrim)
            const effectiveHtml = plainIsRawHtml ? ptTrim.replace(/^data:text\/html[^,]*,/i, '') : htmlClip
            const cleanedDom = globalThis.Waterbrr.xylem.extractSemanticText(effectiveHtml, plainIsRawHtml ? '' : plainClip)
            const tokApi = globalThis.Waterbrr.tokenizer
            const baseTok = ptTrim ? tokApi.estimateTokens(plainClip) : tokApi.estimateTokens(effectiveHtml)
            const cleanTok = tokApi.estimateTokens(cleanedDom)
            const hasThreat = HIDDEN_CSS_THREAT_RE.test(effectiveHtml) && cleanedDom.trim() !== ptTrim
            const netDomSaved = Math.max(0, baseTok - cleanTok)
            if (cleanedDom && cleanedDom.trim() && (netDomSaved >= 6 || hasThreat)) {
              e.preventDefault()
              e.stopImmediatePropagation()
              const adapters = globalThis.Waterbrr.adapters
              const prev = adapters.readComposerText(targetEl)
              const merged = prev && prev.trim() ? prev.trimEnd() + '\n\n' + cleanedDom : cleanedDom
              const rawFallback = prev && prev.trim() ? prev.trimEnd() + '\n\n' + (plainClip || cleanedDom) : (plainClip || htmlClip)
              const credited = Math.max(hasThreat ? 1 : 0, netDomSaved)
              state.isInternalWrite = true
              state.imageNoteUntil = Date.now() + 1200
              Promise.resolve(adapters.writeComposerText(targetEl, merged))
                .then(() => {
                  state.undoRaw = rawFallback
                  state.undoSaved = credited
                  state.undoReturnHref = null
                  state.lastOptimizedSnapshot = ''
                  state.savedTotal += credited
                  state.lastActionNote = hasThreat && netDomSaved < 6 ? 'shielded -' + credited + ' dom' : '-' + credited + ' dom cleaned'
                  globalThis.wbSafeStorageLocal.set({ savedTokens: state.savedTotal })
                  refreshStats()
                })
                .catch(() => {})
                .finally(() => {
                  setTimeout(() => { state.isInternalWrite = false }, 80)
                })
              return
            }
          }
        }
      }

      state.lastOptimizedSnapshot = ''
      state.undoRaw = null
      state.undoSaved = 0
      state.lastActionNote = ''
      setTimeout(refreshStats, 25)
      setTimeout(refreshStats, 120)
    },
    true
  )

  document.addEventListener(
    'change',
    (e) => {
      if (!state.enabled || state.isInternalUpload) return
      const inp = e.target
      if (!(inp instanceof HTMLInputElement) || inp.type !== 'file' || !inp.files || inp.files.length !== 1) return
      const f = inp.files.at(0)
      if (!f.type.startsWith('image/')) return
      state.imageNoteUntil = Date.now() + 1200
      globalThis.Waterbrr.imagepack.optimizeImageFile(f).then((res) => {
        if (!res.changed || res.savedTokens <= 0) {
          state.lastActionNote = 'img optimal (0 margin)'
          refreshStats()
          return
        }
        const dt = new DataTransfer()
        dt.items.add(res.file)
        state.isInternalUpload = true
        inp.files = dt.files
        state.savedTotal += res.savedTokens
        state.lastActionNote = '-' + res.savedTokens + ' img tok'
        globalThis.wbSafeStorageLocal.set({ savedTokens: state.savedTotal })
        inp.dispatchEvent(new Event('change', { bubbles: true }))
        setTimeout(() => {
          state.isInternalUpload = false
          refreshStats()
        }, 350)
      })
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
      const trimmable = computeCombinedTrimmable(raw)
      if (trimmable <= 0) {
        globalThis.Waterbrr.differ.recordSentPrompt(state.pendingSentRaw || raw)
        state.pendingSentRaw = null
        state.lastOptimizedSnapshot = ''
        state.undoRaw = null
        state.undoSaved = 0
        syncUndoChip()
        return
      }
      e.preventDefault()
      e.stopImmediatePropagation()
      optimizeComposerNow(true).then(() => {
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
      if (computeCombinedTrimmable(raw) <= 0) {
        globalThis.Waterbrr.differ.recordSentPrompt(state.pendingSentRaw || raw)
        state.pendingSentRaw = null
        state.lastOptimizedSnapshot = ''
        state.undoRaw = null
        state.undoSaved = 0
        syncUndoChip()
        return
      }
      e.preventDefault()
      e.stopImmediatePropagation()
      optimizeComposerNow(true).then(() => {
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

function styleSubButton(btn, bg, border, fg) {
  Object.assign(btn.style, {
    display: 'none',
    alignItems: 'center',
    padding: '5px 10px',
    borderRadius: '999px',
    backgroundColor: bg,
    color: fg,
    border: '1px solid ' + border,
    fontFamily: 'system-ui, -apple-system, sans-serif',
    fontSize: '12px',
    fontWeight: '600',
    letterSpacing: '0.2px',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.28)',
    cursor: 'pointer',
    userSelect: 'none',
    whiteSpace: 'nowrap'
  })
}

function mountPill() {
  if (document.getElementById('waterbrr-host')) return
  const host = document.createElement('div')
  host.id = 'waterbrr-host'
  const shadow = host.attachShadow({ mode: 'closed' })

  const bar = document.createElement('div')
  Object.assign(bar.style, {
    position: 'fixed',
    right: '16px',
    bottom: '16px',
    zIndex: '2147483647',
    display: 'flex',
    alignItems: 'center',
    gap: '6px'
  })

  const compactBtn = document.createElement('button')
  compactBtn.type = 'button'
  compactBtn.textContent = 'Compact'
  styleSubButton(compactBtn, '#1e1b4b', '#818cf8', '#e0e7ff')
  compactBtn.addEventListener('mousedown', (e) => e.preventDefault())
  compactBtn.addEventListener('click', (e) => {
    e.preventDefault()
    e.stopPropagation()
    handleCompactThreadClick()
  })

  const undoBtn = document.createElement('button')
  undoBtn.type = 'button'
  undoBtn.textContent = 'Undo'
  undoBtn.title = 'Restore exact prompt before waterbrr trim'
  styleSubButton(undoBtn, '#0f2922', '#2dd4bf', '#5eead4')
  undoBtn.addEventListener('mousedown', (e) => e.preventDefault())
  undoBtn.addEventListener('click', (e) => {
    e.preventDefault()
    e.stopPropagation()
    handleUndoClick()
  })

  const pill = document.createElement('button')
  pill.type = 'button'
  pill.title = 'waterbrr v0.8.5 \u00B7 Click to preview trim \u00B7 Shift+Click to toggle on/off'
  Object.assign(pill.style, {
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
    userSelect: 'none',
    whiteSpace: 'nowrap'
  })

  pill.addEventListener('mousedown', (e) => {
    e.preventDefault()
  })

  pill.addEventListener('click', async (e) => {
    e.preventDefault()
    e.stopPropagation()

    if (e.shiftKey) {
      state.enabled = !state.enabled
      globalThis.wbSafeStorageLocal.set({ enabled: state.enabled })
      refreshStats()
      return
    }

    if (!state.enabled) {
      state.enabled = true
      globalThis.wbSafeStorageLocal.set({ enabled: true })
      refreshStats()
      return
    }

    if (state.lastOptimizedSnapshot) {
      state.lastActionNote = 'already trimmed'
      renderPill(state.lastOptimizedSnapshot, 0)
      return
    }

    const adapters = globalThis.Waterbrr.adapters
    const el = adapters.findComposer()
    const raw = adapters.readComposerText(el).trimEnd()
    const trimmable = computeCombinedTrimmable(raw)

    if (trimmable > 0) {
      await optimizeComposerNow(false)
    } else {
      state.lastActionNote = 'optimal'
      renderPill(raw, 0)
      setTimeout(() => {
        if (state.lastActionNote === 'optimal') {
          state.lastActionNote = ''
          refreshStats()
        }
      }, 1200)
    }
  })
  state.pill = pill
  state.undoBtn = undoBtn
  state.compactBtn = compactBtn

  bar.appendChild(compactBtn)
  bar.appendChild(undoBtn)
  bar.appendChild(pill)
  shadow.appendChild(bar)
  document.body.appendChild(host)

  globalThis.Waterbrr.vault.hydrateFromVault().then(() => {
    const composer = globalThis.Waterbrr.adapters.findComposer()
    globalThis.Waterbrr.splicer.restoreDomSubtree(document.body, composer, { maskSecrets: state.maskSecretsInDom })
  })

  globalThis.wbSafeStorageLocal.get(['enabled', 'savedTokens', 'compressionMode', 'maskSecretsInDom'], (res) => {
    if (typeof res.enabled === 'boolean') state.enabled = res.enabled
    if (typeof res.savedTokens === 'number') state.savedTotal = res.savedTokens
    if (typeof res.compressionMode === 'string') state.compressionMode = res.compressionMode
    if (typeof res.maskSecretsInDom === 'boolean') state.maskSecretsInDom = res.maskSecretsInDom
    refreshStats()
    syncChrysalisChip()
    setTimeout(tryInjectPendingChrysalis, 350)
  })

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes) => {
      if (changes.enabled) state.enabled = Boolean(changes.enabled.newValue)
      if (changes.compressionMode && typeof changes.compressionMode.newValue === 'string') {
        state.compressionMode = changes.compressionMode.newValue
      }
      if (changes.maskSecretsInDom && typeof changes.maskSecretsInDom.newValue === 'boolean') {
        state.maskSecretsInDom = changes.maskSecretsInDom.newValue
      }
      refreshStats()
    })
  }

  installInterceptors()

  let restoreScheduled = false
  let chrysalisTimer = null
  const observer = new MutationObserver(() => {
    syncRouteSessionPromotion()
    if (!restoreScheduled && state.enabled && !state.isInternalWrite) {
      restoreScheduled = true
      requestAnimationFrame(() => {
        restoreScheduled = false
        const composer = globalThis.Waterbrr.adapters.findComposer()
        globalThis.Waterbrr.splicer.restoreDomSubtree(document.body, composer, { maskSecrets: state.maskSecretsInDom })
      })
    }
    if (!chrysalisTimer) {
      chrysalisTimer = setTimeout(() => {
        chrysalisTimer = null
        syncChrysalisChip()
      }, 600)
    }
  })

  observer.observe(document.body, { childList: true, subtree: true, characterData: true })
  setInterval(syncChrysalisChip, 2000)
}

if (document.body) {
  mountPill()
} else {
  window.addEventListener('DOMContentLoaded', mountPill, { once: true })
}