void function initWaterbrrChrysalis(root) {
  if (!root) {
    return
  }
  root.Waterbrr = root.Waterbrr || {}

  function createUndoManager() {
    let uState = null
    return {
      armPreTrim(rawText) {
        if (typeof rawText !== 'string' || !rawText.trim()) {
          return false
        }
        uState = { originalText: rawText, trimmedText: null, committed: false }
        return true
      },
      commitPostTrim(currentText) {
        if (!uState || typeof currentText !== 'string' || currentText === uState.originalText || !currentText.trim()) {
          return false
        }
        uState.trimmedText = currentText
        uState.committed = true
        return true
      },
      setDirectUndo(originalText, currentText) {
        if (typeof originalText !== 'string') {
          return false
        }
        uState = { originalText, trimmedText: typeof currentText === 'string' ? currentText : '', committed: true }
        return true
      },
      canUndo(currentEditorText) {
        if (!uState || !uState.committed) {
          return false
        }
        if (typeof currentEditorText === 'string' && uState.trimmedText !== null) {
          if (currentEditorText.trim() === '' && uState.trimmedText.trim() !== '') {
            uState = null
            return false
          }
        }
        return true
      },
      popUndo() {
        if (!uState || !uState.committed) {
          return null
        }
        const restored = uState.originalText
        uState = null
        return restored
      },
      clear() {
        uState = null
      }
    }
  }

  root.Waterbrr.createUndoManager = createUndoManager
  root.Waterbrr.undoManager = createUndoManager()

  const FENCE = String.fromCharCode(96, 96, 96)
  const CODE_BLOCK_RE = new RegExp(FENCE + '([a-zA-Z0-9_+-]*)\\s*\\r?\\n([\\s\\S]*?)\\r?\\n' + FENCE, 'g')
  const PLEASANTRY_RE = /^(?:certainly|sure|of course|absolutely|great question|good catch|great catch|you're welcome|happy to help|i'd be (?:happy|glad|delighted)|i would be (?:happy|glad|delighted)|apologies for|i apologize for|sorry about|here(?:'s| is) the (?:updated|revised|fixed|complete|full)|let me know if you(?:'d| would| need| have)|feel free to ask|hope this helps|if you have any other questions|if you tell me the exact)[^.!?\n]*[.!?:]?$/i
  const CONSTRAINT_RE = /\b(?:never|not|no\s+longer|must|must\s+not|cannot|can't|won't|shouldn't|unless|forbidden|prohibited|strictly|except|without|zero|always|require|required|ensure)\b/i
  const METRIC_RE = /\b\d+(?:\.\d+)?\s*(?:%|ms|s|sec|req|rps|mb|gb|kb|usd|sgd|c|f|km|mm|\$)|\b\d{1,2}:\d{2}\b|_[a-z]\d+\b/i
  const CAPSULE_HEAD_RE = /^\[(?:Chrysalis Compacted Thread|Thread Capsule):/i

  const ENT_AMP = new RegExp('&amp\\x3b', 'gi')
  const ENT_LT = new RegExp('&lt\\x3b', 'gi')
  const ENT_GT = new RegExp('&gt\\x3b', 'gi')
  const ENT_QUOT = new RegExp('&quot\\x3b', 'gi')
  const ENT_NBSP = new RegExp('&(?:nbsp|#160)\\x3b', 'gi')

  function estimateTok(text) {
    const wb = root.Waterbrr || {}
    if (wb.tokenizer && typeof wb.tokenizer.estimateTokens === 'function') {
      return wb.tokenizer.estimateTokens(text)
    }
    return text ? Math.ceil(text.length / 4) : 0
  }

  function decodeHtmlText(rawHtml) {
    const withNewlines = String(rawHtml || '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(?:p|div|pre|li|tr|h[1-6])>/gi, '\n')
      .replace(/<pre\b[^>]*><code\b[^>]*class=["'][^"']*language-([a-z0-9_+-]+)[^"']*["'][^>]*>([\s\S]*?)<\/code><\/pre>/gi, (m, lang, inner) => {
        return '\n' + FENCE + lang + '\n' + inner.replace(/<[^>]+>/g, '') + '\n' + FENCE + '\n'
      })
      .replace(/<pre\b[^>]*>([\s\S]*?)<\/pre>/gi, (m, inner) => {
        return '\n' + FENCE + '\n' + inner.replace(/<[^>]+>/g, '') + '\n' + FENCE + '\n'
      })
      .replace(/<[^>]+>/g, '')
    return withNewlines
      .replace(ENT_NBSP, ' ')
      .replace(ENT_LT, '<')
      .replace(ENT_GT, '>')
      .replace(ENT_QUOT, '"')
      .replace(ENT_AMP, '&')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  }

  function extractNodeMarkdownText(node) {
    if (!node) {
      return ''
    }
    if (!node.querySelectorAll) {
      return String(node.textContent || '')
        .replace(/(?:^|\n)\s*(?:#{1,6}\s*)?(?:You said|Gemini said|ChatGPT said)\s*(?=\n|$)/gi, '\n')
        .replace(/^\s*(?:You said|Gemini said|ChatGPT said)\s+/gi, '')
        .trim()
    }
    if (typeof node.cloneNode !== 'function') {
      return String(node.innerText || node.textContent || '').trim()
    }
    const clone = node.cloneNode(true)
    const noisy = clone.querySelectorAll('button, svg, style, script, nav, mat-icon, source-footnote, .source-inline-chip, [aria-hidden="true"]')
    let nIdx = 0
    while (nIdx < noisy.length) {
      noisy[nIdx].remove()
      nIdx += 1
    }
    const lis = clone.querySelectorAll('li')
    let lIdx = 0
    while (lIdx < lis.length) {
      lis[lIdx].textContent = '\n- ' + String(lis[lIdx].textContent || '').trim() + '\n'
      lIdx += 1
    }
    const srLabels = clone.querySelectorAll('.visually-hidden, .cdk-visually-hidden')
    let sIdx = 0
    while (sIdx < srLabels.length) {
      srLabels[sIdx].remove()
      sIdx += 1
    }
    const blocks = clone.querySelectorAll('p, div, section, h1, h2, h3, h4, tr')
    let bIdx = 0
    const docRef = (clone && clone.ownerDocument) || (typeof document !== 'undefined' ? document : null)
    while (bIdx < blocks.length) {
      if (docRef && typeof docRef.createTextNode === 'function') {
        blocks[bIdx].appendChild(docRef.createTextNode('\n'))
      }
      bIdx += 1
    }
    const pres = clone.querySelectorAll('pre')
    let pIdx = 0
    while (pIdx < pres.length) {
      const pre = pres[pIdx]
      const codeEl = pre.querySelector('code')
      let lang = ''
      if (codeEl && codeEl.className) {
        const lm = String(codeEl.className).match(/language-([a-z0-9_+-]+)/i)
        if (lm) {
          lang = lm.at(1)
        }
      }
      const rawCode = (codeEl ? codeEl.textContent : pre.textContent) || ''
      pre.textContent = '\n' + FENCE + lang + '\n' + rawCode.trim() + '\n' + FENCE + '\n'
      pIdx += 1
    }
    return String(clone.textContent || '')
      .replace(/(?:^|\n)\s*(?:#{1,6}\s*)?(?:You said|Gemini said|ChatGPT said)\s*(?=\n|$)/gi, '\n')
      .replace(/^\s*(?:You said|Gemini said|ChatGPT said)\s+/gi, '')
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n\s*\n+/g, '\n')
      .trim()
  }

  function filterTopLevelNodes(nodeList) {
    const arr = Array.from(nodeList || []).filter((el) => !el.closest || !el.closest('#waterbrr-host'))
    return arr.filter((el, idx) => {
      let j = 0
      while (j < arr.length) {
        if (j !== idx && arr[j].contains && arr[j].contains(el)) {
          return false
        }
        j += 1
      }
      return true
    })
  }

  function extractThreadTurns(doc, hostHint) {
    if (!doc || typeof doc.querySelectorAll !== 'function') {
      return []
    }
    const host = String(hostHint || '').toLowerCase()
    const turns = []

    const gptNodes = filterTopLevelNodes(doc.querySelectorAll('[data-message-author-role="user"], [data-message-author-role="assistant"]'))
    if (gptNodes.length > 0) {
      for (const el of gptNodes) {
        const role = el.getAttribute('data-message-author-role') === 'user' ? 'user' : 'assistant'
        const text = extractNodeMarkdownText(el)
        if (text) {
          turns.push({ role, text })
        }
      }
      return turns
    }

    if (host.includes('claude') || doc.querySelector('[data-testid="user-message"]')) {
      const claudeNodes = filterTopLevelNodes(doc.querySelectorAll('[data-testid="user-message"], .font-claude-message, [data-testid="assistant-message"]'))
      for (const el of claudeNodes) {
        const isUser = el.getAttribute('data-testid') === 'user-message'
        const text = extractNodeMarkdownText(el)
        if (text) {
          turns.push({ role: isUser ? 'user' : 'assistant', text })
        }
      }
      if (turns.length > 0) {
        return turns
      }
    }

    const gemPrimary = filterTopLevelNodes(doc.querySelectorAll('user-query, model-response, [data-wb-turn-role]'))
    const gemSource = gemPrimary.length >= 2
      ? gemPrimary
      : filterTopLevelNodes(doc.querySelectorAll('.user-query-container, .user-query-bubble-with-background, .query-text, message-content, .model-response-text, .markdown-main-panel'))

    for (const el of gemSource) {
      const tag = String(el.tagName || '').toLowerCase()
      const cls = String(el.className || '').toLowerCase()
      const attrRole = el.getAttribute ? el.getAttribute('data-wb-turn-role') : ''
      const hasQueryChild = Boolean(el.querySelector && el.querySelector('.user-query-container, .user-query-bubble-with-background, .query-text'))
      const isUser = attrRole === 'user' || tag === 'user-query' || cls.includes('query') || hasQueryChild
      const role = isUser ? 'user' : 'assistant'
      const text = extractNodeMarkdownText(el)
      if (text) {
        if (turns.length > 0 && turns[turns.length - 1].role === role && turns[turns.length - 1].text === text) {
          continue
        }
        turns.push({ role, text })
      }
    }
    return turns
  }

  function extractTurnsFromHtml(htmlString) {
    if (!htmlString || typeof htmlString !== 'string') {
      return []
    }
    const turns = []
    const gptRe = /<([a-z0-9-]+)\b[^>]*data-message-author-role=["'](user|assistant)["'][^>]*>([\s\S]*?)<\/\1>/gi
    let m = gptRe.exec(htmlString)
    while (m !== null) {
      const txt = decodeHtmlText(m.at(3))
      if (txt) {
        turns.push({ role: m.at(2).toLowerCase(), text: txt })
      }
      m = gptRe.exec(htmlString)
    }
    if (turns.length > 0) {
      return turns
    }

    const claudeRe = /<([a-z0-9-]+)\b[^>]*(?:data-testid=["'](user-message|assistant-message)["']|class=["'][^"']*(font-claude-message)[^"']*["'])[^>]*>([\s\S]*?)<\/\1>/gi
    let cm = claudeRe.exec(htmlString)
    while (cm !== null) {
      const role = cm.at(2) === 'user-message' ? 'user' : 'assistant'
      const txt = decodeHtmlText(cm.at(4))
      if (txt) {
        turns.push({ role, text: txt })
      }
      cm = claudeRe.exec(htmlString)
    }
    if (turns.length > 0) {
      return turns
    }

    const gemRe = /<(user-query|model-response)\b[^>]*>([\s\S]*?)<\/\1>/gi
    let gm = gemRe.exec(htmlString)
    while (gm !== null) {
      const role = gm.at(1).toLowerCase() === 'user-query' ? 'user' : 'assistant'
      const txt = decodeHtmlText(gm.at(2))
      if (txt) {
        turns.push({ role, text: txt })
      }
      gm = gemRe.exec(htmlString)
    }
    return turns
  }

  function computeCodeSignature(lang, codeBody) {
    const clean = String(codeBody || '').trim()
    const defMatch = clean.match(/(?:^|\n)\s*(?:async\s+)?(?:def|function|fn)\s+([A-Za-z_]\w*)/)
    if (defMatch) {
      return 'fn:' + defMatch.at(1)
    }
    const clsMatch = clean.match(/(?:^|\n)\s*(?:export\s+)?class\s+([A-Za-z_]\w*)/)
    if (clsMatch) {
      return 'cls:' + clsMatch.at(1)
    }
    const sqlMatch = clean.match(/\bCREATE\s+TABLE(?:\s+IF\s+NOT\s+EXISTS)?\s+([A-Za-z_]\w*)/i)
    if (sqlMatch) {
      return 'sql:' + sqlMatch.at(1).toLowerCase()
    }
    const toonMatch = clean.match(/^([A-Za-z_]\w*)\[\d+(?:\/\d+)?\]\{([^}\n]+)\}:/)
    if (toonMatch) {
      return 'toon:' + toonMatch.at(1) + ':' + toonMatch.at(2)
    }
    return ''
  }

  function extractCodeIdentSet(codeBody) {
    const words = String(codeBody || '').toLowerCase().match(/[a-z_][a-z0-9_]{2,36}/g) || []
    return new Set(words)
  }

  function setOverlapCoeff(setA, setB) {
    if (!setA || !setB || setA.size === 0 || setB.size === 0) {
      return 0
    }
    let inter = 0
    const smaller = setA.size <= setB.size ? setA : setB
    const larger = setA.size <= setB.size ? setB : setA
    for (const item of smaller) {
      if (larger.has(item)) {
        inter += 1
      }
    }
    return inter / Math.min(setA.size, setB.size)
  }

  function stripPleasantries(prose) {
    const lines = String(prose || '').split('\n')
    const outLines = []
    for (const rawLine of lines) {
      const trimmed = rawLine.trim()
      if (!trimmed) {
        continue
      }
      const sents = trimmed.split(/(?<=[.!?])\s+/)
      const keptSents = []
      for (const s of sents) {
        const st = s.trim()
        if (st && !PLEASANTRY_RE.test(st)) {
          keptSents.push(st)
        }
      }
      if (keptSents.length > 0) {
        outLines.push(keptSents.join(' '))
      }
    }
    return outLines.join('\n')
  }

  function distillAssistantReply(text, maxUnits) {
    if (!text) {
      return ''
    }
    const rawUnits = []
    for (const ln of text.split('\n')) {
      const cleanLn = ln.replace(/^[-*•o]\s+/, '').trim()
      if (!cleanLn) {
        continue
      }
      const subSents = cleanLn.split(/(?<=[.!?])\s+/)
      for (const ss of subSents) {
        const st = ss.trim()
        if (st && !PLEASANTRY_RE.test(st)) {
          rawUnits.push(st)
        }
      }
    }
    if (rawUnits.length === 0) {
      return ''
    }
    const cap = maxUnits || 3
    if (rawUnits.length <= cap && text.length <= 160) {
      return rawUnits.join(' ')
    }
    const scored = rawUnits.map((u, idx) => {
      let sc = idx === 0 ? 1.6 : (idx === rawUnits.length - 1 ? 1.2 : 0.4)
      if (CONSTRAINT_RE.test(u)) {
        sc += 2.2
      }
      if (METRIC_RE.test(u)) {
        sc += 1.1
      }
      if (u.endsWith(':')) {
        sc -= 1.2
      }
      return { idx, u, sc }
    })
    const picked = scored.slice().sort((a, b) => b.sc - a.sc).slice(0, cap).sort((a, b) => a.idx - b.idx)
    return picked.map((p) => p.u).join(' | ')
  }

  function parsePriorCapsuleGoal(firstTurnText) {
    if (!CAPSULE_HEAD_RE.test(firstTurnText.trim())) {
      return null
    }
    const goalMatch = firstTurnText.match(/(?:## Goal\s*\n|Q:\s*)([\s\S]*?)(?=\n## |\nA: |\n*$)/)
    const constraintsMatch = firstTurnText.match(/## Constraints & Decisions\s*\n([\s\S]*?)(?=\n## |\n*$)/)
    return {
      goal: goalMatch ? goalMatch.at(1).trim() : '',
      priorConstraints: constraintsMatch
        ? constraintsMatch.at(1).split('\n').map((l) => l.replace(/^-\s*/, '').trim()).filter(Boolean)
        : []
    }
  }

  function tightenBlock(text, ratioHint) {
    const wb = root.Waterbrr || {}
    if (!text || text.split(/\s+/).length < 40 || !wb.pruner || typeof wb.pruner.pruneText !== 'function') {
      return text
    }
    const res = wb.pruner.pruneText(text, { ratio: ratioHint || 0.35 })
    return typeof res === 'string' ? res : (res && res.text ? res.text : text)
  }

  function consolidateTurns(turns, opts) {
    if (!Array.isArray(turns)) {
      return { capsule: '', changed: false, savedTokens: 0, beforeTokens: 0, afterTokens: 0, turnCount: 0 }
    }
    const validTurns = []
    for (const t of turns) {
      if (t && typeof t.text === 'string' && t.text.trim()) {
        const r = t.role === 'user' ? 'user' : 'assistant'
        validTurns.push({ role: r, text: t.text.replace(/\r\n/g, '\n').trim() })
      }
    }
    const minTurns = opts && typeof opts.minTurns === 'number' ? opts.minTurns : 4
    const serializedRaw = validTurns.map((t) => t.role.toUpperCase() + ': ' + t.text).join('\n\n')
    const beforeTokens = estimateTok(serializedRaw)

    if (validTurns.length < minTurns) {
      return { capsule: '', changed: false, savedTokens: 0, beforeTokens, afterTokens: beforeTokens, turnCount: validTurns.length }
    }

    const wb = root.Waterbrr || {}
    const codeEntries = []
    const dataBlocks = []
    const proseByTurn = []

    let tIdx = 0
    while (tIdx < validTurns.length) {
      let work = validTurns[tIdx].text
      if (!opts?.preserveStructured && wb.chromamorph && typeof wb.chromamorph.transcodeInPrompt === 'function') {
        const cm = wb.chromamorph.transcodeInPrompt(work)
        if (cm && cm.changed) {
          work = cm.text
        }
      }

      work = work.replace(/((?:^meta:\s+[^\n]+\n)?^[A-Za-z_]\w*\[\d+(?:\/\d+)?\]\{[^}\n]+\}:(?:\n(?![\n])[^\n]+)+(?:\n\[Exact (?:dataset )?stats[^\n]+\])?)/gm, (toonMatch) => {
        const sig = computeCodeSignature('toon', toonMatch) || ('toon_' + dataBlocks.length)
        dataBlocks.push({ turnIdx: tIdx, sig, body: toonMatch.trim() })
        return ''
      })

      const proseOnly = work.replace(CODE_BLOCK_RE, (full, lang, inner) => {
        const trimmedCode = String(inner || '').replace(/\n$/, '')
        if (!trimmedCode) {
          return ''
        }
        const normLang = String(lang || '').trim().toLowerCase()
        const sig = computeCodeSignature(normLang, trimmedCode)
        const idents = extractCodeIdentSet(trimmedCode)
        codeEntries.push({
          turnIdx: tIdx,
          lang: normLang,
          sig,
          idents,
          body: trimmedCode
        })
        return ''
      })

      const cleanedProse = validTurns[tIdx].role === 'assistant' ? stripPleasantries(proseOnly) : proseOnly.trim()
      proseByTurn.push({ role: validTurns[tIdx].role, text: cleanedProse })
      tIdx += 1
    }

    const survivingCode = []
    let cIdx = 0
    while (cIdx < codeEntries.length) {
      const cur = codeEntries[cIdx]
      let superseded = false
      let laterIdx = cIdx + 1
      while (laterIdx < codeEntries.length) {
        const nxt = codeEntries[laterIdx]
        const sameLang = !cur.lang || !nxt.lang || cur.lang === nxt.lang
        const sameSig = Boolean(cur.sig && nxt.sig && cur.sig === nxt.sig)
        const highOverlap = !cur.sig && !nxt.sig && cur.idents.size >= 5 && nxt.idents.size >= 5 && setOverlapCoeff(cur.idents, nxt.idents) >= 0.78
        if (sameLang && (cur.body === nxt.body || sameSig || highOverlap)) {
          superseded = true
          break
        }
        laterIdx += 1
      }
      if (!superseded) {
        survivingCode.push(cur)
      }
      cIdx += 1
    }

    const survivingData = []
    let dIdx = 0
    while (dIdx < dataBlocks.length) {
      const curD = dataBlocks[dIdx]
      let dupLater = false
      let k = dIdx + 1
      while (k < dataBlocks.length) {
        if (dataBlocks[k].body === curD.body) {
          dupLater = true
          break
        }
        k += 1
      }
      if (!dupLater) {
        survivingData.push(curD)
      }
      dIdx += 1
    }

    const priorParsed = parsePriorCapsuleGoal(validTurns.at(0).text)
    let goalText = ''
    const constraintList = []
    const constraintSets = []

    function addConstraintIfUnique(lineStr) {
      const cleanC = lineStr.replace(/^[-*•o]\s*/, '').replace(/\s+/g, ' ').trim()
      if (!cleanC || cleanC.length < 10 || cleanC.length > 300 || PLEASANTRY_RE.test(cleanC)) {
        return
      }
      const wordSet = extractCodeIdentSet(cleanC)
      for (const existingSet of constraintSets) {
        if (wordSet.size >= 4 && setOverlapCoeff(wordSet, existingSet) >= 0.8) {
          return
        }
      }
      constraintSets.push(wordSet)
      constraintList.push(cleanC)
    }

    if (priorParsed) {
      goalText = priorParsed.goal
      for (const pc of priorParsed.priorConstraints) {
        addConstraintIfUnique(pc)
      }
    } else {
      const firstUser = proseByTurn.find((p) => p.role === 'user' && p.text)
      if (firstUser) {
        goalText = tightenBlock(firstUser.text, 0.45)
      }
    }

    const isShortLightChat = validTurns.length <= 4 && survivingCode.length === 0 && survivingData.length === 0 && !priorParsed && beforeTokens < 420
    let capsule = ''

    if (isShortLightChat) {
      const leanLines = ['[Thread Capsule: ' + validTurns.length + ' turns]']
      if (goalText) {
        leanLines.push('Q: ' + goalText)
      }
      let sIdx = 1
      while (sIdx < proseByTurn.length) {
        const pt = proseByTurn[sIdx]
        if (pt.text) {
          if (pt.role === 'user') {
            leanLines.push('Q: ' + tightenBlock(pt.text, 0.5))
          } else {
            const capCnt = sIdx === proseByTurn.length - 1 ? 2 : 1
            const dist = distillAssistantReply(pt.text, capCnt)
            if (dist) {
              leanLines.push('A: ' + dist)
            }
          }
        }
        sIdx += 1
      }
      capsule = leanLines.join('\n').trim()
    } else {
      const tailStart = Math.max(1, proseByTurn.length - 2)
      let mIdx = 1
      while (mIdx < tailStart) {
        const entry = proseByTurn[mIdx]
        if (entry.text) {
          const sents = entry.text.replace(/\n+/g, ' ').split(/(?<=[.!?])\s+/)
          for (const s of sents) {
            const st = s.trim()
            if (!st) {
              continue
            }
            if (entry.role === 'user' && (CONSTRAINT_RE.test(st) || METRIC_RE.test(st))) {
              addConstraintIfUnique(st)
            } else if (entry.role === 'assistant' && /_[a-z]\d+\b/.test(st)) {
              addConstraintIfUnique(st)
            } else if (entry.role === 'assistant' && /\b(?:root\s+cause|caused\s+by|fixed\s+by|must\s+never|strictly\s+forbidden)\b/i.test(st)) {
              addConstraintIfUnique(st)
            }
          }
        }
        mIdx += 1
      }

      const cappedConstraints = constraintList.slice(-12)
      const recentLines = []
      let rIdx = tailStart
      while (rIdx < proseByTurn.length) {
        const rt = proseByTurn[rIdx]
        if (rt.text) {
          const compactRecent = rt.role === 'assistant'
            ? distillAssistantReply(tightenBlock(rt.text, 0.35), 3)
            : tightenBlock(rt.text, 0.45)
          if (compactRecent) {
            recentLines.push((rt.role === 'user' ? 'User: ' : 'Assistant: ') + compactRecent)
          }
        }
        rIdx += 1
      }

      const sections = ['[Chrysalis Compacted Thread: ' + validTurns.length + ' turns -> state capsule]']
      if (goalText) {
        sections.push('## Goal\n' + goalText)
      }
      if (cappedConstraints.length > 0) {
        sections.push('## Constraints & Decisions\n' + cappedConstraints.map((c) => '- ' + c).join('\n'))
      }
      if (survivingData.length > 0 || survivingCode.length > 0) {
        const codeBlocksFormatted = []
        for (const d of survivingData) {
          codeBlocksFormatted.push(d.body)
        }
        for (const c of survivingCode) {
          codeBlocksFormatted.push(FENCE + c.lang + '\n' + c.body + '\n' + FENCE)
        }
        sections.push('## Active Code & Data\n' + codeBlocksFormatted.join('\n\n'))
      }
      if (recentLines.length > 0) {
        sections.push('## Latest Context\n' + recentLines.join('\n'))
      }
      capsule = sections.join('\n\n').trim()
    }

    const afterTokens = estimateTok(capsule)
    const savedTokens = beforeTokens - afterTokens
    const minSave = opts && typeof opts.minSavedTokens === 'number' ? opts.minSavedTokens : 12

    if (savedTokens < minSave) {
      return { capsule: '', changed: false, savedTokens: 0, beforeTokens, afterTokens: beforeTokens, turnCount: validTurns.length }
    }

    return {
      capsule,
      changed: true,
      savedTokens,
      beforeTokens,
      afterTokens,
      reductionRatio: beforeTokens > 0 ? savedTokens / beforeTokens : 0,
      turnCount: validTurns.length
    }
  }

  function inspectCurrentThread(doc, hostHint, opts) {
    const turns = extractThreadTurns(doc, hostHint)
    if (turns.length < 2) {
      return { eligible: false, turnCount: turns.length, savedTokens: 0 }
    }
    const res = consolidateTurns(turns, Object.assign({ minTurns: 2, minSavedTokens: 10 }, opts || {}))
    return {
      eligible: res.changed,
      turnCount: res.turnCount,
      beforeTokens: res.beforeTokens,
      afterTokens: res.afterTokens,
      savedTokens: res.savedTokens,
      reductionPct: Math.max(1, Math.round((res.reductionRatio || 0) * 100)),
      capsule: res.capsule
    }
  }

  root.Waterbrr.chrysalis = {
    _v072: true,
    extractThreadTurns,
    extractTurnsFromHtml,
    consolidateTurns,
    inspectCurrentThread
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

void function attachChrysalisModeTiersV13(root) {
  const wb = root && root.Waterbrr ? root.Waterbrr : null
  if (!wb || !wb.chrysalis || wb.chrysalis.wbChrysalisMaxV13) return
  wb.chrysalis.wbChrysalisMaxV13 = true

  const FENCE_MARK = String.fromCharCode(96, 96, 96)
  const tokEst = (s) => (wb.tokenizer && typeof wb.tokenizer.estimateTokens === 'function'
    ? wb.tokenizer.estimateTokens(s)
    : Math.max(1, Math.ceil(String(s || '').length / 4)))

  function tightenCapsuleForMax(capsuleStr) {
    if (typeof capsuleStr !== 'string' || !capsuleStr.trim()) return capsuleStr
    const segments = capsuleStr.split(new RegExp('(' + FENCE_MARK + '[\\s\\S]*?' + FENCE_MARK + ')', 'g'))
    let idx = -1
    while ((idx += 1) < segments.length) {
      const seg = segments.at(idx)
      if (!seg || seg.startsWith(FENCE_MARK)) continue
      const compactSeg = seg
        .replace(/\[Chrysalis Compacted Thread:\s*(\d+)\s*turns[^\]]*\]/gi, '[Capsule $1t]')
        .replace(/\[Thread Capsule:\s*(\d+)\s*turns\]/gi, '[Capsule $1t]')
        .replace(/\[THREAD CAPSULE[^\]]*\]:?/gi, '[Capsule]:')
        .replace(/## Constraints & Decisions/gi, '## Rules')
        .replace(/## Active Code & Data/gi, '## Code')
        .replace(/## Latest Context/gi, '## Latest')
        .replace(/\bUser:\s+/g, 'U: ')
        .replace(/\bAssistant:\s+/g, 'A: ')
        .replace(/\b(?:Start with|Locked in:|Added automatic)\s+/gi, '')
        .replace(/\b(?:at all times|in order to|for a period of)\b/gi, '')
        .replace(/\b(?:the|a|an)\s+(?=[a-z]{4,})/gi, '')
        .replace(/[ \t]{2,}/g, ' ')
      segments.splice(idx, 1, compactSeg)
    }
    return segments.join('')
  }

  if (typeof wb.chrysalis.consolidateTurns === 'function') {
    const origConsolidate = wb.chrysalis.consolidateTurns.bind(wb.chrysalis)
    wb.chrysalis.consolidateTurns = function modeAwareConsolidateTurns(turns, opts) {
      const base = origConsolidate(turns, opts)
      if (!base || !base.changed || !opts || String(opts.mode || '').toLowerCase() !== 'max') return base
      const tighter = tightenCapsuleForMax(base.capsule)
      const oldTok = tokEst(base.capsule)
      const newTok = tokEst(tighter)
      if (newTok >= oldTok) return base
      const beforeT = typeof base.beforeTokens === 'number' ? base.beforeTokens : (oldTok + (base.savedTokens || 0))
      const savedT = Math.max(0, beforeT - newTok)
      return Object.assign({}, base, {
        capsule: tighter,
        afterTokens: newTok,
        savedTokens: savedT,
        reductionRatio: beforeT > 0 ? (savedT / beforeT) : base.reductionRatio
      })
    }
  }

  if (typeof wb.chrysalis.inspectCurrentThread === 'function') {
    const origInspect = wb.chrysalis.inspectCurrentThread.bind(wb.chrysalis)
    wb.chrysalis.inspectCurrentThread = function modeAwareInspectThread(doc, host, opts) {
      const aud = origInspect(doc, host, opts)
      if (!aud || !aud.capsule || !opts || String(opts.mode || '').toLowerCase() !== 'max') return aud
      const tighter = tightenCapsuleForMax(aud.capsule)
      const oldTok = tokEst(aud.capsule)
      const newTok = tokEst(tighter)
      if (newTok >= oldTok) return aud
      const delta = oldTok - newTok
      const newSaved = (aud.savedTokens || 0) + delta
      const totalOrig = newTok + newSaved
      return Object.assign({}, aud, {
        capsule: tighter,
        savedTokens: newSaved,
        reductionPct: totalOrig > 0 ? Math.round((newSaved / totalOrig) * 100) : aud.reductionPct
      })
    }
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

/* wb-v180-multihost-chrysalis-start */
void function attachMultiHostTurnExtractorV18(root) {
  const wb = root && root.Waterbrr
  if (!wb || !wb.chrysalis || wb.chrysalis.__wbMultiHostV18) return
  wb.chrysalis.__wbMultiHostV18 = true
  const origExtract = wb.chrysalis.extractThreadTurns.bind(wb.chrysalis)
  wb.chrysalis.extractThreadTurns = function multiHostExtract(doc, hostHint) {
    const base = origExtract(doc, hostHint)
    if (base && base.length >= 2) return base
    if (!doc || typeof doc.querySelectorAll !== 'function') return base || []
    const nodes = Array.from(doc.querySelectorAll('ms-chat-turn, [data-testid*="user-message" i], [data-testid*="bot-message" i], .ds-markdown'))
    if (nodes.length < 2) return base || []
    const turns = []
    let i = 0
    while (i < nodes.length) {
      const el = nodes[i]
      const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim()
      if (txt) {
        const meta = String((el.getAttribute && (el.getAttribute('data-testid') || el.getAttribute('class'))) || '').toLowerCase()
        turns.push({ role: (meta.includes('user') || (i % 2 === 0 && !meta.includes('ds-markdown'))) ? 'user' : 'assistant', text: txt })
      }
      i += 1
    }
    return turns.length >= 2 ? turns : (base || [])
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
/* wb-v180-multihost-chrysalis-end */
