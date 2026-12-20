void function initWaterbrrChrysalis(root) {
  if (!root) {
    return
  }
  root.Waterbrr = root.Waterbrr || {}
  root._wbShadowRoots = root._wbShadowRoots || []

  if (typeof Element !== 'undefined' && Element.prototype && Element.prototype.attachShadow && !Element.prototype._wbHookedShadow) {
    const origAttach = Element.prototype.attachShadow
    Element.prototype.attachShadow = function wbAttachShadowWrap(init) {
      const sr = origAttach.call(this, init)
      if (root._wbShadowRoots.indexOf(sr) === -1) {
        root._wbShadowRoots.push(sr)
      }
      return sr
    }
    Element.prototype._wbHookedShadow = true
  }

  const FENCE = String.fromCharCode(96, 96, 96)
  const CODE_BLOCK_RE = new RegExp(FENCE + '([a-zA-Z0-9_+-]*)\\s*\\r?\\n([\\s\\S]*?)\\r?\\n' + FENCE, 'g')
  const PLEASANTRY_RE = /^(?:certainly|sure|of course|absolutely|great question|good catch|great catch|you're welcome|happy to help|i'd be (?:happy|glad|delighted)|i would be (?:happy|glad|delighted)|apologies for|i apologize for|sorry about|here(?:'s| is) the (?:updated|revised|fixed|complete|full)|let me know if you(?:'d| would| need| have)|feel free to ask|hope this helps|if you have any other questions)[^.!?\n]*[.!?:]?$/i
  const CONSTRAINT_RE = /\b(?:never|not|no\s+longer|must|must\s+not|cannot|can't|won't|shouldn't|unless|forbidden|prohibited|strictly|except|without|zero|always|require|required|ensure)\b/i
  const METRIC_RE = /\b\d+(?:\.\d+)?\s*(?:ms|s|sec|req|rps|%|mb|gb|kb|usd|sgd|\$)|_[a-z]\d+\b/i
  const CAPSULE_HEAD_RE = /^\[Chrysalis Compacted Thread:/i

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
      return String(node.textContent || '').trim()
    }
    const clone = node.cloneNode(true)
    const noisy = clone.querySelectorAll('button, svg, style, script, nav, [aria-hidden="true"]')
    let nIdx = 0
    while (nIdx < noisy.length) {
      noisy[nIdx].remove()
      nIdx += 1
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
      const fenced = '\n' + FENCE + lang + '\n' + rawCode.trim() + '\n' + FENCE + '\n'
      pre.textContent = fenced
      pIdx += 1
    }
    return String(clone.textContent || '').replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  }

  function extractThreadTurns(doc, hostHint) {
    if (!doc || typeof doc.querySelectorAll !== 'function') {
      return []
    }
    const host = String(hostHint || '').toLowerCase()
    const turns = []

    const gptNodes = doc.querySelectorAll('[data-message-author-role="user"], [data-message-author-role="assistant"]')
    if (gptNodes && gptNodes.length > 0) {
      let i = 0
      while (i < gptNodes.length) {
        const el = gptNodes[i]
        const role = el.getAttribute('data-message-author-role') === 'user' ? 'user' : 'assistant'
        const text = extractNodeMarkdownText(el)
        if (text) {
          turns.push({ role, text })
        }
        i += 1
      }
      return turns
    }

    if (host.includes('claude') || doc.querySelector('[data-testid="user-message"]')) {
      const claudeNodes = doc.querySelectorAll('[data-testid="user-message"], .font-claude-message, [data-testid="assistant-message"]')
      let i = 0
      while (i < claudeNodes.length) {
        const el = claudeNodes[i]
        const isUser = el.getAttribute('data-testid') === 'user-message'
        const text = extractNodeMarkdownText(el)
        if (text) {
          turns.push({ role: isUser ? 'user' : 'assistant', text })
        }
        i += 1
      }
      if (turns.length > 0) {
        return turns
      }
    }

    const gemNodes = doc.querySelectorAll('user-query, model-response, [data-wb-turn-role]')
    if (gemNodes && gemNodes.length > 0) {
      let i = 0
      while (i < gemNodes.length) {
        const el = gemNodes[i]
        const tag = String(el.tagName || '').toLowerCase()
        const attrRole = el.getAttribute('data-wb-turn-role')
        const role = (attrRole === 'user' || tag === 'user-query') ? 'user' : 'assistant'
        const text = extractNodeMarkdownText(el)
        if (text) {
          turns.push({ role, text })
        }
        i += 1
      }
      return turns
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

  function parsePriorCapsuleGoal(firstTurnText) {
    if (!CAPSULE_HEAD_RE.test(firstTurnText.trim())) {
      return null
    }
    const goalMatch = firstTurnText.match(/## Goal\s*\n([\s\S]*?)(?=\n## |\n*$)/)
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
    if (!text || text.split(/\s+/).length < 65 || !wb.pruner || typeof wb.pruner.pruneText !== 'function') {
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
      if (wb.chromamorph && typeof wb.chromamorph.transcodeInPrompt === 'function') {
        const cm = wb.chromamorph.transcodeInPrompt(work)
        if (cm && cm.changed) {
          work = cm.text
        }
      }

      work = work.replace(/(^(?:rows|table)\[\d+(?:\/\d+)?\]\{[^\n]+\}:(?:\n(?![\n])[^\n]+)+(?:\n\[Exact dataset stats[^\n]+\])?)/gm, (toonMatch) => {
        const sig = computeCodeSignature('toon', toonMatch) || ('toon_' + dataBlocks.length)
        dataBlocks.push({ turnIdx: tIdx, sig, body: toonMatch.trim() })
        return ''
      })

      const proseOnly = work.replace(CODE_BLOCK_RE, (full, lang, inner) => {
        const trimmedCode = String(inner || '').trim()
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

    // Supersede older code blocks when a later turn updates the same function/class or >=0.68 token overlap
    const survivingCode = []
    let cIdx = 0
    while (cIdx < codeEntries.length) {
      const cur = codeEntries[cIdx]
      let superseded = false
      let laterIdx = cIdx + 1
      while (laterIdx < codeEntries.length) {
        const nxt = codeEntries[laterIdx]
        if (cur.body === nxt.body) {
          superseded = true
          break
        }
        if (cur.sig && nxt.sig && cur.sig === nxt.sig) {
          superseded = true
          break
        }
        if (cur.idents.size >= 5 && nxt.idents.size >= 5 && setOverlapCoeff(cur.idents, nxt.idents) >= 0.68) {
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
        if (dataBlocks[k].sig === curD.sig || dataBlocks[k].body === curD.body) {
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

    // Extract Goal (handle prior Chrysalis capsule cleanly with zero nested headers)
    const priorParsed = parsePriorCapsuleGoal(validTurns.at(0).text)
    let goalText = ''
    const constraintList = []
    const constraintSets = []

    function addConstraintIfUnique(lineStr) {
      const cleanC = lineStr.replace(/^[-*•]\s*/, '').replace(/\s+/g, ' ').trim()
      if (!cleanC || cleanC.length < 12 || cleanC.length > 320 || PLEASANTRY_RE.test(cleanC)) {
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

    // Scan intermediate turns for hard constraints, negations, thresholds, vault handles, and error findings
    const tailStart = Math.max(1, proseByTurn.length - 2)
    let mIdx = priorParsed ? 1 : 1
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

    // Latest Context (last 2 turns)
    const recentLines = []
    let rIdx = tailStart
    while (rIdx < proseByTurn.length) {
      const rt = proseByTurn[rIdx]
      if (rt.text) {
        const compactRecent = tightenBlock(rt.text, 0.4)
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

    const capsule = sections.join('\n\n').trim()
    const afterTokens = estimateTok(capsule)
    const savedTokens = beforeTokens - afterTokens
    const minSave = opts && typeof opts.minSavedTokens === 'number' ? opts.minSavedTokens : 25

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

  function inspectCurrentThread(doc, hostHint) {
    const turns = extractThreadTurns(doc, hostHint)
    if (turns.length < 4) {
      return { eligible: false, turnCount: turns.length, savedTokens: 0 }
    }
    const res = consolidateTurns(turns)
    return {
      eligible: res.changed,
      turnCount: res.turnCount,
      beforeTokens: res.beforeTokens,
      afterTokens: res.afterTokens,
      savedTokens: res.savedTokens,
      reductionPct: Math.round((res.reductionRatio || 0) * 100),
      capsule: res.capsule
    }
  }

  root.Waterbrr.chrysalis = {
    _v070: true,
    extractThreadTurns,
    extractTurnsFromHtml,
    consolidateTurns,
    inspectCurrentThread
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
