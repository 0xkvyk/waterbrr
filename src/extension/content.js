/* wb-v162-master-quiz-guard-start */
void function installWaterbrrMasterQuizAndHyphenGuard(root) {
  const wb = root && root.Waterbrr
  if (!wb) return

  const HYPHEN_ENGLISH_RE = /\b(?:[A-Z][a-z]{2,}|[a-z]{3,}|[A-Z]{3,})(?:-(?:[A-Z][a-z]{2,}|[a-z]{3,}|[A-Z]{3,}))+\b/g
  const SECRET_PREF_RE = /^(?:sk|pk|rk|ak|whsec|ghp|gho|ghu|ghs|ghr|xox[baprs]?|eyJ|AKIA|ASIA)-/i
  const FORM_OR_QUIZ_HTML_RE = /(?:type\s*=\s*['"]?(?:radio|checkbox)\b|role\s*=\s*['"]?(?:radio|radiogroup|checkbox|listbox|option)\b|Graded Assignment|Coursera Honor Code|Unlimited attempts|academic integrity|Select all that apply)/i

  function isMultiQuestionOrMcqPrompt(text) {
    if (typeof text !== 'string' || text.length < 90) return false
    const qHeaders = text.match(/(?:^|\n|\s)(?:##\s*)?(?:Question\s*\d+\b|Q\d+[.:)]\s)/gi) || []
    if (qHeaders.length >= 2) return true
    const ptMarkers = text.match(/\b\d+\s+points?\b/gi) || []
    if (ptMarkers.length >= 2) return true
    if (/Select all that apply|Coursera Honor Code/i.test(text) && (text.includes('?') || text.includes(':'))) return true
    const letterOpts = text.match(/(?:^|\n)\s*[A-E][.)]\s+\S/g) || []
    if (letterOpts.length >= 3 && (text.includes('?') || text.includes(':'))) return true
    const numQuestions = text.match(/(?:^|\n)\s*\d+[.)]\s+[^\n]{10,200}[?:]\s*(?=\n|$)/g) || []
    if (numQuestions.length >= 2) return true
    return false
  }

  function optimizeQuizLossless(raw) {
    let s = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
    s = s.replace(/(?:^|\n)\s*(\d+)[.)]?\s*\n+\s*(?:##\s*)?Question\s*\1\b[^\n]*/gi, '\n\nQ$1.')
    s = s.replace(/(?:^|\n)\s*(?:##\s*)?Question\s*(\d+)\b[^\n]*/gi, '\n\nQ$1.')

    const cleaned = []
    for (const ln of s.split('\n')) {
      let t = ln.trim()
      if (!t) continue
      if (/^\d+\s+points?$/i.test(t)) continue
      if (/^(?:do you understand\?\.?|coursera honor code(?:\s+learn more)?)$/i.test(t)) continue
      if (t.startsWith('## ') && !/^##\s*Q(?:uestion)?\s*\d+/i.test(t)) {
        t = t.slice(3).trim()
      }
      cleaned.push(t)
    }

    const merged = []
    let i = 0
    while (i < cleaned.length) {
      const cur = cleaned.at(i)
      if (/^Q\d+\.$/i.test(cur) && i + 1 < cleaned.length) {
        if (merged.length > 0) merged.push('')
        merged.push(cur.toUpperCase() + ' ' + cleaned.at(i + 1))
        i += 2
        continue
      }
      if (/^(?:Q\d+[.:)]|\d+[.)]\s+\S.*?[?:])$/i.test(cur) && merged.length > 0) {
        merged.push('')
      }
      merged.push(cur)
      i += 1
    }

    const out = merged.join('\n').trim()
    return out.length > 0 && out.length < raw.length ? out : raw.trim()
  }

  function maskHyphenWords(text) {
    const bag = []
    const masked = String(text || '').replace(HYPHEN_ENGLISH_RE, (m) => {
      if (m.length < 18 || /\d/.test(m) || SECRET_PREF_RE.test(m)) return m
      const idx = bag.length
      bag.push(m)
      return 'wbhyphw' + idx + 'z'
    })
    return { masked, bag }
  }

  function unmaskHyphenWords(text, bag) {
    if (!bag || bag.length === 0 || typeof text !== 'string') return text
    return text.replace(/\bwbhyphw(\d+)z\b/g, (full, d) => {
      const idx = Number(d)
      return idx >= 0 && idx < bag.length ? bag.at(idx) : full
    })
  }

  function estTokens(s) {
    if (wb.tokenizer && typeof wb.tokenizer.estimateTokens === 'function') {
      return wb.tokenizer.estimateTokens(s)
    }
    return Math.ceil(String(s || '').length / 4)
  }

  function wrapNamespaceOnce(nsKey, flagKey, wrapperFactory) {
    const origNs = wb[nsKey]
    if (!origNs || typeof origNs !== 'object' || origNs[flagKey]) return
    const nextNs = {}
    for (const k of Object.keys(origNs)) {
      const v = origNs[k]
      nextNs[k] = typeof v === 'function' ? wrapperFactory(v, k, origNs) : v
    }
    nextNs[flagKey] = true
    try {
      wb[nsKey] = nextNs
    } catch (e) {
      for (const k of Object.keys(nextNs)) {
        try { origNs[k] = nextNs[k] } catch (err) {}
      }
    }
  }

  for (const dlpKey of ['dlp', 'enterpriseDlp']) {
    wrapNamespaceOnce(dlpKey, '__wbHyphenV162', (origFn) => function wrappedDlpMethod(firstArg, ...rest) {
      if (typeof firstArg !== 'string' || firstArg.indexOf('-') === -1) {
        return origFn.call(this, firstArg, ...rest)
      }
      const { masked, bag } = maskHyphenWords(firstArg)
      if (bag.length === 0) {
        return origFn.call(this, firstArg, ...rest)
      }
      const res = origFn.call(this, masked, ...rest)
      if (typeof res === 'string') return unmaskHyphenWords(res, bag)
      if (res && typeof res === 'object') {
        const clone = Object.assign({}, res)
        if (typeof clone.text === 'string') clone.text = unmaskHyphenWords(clone.text, bag)
        return clone
      }
      return res
    })
  }

  wrapNamespaceOnce('xylem', '__wbQuizXylemV162', (origFn) => function wrappedXylemMethod(htmlInput, ...rest) {
    if (typeof htmlInput === 'string') {
      const strippedHtml = htmlInput.replace(/<[^>]+>/g, '\n')
      if (FORM_OR_QUIZ_HTML_RE.test(htmlInput) || isMultiQuestionOrMcqPrompt(strippedHtml)) {
        const probe = origFn.call(this, htmlInput, ...rest)
        if (!probe || typeof probe === 'string') return ''
        if (typeof probe === 'object') {
          return Object.assign({}, probe, {
            text: '',
            markdown: '',
            clean: '',
            output: '',
            changed: false,
            eligible: false,
            savedTokens: 0
          })
        }
        return ''
      }
    }
    return origFn.call(this, htmlInput, ...rest)
  })

  for (const optKey of ['submodOperon', 'chromamorph', 'pruner', 'router']) {
    wrapNamespaceOnce(optKey, '__wbQuizOptV162', (origFn) => function wrappedQuizSafeOptimizer(firstArg, ...rest) {
      if (typeof firstArg === 'string' && isMultiQuestionOrMcqPrompt(firstArg)) {
        const probe = origFn.call(this, firstArg, ...rest)
        const safeQuiz = optimizeQuizLossless(firstArg)
        const inTok = estTokens(firstArg)
        const outTok = estTokens(safeQuiz)
        const saved = Math.max(0, inTok - outTok)
        const didChange = safeQuiz !== firstArg && saved > 0
        const finalOut = didChange ? safeQuiz : firstArg

        if (typeof probe === 'string') {
          return probe.length > 25 ? finalOut : probe
        }
        if (probe && typeof probe === 'object' && !Array.isArray(probe)) {
          if ('text' in probe || 'output' in probe || 'compressed' in probe) {
            const nextObj = Object.assign({}, probe, {
              changed: didChange,
              engine: 'QuizGuardLossless',
              inTokens: inTok,
              outTokens: didChange ? outTok : inTok,
              originalTokens: inTok,
              compressedTokens: didChange ? outTok : inTok,
              inputTokens: inTok,
              outputTokens: didChange ? outTok : inTok,
              savedTokens: didChange ? saved : 0
            })
            if ('text' in probe) nextObj.text = finalOut
            if ('output' in probe) nextObj.output = finalOut
            if ('compressed' in probe) nextObj.compressed = finalOut
            return nextObj
          }
          return probe
        }
        return probe
      }
      return origFn.call(this, firstArg, ...rest)
    })
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
/* wb-v162-master-quiz-guard-end */

void function initWaterbrrEnterpriseV12Hud(root) {
  if (!root || typeof document === 'undefined') return
  if (root.__wbLiveHudMountedV125) return
  root.__wbLiveHudMountedV125 = true

  const INSTANCE_ID = String(Date.now()) + '_' + Math.random().toString(36).slice(2, 8)
  if (document.documentElement && typeof document.documentElement.setAttribute === 'function') {
    document.documentElement.setAttribute('data-wb-active-instance', INSTANCE_ID)
  }
  if (typeof CustomEvent === 'function' && typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try { window.dispatchEvent(new CustomEvent('wb-supersede-instance', { detail: INSTANCE_ID })) } catch (e) {}
  }
  if (typeof document.querySelectorAll === 'function') {
    for (const oldEl of Array.from(document.querySelectorAll('#waterbrr-host'))) {
      if (oldEl && typeof oldEl.remove === 'function') oldEl.remove()
    }
  } else {
    const staleHost = document.getElementById('waterbrr-host')
    if (staleHost && typeof staleHost.remove === 'function') staleHost.remove()
  }

  const DOT = ' \u00B7 '
  const ARROW = ' \u2192 '
  const CHECK = '\u2713 '
  const SHIELD = '\u26E8 '
  const FENCE_SIG = String.fromCharCode(96, 96, 96)
  const CONTRACT_HEADER = '[Handles _u1/_k1/_t1/_e1: keep exact]'
  const STRIP_CONTRACT_RE = /^\[Handles _[^\]]*\]\r?\n?/
  const ANY_HANDLE_RE = /\b_[tuapihek]\d+\b/
  const SECRET_HANDLE_TEST_RE = /\b_(?:t|e|k|h)\d+\b/
  const WEB_HTML_RE = /<(?:table|nav|footer|aside|header|article|main|th|td|h1|h2|h3|h4|h5|h6)\b|aria-hidden\s*=\s*["']?true|display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\D|$)|font-size\s*:\s*0(?:px|em|rem|%|\b)/i
  const IDE_HTML_RE = /vscode-editor-data|urn:schemas-microsoft-com:office/i

  const approvedFiles = new WeakSet()

  const state = {
    destroyed: false,
    pollTimerId: null,
    domObs: null,
    armObs: null,
    enabled: true,
    compressionMode: 'balanced',
    maskSecretsInDom: true,
    dlpAutoBlock: true,
    piiAutoShield: true,
    fileDlpEnabled: true,
    reviewScreenshots: true,
    savedTotal: 0,
    lastNote: '',
    undoRaw: null,
    undoSaved: 0,
    appliedSnapshot: '',
    bypassDlpSnapshot: '',
    dlpBlockingUntil: 0,
    pendingWebClean: null,
    pendingFileHold: null,
    pendingCapsuleHandoff: null,
    threadAuditSig: '',
    threadAuditCache: null,
    studioImg: null,
    studioBoxes: [],
    dragStart: null,
    webCleanTimer: null,
    isArmedForWire: false,
    isInternalWrite: false,
    isDispatchingApproved: false,
    lastSeenHref: location.href,
    hostEl: null,
    bar: null,
    auxBar: null,
    fileModal: null,
    fileModalTitle: null,
    fileModalSub: null,
    studioWrap: null,
    studioCanvas: null,
    studioAutoPassLabel: null,
    studioAutoPassCheck: null,
    fileSanitizeBtn: null,
    fileInjectTextBtn: null,
    fileAllowRawBtn: null,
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
      root.wbSafeStorageLocal.get( ['enabled', 'savedTokens', 'compressionMode', 'maskSecretsInDom', 'dlpAutoBlock', 'piiAutoShield', 'fileDlpEnabled', 'reviewScreenshots', 'v1StableReady', 'wbPendingCapsule'],
        cb
      )
    } else {
      cb({})
    }
  }

  function getOrgPolicy() {
    const ent = root.Waterbrr && root.Waterbrr.enterpriseDlp
    return ent && typeof ent.getPolicyState === 'function' ? ent.getPolicyState() : {}
  }

  function logAudit(surface, item, summary, action) {
    const ent = root.Waterbrr && root.Waterbrr.enterpriseDlp
    if (ent && typeof ent.recordAuditEvent === 'function') {
      ent.recordAuditEvent({ surface, item, summary, action })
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
      state.bypassDlpSnapshot = ''
      state.undoRaw = null
      state.pendingWebClean = null
      if (state.fileModal) state.fileModal.style.display = 'none'
      if (root.Waterbrr && root.Waterbrr.adapters && typeof root.Waterbrr.adapters.resetComposerCache === 'function') {
        root.Waterbrr.adapters.resetComposerCache()
      }
      state.threadAuditSig = ''
      state.threadAuditCache = null
      const v = root.Waterbrr && root.Waterbrr.vault
      if (v && typeof v.promotePendingScope === 'function') {
        v.promotePendingScope()
      }
      if (state.pendingCapsuleHandoff) {
        setTimeout(tryConsumePendingCapsule, 35)
      }
    }
  }

  function previewMaskMachineTokens(input) {
    const wb = root.Waterbrr || {}
    const tok = wb.tokenizer
    if (!tok || !Array.isArray(tok.STRUCTURED_SPLICE_RULES)) {
      return { text: input, map: new Map() }
    }
    const v = wb.vault
    const map = new Map()
    const counters = {}
    const alloc = (prefix, rawVal) => {
      if (v && typeof v.findExistingHandle === 'function') {
        const already = v.findExistingHandle(rawVal)
        if (already) return already
      }
      for (const pair of map.entries()) {
        if (pair.at(1) === rawVal) return pair.at(0)
      }
      if (typeof counters[prefix] !== 'number') {
        counters[prefix] = (v && typeof v.nextIndex === 'function') ? (v.nextIndex(prefix) - 1) : 0
      }
      counters[prefix] += 1
      let h = '_' + prefix + counters[prefix]
      while (input.includes(h)) {
        counters[prefix] += 1
        h = '_' + prefix + counters[prefix]
      }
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

  function scanPromptSensitiveItems(raw, commitVault) {
    const wb = root.Waterbrr || {}
    const dlp = wb.dlp
    const ent = wb.enterpriseDlp
    let working = raw
    let secCnt = 0
    let piiCnt = 0
    let summary = ''

    if (dlp && typeof dlp.vaultSecrets === 'function') {
      const sOut = dlp.vaultSecrets(working, commitVault)
      working = sOut.text
      secCnt = sOut.secretCount || 0
    }
    if (state.piiAutoShield && ent && typeof ent.scanAndProtectPii === 'function') {
      const pOut = ent.scanAndProtectPii(working, { commit: commitVault, redactLabels: false })
      working = pOut.text
      piiCnt = pOut.totalCount || 0
      const parts = []
      if (secCnt > 0) parts.push(secCnt + (secCnt === 1 ? ' secret' : ' secrets'))
      for (const k of Object.keys(pOut.categories)) {
        parts.push(pOut.categories[k] + ' ' + k)
      }
      summary = parts.join(', ')
    } else if (secCnt > 0) {
      summary = secCnt + (secCnt === 1 ? ' secret' : ' secrets')
    }

    return {
      text: working,
      secretCount: secCnt,
      piiCount: piiCnt,
      totalSensitive: secCnt + piiCnt,
      summary
    }
  }

  function computePlan(rawText, commitVault) {
    const raw = String(rawText || '')
    const trimmed = raw.trim()
    if (!trimmed) {
      return { changed: false, hasSecret: false, secretCount: 0, piiCount: 0, summary: '', text: raw, before: 0, after: 0, saved: 0, label: 'trimmed' }
    }

    const before = estTok(raw)
    const wb = root.Waterbrr || {}
    const sens = scanPromptSensitiveItems(raw, commitVault)
    const totalSens = sens.totalSensitive
    const baseInput = totalSens > 0 ? sens.text : raw

    if (state.compressionMode === 'safe') {
      const safeOut = wb.pruner && typeof wb.pruner.pruneText === 'function'
        ? wb.pruner.pruneText(baseInput, { mode: 'safe' })
        : { text: baseInput, savedTokens: 0 }
      let candidate = safeOut && typeof safeOut.text === 'string' ? safeOut.text : baseInput
      if (totalSens > 0 && !candidate.startsWith('[Handles _')) {
        candidate = CONTRACT_HEADER + '\n' + candidate
      }
      const afterSafe = estTok(candidate)
      const savedSafe = Math.max(0, before - afterSafe)
      return {
        changed: candidate !== raw && (totalSens > 0 || savedSafe > 0),
        hasSecret: totalSens > 0,
        secretCount: totalSens,
        piiCount: sens.piiCount,
        summary: sens.summary,
        text: candidate,
        before,
        after: afterSafe,
        saved: savedSafe,
        label: totalSens > 0 ? 'vaulted' : 'minified'
      }
    }

    if (wb.losslessPack && typeof wb.losslessPack.optimizeStructuredOrLogs === 'function') {
      const fast = wb.losslessPack.optimizeStructuredOrLogs(baseInput, { mode: state.compressionMode })
      if (fast !== null) {
        let fastText = fast.text
        if (totalSens > 0 && !fastText.startsWith('[Handles _')) {
          fastText = CONTRACT_HEADER + '\n' + fastText
        }
        const afterFast = estTok(fastText)
        const savedFast = Math.max(0, before - afterFast)
        return {
          changed: fastText !== raw && (totalSens > 0 || savedFast > 0),
          hasSecret: totalSens > 0,
          secretCount: totalSens,
          piiCount: sens.piiCount,
          summary: sens.summary,
          text: fastText,
          before,
          after: afterFast,
          saved: savedFast,
          label: totalSens > 0 ? 'vaulted' : (fast.kind || 'table packed')
        }
      }
    }

    let working = baseInput
    let previewMap = null
    let label = totalSens > 0 ? 'vaulted' : 'trimmed'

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
        if (pRes.kind && totalSens === 0) label = pRes.kind
      }
    }

    if (wb.differ && typeof wb.differ.previewDiff === 'function') {
      const dRes = wb.differ.previewDiff(working, { mode: state.compressionMode })
      if (dRes && dRes.savedTokens > 0 && typeof dRes.text === 'string') {
        working = dRes.text
        if (totalSens === 0) label = 'diffed'
      }
    }

    const hasAnySecretHandle = totalSens > 0 || SECRET_HANDLE_TEST_RE.test(working)
    if (ANY_HANDLE_RE.test(working)) {
      const withContract = working.startsWith('[Handles _') ? working : (CONTRACT_HEADER + '\n' + working)
      if (hasAnySecretHandle) {
        working = withContract
        if (label === 'trimmed') label = 'vaulted'
      } else {
        const expanded = (commitVault && wb.splicer && typeof wb.splicer.restoreHandlesInString === 'function')
          ? wb.splicer.restoreHandlesInString(working)
          : expandPreviewMap(working, previewMap)
        if (estTok(withContract) < estTok(expanded)) {
          working = withContract
          if (label === 'trimmed') label = 'spliced'
        } else {
          working = expanded
        }
      }
    }

    const after = Math.max(1, estTok(working))
    const saved = Math.max(0, before - after)
    const changed = working !== raw && (hasAnySecretHandle || saved > 0)
    return {
      changed,
      hasSecret: hasAnySecretHandle,
      secretCount: hasAnySecretHandle ? Math.max(1, totalSens) : 0,
      piiCount: sens.piiCount,
      summary: sens.summary || '1 secret',
      text: working,
      before,
      after,
      saved,
      label
    }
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
      let domSig = location.pathname + '|' + state.compressionMode
      if (typeof document.querySelectorAll === 'function') {
        const turnEls = document.querySelectorAll('[data-message-author-role], [data-testid="user-message"], [data-testid="assistant-message"], .font-claude-message, user-query, model-response, message-content')
        const tLen = turnEls ? turnEls.length : 0
        const lastNode = tLen > 0 ? (turnEls.item ? turnEls.item(tLen - 1) : turnEls[tLen - 1]) : null
        const lastLen = lastNode && lastNode.textContent ? lastNode.textContent.length : 0
        domSig += '|' + tLen + ':' + lastLen
      }
      if (state.threadAuditSig !== domSig || !state.threadAuditCache) {
        state.threadAuditSig = domSig
        state.threadAuditCache = chr.inspectCurrentThread(document, location.hostname, { mode: state.compressionMode })
      }
      const audit = state.threadAuditCache
      if (audit && audit.eligible) {
        state.compactBtn.textContent = 'Compact -' + audit.reductionPct + '%'
        state.compactBtn.title = '1-click: open fresh chat with compacted ' + audit.turnCount + '-turn capsule (-' + audit.savedTokens + ' tok) | Shift+click: copy only'
        state.compactBtn.style.display = 'inline-flex'
      } else {
        state.compactBtn.style.display = 'none'
      }
    }
  }

  function isExtensionAliveAndCurrent() {
    if (state.destroyed) return false
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime && !chrome.runtime.id) {
        teardownInstance()
        return false
      }
    } catch (e) {
      teardownInstance()
      return false
    }
    const de = document.documentElement
    if (de && typeof de.getAttribute === 'function') {
      const curOwner = de.getAttribute('data-wb-active-instance')
      if (curOwner && curOwner !== INSTANCE_ID) {
        teardownInstance()
        return false
      }
    }
    return true
  }

  function teardownInstance() {
    if (state.destroyed) return
    state.destroyed = true
    state.isArmedForWire = false
    if (state.pollTimerId !== null) {
      clearInterval(state.pollTimerId)
      state.pollTimerId = null
    }
    clearTimeout(state.webCleanTimer)
    if (state.domObs) {
      try { state.domObs.disconnect() } catch (e) {}
      state.domObs = null
    }
    if (state.armObs) {
      try { state.armObs.disconnect() } catch (e) {}
      state.armObs = null
    }
    if (root.__wbEarlyHooks && typeof root.__wbEarlyHooks === 'object') {
      for (const hk of Object.keys(root.__wbEarlyHooks)) {
        root.__wbEarlyHooks[hk] = null
      }
    }
    if (state.hostEl && typeof state.hostEl.remove === 'function') {
      try { state.hostEl.remove() } catch (e) {}
    }
    state.hostEl = null
  }

  function ensureHostAttached() {
    if (!isExtensionAliveAndCurrent() || !state.hostEl) return
    if (!state.hostEl.isConnected) {
      const parentTarget = document.body || document.documentElement
      if (parentTarget && typeof parentTarget.appendChild === 'function') {
        parentTarget.appendChild(state.hostEl)
      }
    }
  }

  function renderPill() {
    if (!isExtensionAliveAndCurrent() || !state.pill || !state.bar) return
    ensureHostAttached()
    syncRoute()

    if (!state.enabled) {
      state.bar.style.display = 'flex'
      if (state.undoBtn) state.undoBtn.style.display = 'none'
      if (state.compactBtn) state.compactBtn.style.display = 'none'
      if (state.auxBar) state.auxBar.style.display = 'none'
      if (state.fileModal) state.fileModal.style.display = 'none'
      syncArmedAttribute(false)
      state.pill.textContent = 'waterbrr' + DOT + 'paused (click to enable)'
      state.pill.style.backgroundColor = 'rgba(15, 23, 42, 0.78)'
      state.pill.style.color = '#94a3b8'
      state.pill.style.borderColor = 'rgba(148, 163, 184, 0.22)'
      state.pill.style.opacity = '0.72'
      return
    }

    state.bar.style.display = 'flex'
    if (state.auxBar) state.auxBar.style.display = 'flex'
    syncAuxChips()

    const el = root.Waterbrr.adapters.findComposer()
    const raw = root.Waterbrr.adapters.readComposerText(el)

    if (!raw || !raw.trim()) {
      syncArmedAttribute(false)
      state.pill.style.backgroundColor = 'rgba(11, 15, 25, 0.84)'
      state.pill.style.borderColor = 'rgba(148, 163, 184, 0.18)'
      state.pill.style.opacity = state.lastNote ? '1' : '0.78'
      if (state.lastNote) {
        state.pill.textContent = 'waterbrr' + DOT + CHECK + state.lastNote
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
      syncArmedAttribute(false)
      state.pill.textContent = 'waterbrr' + DOT + CHECK + (state.lastNote || 'Protected') + ' (' + fmtNum(curTok) + ' tok)'
      state.pill.style.backgroundColor = 'rgba(6, 78, 59, 0.92)'
      state.pill.style.color = '#6ee7b7'
      state.pill.style.borderColor = 'rgba(52, 211, 153, 0.55)'
      return
    }

    const plan = computePlan(raw, false)
    if (plan.hasSecret && plan.changed) {
      const isBypassed = !getOrgPolicy().disallowBypass && state.bypassDlpSnapshot === raw.trim()
      syncArmedAttribute(!isBypassed)
      const labelCount = plan.piiCount > 0
        ? (plan.secretCount + ' PII/secret' + (plan.secretCount === 1 ? '' : 's'))
        : (plan.secretCount === 1 ? '1 secret' : (plan.secretCount + ' secrets'))
      const trimSuffix = plan.saved > 0 ? (' + Trim -' + fmtNum(plan.saved) + ' tok') : ''
      state.pill.textContent = 'waterbrr' + DOT + SHIELD + 'Shield ' + labelCount + trimSuffix
      state.pill.style.backgroundColor = 'rgba(120, 53, 15, 0.94)'
      state.pill.style.color = '#fde68a'
      state.pill.style.borderColor = 'rgba(251, 191, 36, 0.78)'
    } else if (plan.changed && plan.saved > 0) {
      syncArmedAttribute(false)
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

  async function commitVerifiedWrite(rawBefore, nextText, savedTok, customNote) {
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
        state.lastNote = 'Copied safe text'
        renderPill()
        return false
      }

      state.undoRaw = rawBefore
      state.undoSaved = savedTok
      state.bypassDlpSnapshot = ''
      state.pendingWebClean = null
      state.appliedSnapshot = afterRead.trim()
      syncArmedAttribute(false)
      state.savedTotal += savedTok
      state.lastNote = customNote || ('Saved ' + fmtNum(savedTok) + ' tok')
      if (savedTok > 0) setPrefs({ savedTokens: state.savedTotal })
      renderPill()
      return true
    } finally {
      setTimeout(() => {
        state.isInternalWrite = false
      }, 80)
    }
  }

  async function trimNow(opts) {
    if (!isExtensionAliveAndCurrent() || !state.enabled || state.isInternalWrite) return
    const fromAuto = Boolean(opts && opts.fromAutoIntercept)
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
    if (state.appliedSnapshot && raw.trim() === state.appliedSnapshot) return

    const plan = computePlan(raw, true)
    if (!plan.changed || (!plan.hasSecret && plan.saved <= 0)) {
      const isFormatProtected = /\b(?:prettify|pretty-print|format\s+json|validate\s+json|keep\s+valid\s+json|translate|proofread|rewrite|verbatim)\b/i.test(raw)
      state.lastNote = isFormatProtected
        ? 'Protected (format/verbatim task)'
        : (state.compressionMode === 'safe' ? 'JSON/DLP only in Safe tier' : 'Already concise')
      renderPill()
      setTimeout(() => {
        state.lastNote = ''
        renderPill()
      }, 1400)
      return
    }

    let note = 'Saved ' + fmtNum(plan.saved) + ' tok'
    if (plan.hasSecret) {
      const sWord = plan.secretCount === 1 ? '1 item' : (plan.secretCount + ' items')
      logAudit('prompt', 'Chat composer', plan.summary, fromAuto ? 'auto-blocked' : 'vaulted')
      if (fromAuto) note = 'Leak blocked! Vaulted ' + sWord + ' (Send again)'
      else if (plan.saved > 0) note = 'Vaulted ' + sWord + ' (-' + fmtNum(plan.saved) + ' tok)'
      else note = 'Vaulted ' + sWord + ' locally'
    }

    await commitVerifiedWrite(raw, plan.text, plan.saved, note)
  }

  async function applyWebCleanNow() {
    if (!state.pendingWebClean || state.isInternalWrite) return
    const item = state.pendingWebClean
    const adapters = root.Waterbrr.adapters
    const el = adapters.findComposer()
    if (!el) return
    const curRaw = adapters.readComposerText(el)
    if (!curRaw.trim()) return
    await commitVerifiedWrite(curRaw, item.cleaned, item.saved, 'Saved ' + fmtNum(item.saved) + ' tok')
  }

  async function undoNow() {
    if (state.undoRaw === null || state.isInternalWrite) return
    const adapters = root.Waterbrr.adapters
    const el = adapters.findComposer()
    if (!el) return

    const pol = getOrgPolicy()
    const orig = state.undoRaw
    const rollback = state.undoSaved || 0
    state.isInternalWrite = true
    try {
      const ok = await adapters.writeComposerText(el, orig)
      if (ok) {
        state.undoRaw = null
        state.undoSaved = 0
        const origHasSens = scanPromptSensitiveItems(orig, false).totalSensitive > 0
        state.appliedSnapshot = ''
        state.bypassDlpSnapshot = (!pol.disallowBypass && origHasSens) ? orig.trim() : ''
        if (state.bypassDlpSnapshot && document.documentElement && typeof document.documentElement.setAttribute === 'function') {
          document.documentElement.setAttribute('data-wb-bypass-exp', String(Date.now() + 15000))
        }
        syncArmedAttribute(Boolean(pol.disallowBypass && origHasSens))
        state.savedTotal = Math.max(0, state.savedTotal - rollback)
        state.lastNote = origHasSens
          ? (pol.disallowBypass ? 'Restored (Org policy blocks raw send)' : 'Restored (Send unlocked once)')
          : 'Restored original prompt'
        setPrefs({ savedTokens: state.savedTotal })
        renderPill()
        setTimeout(() => {
          state.lastNote = ''
          renderPill()
        }, 1800)
      }
    } finally {
      setTimeout(() => {
        state.isInternalWrite = false
      }, 80)
    }
  }

  function isFreshChatPath(pathname) {
    const p = String(pathname || '/')
    return p === '/' || p === '/new' || p === '/app' || p === '/chat'
  }

  function findHostNewChatControl() {
    const selectors = [
      '[data-testid="create-new-chat-button"]',
      '[data-testid="new-chat-button"]',
      '[data-test-id="new-chat-button"]',
      'a[href="/new"]',
      'a[href="/app"]',
      'nav a[href="/"]',
      'button[aria-label*="New chat" i]',
      'a[aria-label*="New chat" i]'
    ]
    if (typeof document.querySelectorAll === 'function') {
      for (const sel of selectors) {
        let list = []
        try { list = Array.from(document.querySelectorAll(sel)) } catch (e) {}
        for (const cand of list) {
          if (!cand || (cand.closest && cand.closest('#waterbrr-host'))) continue
          const rect = typeof cand.getBoundingClientRect === 'function' ? cand.getBoundingClientRect() : { width: 24, height: 24 }
          if (rect.width > 0 && rect.height > 0) return cand
        }
      }
    }
    if (typeof document.querySelector === 'function') {
      const direct = document.querySelector('[data-testid="create-new-chat-button"]')
      if (direct) return direct
    }
    return null
  }

  async function tryConsumePendingCapsule() {
    const handoff = state.pendingCapsuleHandoff
    if (!handoff) return false
    if (Date.now() > handoff.exp || handoff.host !== location.hostname) {
      state.pendingCapsuleHandoff = null
      setPrefs({ wbPendingCapsule: null })
      return false
    }
    if (handoff.fromHref && location.href === handoff.fromHref && !isFreshChatPath(location.pathname)) {
      return false
    }
    const adapters = root.Waterbrr && root.Waterbrr.adapters
    if (!adapters) return false
    const el = adapters.findComposer()
    if (!el) return false
    const existing = adapters.readComposerText(el)
    if (existing && existing.trim().length > 0) {
      state.pendingCapsuleHandoff = null
      setPrefs({ wbPendingCapsule: null })
      return false
    }
    state.pendingCapsuleHandoff = null
    setPrefs({ wbPendingCapsule: null })
    syncRoute()
    state.isInternalWrite = true
    try {
      const ok = await adapters.writeComposerText(el, handoff.text)
      if (ok) {
        try { el.focus() } catch (e) {}
        try { el.scrollTop = el.scrollHeight } catch (e) {}
        try {
          if (el.parentElement) el.parentElement.scrollTop = el.parentElement.scrollHeight
        } catch (e) {}
        const afterRead = adapters.readComposerText(el)
        state.appliedSnapshot = afterRead.trim()
        state.lastNote = 'Capsule copied (-' + fmtNum(handoff.saved) + ' tok)'
        renderPill()
        return true
      }
    } finally {
      setTimeout(() => { state.isInternalWrite = false }, 80)
    }
    return false
  }

  async function compactThreadNow(clickEvt) {
    const chr = root.Waterbrr && root.Waterbrr.chrysalis
    if (!chr) return
    const audit = chr.inspectCurrentThread(document, location.hostname, { mode: state.compressionMode })
    if (!audit || !audit.eligible || !audit.capsule) return

    let safeBody = audit.capsule
    const reScan = scanPromptSensitiveItems(safeBody, true)
    if (reScan.totalSensitive > 0) {
      safeBody = reScan.text
    }
    if (ANY_HANDLE_RE.test(safeBody) && !safeBody.startsWith('[Handles _')) {
      safeBody = CONTRACT_HEADER + '\n' + safeBody
    }
    const v = root.Waterbrr && root.Waterbrr.vault
    if (v && typeof v.stageHandlesForNewChat === 'function') {
      v.stageHandlesForNewChat(safeBody)
    }

    const capsuleText = safeBody + '\n\nFollow-up question: '
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(capsuleText).catch(() => {})
    }
    state.lastNote = 'Capsule copied (-' + fmtNum(audit.savedTokens) + ' tok)'
    renderPill()

    if (clickEvt && clickEvt.shiftKey) return

    const newChatCtrl = findHostNewChatControl()
    if (!newChatCtrl) return

    const envelope = {
      text: capsuleText,
      saved: audit.savedTokens,
      host: location.hostname,
      fromHref: location.href,
      exp: Date.now() + 20000
    }
    state.pendingCapsuleHandoff = envelope
    setPrefs({ wbPendingCapsule: envelope })
    try { newChatCtrl.click() } catch (e) {}

    for (const delayMs of [35, 120, 320, 750]) {
      setTimeout(() => {
        if (state.pendingCapsuleHandoff) tryConsumePendingCapsule()
      }, delayMs)
    }
  }

  function syncArmedAttribute(isArmed) {
    const shouldArm = Boolean(isArmed && state.enabled && state.dlpAutoBlock)
    state.isArmedForWire = shouldArm
    const de = document.documentElement
    if (!de) return
    if (typeof de.setAttribute === 'function') {
      de.setAttribute('data-wb-file-dlp', (state.enabled && state.fileDlpEnabled) ? '1' : '0')
    }
    if (shouldArm) {
      if (de.getAttribute('data-wb-dlp-armed') !== '1') {
        de.setAttribute('data-wb-dlp-armed', '1')
      }
    } else if (de.hasAttribute('data-wb-dlp-armed')) {
      de.removeAttribute('data-wb-dlp-armed')
    }
  }

  function isHostSendButton(target) {
    if (!(target instanceof Element)) return false
    const btn = target.closest('button, [role="button"]')
    if (!btn || btn.closest('#waterbrr-host')) return false
    const iconTxt = String(btn.textContent || '').trim().toLowerCase()
    const hasSendIcon = Boolean(
      iconTxt === 'send' ||
      iconTxt === 'arrow_upward' ||
      btn.querySelector('mat-icon[fonticon*="send"], mat-icon[data-mat-icon-name*="send"]')
    )
    const meta = [
      btn.getAttribute('aria-label') || '',
      btn.getAttribute('data-testid') || '',
      btn.getAttribute('title') || '',
      btn.getAttribute('mattooltip') || '',
      typeof btn.className === 'string' ? btn.className : ''
    ].join(' ').toLowerCase()
    if (/\b(?:stop|cancel|voice|mic|microphone|attach|upload|plus|menu|history|new chat|auto|model)\b/.test(meta)) {
      return false
    }
    return hasSendIcon || /\bsend\b|\bsubmit\b/.test(meta) || btn.getAttribute('type') === 'submit'
  }

  function checkAndBlockRawSecretSend(e) {
    if (!isExtensionAliveAndCurrent()) return false
    if (!state.enabled || !state.dlpAutoBlock || state.isInternalWrite) return false
    if (Date.now() < state.dlpBlockingUntil) {
      e.preventDefault()
      e.stopPropagation()
      if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation()
      return true
    }
    const wb = root.Waterbrr || {}
    const el = wb.adapters.findComposer()
    if (!el) return false
    const raw = wb.adapters.readComposerText(el)
    if (!raw || !raw.trim()) return false
    const pol = getOrgPolicy()
    if (!pol.disallowBypass && state.bypassDlpSnapshot && raw.trim() === state.bypassDlpSnapshot) {
      return false
    }

    const sens = scanPromptSensitiveItems(raw, false)
    if (sens.totalSensitive <= 0) return false

    state.dlpBlockingUntil = Date.now() + 450
    e.preventDefault()
    e.stopPropagation()
    if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation()
    trimNow({ fromAutoIntercept: true })
    return true
  }

  function recordPostSendAndReset() {
    const el = root.Waterbrr.adapters.findComposer()
    if (el && root.Waterbrr.differ && typeof root.Waterbrr.differ.recordSentPrompt === 'function') {
      const sent = root.Waterbrr.adapters.readComposerText(el)
      if (sent && sent.trim()) root.Waterbrr.differ.recordSentPrompt(sent)
    }
    state.bypassDlpSnapshot = ''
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

  const approvedFingerprints = new Map()

  function getFileFingerprint(f) {
    if (!f) return ''
    return [f.name || '', f.size || 0, f.type || '', f.lastModified || 0].join('|')
  }

  function markFileApproved(f) {
    if (!f) return
    approvedFiles.add(f)
    const fp = getFileFingerprint(f)
    const expTs = Date.now() + 10000
    if (fp) {
      approvedFingerprints.set(fp, expTs)
      const de = document.documentElement
      if (de && typeof de.setAttribute === 'function') {
        de.setAttribute('data-wb-approved-fp', fp)
        de.setAttribute('data-wb-approved-exp', String(expTs))
      }
    }
  }

  function isApprovedFileObj(f) {
    if (!f) return false
    if (approvedFiles.has(f)) return true
    const fp = getFileFingerprint(f)
    const exp = fp ? approvedFingerprints.get(fp) : 0
    if (exp && Date.now() < exp) return true
    if (exp) approvedFingerprints.delete(fp)
    const de = document.documentElement
    if (fp && de && typeof de.getAttribute === 'function') {
      const domFp = de.getAttribute('data-wb-approved-fp')
      const domExp = Number(de.getAttribute('data-wb-approved-exp') || 0)
      if (domFp === fp && Date.now() < domExp) return true
    }
    return false
  }

  function clearHostDragOverlay(targetEl) {
    try {
      const leaveEvt = new DragEvent('dragleave', { bubbles: true, cancelable: true })
      if (targetEl instanceof Element) targetEl.dispatchEvent(leaveEvt)
      document.dispatchEvent(new DragEvent('dragleave', { bubbles: true, cancelable: true }))
      window.dispatchEvent(new DragEvent('dragleave', { bubbles: true, cancelable: true }))
    } catch (e) {}
  }

  function doesSingleFileMatchAccept(fileObj, acceptAttr) {
    const rawAcc = String(acceptAttr || '').trim().toLowerCase()
    if (!rawAcc || rawAcc === '*' || rawAcc === '*/*') return true
    const fName = String(fileObj && fileObj.name ? fileObj.name : '').toLowerCase()
    const fMime = String(fileObj && fileObj.type ? fileObj.type : '').toLowerCase()
    const tokens = rawAcc.split(',').map((s) => s.trim()).filter(Boolean)
    if (tokens.length === 0) return true
    for (const tok of tokens) {
      if (tok === '*' || tok === '*/*') return true
      if (tok.startsWith('.') && fName.endsWith(tok)) return true
      if (tok.endsWith('/*')) {
        const prefix = tok.slice(0, -1)
        if (fMime && fMime.startsWith(prefix)) return true
      } else if (fMime && fMime === tok) {
        return true
      }
    }
    return false
  }

  function findCompatibleFileInput(filesArr, explicitInput) {
    if (explicitInput && explicitInput.tagName === 'INPUT') {
      const acc = explicitInput.getAttribute('accept') || ''
      if (filesArr.every((f) => doesSingleFileMatchAccept(f, acc))) return explicitInput
    }
    const candidates = Array.from(document.querySelectorAll('input[type="file"]'))
    const compatible = candidates.filter((inp) => {
      if (inp.disabled || inp.closest('#waterbrr-host')) return false
      const acc = inp.getAttribute('accept') || ''
      return filesArr.every((f) => doesSingleFileMatchAccept(f, acc))
    })
    if (compatible.length === 0) return null
    const unrestricted = compatible.find((inp) => !inp.getAttribute('accept'))
    return unrestricted || compatible.at(0)
  }

  function dispatchFileListToTarget(filesArr, inputEl, dropTarget) {
    const dt = new DataTransfer()
    for (const f of filesArr) {
      markFileApproved(f)
      dt.items.add(f)
    }
    state.isDispatchingApproved = true
    const releaseGuard = () => {
      setTimeout(() => { state.isDispatchingApproved = false }, 220)
    }
    try {
      const targetInput = findCompatibleFileInput(filesArr, inputEl)
      if (targetInput) {
        targetInput.files = dt.files
        targetInput.dispatchEvent(new Event('change', { bubbles: true }))
        releaseGuard()
        return true
      }
      const allImages = filesArr.every((f) => String(f.type || '').startsWith('image/'))
      const comp = root.Waterbrr.adapters.findComposer() || document.body
      if (allImages) {
        if (typeof comp.focus === 'function') comp.focus()
        const pEvt = new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt })
        comp.dispatchEvent(pEvt)
        releaseGuard()
        return true
      }
      const onlyImageInputsMounted =
        document.querySelectorAll('input[type="file"]').length > 0 &&
        !findCompatibleFileInput(filesArr, null)
      if (onlyImageInputsMounted) {
        releaseGuard()
        return false
      }
      if (typeof comp.focus === 'function') comp.focus()
      const dropZone = (dropTarget instanceof Element && dropTarget.isConnected)
        ? dropTarget
        : ((comp instanceof Element && comp.closest('rich-textarea, form, main')) || comp)
      const dEvt = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt })
      dropZone.dispatchEvent(dEvt)
      clearHostDragOverlay(dropZone)
      releaseGuard()
      return true
    } catch (e) {
      releaseGuard()
      return false
    }
  }
  function redrawStudioCanvas(previewBox) {
    const cvs = state.studioCanvas
    const bmp = state.studioImg
    if (!cvs || !bmp) return
    const ctx = cvs.getContext('2d', { willReadFrequently: true })
    ctx.clearRect(0, 0, cvs.width, cvs.height)
    ctx.drawImage(bmp, 0, 0, cvs.width, cvs.height)
    ctx.fillStyle = '#0f172a'
    for (const b of state.studioBoxes) {
      ctx.fillRect(b.x, b.y, b.w, b.h)
    }
    if (previewBox) {
      ctx.fillStyle = 'rgba(245, 158, 11, 0.45)'
      ctx.strokeStyle = '#fbbf24'
      ctx.lineWidth = 1.5
      ctx.fillRect(previewBox.x, previewBox.y, previewBox.w, previewBox.h)
      ctx.strokeRect(previewBox.x, previewBox.y, previewBox.w, previewBox.h)
    }
  }

  async function mountCanvasStudioBlob(blob, autoBoxes) {
    if (state.studioImg) {
      try { state.studioImg.close() } catch (e) {}
      state.studioImg = null
    }
    const bmp = await createImageBitmap(blob)
    state.studioImg = bmp
    const cvs = state.studioCanvas
    cvs.width = bmp.width
    cvs.height = bmp.height
    state.studioBoxes = Array.isArray(autoBoxes) ? autoBoxes.map((b) => Object.assign({}, b)) : []
    redrawStudioCanvas(null)
  }

  async function exportBurnedStudioFile(baseName) {
    const cvs = state.studioCanvas
    redrawStudioCanvas(null)
    const burnedBlob = await new Promise((resolve) => cvs.toBlob(resolve, 'image/png'))
    const cleanName = String(baseName || 'image').replace(/\.[^.]+$/, '') + '_redacted.png'
    const baseFile = new File([burnedBlob], cleanName, { type: 'image/png' })
    const ip = root.Waterbrr && root.Waterbrr.imagepack
    if (state.compressionMode !== 'safe' && ip && typeof ip.optimizeImageFile === 'function') {
      const opt = await ip.optimizeImageFile(baseFile, { mode: state.compressionMode }).catch(() => null)
      if (opt && opt.changed && opt.file) return opt.file
    }
    return baseFile
  }

  async function showFileHoldModal(holdData) {
    state.pendingFileHold = holdData
    if (!state.fileModal) return
    const pol = getOrgPolicy()
    state.fileModalTitle.textContent = SHIELD + 'Enterprise DLP Held: ' + holdData.fileName
    state.fileModalSub.textContent = holdData.summary

    if (holdData.openCanvasStudio && holdData.sourceBlob) {
      await mountCanvasStudioBlob(holdData.sourceBlob, holdData.autoBoxes)
      state.studioWrap.style.display = 'flex'
      state.studioAutoPassLabel.style.display = pol.enterpriseForceDlp ? 'none' : 'flex'
      state.studioAutoPassCheck.checked = !state.reviewScreenshots
    } else {
      state.studioWrap.style.display = 'none'
    }

    if (holdData.unscannable) {
      state.fileSanitizeBtn.style.display = 'none'
      state.fileInjectTextBtn.style.display = 'none'
    } else {
      state.fileSanitizeBtn.style.display = (holdData.sanitizedList || holdData.openCanvasStudio) ? 'inline-flex' : 'none'
      state.fileSanitizeBtn.textContent = holdData.openCanvasStudio
        ? 'Upload Redacted Image'
        : 'Upload Sanitized Copy'
      state.fileInjectTextBtn.style.display = holdData.combinedPromptText ? 'inline-flex' : 'none'
    }
    state.fileAllowRawBtn.style.display = pol.disallowBypass ? 'none' : 'inline-flex'
    state.fileModal.style.display = 'flex'
  }

  function isInspectableExtensionOrMime(fileObj) {
    const n = String(fileObj && fileObj.name ? fileObj.name : '').toLowerCase()
    const m = String(fileObj && fileObj.type ? fileObj.type : '').toLowerCase()
    return (
      /\.(?:csv|tsv|json|jsonl|txt|md|log|env|yml|yaml|xml|sql|ini|conf|cfg|py|js|mjs|ts|tsx|jsx|sh|ps1|html|pem|key|crt|cer|eml|rtf|docx|xlsx|pptx|odt|ods|odp|pdf|png|jpe?g|webp|gif|bmp|zip|7z|rar|tar|gz|tgz|bz2|xz|doc|xls|ppt|msg|sqlite|sqlite3|db|parquet|pfx|p12|kdbx)$/i.test(n) ||
      m.startsWith('text/') ||
      m.startsWith('image/') ||
      m === 'application/json' ||
      m === 'application/pdf' ||
      /^(?:application\/(?:zip|x-zip-compressed|x-7z-compressed|x-rar-compressed|x-tar|gzip|msword|vnd\.ms-excel|vnd\.ms-powerpoint))$/i.test(m)
    )
  }

  function interceptFileUploadVector(e, rawFileList, inputEl) {
    if (!isExtensionAliveAndCurrent()) return false
    const origDropTarget = (e && e.target instanceof Element) ? e.target : null
    if (!state.enabled || !state.fileDlpEnabled || state.isDispatchingApproved) return false
    const ent = root.Waterbrr && root.Waterbrr.enterpriseDlp
    if (!ent || typeof ent.inspectUploadedFile !== 'function') return false
    const files = Array.from(rawFileList || [])
    if (files.length === 0) return false
    if (files.every((f) => isApprovedFileObj(f) || !isInspectableExtensionOrMime(f))) {
      return false
    }

    e.preventDefault()
    e.stopPropagation()
    if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation()
    if (e && e.type === 'drop') clearHostDragOverlay(origDropTarget)
    if (inputEl && inputEl.tagName === 'INPUT') {
      try { inputEl.value = '' } catch (err) {}
    }

    const pol = getOrgPolicy()
    const mustReviewImg = Boolean(pol.enterpriseForceDlp || state.reviewScreenshots)

    state.lastNote = 'Auditing ' + files.length + (files.length === 1 ? ' file...' : ' files...')
    renderPill()

    const runBatchAudit = async () => {
      const sanitizedList = []
      const promptExtracts = []
      const summaries = []
      let anyBlocked = false
      let anyUnscannable = false
      let studioTarget = null

      let idx = -1
      while ((idx += 1) < files.length) {
        const f = files.at(idx)
        if (isApprovedFileObj(f) || !isInspectableExtensionOrMime(f)) {
          sanitizedList.push(f)
          continue
        }
        const audit = await ent.inspectUploadedFile(f, {
          mode: state.compressionMode,
          reviewImages: mustReviewImg
        })
        if (!audit || !audit.blocked) {
          sanitizedList.push(audit && audit.exifStrippedFile ? audit.exifStrippedFile : f)
          continue
        }
        anyBlocked = true
        if (audit.unscannable) anyUnscannable = true
        if (audit.openCanvasStudio && !studioTarget) {
          studioTarget = { fileIdx: sanitizedList.length, audit, origName: f.name }
        }
        if (audit.sanitizedFile) sanitizedList.push(audit.sanitizedFile)
        if (audit.sanitizedPromptText) promptExtracts.push(audit.sanitizedPromptText)
        summaries.push(f.name + ': ' + audit.summary)
        logAudit('file-upload', f.name, audit.summary, 'held')
      }

      state.lastNote = ''
      if (!anyBlocked) {
        dispatchFileListToTarget(sanitizedList, inputEl, origDropTarget)
        renderPill()
        return
      }

      const labelNames = files.map((x) => x.name).join(', ')
      await showFileHoldModal({
        fileName: labelNames,
        allFiles: files,
        sanitizedList: sanitizedList.length > 0 ? sanitizedList : null,
        combinedPromptText: promptExtracts.join('\n\n'),
        inputEl,
        dropTarget: origDropTarget,
        unscannable: anyUnscannable,
        summary: summaries.join(' | '),
        openCanvasStudio: Boolean(studioTarget),
        studioTargetIdx: studioTarget ? studioTarget.fileIdx : -1,
        studioOrigName: studioTarget ? studioTarget.origName : '',
        sourceBlob: studioTarget ? studioTarget.audit.sourceBlob : null,
        autoBoxes: studioTarget ? studioTarget.audit.autoBoxes : []
      })
      renderPill()
    }

    runBatchAudit().catch(() => {
      state.lastNote = 'Held unreadable upload'
      renderPill()
    })

    return true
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
    const prev = document.getElementById('waterbrr-host')
    if (prev && typeof prev.remove === 'function') prev.remove()
    const host = document.createElement('div')
    host.id = 'waterbrr-host'
    state.hostEl = host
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
      compactThreadNow(e)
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
    pill.title = 'Left-click: trim & vault locally | Right-click: cycle tier (Balanced -> Max Cut -> Safe)'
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

    pill.addEventListener('mouseenter', () => { pill.style.opacity = '1' })
    pill.addEventListener('mouseleave', () => { renderPill() })
    pill.addEventListener('mousedown', (e) => e.preventDefault())
    pill.addEventListener('contextmenu', (e) => {
      e.preventDefault()
      e.stopPropagation()
      const pol = getOrgPolicy()
      if (pol.forcedCompressionMode) {
        state.lastNote = 'Tier locked (' + pol.forcedCompressionMode + ')'
        renderPill()
        return
      }
      const order = ['balanced', 'max', 'safe']
      const curIdx = order.indexOf(state.compressionMode)
      const nextMode = order.at((curIdx + 1) % order.length) || 'balanced'
      const tierNames = { balanced: 'Balanced', max: 'Max Cut', safe: 'Safe' }
      state.compressionMode = nextMode
      state.appliedSnapshot = ''
      state.lastNote = 'Tier: ' + tierNames[nextMode]
      setPrefs({ compressionMode: nextMode, v1StableReady: true })
      renderPill()
      setTimeout(() => {
        if (state.lastNote === 'Tier: ' + tierNames[nextMode]) {
          state.lastNote = ''
          renderPill()
        }
      }, 1500)
    })
    pill.addEventListener('click', (e) => {
      e.preventDefault()
      e.stopPropagation()
      if (!state.enabled) {
        state.enabled = true
        state.lastNote = 'Active'
        setPrefs({ enabled: true })
        renderPill()
        return
      }
      trimNow({ fromAutoIntercept: false })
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

    const fileModal = document.createElement('div')
    Object.assign(fileModal.style, {
      position: 'fixed',
      right: '16px',
      bottom: '46px',
      width: '384px',
      zIndex: '2147483647',
      display: 'none',
      flexDirection: 'column',
      gap: '8px',
      padding: '13px 14px',
      borderRadius: '14px',
      backgroundColor: 'rgba(11, 17, 32, 0.98)',
      border: '1px solid rgba(251, 191, 36, 0.72)',
      backdropFilter: 'blur(14px)',
      boxShadow: '0 16px 40px rgba(0, 0, 0, 0.6)',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Inter, system-ui, sans-serif',
      color: '#f8fafc'
    })

    const fileModalTitle = document.createElement('div')
    Object.assign(fileModalTitle.style, { fontSize: '12.5px', fontWeight: '700', color: '#fde68a' })

    const fileModalSub = document.createElement('div')
    Object.assign(fileModalSub.style, { fontSize: '11.5px', lineHeight: '1.4', color: '#cbd5e1' })

    const studioWrap = document.createElement('div')
    Object.assign(studioWrap.style, {
      display: 'none',
      flexDirection: 'column',
      gap: '6px',
      marginTop: '2px'
    })

    const studioCanvas = document.createElement('canvas')
    Object.assign(studioCanvas.style, {
      width: '100%',
      maxHeight: '185px',
      objectFit: 'contain',
      backgroundColor: '#070b14',
      borderRadius: '8px',
      border: '1px solid rgba(56, 189, 248, 0.35)',
      cursor: 'crosshair'
    })

    const mapClientToCanvas = (evt) => {
      const rect = studioCanvas.getBoundingClientRect()
      const sx = studioCanvas.width / Math.max(1, rect.width)
      const sy = studioCanvas.height / Math.max(1, rect.height)
      return {
        x: Math.max(0, Math.min(studioCanvas.width, (evt.clientX - rect.left) * sx)),
        y: Math.max(0, Math.min(studioCanvas.height, (evt.clientY - rect.top) * sy))
      }
    }

    studioCanvas.addEventListener('pointerdown', (e) => {
      e.preventDefault()
      studioCanvas.setPointerCapture(e.pointerId)
      state.dragStart = mapClientToCanvas(e)
    })

    studioCanvas.addEventListener('pointermove', (e) => {
      if (!state.dragStart) return
      const cur = mapClientToCanvas(e)
      const bx = {
        x: Math.min(state.dragStart.x, cur.x),
        y: Math.min(state.dragStart.y, cur.y),
        w: Math.abs(cur.x - state.dragStart.x),
        h: Math.abs(cur.y - state.dragStart.y)
      }
      redrawStudioCanvas(bx)
    })

    studioCanvas.addEventListener('pointerup', (e) => {
      if (!state.dragStart) return
      const cur = mapClientToCanvas(e)
      const bx = {
        x: Math.min(state.dragStart.x, cur.x),
        y: Math.min(state.dragStart.y, cur.y),
        w: Math.abs(cur.x - state.dragStart.x),
        h: Math.abs(cur.y - state.dragStart.y)
      }
      state.dragStart = null
      if (bx.w >= 4 && bx.h >= 4) {
        state.studioBoxes.push(bx)
      }
      redrawStudioCanvas(null)
    })

    const studioBar = document.createElement('div')
    Object.assign(studioBar.style, {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      fontSize: '11px',
      color: '#94a3b8'
    })

    const studioAutoPassLabel = document.createElement('label')
    Object.assign(studioAutoPassLabel.style, { display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' })
    const studioAutoPassCheck = document.createElement('input')
    studioAutoPassCheck.type = 'checkbox'
    studioAutoPassCheck.addEventListener('change', () => {
      state.reviewScreenshots = !studioAutoPassCheck.checked
      setPrefs({ reviewScreenshots: state.reviewScreenshots })
    })
    const autoPassTxt = document.createElement('span')
    autoPassTxt.textContent = 'Auto-pass clean screenshots'
    studioAutoPassLabel.appendChild(studioAutoPassCheck)
    studioAutoPassLabel.appendChild(autoPassTxt)

    const studioResetBoxesBtn = document.createElement('button')
    studioResetBoxesBtn.type = 'button'
    studioResetBoxesBtn.textContent = 'Clear Drawn Boxes'
    Object.assign(studioResetBoxesBtn.style, {
      padding: '3px 8px',
      borderRadius: '6px',
      border: '1px solid rgba(148, 163, 184, 0.28)',
      background: '#131d31',
      color: '#cbd5e1',
      fontSize: '10.5px',
      cursor: 'pointer'
    })
    studioResetBoxesBtn.addEventListener('click', () => {
      const hold = state.pendingFileHold
      state.studioBoxes = hold && Array.isArray(hold.autoBoxes) ? hold.autoBoxes.map((b) => Object.assign({}, b)) : []
      redrawStudioCanvas(null)
    })

    studioBar.appendChild(studioAutoPassLabel)
    studioBar.appendChild(studioResetBoxesBtn)
    studioWrap.appendChild(studioCanvas)
    studioWrap.appendChild(studioBar)

    const modalBtnRow = document.createElement('div')
    Object.assign(modalBtnRow.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '3px' })

    const fileSanitizeBtn = document.createElement('button')
    fileSanitizeBtn.type = 'button'
    Object.assign(fileSanitizeBtn.style, {
      flex: '1',
      padding: '7px 10px',
      borderRadius: '8px',
      border: 'none',
      background: 'linear-gradient(135deg, #2dd4bf, #38bdf8)',
      color: '#04131a',
      fontSize: '11.5px',
      fontWeight: '700',
      cursor: 'pointer'
    })

    const fileInjectTextBtn = document.createElement('button')
    fileInjectTextBtn.type = 'button'
    fileInjectTextBtn.textContent = 'Paste Packed Text'
    Object.assign(fileInjectTextBtn.style, {
      padding: '7px 10px',
      borderRadius: '8px',
      border: '1px solid rgba(56, 189, 248, 0.45)',
      background: 'rgba(14, 165, 233, 0.14)',
      color: '#7dd3fc',
      fontSize: '11.5px',
      fontWeight: '600',
      cursor: 'pointer'
    })

    const fileCancelBtn = document.createElement('button')
    fileCancelBtn.type = 'button'
    fileCancelBtn.textContent = 'Cancel'
    Object.assign(fileCancelBtn.style, {
      padding: '7px 10px',
      borderRadius: '8px',
      border: '1px solid rgba(148, 163, 184, 0.3)',
      background: '#131d31',
      color: '#e2e8f0',
      fontSize: '11.5px',
      fontWeight: '600',
      cursor: 'pointer'
    })

    const fileAllowRawBtn = document.createElement('button')
    fileAllowRawBtn.type = 'button'
    fileAllowRawBtn.textContent = 'Allow Raw'
    Object.assign(fileAllowRawBtn.style, {
      padding: '7px 9px',
      borderRadius: '8px',
      border: '1px solid rgba(251, 191, 36, 0.35)',
      background: 'transparent',
      color: '#fcd34d',
      fontSize: '11px',
      fontWeight: '600',
      cursor: 'pointer'
    })

    fileSanitizeBtn.addEventListener('click', async (e) => {
      e.preventDefault()
      e.stopPropagation()
      const hold = state.pendingFileHold
      state.fileModal.style.display = 'none'
      state.pendingFileHold = null
      if (!hold) return
      logAudit('file-upload', hold.fileName, hold.summary, 'sanitized-upload')

      let outFiles = hold.sanitizedList ? hold.sanitizedList.slice() : []
      if (hold.openCanvasStudio && hold.studioTargetIdx >= 0) {
        const burned = await exportBurnedStudioFile(hold.studioOrigName)
        outFiles[hold.studioTargetIdx] = burned
      }
      if (outFiles.length > 0 && dispatchFileListToTarget(outFiles, hold.inputEl, hold.dropTarget)) {
        state.lastNote = 'Uploaded safe ' + hold.fileName
        renderPill()
        return
      }
      if (hold.combinedPromptText) {
        const comp = root.Waterbrr.adapters.findComposer()
        if (comp) {
          const cur = root.Waterbrr.adapters.readComposerText(comp)
          const merged = cur && cur.trim() ? (cur.trimEnd() + '\n\n' + hold.combinedPromptText) : hold.combinedPromptText
          await commitVerifiedWrite(cur || '', merged, 0, 'Injected safe ' + hold.fileName)
        }
      }
    })

    fileInjectTextBtn.addEventListener('click', async (e) => {
      e.preventDefault()
      e.stopPropagation()
      const hold = state.pendingFileHold
      state.fileModal.style.display = 'none'
      state.pendingFileHold = null
      if (!hold || !hold.combinedPromptText) return
      logAudit('file-upload', hold.fileName, hold.summary, 'injected-packed-text')
      const comp = root.Waterbrr.adapters.findComposer()
      if (comp) {
        const cur = root.Waterbrr.adapters.readComposerText(comp)
        const merged = cur && cur.trim() ? (cur.trimEnd() + '\n\n' + hold.combinedPromptText) : hold.combinedPromptText
        await commitVerifiedWrite(cur || '', merged, 0, 'Injected packed ' + hold.fileName)
      }
    })

    fileCancelBtn.addEventListener('click', (e) => {
      e.preventDefault()
      e.stopPropagation()
      const hold = state.pendingFileHold
      if (hold) logAudit('file-upload', hold.fileName, hold.summary, 'cancelled')
      state.pendingFileHold = null
      state.fileModal.style.display = 'none'
      state.lastNote = 'Blocked unsafe upload'
      renderPill()
    })

    fileAllowRawBtn.addEventListener('click', async (e) => {
      e.preventDefault()
      e.stopPropagation()
      const hold = state.pendingFileHold
      state.pendingFileHold = null
      state.fileModal.style.display = 'none'
      if (!hold) return
      logAudit('file-upload', hold.fileName, hold.summary, 'override-raw')
      const sentChip = dispatchFileListToTarget(hold.allFiles, hold.inputEl, hold.dropTarget)
      if (sentChip) {
        state.lastNote = 'Allowed raw ' + hold.fileName + ' (once)'
        renderPill()
        return
      }
      const firstFile = hold.allFiles && hold.allFiles.at(0)
      if (firstFile && /\.(?:csv|tsv|json|jsonl|txt|md|log|env|yml|yaml|xml|sql)$/i.test(firstFile.name || '')) {
        const rawTxt = await firstFile.text().catch(() => '')
        const comp = root.Waterbrr.adapters.findComposer()
        if (rawTxt && comp) {
          await commitVerifiedWrite('', rawTxt, 0, 'Injected raw ' + firstFile.name + ' (login needed for file chip)')
          state.bypassDlpSnapshot = rawTxt.trim()
          syncArmedAttribute(false)
          return
        }
      }
      state.lastNote = 'Sign in to host to attach raw binary files'
      renderPill()
    })

    modalBtnRow.appendChild(fileSanitizeBtn)
    modalBtnRow.appendChild(fileInjectTextBtn)
    modalBtnRow.appendChild(fileCancelBtn)
    modalBtnRow.appendChild(fileAllowRawBtn)
    fileModal.appendChild(fileModalTitle)
    fileModal.appendChild(fileModalSub)
    fileModal.appendChild(studioWrap)
    fileModal.appendChild(modalBtnRow)

    state.bar = bar
    state.auxBar = auxBar
    state.fileModal = fileModal
    state.fileModalTitle = fileModalTitle
    state.fileModalSub = fileModalSub
    state.studioWrap = studioWrap
    state.studioCanvas = studioCanvas
    state.studioAutoPassLabel = studioAutoPassLabel
    state.studioAutoPassCheck = studioAutoPassCheck
    state.fileSanitizeBtn = fileSanitizeBtn
    state.fileInjectTextBtn = fileInjectTextBtn
    state.fileAllowRawBtn = fileAllowRawBtn
    state.compactBtn = compactBtn
    state.undoBtn = undoBtn
    state.pill = pill
    state.webBtn = webBtn

    bar.appendChild(compactBtn)
    bar.appendChild(undoBtn)
    bar.appendChild(pill)
    shadow.appendChild(bar)
    shadow.appendChild(auxBar)
    shadow.appendChild(fileModal)
    const mountTarget = document.body || document.documentElement
    mountTarget.appendChild(host)
    renderPill()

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
      if (typeof res.dlpAutoBlock === 'boolean') state.dlpAutoBlock = res.dlpAutoBlock
      if (typeof res.piiAutoShield === 'boolean') state.piiAutoShield = res.piiAutoShield
      if (typeof res.fileDlpEnabled === 'boolean') state.fileDlpEnabled = res.fileDlpEnabled
      if (typeof res.reviewScreenshots === 'boolean') state.reviewScreenshots = res.reviewScreenshots
      if (!res.v1StableReady) {
        state.compressionMode = 'balanced'
        setPrefs({ compressionMode: 'balanced', v1StableReady: true })
      } else if (typeof res.compressionMode === 'string') {
        state.compressionMode = res.compressionMode
      }
      const pol = getOrgPolicy()
      if (pol.enterpriseForceDlp) {
        state.enabled = true
        state.dlpAutoBlock = true
        state.piiAutoShield = true
        state.fileDlpEnabled = true
        state.reviewScreenshots = true
      }
      if (pol.forcedCompressionMode) state.compressionMode = pol.forcedCompressionMode
      if (res.wbPendingCapsule && typeof res.wbPendingCapsule === 'object' && Date.now() < Number(res.wbPendingCapsule.exp || 0)) {
        state.pendingCapsuleHandoff = res.wbPendingCapsule
        setTimeout(tryConsumePendingCapsule, 60)
        setTimeout(tryConsumePendingCapsule, 350)
      }
      renderPill()
    })

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes) => {
        const pol = getOrgPolicy()
        if (changes.enabled && !pol.enterpriseForceDlp) state.enabled = Boolean(changes.enabled.newValue)
        if (changes.compressionMode && typeof changes.compressionMode.newValue === 'string') {
          state.compressionMode = pol.forcedCompressionMode || changes.compressionMode.newValue
          state.appliedSnapshot = ''
        }
        if (changes.savedTokens && typeof changes.savedTokens.newValue === 'number') {
          state.savedTotal = changes.savedTokens.newValue
        }
        if (changes.maskSecretsInDom && typeof changes.maskSecretsInDom.newValue === 'boolean') {
          state.maskSecretsInDom = changes.maskSecretsInDom.newValue
        }
        if (changes.dlpAutoBlock && !pol.enterpriseForceDlp && typeof changes.dlpAutoBlock.newValue === 'boolean') {
          state.dlpAutoBlock = changes.dlpAutoBlock.newValue
        }
        if (changes.piiAutoShield && !pol.enterpriseForceDlp && typeof changes.piiAutoShield.newValue === 'boolean') {
          state.piiAutoShield = changes.piiAutoShield.newValue
        }
        if (changes.fileDlpEnabled && !pol.enterpriseForceDlp && typeof changes.fileDlpEnabled.newValue === 'boolean') {
          state.fileDlpEnabled = changes.fileDlpEnabled.newValue
        }
        renderPill()
      })
    }

    let timer = null
    const schedule = () => {
      clearTimeout(timer)
      timer = setTimeout(renderPill, 45)
    }

    const onChangeCap = (e) => {
      const t = e.target
      if (t instanceof HTMLInputElement && t.type === 'file' && t.files && t.files.length > 0) {
        interceptFileUploadVector(e, t.files, t)
      }
    }

    const onDropCap = (e) => {
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        interceptFileUploadVector(e, e.dataTransfer.files, null)
      }
    }

    document.addEventListener('input', (e) => {
      if (!isExtensionAliveAndCurrent() || state.isInternalWrite) return
      if (e && e.target) root.Waterbrr.adapters.trackEditableTarget(e.target)
      state.undoRaw = null
      state.appliedSnapshot = ''
      state.bypassDlpSnapshot = ''
      state.lastNote = ''
      const quickEl = root.Waterbrr.adapters.findComposer()
      const quickRaw = root.Waterbrr.adapters.readComposerText(quickEl)
      const quickSens = quickRaw && quickRaw.trim() ? scanPromptSensitiveItems(quickRaw, false) : { totalSensitive: 0 }
      syncArmedAttribute(quickSens.totalSensitive > 0)
      schedule()
    }, true)

    document.addEventListener('focusin', (e) => {
      if (e && e.target) root.Waterbrr.adapters.trackEditableTarget(e.target)
      schedule()
    }, true)

    const onPasteCap = (e) => {
      if (!isExtensionAliveAndCurrent() || state.isInternalWrite) return
      if (e.clipboardData && e.clipboardData.files && e.clipboardData.files.length > 0) {
        if (interceptFileUploadVector(e, e.clipboardData.files, null)) return
      }
      state.bypassDlpSnapshot = ''
      if (state.enabled && state.dlpAutoBlock && e && e.clipboardData && typeof e.clipboardData.getData === 'function') {
        const quickPlain = e.clipboardData.getData('text/plain') || ''
        if (quickPlain && quickPlain.trim()) {
          const pasteSens = scanPromptSensitiveItems(quickPlain, false)
          if (pasteSens.totalSensitive > 0) syncArmedAttribute(true)
        }
      }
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
      setTimeout(renderPill, 25)
      setTimeout(renderPill, 140)
    }

    const flashCopyRestoredNote = () => {
      state.lastNote = 'Copied & restored handles'
      renderPill()
      setTimeout(() => {
        if (state.lastNote === 'Copied & restored handles') {
          state.lastNote = ''
          renderPill()
        }
      }, 1600)
    }

    const onCopyRehydrate = (e) => {
      if (!isExtensionAliveAndCurrent() || !state.enabled) return
      const sp = root.Waterbrr && root.Waterbrr.splicer
      if (!sp || typeof sp.restoreHandlesInString !== 'function') return
      const sel = typeof root.getSelection === 'function'
        ? root.getSelection()
        : (typeof document.getSelection === 'function' ? document.getSelection() : null)
      let rawSel = sel ? String(sel.toString() || '') : ''
      if (!rawSel && e && e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT')) {
        const tEl = e.target
        if (typeof tEl.selectionStart === 'number' && typeof tEl.selectionEnd === 'number' && tEl.selectionEnd > tEl.selectionStart) {
          rawSel = String(tEl.value || '').slice(tEl.selectionStart, tEl.selectionEnd)
        }
      }
      if (!rawSel || rawSel.indexOf('_') === -1) return
      const restored = sp.restoreHandlesInString(rawSel, { maskSecrets: false })
      if (!restored || restored === rawSel) return
      if (e && e.clipboardData && typeof e.clipboardData.setData === 'function') {
        e.clipboardData.setData('text/plain', restored)
        if (typeof e.preventDefault === 'function') e.preventDefault()
        flashCopyRestoredNote()
      }
    }

    const maybeRehydrateCodeCopyButton = (targetEl) => {
      if (!(targetEl instanceof Element)) return
      const btn = targetEl.closest('button, [role="button"]')
      if (!btn || (btn.closest && btn.closest('#waterbrr-host'))) return
      const meta = [
        btn.getAttribute('aria-label') || '',
        btn.getAttribute('data-testid') || '',
        btn.getAttribute('title') || '',
        btn.getAttribute('mattooltip') || '',
        String(btn.textContent || '').trim()
      ].join(' ').toLowerCase()
      if (!/\bcopy\b/.test(meta)) return
      const sp = root.Waterbrr && root.Waterbrr.splicer
      if (!sp || typeof sp.restoreHandlesInString !== 'function') return
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') return

      let preEl = btn.closest ? btn.closest('pre') : null
      let walk = btn.parentElement
      let hops = 0
      while (!preEl && walk && hops < 4) {
        if (walk.querySelectorAll) {
          const pres = walk.querySelectorAll('pre')
          if (pres && pres.length === 1) {
            preEl = pres.item ? pres.item(0) : Array.from(pres).at(0)
          }
        }
        walk = walk.parentElement
        hops += 1
      }
      if (!preEl) return
      const codeEl = preEl.querySelector ? (preEl.querySelector('code') || preEl) : preEl
      const rawCode = String(codeEl.textContent || '')
      if (!rawCode || !ANY_HANDLE_RE.test(rawCode)) return
      const restoredCode = sp.restoreHandlesInString(rawCode, { maskSecrets: false })
      if (!restoredCode || restoredCode === rawCode) return
      setTimeout(() => {
        navigator.clipboard.writeText(restoredCode).then(flashCopyRestoredNote).catch(() => {})
      }, 45)
    }

    const onMouseSendCap = (evType, e) => {
      if (!isExtensionAliveAndCurrent() || !state.enabled || state.isInternalWrite) return
      if (evType === 'click') maybeRehydrateCodeCopyButton(e.target)
      if (!isHostSendButton(e.target)) return
      if (checkAndBlockRawSecretSend(e)) return
      if (evType === 'click') recordPostSendAndReset()
    }

    const onKeydownCap = (e) => {
      if (!isExtensionAliveAndCurrent() || !state.enabled || state.isInternalWrite) return
      if (e && e.target && e.target.tagName === 'INPUT') {
        const compCheck = root.Waterbrr.adapters.findComposer()
        if (compCheck && e.target !== compCheck) return
      }
      if (e.key === 'Enter' && !e.shiftKey && !e.altKey && !e.isComposing) {
        if (checkAndBlockRawSecretSend(e)) return
        recordPostSendAndReset()
      }
    }

    const onSubmitCap = (e) => {
      if (!state.enabled || state.isInternalWrite) return
      checkAndBlockRawSecretSend(e)
    }

    const onBeforeInputCap = (e) => {
      if (!state.enabled || state.isInternalWrite) return
      if (e && e.inputType === 'insertParagraph') {
        checkAndBlockRawSecretSend(e)
      }
    }

    if (typeof MutationObserver !== 'undefined' && document.documentElement) {
      const armGuardObs = new MutationObserver(() => {
        if (state.isArmedForWire && document.documentElement.getAttribute('data-wb-dlp-armed') !== '1') {
          document.documentElement.setAttribute('data-wb-dlp-armed', '1')
        }
      })
      armGuardObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-wb-dlp-armed'] })
      state.armObs = armGuardObs
    }

    if (typeof window.addEventListener === 'function') {
      window.addEventListener('wb-supersede-instance', (ev) => {
        if (ev && ev.detail && ev.detail !== INSTANCE_ID) {
          teardownInstance()
        }
      })
    }

    if (root.__wbEarlyHooks) {
      root.__wbEarlyHooks.change = onChangeCap
      root.__wbEarlyHooks.drop = onDropCap
      root.__wbEarlyHooks.paste = onPasteCap
      root.__wbEarlyHooks.pointerdown = (e) => onMouseSendCap('pointerdown', e)
      root.__wbEarlyHooks.mousedown = (e) => onMouseSendCap('mousedown', e)
      root.__wbEarlyHooks.click = (e) => onMouseSendCap('click', e)
      root.__wbEarlyHooks.keydown = onKeydownCap
      root.__wbEarlyHooks.submit = onSubmitCap
      root.__wbEarlyHooks.beforeinput = onBeforeInputCap
      if (Array.isArray(root.__wbEarlyQueue) && root.__wbEarlyQueue.length > 0) {
        const queued = root.__wbEarlyQueue.splice(0, root.__wbEarlyQueue.length)
        setTimeout(() => {
          for (const qItem of queued) {
            if (qItem && qItem.kind === 'files' && qItem.files && qItem.files.length > 0) {
              const synthEv = {
                type: qItem.evType || 'drop',
                target: qItem.target || null,
                preventDefault: () => {},
                stopPropagation: () => {},
                stopImmediatePropagation: () => {}
              }
              interceptFileUploadVector(synthEv, qItem.files, qItem.inputEl || null)
            }
          }
        }, 20)
      }
    } else if (typeof window.addEventListener === 'function') {
      window.addEventListener('change', onChangeCap, true)
      window.addEventListener('drop', onDropCap, true)
      window.addEventListener('paste', onPasteCap, true)
      window.addEventListener('pointerdown', (e) => onMouseSendCap('pointerdown', e), true)
      window.addEventListener('mousedown', (e) => onMouseSendCap('mousedown', e), true)
      window.addEventListener('click', (e) => onMouseSendCap('click', e), true)
      window.addEventListener('keydown', onKeydownCap, true)
      window.addEventListener('submit', onSubmitCap, true)
      window.addEventListener('beforeinput', onBeforeInputCap, true)
    }

    document.addEventListener('copy', onCopyRehydrate, true)

    if (typeof window.addEventListener === 'function') {
      window.addEventListener('wb-dlp-wire-blocked', () => {
        if (isExtensionAliveAndCurrent() && !state.isInternalWrite) trimNow({ fromAutoIntercept: true })
      })
    }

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
      state.domObs = obs
    }

    state.pollTimerId = setInterval(() => {
      if (!isExtensionAliveAndCurrent()) return
      if (!document.hidden) {
        ensureHostAttached()
        syncAuxChips()
      }
    }, 2500)
  }

  if (document.body) {
    mount()
  } else {
    window.addEventListener('DOMContentLoaded', mount, { once: true })
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
