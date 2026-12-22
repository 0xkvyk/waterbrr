void function initWaterbrrCleanHud(root) {
  if (!root || typeof document === 'undefined') return
  if (document.getElementById('waterbrr-host')) return

  const DOT = ' \u00B7 '
  const ARROW = ' \u2192 '
  const BULLET = '\u25CF '
  const CHECK = '\u2713 '
  const FENCE_SIG = String.fromCharCode(96, 96, 96)
  const WEB_HTML_RE = /<(?:table|nav|footer|aside|header|article|main|th|td|h1|h2|h3|h4|h5|h6)\b|aria-hidden\s*=\s*["']?true|display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\D|$)|font-size\s*:\s*0(?:px|em|rem|%|\b)/i
  const IDE_HTML_RE = /vscode-editor-data|urn:schemas-microsoft-com:office/i

  const state = {
    enabled: true,
    compressionMode: 'balanced',
    maskSecretsInDom: true,
    savedTotal: 0,
    lastNote: '',
    undoRaw: null,
    undoSaved: 0,
    appliedSnapshot: '',
    pendingWebClean: null,
    webCleanTimer: null,
    isInternalWrite: false,
    lastSeenHref: location.href,
    bar: null,
    auxBar: null,
    pill: null,
    undoBtn: null,
    compactBtn: null,
    webBtn: null
  }

  function setPrefs(patch) {
    if (root.wbSafeStorageLocal && typeof root.wbSafeStorageLocal.set === 'function') {
      root.wbSafeStorageLocal.set(patch)
    }
  }

  function getPrefs(cb) {
    if (root.wbSafeStorageLocal && typeof root.wbSafeStorageLocal.get === 'function') {
      root.wbSafeStorageLocal.get(['enabled', 'savedTokens', 'compressionMode', 'maskSecretsInDom', 'v1StableReady'], cb)
    } else {
      cb({})
    }
  }

  function estTok(s) {
    const t = root.Waterbrr && root.Waterbrr.tokenizer
    return t && typeof t.estimateTokens === 'function' ? t.estimateTokens(s || '') : Math.ceil(String(s || '').length / 4)
  }

  function fmtNum(n) {
    return Number(n || 0).toLocaleString('en-US')
  }

  function syncRoute() {
    if (location.href !== state.lastSeenHref) {
      state.lastSeenHref = location.href
      state.appliedSnapshot = ''
      state.undoRaw = null
      state.pendingWebClean = null
      const v = root.Waterbrr && root.Waterbrr.vault
      if (v && typeof v.promotePendingScope === 'function') {
        v.promotePendingScope()
      }
    }
  }

  const CONTRACT_HEADER = '[Handles _tN/_kN/_uN/_pN/_eN: vault IDs, use bare "_u1" without <>]'
  const STRIP_CONTRACT_RE = /^\[Handles _[^\]]*\]\r?\n?/
  const ANY_HANDLE_RE = /\b_[tuapihek]\d+\b/
  const SECRET_HANDLE_TEST_RE = /\b_(?:t|e|k|h)\d+\b/

  function previewMaskMachineTokens(input) {
    const wb = root.Waterbrr || {}
    const tok = wb.tokenizer
    if (!tok || !Array.isArray(tok.STRUCTURED_SPLICE_RULES)) {
      return { text: input, map: new Map() }
    }
    const map = new Map()
    const counters = {}
    const alloc = (prefix, rawVal) => {
      for (const pair of map.entries()) {
        if (pair.at(1) === rawVal) return pair.at(0)
      }
      const nextN = (counters[prefix] || 0) + 1
      counters[prefix] = nextN
      const h = '_' + prefix + nextN
      map.set(h, rawVal)
      return h
    }

    let working = input.replace(/\n{3,}/g, '\n\n')
    for (const rule of tok.STRUCTURED_SPLICE_RULES) {
      working = working.replace(rule.regex, (match) => {
        if (match.length < 20 || tok.estimateWordTokens(match) <= 4) return match
        return alloc(rule.prefix, match)
      })
    }
    if (tok.ENTROPY_CANDIDATE_REGEX && typeof tok.isHighEntropyMachineToken === 'function') {
      working = working.replace(tok.ENTROPY_CANDIDATE_REGEX, (match) => {
        if (!tok.isHighEntropyMachineToken(match)) return match
        return alloc('e', match)
      })
    }
    return { text: working, map }
  }

  function expandPreviewMap(str, map) {
    if (!str || !map || map.size === 0) return str
    return str.replace(/\b_[tuapihek]\d+\b/g, (h) => (map.has(h) ? map.get(h) : h))
  }

  function computePlan(rawText, commitVault) {
    const raw = String(rawText || '')
    const trimmed = raw.trim()
    if (!trimmed) {
      return { changed: false, text: raw, before: 0, after: 0, saved: 0, label: 'trimmed' }
    }

    const before = estTok(raw)
    const wb = root.Waterbrr || {}

    if (state.compressionMode === 'safe') {
      const safeOut = wb.pruner && typeof wb.pruner.pruneText === 'function'
        ? wb.pruner.pruneText(raw, { mode: 'safe' })
        : { text: raw, savedTokens: 0 }
      const candidate = safeOut && typeof safeOut.text === 'string' ? safeOut.text : raw
      const afterSafe = estTok(candidate)
      const savedSafe = Math.max(0, before - afterSafe)
      return {
        changed: candidate !== raw && savedSafe > 0,
        text: candidate,
        before,
        after: afterSafe,
        saved: savedSafe,
        label: 'minified'
      }
    }

    if (wb.losslessPack && typeof wb.losslessPack.optimizeStructuredOrLogs === 'function') {
      const fast = wb.losslessPack.optimizeStructuredOrLogs(raw, { mode: state.compressionMode })
      if (fast !== null) {
        const afterFast = estTok(fast.text)
        const savedFast = Math.max(0, before - afterFast)
        return {
          changed: fast.text !== raw && savedFast > 0,
          text: fast.text,
          before,
          after: afterFast,
          saved: savedFast,
          label: fast.kind || 'table packed'
        }
      }
    }

    let working = raw
    let previewMap = null
    let label = 'trimmed'

    if (commitVault && wb.splicer && typeof wb.splicer.splicePrompt === 'function') {
      const sRes = wb.splicer.splicePrompt(working)
      if (sRes && typeof sRes.text === 'string' && sRes.text !== working) {
        working = sRes.text.replace(STRIP_CONTRACT_RE, '')
      }
    } else {
      const pm = previewMaskMachineTokens(working)
      working = pm.text
      previewMap = pm.map
    }

    if (wb.pruner && typeof wb.pruner.pruneText === 'function') {
      const pRes = wb.pruner.pruneText(working, { mode: state.compressionMode })
      if (pRes && typeof pRes.text === 'string' && pRes.text !== working) {
        working = pRes.text
        if (pRes.kind) label = pRes.kind
      }
    }

    if (wb.differ && typeof wb.differ.previewDiff === 'function') {
      const dRes = wb.differ.previewDiff(working)
      if (dRes && dRes.savedTokens > 0 && typeof dRes.text === 'string') {
        working = dRes.text
        label = 'diffed'
      }
    }

    if (ANY_HANDLE_RE.test(working)) {
      const hasSecret = SECRET_HANDLE_TEST_RE.test(working)
      const withContract = working.startsWith('[Handles _') ? working : (CONTRACT_HEADER + '\n' + working)
      const expanded = (commitVault && wb.splicer && typeof wb.splicer.restoreHandlesInString === 'function')
        ? wb.splicer.restoreHandlesInString(working)
        : expandPreviewMap(working, previewMap)
      if (hasSecret || estTok(withContract) < estTok(expanded)) {
        working = withContract
        if (label === 'trimmed') label = 'spliced'
      } else {
        working = expanded
      }
    }

    const after = Math.max(1, estTok(working))
    const saved = Math.max(0, before - after)
    const changed = working !== raw && (saved > 0 || SECRET_HANDLE_TEST_RE.test(working))
    return { changed, text: working, before, after, saved, label }
  }

  function syncAuxChips() {
    if (state.undoBtn) {
      state.undoBtn.style.display = (state.enabled && state.undoRaw !== null) ? 'inline-flex' : 'none'
    }
    if (state.webBtn) {
      if (state.enabled && state.pendingWebClean && state.pendingWebClean.saved > 0) {
        state.webBtn.textContent = 'Clean HTML -' + fmtNum(state.pendingWebClean.saved) + ' tok'
        state.webBtn.style.display = 'inline-flex'
      } else {
        state.webBtn.style.display = 'none'
      }
    }
    if (state.compactBtn) {
      const chr = root.Waterbrr && root.Waterbrr.chrysalis
      if (!state.enabled || !chr || typeof chr.inspectCurrentThread !== 'function') {
        state.compactBtn.style.display = 'none'
        return
      }
      const audit = chr.inspectCurrentThread(document, location.hostname)
      if (audit && audit.eligible) {
        state.compactBtn.textContent = 'Compact -' + audit.reductionPct + '%'
        state.compactBtn.title = 'Copy compacted ' + audit.turnCount + '-turn capsule (-' + audit.savedTokens + ' tok) for a fresh chat'
        state.compactBtn.style.display = 'inline-flex'
      } else {
        state.compactBtn.style.display = 'none'
      }
    }
  }

  function renderPill() {
    if (!state.pill || !state.bar) return
    syncRoute()

    if (!state.enabled) {
      state.bar.style.display = 'none'
      if (state.auxBar) state.auxBar.style.display = 'none'
      return
    }

    state.bar.style.display = 'flex'
    if (state.auxBar) state.auxBar.style.display = 'flex'
    syncAuxChips()

    const el = root.Waterbrr.adapters.findComposer()
    const raw = root.Waterbrr.adapters.readComposerText(el)

    if (!raw || !raw.trim()) {
      state.pill.style.backgroundColor = 'rgba(11, 15, 25, 0.84)'
      state.pill.style.borderColor = 'rgba(148, 163, 184, 0.18)'
      state.pill.style.opacity = state.lastNote ? '1' : '0.78'
      if (state.lastNote) {
        state.pill.textContent = CHECK + state.lastNote
        state.pill.style.color = '#5eead4'
      } else if (state.savedTotal > 0) {
        state.pill.textContent = 'waterbrr' + DOT + fmtNum(state.savedTotal) + ' saved'
        state.pill.style.color = '#94a3b8'
      } else {
        state.pill.textContent = 'waterbrr'
        state.pill.style.color = '#94a3b8'
      }
      return
    }

    state.pill.style.opacity = '1'
    const curTok = estTok(raw)

    if (state.appliedSnapshot && raw.trim() === state.appliedSnapshot) {
      state.pill.textContent = 'waterbrr' + DOT + CHECK + (state.lastNote || 'Trimmed') + ' (' + fmtNum(curTok) + ' tok)'
      state.pill.style.backgroundColor = 'rgba(6, 78, 59, 0.9)'
      state.pill.style.color = '#6ee7b7'
      state.pill.style.borderColor = 'rgba(52, 211, 153, 0.5)'
      return
    }

    const plan = computePlan(raw, false)
    if (plan.changed && plan.saved > 0) {
      state.pill.textContent = 'waterbrr' + DOT + 'Trim -' + fmtNum(plan.saved) + ' tok (' + fmtNum(plan.before) + ARROW + fmtNum(plan.after) + ')'
      state.pill.style.backgroundColor = 'rgba(12, 26, 46, 0.94)'
      state.pill.style.color = '#7dd3fc'
      state.pill.style.borderColor = 'rgba(56, 189, 248, 0.6)'
    } else if (state.lastNote) {
      state.pill.textContent = 'waterbrr' + DOT + fmtNum(curTok) + ' tok' + DOT + state.lastNote
      state.pill.style.backgroundColor = 'rgba(11, 15, 25, 0.9)'
      state.pill.style.color = '#cbd5e1'
      state.pill.style.borderColor = 'rgba(148, 163, 184, 0.24)'
    } else {
      state.pill.textContent = 'waterbrr' + DOT + fmtNum(curTok) + ' tok'
      state.pill.style.backgroundColor = 'rgba(11, 15, 25, 0.84)'
      state.pill.style.color = '#94a3b8'
      state.pill.style.borderColor = 'rgba(148, 163, 184, 0.18)'
    }
  }

  async function commitVerifiedWrite(rawBefore, nextText, savedTok, label) {
    const adapters = root.Waterbrr.adapters
    const el = adapters.findComposer()
    if (!el) return false

    state.isInternalWrite = true
    try {
      const ok = await adapters.writeComposerText(el, nextText)
      const afterRead = adapters.readComposerText(el)
      const sqA = afterRead.replace(/\s+/g, '')
      const sqB = nextText.replace(/\s+/g, '')
      const targetLines = nextText.split('\n').filter((x) => x.trim()).length
      const actualLines = afterRead.split('\n').filter((x) => x.trim()).length

      if (!ok || sqA !== sqB || (targetLines >= 3 && actualLines === 1)) {
        await adapters.writeComposerText(el, rawBefore)
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(nextText).catch(() => {})
        }
        state.lastNote = 'Copied (-' + fmtNum(savedTok) + ' tok)'
        renderPill()
        return false
      }

      state.undoRaw = rawBefore
      state.undoSaved = savedTok
      state.pendingWebClean = null
      state.appliedSnapshot = afterRead.trim()
      state.savedTotal += savedTok
      state.lastNote = 'Saved ' + fmtNum(savedTok) + ' tok'
      setPrefs({ savedTokens: state.savedTotal })
      renderPill()
      return true
    } finally {
      setTimeout(() => {
        state.isInternalWrite = false
      }, 80)
    }
  }

  async function trimNow() {
    if (!state.enabled || state.isInternalWrite) return
    const adapters = root.Waterbrr.adapters
    const el = adapters.findComposer()
    if (!el) return

    const raw = adapters.readComposerText(el).trimEnd()
    if (!raw) {
      state.lastNote = 'Ready'
      renderPill()
      setTimeout(() => {
        if (state.lastNote === 'Ready') {
          state.lastNote = ''
          renderPill()
        }
      }, 1000)
      return
    }
    if (state.appliedSnapshot && raw.trim() === state.appliedSnapshot) {
      return
    }

    const plan = computePlan(raw, true)
    if (!plan.changed || plan.saved <= 0) {
      const isFormatProtected = /\b(?:prettify|pretty-print|format\s+json|validate\s+json|keep\s+valid\s+json|translate|proofread|rewrite|verbatim)\b/i.test(raw)
      state.lastNote = isFormatProtected
        ? 'Protected (format/verbatim task)'
        : (state.compressionMode === 'safe' ? 'JSON only in Safe tier' : 'Already concise')
      renderPill()
      setTimeout(() => {
        state.lastNote = ''
        renderPill()
      }, 1300)
      return
    }

    await commitVerifiedWrite(raw, plan.text, plan.saved, plan.label)
  }

  async function applyWebCleanNow() {
    if (!state.pendingWebClean || state.isInternalWrite) return
    const item = state.pendingWebClean
    const adapters = root.Waterbrr.adapters
    const el = adapters.findComposer()
    if (!el) return
    const curRaw = adapters.readComposerText(el)
    if (!curRaw.trim()) return
    await commitVerifiedWrite(curRaw, item.cleaned, item.saved, 'html cleaned')
  }

  async function undoNow() {
    if (state.undoRaw === null || state.isInternalWrite) return
    const adapters = root.Waterbrr.adapters
    const el = adapters.findComposer()
    if (!el) return

    const orig = state.undoRaw
    const rollback = state.undoSaved || 0
    state.isInternalWrite = true
    try {
      const ok = await adapters.writeComposerText(el, orig)
      if (ok) {
        state.undoRaw = null
        state.undoSaved = 0
        state.appliedSnapshot = ''
        state.savedTotal = Math.max(0, state.savedTotal - rollback)
        state.lastNote = 'Restored original'
        setPrefs({ savedTokens: state.savedTotal })
        renderPill()
        setTimeout(() => {
          if (state.lastNote === 'Restored original') {
            state.lastNote = ''
            renderPill()
          }
        }, 1200)
      }
    } finally {
      setTimeout(() => {
        state.isInternalWrite = false
      }, 80)
    }
  }

  async function compactThreadNow() {
    const chr = root.Waterbrr && root.Waterbrr.chrysalis
    if (!chr) return
    const audit = chr.inspectCurrentThread(document, location.hostname)
    if (!audit || !audit.eligible || !audit.capsule) return
    const capsuleText = audit.capsule + '\n\nFollow-up question: '
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(capsuleText).catch(() => {})
    }
    state.lastNote = 'Capsule copied (-' + fmtNum(audit.savedTokens) + ' tok)'
    renderPill()
  }

  function styleChip(btn, bg, border, fg) {
    Object.assign(btn.style, {
      display: 'none',
      alignItems: 'center',
      height: '26px',
      padding: '0 10px',
      borderRadius: '999px',
      backgroundColor: bg,
      color: fg,
      border: '1px solid ' + border,
      backdropFilter: 'blur(10px)',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Inter, system-ui, sans-serif',
      fontSize: '11.5px',
      fontWeight: '600',
      letterSpacing: '0.01em',
      boxShadow: '0 4px 14px rgba(0, 0, 0, 0.28)',
      cursor: 'pointer',
      userSelect: 'none',
      whiteSpace: 'nowrap'
    })
  }

  function mount() {
    if (document.getElementById('waterbrr-host')) return
    const host = document.createElement('div')
    host.id = 'waterbrr-host'
    const shadow = host.attachShadow({ mode: 'closed' })

    const bar = document.createElement('div')
    Object.assign(bar.style, {
      position: 'fixed',
      right: '16px',
      bottom: '10px',
      zIndex: '2147483647',
      display: 'flex',
      alignItems: 'center',
      gap: '6px'
    })

    const compactBtn = document.createElement('button')
    compactBtn.type = 'button'
    compactBtn.textContent = 'Compact'
    styleChip(compactBtn, 'rgba(30, 27, 75, 0.92)', 'rgba(129, 140, 248, 0.55)', '#e0e7ff')
    compactBtn.addEventListener('mousedown', (e) => e.preventDefault())
    compactBtn.addEventListener('click', (e) => {
      e.preventDefault()
      e.stopPropagation()
      compactThreadNow()
    })

    const undoBtn = document.createElement('button')
    undoBtn.type = 'button'
    undoBtn.textContent = 'Undo'
    undoBtn.title = 'Restore original prompt'
    styleChip(undoBtn, 'rgba(15, 23, 42, 0.92)', 'rgba(148, 163, 184, 0.35)', '#e2e8f0')
    undoBtn.addEventListener('mousedown', (e) => e.preventDefault())
    undoBtn.addEventListener('click', (e) => {
      e.preventDefault()
      e.stopPropagation()
      undoNow()
    })

    const pill = document.createElement('button')
    pill.type = 'button'
    pill.title = 'Click to trim prompt (Change settings via waterbrr icon in browser toolbar)'
    Object.assign(pill.style, {
      display: 'inline-flex',
      alignItems: 'center',
      height: '26px',
      padding: '0 11px',
      borderRadius: '999px',
      backgroundColor: 'rgba(11, 15, 25, 0.84)',
      color: '#94a3b8',
      border: '1px solid rgba(148, 163, 184, 0.18)',
      backdropFilter: 'blur(10px)',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Inter, system-ui, sans-serif',
      fontSize: '11.5px',
      fontWeight: '600',
      letterSpacing: '0.01em',
      fontVariantNumeric: 'tabular-nums',
      boxShadow: '0 4px 16px rgba(0, 0, 0, 0.28)',
      cursor: 'pointer',
      userSelect: 'none',
      whiteSpace: 'nowrap',
      transition: 'all 0.16s ease'
    })

    pill.addEventListener('mouseenter', () => {
      pill.style.opacity = '1'
    })
    pill.addEventListener('mouseleave', () => {
      renderPill()
    })
    pill.addEventListener('mousedown', (e) => e.preventDefault())
    pill.addEventListener('click', (e) => {
      e.preventDefault()
      e.stopPropagation()
      trimNow()
    })

    const auxBar = document.createElement('div')
    Object.assign(auxBar.style, {
      position: 'fixed',
      right: '16px',
      bottom: '42px',
      zIndex: '2147483647',
      display: 'flex',
      alignItems: 'center',
      gap: '6px'
    })

    const webBtn = document.createElement('button')
    webBtn.type = 'button'
    webBtn.title = 'Strip nav/footer/hidden CSS from pasted web HTML via XylemDOM'
    styleChip(webBtn, 'rgba(12, 26, 46, 0.94)', 'rgba(56, 189, 248, 0.55)', '#7dd3fc')
    webBtn.addEventListener('mousedown', (e) => e.preventDefault())
    webBtn.addEventListener('click', (e) => {
      e.preventDefault()
      e.stopPropagation()
      applyWebCleanNow()
    })
    auxBar.appendChild(webBtn)

    state.bar = bar
    state.auxBar = auxBar
    state.compactBtn = compactBtn
    state.undoBtn = undoBtn
    state.pill = pill
    state.webBtn = webBtn

    bar.appendChild(compactBtn)
    bar.appendChild(undoBtn)
    bar.appendChild(pill)
    shadow.appendChild(bar)
    shadow.appendChild(auxBar)
    document.body.appendChild(host)

    if (root.Waterbrr.vault && typeof root.Waterbrr.vault.hydrateFromVault === 'function') {
      root.Waterbrr.vault.hydrateFromVault().then(() => {
        if (root.Waterbrr.splicer && typeof root.Waterbrr.splicer.restoreDomSubtree === 'function') {
          const comp = root.Waterbrr.adapters.findComposer()
          root.Waterbrr.splicer.restoreDomSubtree(document.body, comp, { maskSecrets: state.maskSecretsInDom })
        }
      }).catch(() => {})
    }

    getPrefs((res) => {
      if (typeof res.enabled === 'boolean') state.enabled = res.enabled
      if (typeof res.savedTokens === 'number') state.savedTotal = res.savedTokens
      if (typeof res.maskSecretsInDom === 'boolean') state.maskSecretsInDom = res.maskSecretsInDom
      if (!res.v1StableReady) {
        state.compressionMode = 'balanced'
        setPrefs({ compressionMode: 'balanced', v1StableReady: true })
      } else if (typeof res.compressionMode === 'string') {
        state.compressionMode = res.compressionMode
      }
      renderPill()
    })

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes) => {
        if (changes.enabled) state.enabled = Boolean(changes.enabled.newValue)
        if (changes.compressionMode && typeof changes.compressionMode.newValue === 'string') {
          state.compressionMode = changes.compressionMode.newValue
          state.appliedSnapshot = ''
        }
        if (changes.savedTokens && typeof changes.savedTokens.newValue === 'number') {
          state.savedTotal = changes.savedTokens.newValue
        }
        if (changes.maskSecretsInDom && typeof changes.maskSecretsInDom.newValue === 'boolean') {
          state.maskSecretsInDom = changes.maskSecretsInDom.newValue
        }
        renderPill()
      })
    }

    let timer = null
    const schedule = () => {
      clearTimeout(timer)
      timer = setTimeout(renderPill, 50)
    }

    document.addEventListener('input', (e) => {
      if (state.isInternalWrite) return
      if (e && e.target) root.Waterbrr.adapters.trackEditableTarget(e.target)
      state.undoRaw = null
      state.appliedSnapshot = ''
      state.lastNote = ''
      schedule()
    }, true)

    document.addEventListener('focusin', (e) => {
      if (e && e.target) root.Waterbrr.adapters.trackEditableTarget(e.target)
      schedule()
    }, true)

    document.addEventListener('paste', (e) => {
      if (state.isInternalWrite) return
      if (state.enabled && e && e.clipboardData && typeof e.clipboardData.getData === 'function' && root.Waterbrr.xylem) {
        const htmlClip = e.clipboardData.getData('text/html') || ''
        const plainClip = e.clipboardData.getData('text/plain') || ''
        const pt = plainClip.trim()
        if (
          htmlClip.length >= 120 &&
          !pt.startsWith(FENCE_SIG) &&
          !IDE_HTML_RE.test(htmlClip) &&
          WEB_HTML_RE.test(htmlClip)
        ) {
          const cleaned = root.Waterbrr.xylem.extractSemanticText(htmlClip, plainClip)
          const saved = Math.max(0, estTok(plainClip || htmlClip) - estTok(cleaned))
          if (cleaned && cleaned.trim() && saved >= 8) {
            state.pendingWebClean = { cleaned, saved }
            clearTimeout(state.webCleanTimer)
            state.webCleanTimer = setTimeout(() => {
              state.pendingWebClean = null
              syncAuxChips()
            }, 12000)
          }
        }
      }
      setTimeout(renderPill, 35)
      setTimeout(renderPill, 150)
    }, true)

    document.addEventListener('click', (e) => {
      if (!state.enabled || state.isInternalWrite) return
      const btn = e.target instanceof Element ? e.target.closest('button, [role="button"]') : null
      if (!btn || btn.closest('#waterbrr-host')) return
      const aria = String(btn.getAttribute('aria-label') || btn.getAttribute('data-testid') || '').toLowerCase()
      if (aria.includes('send') || aria.includes('submit')) {
        const el = root.Waterbrr.adapters.findComposer()
        if (el && root.Waterbrr.differ && typeof root.Waterbrr.differ.recordSentPrompt === 'function') {
          const sent = root.Waterbrr.adapters.readComposerText(el)
          if (sent && sent.trim()) root.Waterbrr.differ.recordSentPrompt(sent)
        }
        setTimeout(() => {
          const afterEl = root.Waterbrr.adapters.findComposer()
          const rem = root.Waterbrr.adapters.readComposerText(afterEl)
          if (!rem || !rem.trim()) {
            state.undoRaw = null
            state.pendingWebClean = null
            state.appliedSnapshot = ''
            state.lastNote = ''
          }
          renderPill()
        }, 200)
      }
    }, true)

    document.addEventListener('keydown', (e) => {
      if (!state.enabled || state.isInternalWrite) return
      if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && !e.isComposing) {
        const el = root.Waterbrr.adapters.findComposer()
        if (el && root.Waterbrr.differ && typeof root.Waterbrr.differ.recordSentPrompt === 'function') {
          const sent = root.Waterbrr.adapters.readComposerText(el)
          if (sent && sent.trim()) root.Waterbrr.differ.recordSentPrompt(sent)
        }
        state.undoRaw = null
        state.pendingWebClean = null
        state.appliedSnapshot = ''
        setTimeout(renderPill, 120)
      }
    }, true)

    let restoreScheduled = false
    let settleTimer = null
    if (typeof MutationObserver !== 'undefined') {
      const obs = new MutationObserver(() => {
        syncRoute()
        if (!restoreScheduled && state.enabled && !state.isInternalWrite && root.Waterbrr.splicer) {
          restoreScheduled = true
          requestAnimationFrame(() => {
            restoreScheduled = false
            const comp = root.Waterbrr.adapters.findComposer()
            root.Waterbrr.splicer.restoreDomSubtree(document.body, comp, {
              maskSecrets: state.maskSecretsInDom,
              streamingGuard: true
            })
          })
        }
        clearTimeout(settleTimer)
        settleTimer = setTimeout(() => {
          if (state.enabled && !state.isInternalWrite && root.Waterbrr.splicer) {
            const comp = root.Waterbrr.adapters.findComposer()
            root.Waterbrr.splicer.restoreDomSubtree(document.body, comp, {
              maskSecrets: state.maskSecretsInDom,
              streamingGuard: false
            })
          }
        }, 450)
      })
      obs.observe(document.body, { childList: true, subtree: true, characterData: true })
    }

    setInterval(() => {
      if (!document.hidden) syncAuxChips()
    }, 3500)
  }

  if (document.body) {
    mount()
  } else {
    window.addEventListener('DOMContentLoaded', mount, { once: true })
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
