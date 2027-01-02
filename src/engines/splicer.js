/* wb-iife-scope-guard-open */
void function wbIsolatedFileScope() {
// Excise high-fertility structured and high-entropy tokens with two-tier secret vs identifier restoration
globalThis.Waterbrr = globalThis.Waterbrr || {}

const HANDLE_REGEX = /\b_([tuapihek]\d+)\b/g
const STREAM_SAFE_HANDLE_REGEX = /\b_([tuapihek]\d+)(?=\D)/g
const SECRET_HANDLE_RE = /^_(?:t|e|k|c)\d+$/

function isSecretHandle(handle) {
  return SECRET_HANDLE_RE.test(String(handle || ''))
}

const splicerFallbackFwd = new Map()
const splicerFallbackRev = new Map()
const splicerFallbackSeq = {}

function allocateOrReuseHandle(prefix, rawValue) {
  const vault = globalThis.Waterbrr && globalThis.Waterbrr.vault
  if (vault && typeof vault.getOrCreateHandle === 'function') {
    return vault.getOrCreateHandle(prefix, rawValue)
  }
  if (vault && typeof vault.findExistingHandle === 'function' && typeof vault.nextIndex === 'function' && typeof vault.saveMapping === 'function') {
    let handle = vault.findExistingHandle(rawValue)
    if (!handle) {
      const idx = vault.nextIndex(prefix)
      handle = `_${prefix}${idx}`
      vault.saveMapping(handle, rawValue)
    }
    return handle
  }
  if (splicerFallbackRev.has(rawValue)) return splicerFallbackRev.get(rawValue)
  const nxt = (splicerFallbackSeq[prefix] || 0) + 1
  splicerFallbackSeq[prefix] = nxt
  const fbHandle = `_${prefix}${nxt}`
  splicerFallbackRev.set(rawValue, fbHandle)
  splicerFallbackFwd.set(fbHandle, rawValue)
  return fbHandle
}

function splicePrompt(text) {
  if (!text) return { text: '', savedTokens: 0, count: 0 }
  const tokenizer = globalThis.Waterbrr.tokenizer
  const beforeTokens = tokenizer.estimateTokens(text)

  let working = text.replace(/\n{3,}/g, '\n\n')
  let count = 0

  for (const rule of tokenizer.STRUCTURED_SPLICE_RULES) {
    working = working.replace(rule.regex, (match) => {
      if (match.length < 20 || tokenizer.estimateWordTokens(match) <= 4) return match
      count += 1
      return allocateOrReuseHandle(rule.prefix, match)
    })
  }

  working = working.replace(tokenizer.ENTROPY_CANDIDATE_REGEX, (match) => {
    if (!tokenizer.isHighEntropyMachineToken(match)) return match
    count += 1
    return allocateOrReuseHandle('k', match)
  })

  if (count === 0 && working === text) {
    return { text, savedTokens: 0, count: 0 }
  }

  const afterTokens = tokenizer.estimateTokens(working)
  const savedTokens = Math.max(0, beforeTokens - afterTokens)

  return { text: working, savedTokens, count }
}

function restoreHandlesInString(str, opts) {
  if (!str || str.indexOf('_') === -1) return str
  const maskSecrets = Boolean(opts && opts.maskSecrets)
  const streamSafe = Boolean(opts && opts.streamSafe)
  const activeRe = streamSafe ? STREAM_SAFE_HANDLE_REGEX : HANDLE_REGEX
  const vault = globalThis.Waterbrr && globalThis.Waterbrr.vault
  return str.replace(activeRe, (full) => {
    if (maskSecrets && isSecretHandle(full)) {
      return full
    }
    if (vault && typeof vault.lookupSync === 'function') {
      const original = vault.lookupSync(full)
      if (original !== null && typeof original !== 'undefined') return original
    }
    return splicerFallbackFwd.has(full) ? splicerFallbackFwd.get(full) : full
  })
}

function isInsideEditor(node, skipEl) {
  const el = node instanceof Element ? node : node.parentElement
  if (!el) return false
  if (skipEl && (el === skipEl || (typeof skipEl.contains === 'function' && skipEl.contains(el)))) return true
  if (el.closest('[contenteditable="true"], textarea, input')) return true
  return false
}

function restoreDomSubtree(rootEl, skipEl, opts) {
  if (!rootEl || typeof document === 'undefined' || typeof document.createTreeWalker !== 'function') return
  const showText = typeof NodeFilter !== 'undefined' ? NodeFilter.SHOW_TEXT : 4
  const walker = document.createTreeWalker(rootEl, showText)
  const targets = []
  let node = walker.nextNode()

  while (node) {
    const parent = node.parentElement
    if (
      parent &&
      !isInsideEditor(parent, skipEl) &&
      !parent.closest('#waterbrr-host') &&
      node.nodeValue &&
      node.nodeValue.indexOf('_') !== -1
    ) {
      targets.push(node)
    }
    node = walker.nextNode()
  }

  const apiSelf = globalThis.Waterbrr && globalThis.Waterbrr.splicer
  const activeRestoreFn = (apiSelf && typeof apiSelf.restoreHandlesInString === 'function')
    ? apiSelf.restoreHandlesInString
    : restoreHandlesInString
  const len = targets.length
  let idx = 0
  while (idx < len) {
    const textNode = targets[idx]
    const isTrailingStreamNode = Boolean(opts && opts.streamingGuard && idx === len - 1)
    const nodeOpts = isTrailingStreamNode ? Object.assign({}, opts, { streamSafe: true }) : opts
    const updated = activeRestoreFn(textNode.nodeValue, nodeOpts)
    if (updated !== textNode.nodeValue) {
      textNode.nodeValue = updated
    }
    idx += 1
  }
}

globalThis.Waterbrr.splicer = {
  splicePrompt,
  restoreHandlesInString,
  restoreDomSubtree,
  isSecretHandle
}

void function attachSpliceHandleContract(root) {
  const wb = root && root.Waterbrr ? root.Waterbrr : null
  const api = wb && wb.splicer ? wb.splicer : (root && root.waterbrrSplicer ? root.waterbrrSplicer : null)
  const tok = wb && wb.tokenizer ? wb.tokenizer : null
  if (!api || api._hasHandleContractV8) {
    return
  }
  api._hasHandleContractV8 = true

  const CONTRACT_TAG = '[Handles _'
  const REF_TAG = '[Ref _'
  const CONTRACT_LINE = '[Handles _k1/_t1/_e1/_c1: keep exact]'
  const STRIP_LINE_RE = /^(?:\[Handles _[^\]]*\]|\[Ref _[a-z]\d+:[^\]]*\])\r?\n?/gm
  const STRIP_NODE_RE = /(?:\[Handles _[^\]]*\]|\[Ref _[a-z]\d+:[^\]]*\])\s*/g
  const ANGLE_HANDLE_RE = /<(_[a-z]\d+(?::\d+)?)>/g
  const IDENT_GUARD_RE = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/
  const CAMEL_GUARD_RE = /^(?:[a-z]+|[A-Z][a-z]+)(?:[A-Z][a-z]{2,})+$/
  const AD_BEACON_FAST_RE = /[?&](?:utm_[a-z0-9_]+|fbclid|gclid|dclid|msclkid|twclid|yclid|igshid|mc_cid|mc_eid|_hsenc|_hsmi|mkt_tok)=/i
  const AD_BEACON_STRIP_RE = /(?:^|&)(?:utm_[a-z0-9_]+|fbclid|gclid|dclid|msclkid|twclid|yclid|igshid|mc_cid|mc_eid|_hsenc|_hsmi|mkt_tok)=[^&#\s]*/gi

  function cleanAdBeaconsFromUrl(rawVal) {
    if (typeof rawVal !== 'string' || !rawVal.startsWith('http') || !AD_BEACON_FAST_RE.test(rawVal)) {
      return rawVal
    }
    const qIdx = rawVal.indexOf('?')
    if (qIdx === -1) return rawVal
    const hIdx = rawVal.indexOf('#', qIdx)
    const base = rawVal.slice(0, qIdx)
    const qs = hIdx === -1 ? rawVal.slice(qIdx + 1) : rawVal.slice(qIdx + 1, hIdx)
    const hash = hIdx === -1 ? '' : rawVal.slice(hIdx)
    const step1 = qs.replace(AD_BEACON_STRIP_RE, '')
    const nextQs = step1.replace(/^&+/, '').replace(/&+$/, '').replace(/&&+/g, '&')
    return nextQs ? (base + '?' + nextQs + hash) : (base + hash)
  }

  function protectIdentifiers(input) {
    const map = []
    if (!input || typeof input !== 'string') {
      return { masked: input, map }
    }
    const masked = input.replace(/https?:\/\/[^\s)>\]"'`]+|\b[A-Za-z][A-Za-z0-9]*(?:_[A-Za-z0-9]+)*\b/g, (m) => {
      if (m.startsWith('http://') || m.startsWith('https://')) return m
      if (m.length < 18 || m.startsWith('sk_') || m.startsWith('pk_') || m.startsWith('rk_') || m.startsWith('ghp_') || m.startsWith('xox') || m.startsWith('AKIA') || m.startsWith('ASIA')) {
        return m
      }
      if (IDENT_GUARD_RE.test(m) || CAMEL_GUARD_RE.test(m)) {
        const idx = map.length
        map.push(m)
        return 'wbid' + 'a'.repeat(idx + 3) + 'z'
      }
      return m
    })
    return { masked, map }
  }

  function unprotectIdentifiers(text, map) {
    if (!text || typeof text !== 'string' || map.length === 0) {
      return text
    }
    return text.replace(/\bwbid(a{3,})z\b/g, (full, aRun) => {
      const i = aRun.length - 3
      return i >= 0 && i < map.length ? map[i] : full
    })
  }

  function applyBrowserWitnessLaw(splicedBody, map) {
    const est = tok && typeof tok.estimateTokens === 'function' ? tok.estimateTokens : (s) => Math.ceil(String(s || '').length / 4)
    const pubHits = splicedBody.match(/\b_(?:u|p|a|i|h)\d+\b/g) || []
    const freq = new Map()
    for (const h of pubHits) {
      freq.set(h, (freq.get(h) || 0) + 1)
    }

    const refLines = []
    const keptPubSet = new Set()
    for (const pair of freq.entries()) {
      const h = pair.at(0)
      const k = pair.at(1)
      const rawExpanded = unprotectIdentifiers(api.restoreHandlesInString(h, { maskSecrets: false }), map)
      if (typeof rawExpanded === 'string' && rawExpanded !== h) {
        const cleanedVal = cleanAdBeaconsFromUrl(rawExpanded)
        const refLine = '[Ref ' + h + ': ' + cleanedVal + ' ]'
        if (k >= 2 && cleanedVal.length >= 44 && !cleanedVal.includes(']')) {
          const singleTok = est(cleanedVal)
          const savedIfWitness = (k * singleTok) - (est(refLine) + (k * 2))
          if (savedIfWitness >= 6) {
            keptPubSet.add(h)
            refLines.push(refLine)
          }
        }
      }
    }

    let bodyOut = splicedBody.replace(/\b_(?:u|p|a|i|h)\d+\b/g, (h) => {
      if (keptPubSet.has(h)) return h
      const plain = unprotectIdentifiers(api.restoreHandlesInString(h, { maskSecrets: false }), map)
      return typeof plain === 'string' && plain !== h ? cleanAdBeaconsFromUrl(plain) : h
    })
    bodyOut = bodyOut.replace(/https?:\/\/[^\s)>\]"'`]+/g, cleanAdBeaconsFromUrl)

    const hasSec = /\b_(?:t|e|k|c)\d+\b/.test(bodyOut)
    const headers = []
    if (hasSec && !bodyOut.includes(CONTRACT_TAG)) {
      headers.push(CONTRACT_LINE)
    }
    for (const rl of refLines) {
      headers.push(rl)
    }
    const finalOut = headers.length > 0 ? (headers.join('\n') + '\n' + bodyOut) : bodyOut
    return {
      text: finalOut,
      hasSecret: hasSec,
      activeHandles: refLines.length + (hasSec ? 1 : 0)
    }
  }

  function decorateResult(rawInput, out, map) {
    if (typeof out === 'string') {
      const cleanOut = unprotectIdentifiers(out, map)
      if (typeof document !== 'undefined') {
        const wRes = applyBrowserWitnessLaw(cleanOut, map)
        if (tok && typeof tok.estimateTokens === 'function') {
          const netSaved = tok.estimateTokens(rawInput) - tok.estimateTokens(wRes.text)
          if (netSaved <= 0 && !wRes.hasSecret) return rawInput
        }
        return wRes.text
      }
      return cleanOut
    }
    if (out && typeof out === 'object' && typeof out.text === 'string') {
      const copy = Object.assign({}, out)
      copy.text = unprotectIdentifiers(copy.text, map)
      if (typeof document !== 'undefined') {
        const wRes = applyBrowserWitnessLaw(copy.text, map)
        copy.text = wRes.text
        copy.count = wRes.activeHandles
        if (tok && typeof tok.estimateTokens === 'function') {
          const netSaved = tok.estimateTokens(rawInput) - tok.estimateTokens(copy.text)
          if (netSaved <= 0 && !wRes.hasSecret) {
            return { text: rawInput, savedTokens: 0, count: 0 }
          }
          copy.savedTokens = Math.max(0, netSaved)
          copy.mustSend = wRes.hasSecret
        }
        return copy
      }
      if (tok && typeof tok.estimateTokens === 'function') {
        const netSaved = tok.estimateTokens(rawInput) - tok.estimateTokens(copy.text)
        const hasSecret = Boolean(copy.count > 0 && /\b_(?:t|e|k|c)\d+\b/.test(copy.text))
        if (netSaved <= 0 && !hasSecret) {
          return { text: rawInput, savedTokens: 0, count: 0 }
        }
        copy.savedTokens = Math.max(0, netSaved)
        copy.mustSend = hasSecret
      }
      return copy
    }
    return out
  }

  function preScrubDom(rootEl, skipEl) {
    if (!rootEl || typeof document === 'undefined' || !document.createTreeWalker) {
      return
    }
    const walker = document.createTreeWalker(rootEl, typeof NodeFilter !== 'undefined' ? NodeFilter.SHOW_TEXT : 4)
    let node = walker.nextNode()
    while (node) {
      const parent = node.parentElement
      const inSkip = skipEl && parent && (parent === skipEl || (typeof skipEl.contains === 'function' && skipEl.contains(parent)))
      const inEditor = inSkip || (parent && parent.closest('textarea, [contenteditable="true"], script, style, noscript'))
      if (!inEditor && node.nodeValue) {
        let val = node.nodeValue
        if (val.includes(CONTRACT_TAG) || val.includes(REF_TAG)) {
          val = val.replace(STRIP_NODE_RE, '')
        }
        if (val.includes('<_')) {
          val = val.replace(ANGLE_HANDLE_RE, '$' + '1')
        }
        if (val !== node.nodeValue) {
          node.nodeValue = val
        }
      }
      node = walker.nextNode()
    }
  }

  api.cleanAdBeaconsFromUrl = cleanAdBeaconsFromUrl
  for (const key of Object.keys(api)) {
    if (typeof api[key] !== 'function' || key === 'isSecretHandle') {
      continue
    }
    const lower = key.toLowerCase()
    const orig = api[key].bind(api)

    if (lower.startsWith('splice') && !lower.includes('estimate')) {
      api[key] = function wrappedSplice() {
        const args = Array.prototype.slice.call(arguments)
        const rawInput = args.at(0)
        const prot = protectIdentifiers(rawInput)
        args[0] = prot.masked
        const res = orig.apply(null, args)
        if (res && typeof res.then === 'function') {
          return res.then((resolved) => decorateResult(rawInput, resolved, prot.map))
        }
        return decorateResult(rawInput, res, prot.map)
      }
    } else if (lower.includes('estimate')) {
      api[key] = function wrappedEstimate() {
        const args = Array.prototype.slice.call(arguments)
        const rawInput = args.at(0)
        const prot = protectIdentifiers(rawInput)
        args[0] = prot.masked
        const res = orig.apply(null, args)
        if (res && typeof res === 'object' && typeof res.savedTokens === 'number') {
          const copy = Object.assign({}, res)
          const contractCost = typeof document !== 'undefined' ? 28 : 0
          const scaled = Math.round(copy.savedTokens * 0.84) - contractCost
          copy.savedTokens = scaled >= 6 ? scaled : 0
          if (copy.savedTokens === 0) {
            copy.count = 0
          }
          return copy
        }
        return res
      }
    } else if (lower.includes('restore') || lower.includes('rehydrate') || lower.includes('unsplice')) {
      api[key] = function wrappedRestore() {
        const args = Array.prototype.slice.call(arguments)
        const firstArg = args.at(0)
        if (typeof firstArg === 'string') {
          let s = firstArg
          if (s.includes(CONTRACT_TAG) || s.includes(REF_TAG)) {
            s = s.replace(STRIP_LINE_RE, '')
          }
          if (s.includes('<_')) {
            s = s.replace(ANGLE_HANDLE_RE, '$1')
          }
          args[0] = s
        } else if (firstArg && typeof firstArg === 'object' && firstArg.nodeType) {
          preScrubDom(firstArg, args.at(1))
        }
        return orig.apply(null, args)
      }
    }
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

void function attachDlpLookupToSplicer(root) {
  const wb = root && root.Waterbrr ? root.Waterbrr : null
  if (!wb || !wb.splicer || wb.splicer.wbDlpHooked) return
  wb.splicer.wbDlpHooked = true

  if (wb.vault && typeof wb.vault.resetForTests === 'function' && !wb.vault.wbDlpResetWrapped) {
    wb.vault.wbDlpResetWrapped = true
    const origReset = wb.vault.resetForTests.bind(wb.vault)
    wb.vault.resetForTests = function dlpAwareReset() {
      if (wb.dlp && typeof wb.dlp.resetSessionDlp === 'function') {
        wb.dlp.resetSessionDlp()
      }
      return origReset()
    }
  }

  const DLP_FULL_RE = /\b_(?:t|k|e|h|c)\d+\b/g
  const DLP_STREAM_RE = /\b_(?:t|k|e|h|c)\d+(?=\D)/g

  const origRestore = wb.splicer.restoreHandlesInString.bind(wb.splicer)
  wb.splicer.restoreHandlesInString = function dlpAwareRestore(str, opts) {
    const out = origRestore(str, opts)
    const maskSec = Boolean(opts && opts.maskSecrets)
    if (maskSec || !wb.dlp || typeof wb.dlp.lookupSessionHandle !== 'function') {
      return out
    }
    const activeRe = Boolean(opts && opts.streamSafe) ? DLP_STREAM_RE : DLP_FULL_RE
    return String(out || '').replace(activeRe, (h) => {
      const found = wb.dlp.lookupSessionHandle(h)
      return typeof found === 'string' ? found : h
    })
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

void function attachEnterpriseLookupToSplicer(root) {
  const wb = root && root.Waterbrr ? root.Waterbrr : null
  if (!wb || !wb.splicer || wb.splicer.wbEntLookupHooked) return
  wb.splicer.wbEntLookupHooked = true
  const ENT_FULL_RE = /\b_(?:e|k|c)\d+\b/g
  const ENT_STREAM_RE = /\b_(?:e|k|c)\d+(?=\D)/g
  const prevRestore = wb.splicer.restoreHandlesInString.bind(wb.splicer)
  wb.splicer.restoreHandlesInString = function entAwareRestore(str, opts) {
    if (Boolean(opts && opts.maskSecrets)) return prevRestore(str, opts)
    let stage = String(str || '')
    if (wb.enterpriseDlp && typeof wb.enterpriseDlp.lookupPiiHandle === 'function') {
      const activeRe = Boolean(opts && opts.streamSafe) ? ENT_STREAM_RE : ENT_FULL_RE
      stage = stage.replace(activeRe, (h) => {
        const found = wb.enterpriseDlp.lookupPiiHandle(h)
        return typeof found === 'string' ? found : h
      })
    }
    return prevRestore(stage, opts)
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
}()
/* wb-iife-scope-guard-close */
/* wb-url-tracker-and-cred-guard */
void function wbInstallSplicerUrlHygiene() {
  const sp = globalThis.Waterbrr && globalThis.Waterbrr.splicer
  if (!sp || sp.__wbUrlHygieneReady) return
  const AD_TRACKER_KEY_RE = /^(?:utm_[a-z0-9_]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|_hsenc|_hsmi|igshid)$/i
  const EMBED_SECRET_IN_URL_RE = /(?:sk-(?:proj-|ant-|live-|test-)[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{22,}|xox[baprs]-[A-Za-z0-9-]{16,}|(?:AKIA|ASIA)[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{32,}|eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})/g

  function preCleanUrlsForSplice(rawText, vaultObj, allowCommit, stripTrackers) {
    if (typeof rawText !== 'string' || rawText.indexOf('http') === -1) {
      return { text: rawText, secretHits: 0, trackerCut: false }
    }
    let secretHits = 0
    let trackerCut = false
    const cleaned = rawText.replace(/https?:\/\/[^\s"'<>)\]]+/gi, (rawUrl) => {
      if (/^https:\/\/(?:hooks\.slack\.com\/services\/|(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/)/i.test(rawUrl)) {
        return rawUrl
      }
      let cur = rawUrl.replace(EMBED_SECRET_IN_URL_RE, (cred) => {
        secretHits += 1
        if (allowCommit && vaultObj && typeof vaultObj.getOrCreateHandle === 'function') {
          return vaultObj.getOrCreateHandle('k', cred)
        }
        return '_k1'
      })
      if (!stripTrackers || cur.indexOf('?') === -1) return cur
      const qPos = cur.indexOf('?')
      const hPos = cur.indexOf('#', qPos)
      const base = cur.slice(0, qPos)
      const queryPart = hPos === -1 ? cur.slice(qPos + 1) : cur.slice(qPos + 1, hPos)
      const hashPart = hPos === -1 ? '' : cur.slice(hPos)
      const pairs = queryPart.split('&')
      const kept = []
      let pIdx = 0
      while (pIdx < pairs.length) {
        const pair = pairs[pIdx]
        const eq = pair.indexOf('=')
        const kName = (eq === -1 ? pair : pair.slice(0, eq)).trim()
        if (kName && AD_TRACKER_KEY_RE.test(kName)) {
          trackerCut = true
        } else if (kName) {
          kept.push(pair)
        }
        pIdx += 1
      }
      return (kept.length > 0 ? base + '?' + kept.join('&') : base) + hashPart
    })
    return { text: cleaned, secretHits, trackerCut }
  }

  const spKeys = Object.keys(sp)
  let sIdx = 0
  while (sIdx < spKeys.length) {
    const fnName = spKeys[sIdx]
    if (typeof sp[fnName] === 'function' && !/^(?:restore|rehydrate|unmask|expand|decode|reset|is|has|get|set)/i.test(fnName)) {
      const origFn = sp[fnName].bind(sp)
      sp[fnName] = function wbUrlGuardedSpliceEntry(text, arg2, arg3) {
        if (typeof text !== 'string') return origFn(text, arg2, arg3)
        const vCandidate = (arg2 && typeof arg2.getOrCreateHandle === 'function')
          ? arg2
          : ((arg2 && arg2.vault) || (arg3 && arg3.vault) || (globalThis.Waterbrr && globalThis.Waterbrr.vault) || null)
        const optsCandidate = (arg2 && typeof arg2.getOrCreateHandle !== 'function' && typeof arg2 === 'object')
          ? arg2
          : ((arg3 && typeof arg3 === 'object') ? arg3 : {})
        const allowCommit = !(optsCandidate.commit === false || optsCandidate.dryRun === true)
        const isSafe = optsCandidate.mode === 'safe'
        const pre = preCleanUrlsForSplice(text, vCandidate, allowCommit, !isSafe)
        const res = origFn(pre.text, arg2, arg3)
        if (typeof res === 'string') return res
        if (res && typeof res === 'object' && (pre.secretHits > 0 || pre.trackerCut)) {
          const tok = globalThis.Waterbrr && globalThis.Waterbrr.tokenizer
          if (typeof res.text === 'string' && tok && typeof tok.estimateTokens === 'function') {
            const rawTok = tok.estimateTokens(text)
            const outTok = tok.estimateTokens(res.text)
            if (typeof res.savedTokens === 'number') {
              res.savedTokens = Math.max(res.savedTokens, Math.max(0, rawTok - outTok))
            }
          }
          if (pre.secretHits > 0) {
            if (typeof res.secretCount === 'number') res.secretCount += pre.secretHits
            if (typeof res.secretsProtected === 'number') res.secretsProtected += pre.secretHits
            if (typeof res.vaultedCount === 'number') res.vaultedCount += pre.secretHits
            if (typeof res.text === 'string' && res.text.indexOf('_k') !== -1 && res.text.indexOf('[Handles ') === -1) {
              res.text = '[Handles _u1/_k1/_t1/_e1/_c1: keep exact]\n' + res.text
            }
          }
        }
        return res
      }
    }
    sIdx += 1
  }
  sp.__wbUrlHygieneReady = true
}()
