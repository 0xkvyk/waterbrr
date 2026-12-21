void function initWaterbrrChromaMorph(root) {
  if (!root) {
    return
  }
  root.Waterbrr = root.Waterbrr || {}

  const FENCE = String.fromCharCode(96, 96, 96)
  const FENCED_JSON_RE = new RegExp(FENCE + '(?:json)?\\s*\\r?\\n([\\s\\S]*?)\\r?\\n' + FENCE, 'gi')
  const FORMAT_GUARD_RE = /\b(?:prettify|pretty-print|format\s+json|validate\s+json|keep\s+valid\s+json|convert\s+to\s+(?:yaml|xml|sql|typescript|schema)|translate|proofread|rewrite|verbatim)\b/i
  const AGG_INTENT_RE = /\b(?:sum|total|average|avg|mean|median|count|how\s+many|min|minimum|lowest|smallest|max|maximum|highest|largest|overall|aggregate|across\s+all)\b/i
  const LIST_ALL_RE = /(?<!\b(?:across|of|over|in|for)\s)\b(?:list\s+(?:all|every)|show\s+(?:all|every)|keep\s+all|every\s+row|all\s+rows|full\s+table)\b/i
  const PK_COL_RE = /^(?:id|uuid|key|name|title|code|sku|shard|node|merchant|user|customer|service|host|region|date|time|timestamp)$/i
  const NON_METRIC_COL_RE = /^(?:id|uuid|shard|index|idx|row|zip|zipcode|postal|postal_code|postcode|phone|tel|code|sku|account|account_id|ssn|isbn)$/i
  const STATUS_COL_RE = /^(?:status|status_code|status_flag|state|error|error_msg|err|fault|ok|halt|failed|reason|severity|level|code)$/i
  const QUERY_STOP_RE = /^(?:the|and|for|with|from|that|this|what|when|where|which|who|whom|whose|why|how|are|was|were|been|being|have|has|had|does|did|can|could|will|would|should|into|onto|upon|over|under|between|among|through|during|before|after|above|below|across|within|without|about|against|all|any|both|each|more|most|other|some|such|than|too|very|just|also|only|exact|rows|row|table|json|data|items|list|show|give|find|tell|value|values|column|columns|field|fields|transactions|transaction|records|record|entries|objects)$/

  const stemMemo = new Map()

  function simpleStem(word) {
    const rawW = String(word || '')
    if (rawW.length > 48) {
      return rawW.slice(0, 24).toLowerCase()
    }
    const cached = stemMemo.get(rawW)
    if (cached !== undefined) {
      return cached
    }
    const w = rawW.toLowerCase().replace(/[^a-z0-9]/g, '')
    if (w.length <= 3 || w.length > 40 || /\d/.test(w)) {
      if (stemMemo.size > 4096) {
        stemMemo.clear()
      }
      stemMemo.set(rawW, w)
      return w
    }
    let s = w.replace(/duc(?:tion|tions|tive|tor|tors|t)$/, 'duce')
    if (s.endsWith('ies') && s.length > 4) {
      s = s.slice(0, -3) + 'y'
    } else if (s.endsWith('es') && s.length > 4 && /(?:s|x|z|ch|sh)es$/.test(s)) {
      s = s.slice(0, -2)
    } else if (s.endsWith('s') && !s.endsWith('ss') && !s.endsWith('us') && !s.endsWith('is') && s.length > 3) {
      s = s.slice(0, -1)
    }
    s = s.replace(/([ts])ion$/, '$1')
    const sufMatch = s.match(/^(.*?(?:[a-z]{2,}))(ments|ment|nesses|ness|ities|ity|ingly|edly|fully|ful|less|able|ible|ing|ed|ers|er|ors|or)$/)
    if (sufMatch && sufMatch.length >= 3) {
      s = sufMatch.at(1)
    }
    if (s.endsWith('e') && s.length > 3) {
      s = s.slice(0, -1)
    }
    s = s.replace(/([bcdfghjklmnpqrstvwxz])\1$/, '$1')
    if (stemMemo.size > 4096) {
      stemMemo.clear()
    }
    stemMemo.set(rawW, s)
    return s
  }

  function parseSafeCellValue(rawCell) {
    if (typeof rawCell !== 'string') {
      return rawCell
    }
    const t = rawCell.trim()
    if (!t || /^-?0\d+$/.test(t)) {
      return rawCell
    }
    if (/^-?\d+(?:\.\d+)?$/.test(t)) {
      const intPart = t.replace(/^-/, '').split('.').at(0)
      if (intPart.length > 15) {
        return rawCell
      }
      const n = Number(t)
      if (!Number.isFinite(n)) {
        return rawCell
      }
      if (!t.includes('.') && !Number.isSafeInteger(n)) {
        return rawCell
      }
      return n
    }
    return rawCell
  }

  function extractQueryStems(queryText) {
    if (!queryText || typeof queryText !== 'string') {
      return []
    }
    const tokens = queryText.toLowerCase().match(/[a-z0-9_]{2,40}/g) || []
    const stems = new Set()
    for (const t of tokens) {
      if (!QUERY_STOP_RE.test(t)) {
        stems.add(simpleStem(t))
        if (t.includes('_')) {
          for (const sub of t.split('_')) {
            if (sub.length >= 2 && !QUERY_STOP_RE.test(sub)) {
              stems.add(simpleStem(sub))
            }
          }
        }
      }
    }
    return Array.from(stems)
  }

  function estimateTok(text) {
    const wb = root.Waterbrr || {}
    if (wb.tokenizer && typeof wb.tokenizer.estimateTokens === 'function') {
      return wb.tokenizer.estimateTokens(text)
    }
    return text ? Math.ceil(text.length / 4) : 0
  }

  function roundClean(num) {
    return Number(Number(num).toFixed(4))
  }

  function computeExactStats(rows, allKeys) {
    if (!rows || rows.length < 2) {
      return ''
    }
    const metricParts = []
    let addedCols = 0
    for (const k of allKeys) {
      if (addedCols >= 6) {
        break
      }
      if (NON_METRIC_COL_RE.test(k) || /(?:_id|Id|_zip|_code|_phone)$/.test(k)) {
        continue
      }
      let sum = 0
      let min = Infinity
      let max = -Infinity
      let numCnt = 0
      let nonNullCnt = 0
      let unsafeIdLike = false
      for (const r of rows) {
        const v = r[k]
        if (v !== null && typeof v !== 'undefined' && v !== '') {
          nonNullCnt += 1
          if (typeof v === 'string') {
            const st = v.trim()
            if (/^-?0\d+$/.test(st) || (/^-?\d+$/.test(st) && st.replace(/^-/, '').length > 15)) {
              unsafeIdLike = true
              break
            }
          }
          const n = typeof v === 'number' ? v : (typeof v === 'string' && /^-?\d+(?:\.\d+)?$/.test(v.trim()) ? Number(v) : NaN)
          if (Number.isFinite(n)) {
            sum += n
            if (n < min) {
              min = n
            }
            if (n > max) {
              max = n
            }
            numCnt += 1
          }
        }
      }
      if (!unsafeIdLike && nonNullCnt >= 2 && numCnt >= Math.ceil(nonNullCnt * 0.7)) {
        const avg = sum / numCnt
        metricParts.push(k + ': sum=' + roundClean(sum) + ' avg=' + roundClean(avg) + ' min=' + roundClean(min) + ' max=' + roundClean(max))
        addedCols += 1
      }
    }
    if (metricParts.length === 0) {
      return '[Exact dataset stats (n=' + rows.length + ')]'
    }
    return '[Exact dataset stats (n=' + rows.length + '): ' + metricParts.join(' | ') + ']'
  }

  function getTokenizedPairs(textVal, valCache) {
    if (textVal === null || typeof textVal === 'undefined') {
      return []
    }
    const str = String(textVal)
    if (str.length === 0 || str.length > 2048) {
      return []
    }
    if (valCache) {
      const hit = valCache.get(str)
      if (hit !== undefined) {
        return hit
      }
    }
    const words = str.toLowerCase().match(/[a-z0-9]{1,40}/g) || []
    const pairs = words.map((w) => ({ w, ws: simpleStem(w) }))
    if (valCache) {
      valCache.set(str, pairs)
    }
    return pairs
  }

  function matchesStems(textVal, queryStems, valCache) {
    if (!queryStems || queryStems.length === 0) {
      return false
    }
    const pairs = getTokenizedPairs(textVal, valCache)
    for (const p of pairs) {
      const w = p.w
      const ws = p.ws
      for (const qs of queryStems) {
        if (ws === qs || (qs.length >= 4 && ws.length >= 4 && (w.includes(qs) || qs.includes(ws)))) {
          return true
        }
      }
    }
    return false
  }

  function isAnomalyRow(row, allKeys) {
    for (const k of allKeys) {
      const lk = k.toLowerCase()
      const v = row[k]
      if ((lk === 'error' || lk === 'err' || lk === 'exception' || lk === 'failure') && v) {
        return true
      }
      if (lk === 'ok' && (v === false || v === 'false')) {
        return true
      }
      if (lk === 'halt' && (v === true || v === 'true')) {
        return true
      }
      if ((lk === 'status' || lk === 'code' || lk === 'status_code') && Number(v) >= 400) {
        return true
      }
      if (typeof v === 'string' && v.length <= 512 && /(?:^|[^a-z0-9])(?:error|err|fail|failed|failure|fatal|timeout|exception|denied|breach|unhealthy|degraded|halted|overdue)(?:$|[^a-z0-9])/i.test(v)) {
        return true
      }
    }
    return false
  }

  function formatToonCell(val) {
    if (val === null || typeof val === 'undefined') {
      return ''
    }
    if (typeof val === 'number' || typeof val === 'boolean') {
      return String(val)
    }
    const raw = typeof val === 'object' ? JSON.stringify(val) : String(val)
    const flat = raw.replace(/\r?\n/g, '\\n')
    if (flat.includes(',') || flat.includes('"') || flat.trim() !== flat) {
      return '"' + flat.replace(/"/g, '""') + '"'
    }
    return flat
  }

  function transcodeObjectArray(rows, label, queryText) {
    if (!Array.isArray(rows) || rows.length < 3) {
      return null
    }
    const keyCounts = new Map()
    let validObjCount = 0
    for (const item of rows) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        return null
      }
      if ('_habituated_routine_items' in item) {
        return null
      }
      validObjCount += 1
      for (const k of Object.keys(item)) {
        keyCounts.set(k, (keyCounts.get(k) || 0) + 1)
      }
    }
    const allKeys = Array.from(keyCounts.keys())
    if (allKeys.length === 0) {
      return null
    }
    let coverageSum = 0
    for (const cnt of keyCounts.values()) {
      coverageSum += cnt / validObjCount
    }
    const uniformity = coverageSum / allKeys.length
    if (uniformity < 0.65) {
      return null
    }

    const queryStems = extractQueryStems(queryText)
    const hasAgg = AGG_INTENT_RE.test(queryText || '')
    const keepAllRows = LIST_ALL_RE.test(queryText || '')

    if (queryStems.length === 0 && !hasAgg && rows.length >= 6) {
      const sigFreq = new Map()
      let maxSig = 0
      for (const r of rows) {
        const sig = allKeys.filter((k) => !/^(?:id|uuid|seq|idx|index|shard|ts|time|timestamp)$/i.test(k)).map((k) => k + '=' + JSON.stringify(r[k])).join('|')
        const nxt = (sigFreq.get(sig) || 0) + 1
        sigFreq.set(sig, nxt)
        if (nxt > maxSig) {
          maxSig = nxt
        }
      }
      if (maxSig >= Math.ceil(rows.length * 0.6)) {
        return null
      }
    }

    const valCache = new Map()
    const maxSelectiveHits = Math.max(2, Math.floor(rows.length * 0.35))
    const selectiveCellStems = []
    if (queryStems.length > 0 && (allKeys.length >= 7 || rows.length > 12)) {
      for (const qs of queryStems) {
        if (/^\d+$/.test(qs) && Number(qs) === rows.length) {
          continue
        }
        const single = [qs]
        let hitRows = 0
        let rCheck = 0
        while (rCheck < rows.length) {
          const rowObj = rows[rCheck]
          if (allKeys.some((k) => matchesStems(rowObj[k], single, valCache))) {
            hitRows += 1
            if (hitRows > maxSelectiveHits) {
              break
            }
          }
          rCheck += 1
        }
        if (hitRows > 0 && hitRows <= maxSelectiveHits) {
          selectiveCellStems.push(qs)
        }
      }
    }

    let selectedCols = allKeys
    if (allKeys.length >= 7 && queryStems.length >= 1) {
      const nonNumericSelective = selectiveCellStems.filter((qs) => !/^\d+$/.test(qs))
      const picked = []
      let idx = 0
      while (idx < allKeys.length) {
        const k = allKeys[idx]
        const isPk = idx === 0 || PK_COL_RE.test(k)
        const isStatus = STATUS_COL_RE.test(k)
        const keyHit = matchesStems(k, queryStems, valCache)
        const cellHit = nonNumericSelective.length > 0 && rows.some((r) => matchesStems(r[k], nonNumericSelective, valCache))
        if (isPk || isStatus || keyHit || cellHit) {
          picked.push(k)
        }
        idx += 1
      }
      if (picked.length >= 2 && picked.length < allKeys.length) {
        selectedCols = picked
      }
    }

    let selectedRows = rows
    let projectedRows = false
    if (rows.length > 12 && queryStems.length >= 1 && !keepAllRows) {
      const keptIndices = new Set([0, rows.length - 1])
      let rIdx = 0
      while (rIdx < rows.length) {
        const r = rows[rIdx]
        if (isAnomalyRow(r, allKeys) || (selectiveCellStems.length > 0 && allKeys.some((k) => matchesStems(r[k], selectiveCellStems, valCache)))) {
          keptIndices.add(rIdx)
        }
        rIdx += 1
      }
      if (keptIndices.size < rows.length - 3) {
        selectedRows = Array.from(keptIndices).sort((a, b) => a - b).map((i) => rows[i])
        projectedRows = true
      }
    }

    const countTag = projectedRows ? selectedRows.length + '/' + rows.length : String(rows.length)
    const header = (label || 'rows') + '[' + countTag + ']{' + selectedCols.join(',') + '}:'
    const outLines = [header]
    for (const r of selectedRows) {
      outLines.push(selectedCols.map((c) => formatToonCell(r[c])).join(','))
    }
    if (hasAgg || projectedRows) {
      const stats = computeExactStats(rows, allKeys)
      if (stats) {
        outLines.push(stats)
      }
    }
    return outLines.join('\n')
  }

  function tryTranscodeJsonString(jsonStr, queryText) {
    if (!jsonStr || typeof jsonStr !== 'string') {
      return null
    }
    const trimmed = jsonStr.trim()
    if (!trimmed.startsWith('[') && !trimmed.startsWith('{')) {
      return null
    }
    let parsed = null
    try {
      parsed = JSON.parse(trimmed)
    } catch (e) {
      return null
    }
    if (Array.isArray(parsed)) {
      return transcodeObjectArray(parsed, 'rows', queryText)
    }
    if (parsed && typeof parsed === 'object') {
      const keys = Object.keys(parsed)
      if (keys.length === 1 && Array.isArray(parsed[keys.at(0)])) {
        return transcodeObjectArray(parsed[keys.at(0)], keys.at(0), queryText)
      }
    }
    return null
  }

  function findTopLevelJsonArraySpan(text) {
    const len = text.length
    let i = 0
    while (i < len) {
      if (text[i] === '[') {
        let peek = i + 1
        while (peek < len && /\s/.test(text[peek])) {
          peek += 1
        }
        if (peek < len && text[peek] === '{') {
          let depth = 0
          let inStr = false
          let esc = false
          let j = i
          while (j < len) {
            const ch = text[j]
            if (inStr) {
              if (esc) {
                esc = false
              } else if (ch === '\\') {
                esc = true
              } else if (ch === '"') {
                inStr = false
              }
            } else {
              if (ch === '"') {
                inStr = true
              } else if (ch === '[') {
                depth += 1
              } else if (ch === ']') {
                depth -= 1
                if (depth === 0) {
                  if (j - i > 40) {
                    return { start: i, end: j }
                  }
                  break
                }
              }
            }
            j += 1
          }
        }
      }
      i += 1
    }
    return null
  }

  function transcodePipeAndTsvTables(text, queryText) {
    const lines = text.split('\n')
    const n = lines.length
    const out = []
    let i = 0
    while (i < n) {
      const ln = lines[i].trim()
      if (ln.startsWith('|') && ln.endsWith('|') && i + 3 < n) {
        let j = i
        const tblLines = []
        while (j < n && lines[j].trim().startsWith('|') && lines[j].trim().endsWith('|')) {
          tblLines.push(lines[j].trim())
          j += 1
        }
        if (tblLines.length >= 4 && /^\|[\s:|-]+\|$/.test(tblLines.at(1))) {
          const headers = tblLines.at(0).slice(1, -1).split('|').map((h, idx) => h.trim() || ('col' + (idx + 1)))
          const objs = []
          let r = 2
          while (r < tblLines.length) {
            if (!/^\|[\s:|-]+\|$/.test(tblLines[r])) {
              const cells = tblLines[r].slice(1, -1).split('|').map((c) => c.trim())
              const obj = {}
              let c = 0
              while (c < headers.length) {
                const rawCell = c < cells.length ? cells[c] : ''
                obj[headers[c]] = parseSafeCellValue(rawCell)
                c += 1
              }
              objs.push(obj)
            }
            r += 1
          }
          const rawTbl = lines.slice(i, j).join('\n')
          const outsideQ = lines.slice(0, i).concat(lines.slice(j)).join('\n')
          const morphed = transcodeObjectArray(objs, 'table', outsideQ || queryText)
          if (morphed && estimateTok(rawTbl) - estimateTok(morphed) >= 8) {
            out.push(morphed)
            i = j
            continue
          }
        }
      } else if (lines[i].includes('\t') && (lines[i].match(/\t/g) || []).length >= 2 && i + 3 < n) {
        const tabCnt = (lines[i].match(/\t/g) || []).length
        let j = i
        const tsvLines = []
        while (j < n && (lines[j].match(/\t/g) || []).length === tabCnt) {
          tsvLines.push(lines[j])
          j += 1
        }
        if (tsvLines.length >= 4) {
          const headers = tsvLines.at(0).split('\t').map((h, idx) => h.trim() || ('col' + (idx + 1)))
          const objs = []
          let r = 1
          while (r < tsvLines.length) {
            const cells = tsvLines[r].split('\t').map((c) => c.trim())
            const obj = {}
            let c = 0
            while (c < headers.length) {
              const rawCell = c < cells.length ? cells[c] : ''
              obj[headers[c]] = parseSafeCellValue(rawCell)
              c += 1
            }
            objs.push(obj)
            r += 1
          }
          const rawTsv = lines.slice(i, j).join('\n')
          const outsideTsvQ = lines.slice(0, i).concat(lines.slice(j)).join('\n')
          const morphed = transcodeObjectArray(objs, 'table', outsideTsvQ || queryText)
          if (morphed && estimateTok(rawTsv) - estimateTok(morphed) >= 8) {
            out.push(morphed)
            i = j
            continue
          }
        }
      }
      out.push(lines[i])
      i += 1
    }
    return out.join('\n')
  }

  function transcodeInPrompt(promptText, opts) {
    if (!promptText || typeof promptText !== 'string') {
      return { text: promptText, savedTokens: 0, changed: false }
    }
    const beforeAll = estimateTok(promptText)
    const strippedForQuery = promptText.replace(FENCED_JSON_RE, ' ')
    if (FORMAT_GUARD_RE.test(strippedForQuery)) {
      return { text: promptText, savedTokens: 0, changed: false }
    }

    const wrapShield = Boolean(opts && opts.shieldTag)
    const openTag = wrapShield ? FENCE + opts.shieldTag + '\n' : ''
    const closeTag = wrapShield ? '\n' + FENCE : ''

    let working = promptText.replace(FENCED_JSON_RE, (fullMatch, innerJson) => {
      const morphed = tryTranscodeJsonString(innerJson, strippedForQuery)
      if (morphed && estimateTok(fullMatch) - estimateTok(morphed) >= 8) {
        return openTag + morphed + closeTag
      }
      return fullMatch
    })

    if (!working.includes(FENCE)) {
      const span = findTopLevelJsonArraySpan(working)
      if (span) {
        const candidate = working.slice(span.start, span.end + 1)
        const outsideQuery = (working.slice(0, span.start) + ' ' + working.slice(span.end + 1)).trim()
        if (!FORMAT_GUARD_RE.test(outsideQuery)) {
          const morphed = tryTranscodeJsonString(candidate, outsideQuery)
          if (morphed && estimateTok(candidate) - estimateTok(morphed) >= 8) {
            const pre = working.slice(0, span.start)
            const post = working.slice(span.end + 1)
            working = (pre + openTag + morphed + closeTag + post).trim()
          }
        }
      }
    }

    const parts = working.split(new RegExp('(' + FENCE + '[\\s\\S]*?' + FENCE + ')', 'g'))
    let pIdx = 0
    while (pIdx < parts.length) {
      if (!parts[pIdx].startsWith(FENCE)) {
        const tblRes = transcodePipeAndTsvTables(parts[pIdx], strippedForQuery)
        if (tblRes !== parts[pIdx] && wrapShield) {
          parts[pIdx] = tblRes.replace(/(^(?:rows|table)\[\d+(?:\/\d+)?\]\{[^\n]+\}:(?:\n(?![\n])[^\n]+)+)/gm, openTag + '$1' + closeTag)
        } else {
          parts[pIdx] = tblRes
        }
      }
      pIdx += 1
    }
    working = parts.join('')

    const afterAll = estimateTok(working)
    const saved = beforeAll - afterAll
    if (saved < 8) {
      return { text: promptText, savedTokens: 0, changed: false }
    }
    return { text: working, savedTokens: saved, changed: true }
  }

  root.Waterbrr.chromamorph = {
    _v060: true,
    simpleStem,
    parseSafeCellValue,
    findTopLevelJsonArraySpan,
    computeExactStats,
    transcodeObjectArray,
    transcodeInPrompt
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
