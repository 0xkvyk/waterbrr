void function initWaterbrrChromaMorph(root) {
  if (!root) {
    return
  }
  root.Waterbrr = root.Waterbrr || {}

  const FENCE = String.fromCharCode(96, 96, 96)
  const FENCED_JSON_RE = new RegExp(FENCE + '(json|jsonl|ndjson|csv|tsv)?[ \\t]*\\r?\\n([\\s\\S]*?)\\r?\\n' + FENCE, 'gi')
  const FORMAT_GUARD_RE = /\b(?:prettify|pretty-print|format\s+json|validate\s+json|keep\s+valid\s+json|convert\s+to\s+(?:yaml|xml|sql|typescript|schema)|translate|proofread|rewrite|verbatim)\b/i
  const AGG_INTENT_RE = /\b(?:sum|total|average|avg|mean|median|count|how\s+many|min|minimum|lowest|smallest|max|maximum|highest|largest|overall|aggregate|across\s+all)\b/i
  const LIST_ALL_RE = /(?<!\b(?:across|of|over|in|for)\s)\b(?:list\s+(?:all|every)|show\s+(?:all|every)|keep\s+all|every\s+row|all\s+rows|full\s+table)\b/i
  const PK_COL_RE = /^(?:id|uuid|key|name|title|code|sku|shard|node|merchant|user|customer|service|host|region|date|time|timestamp)$/i
  const NON_METRIC_COL_RE = /^(?:id|uuid|shard|index|idx|row|zip|zipcode|postal|postal_code|postcode|phone|tel|code|sku|account|account_id|ssn|isbn|status|status_code|http_status|state_code|port|version|ver)$/i
  const STATUS_COL_RE = /^(?:status|status_code|status_flag|state|error|error_msg|err|fault|ok|halt|failed|reason|severity|level|code)$/i
  const QUERY_STOP_RE = /^(?:the|and|for|with|from|that|this|what|when|where|which|who|whom|whose|why|how|are|was|were|been|being|have|has|had|does|did|can|could|will|would|should|into|onto|upon|over|under|between|among|through|during|before|after|above|below|across|within|without|about|against|all|any|both|each|more|most|other|some|such|than|too|very|just|also|only|exact|rows|row|table|json|data|items|list|show|give|find|tell|value|values|column|columns|field|fields|transactions|transaction|records|record|entries|objects)$/

  const stemMemo = new Map()

  let activeCallOpts = null

  function projectionAllowed(opts) {
    const eff = opts || activeCallOpts
    if (eff && typeof eff.allowProjection === 'boolean') return eff.allowProjection
    if (eff && (eff.mode === 'safe' || eff.mode === 'balanced')) return false
    if (root.Waterbrr && typeof root.Waterbrr.allowProjection === 'boolean') return root.Waterbrr.allowProjection
    return true
  }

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
    if (!Number.isFinite(num) || num === 0) return 0
    const abs = Math.abs(num)
    if (abs < 0.001) return Number(num.toPrecision(6))
    return Math.round(num * 10000) / 10000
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
      if (NON_METRIC_COL_RE.test(k) || /(?:_id|Id|_zip|_code|_phone|_ref|_key|_status|_port|_ver)$/.test(k)) {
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
      if ((lk === 'error' || lk === 'err' || lk === 'fault' || lk === 'exception' || lk === 'failure') && v) {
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
      if (typeof v === 'string' && v.length <= 512 && /\b(?:error|err|fail|failed|failure|fatal|timeout|exception|denied|breach|unhealthy|degraded|halted|overdue)\b/i.test(v.replace(/_/g, ' '))) {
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

  function transcodeObjectArray(rows, label, queryText, exactRaw) {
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
    if (typeof exactRaw === 'string') {
      if (Array.from(keyCounts.values()).some(count => count !== validObjCount)) return null
      const result = root.Waterbrr.pruner.factorJsonTable(exactRaw)
      return result && { ...result, text: result.text.replace('order.\n', 'order: ') }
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
    if (projectionAllowed() && allKeys.length >= 7 && queryStems.length >= 1) {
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
    if (projectionAllowed() && rows.length > 12 && queryStems.length >= 1 && !keepAllRows) {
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
    const safeLabel = String(label || 'rows').replace(/[^A-Za-z0-9_]/g, '_') || 'rows'
    const header = safeLabel + '[' + countTag + ']{' + selectedCols.join(',') + '}:'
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

  const LCURLY = String.fromCharCode(123)
  const RCURLY = String.fromCharCode(125)
  const LBRK = String.fromCharCode(91)
  const RBRK = String.fromCharCode(93)
  const TOON_HDR_LINE_RE = /^[A-Za-z_]\w*\x5b\d+(?:\/\d+)?\x5d\x7b[^\x7d\n]+\x7d:$/
  const CSV_HDR_CELL_RE = /^[A-Za-z_][A-Za-z0-9_ /%.-]{0,35}$/

  function transcodeNestedEnvelope(rootObj, queryText) {
    if (!rootObj || typeof rootObj !== 'object' || Array.isArray(rootObj)) return null
    const rootKeys = Object.keys(rootObj)
    if (rootKeys.length === 0) return null
    if (rootKeys.length === 1 && Array.isArray(rootObj[rootKeys.at(0)])) {
      return transcodeObjectArray(rootObj[rootKeys.at(0)], rootKeys.at(0), queryText)
    }
    const metaParts = new Array()
    const toonBlocks = new Array()
    function visitNode(node, prefix, depth) {
      if (depth > 3) return false
      if (node === null || typeof node === 'undefined') {
        if (prefix) metaParts.push(prefix + '=null')
        return true
      }
      if (typeof node !== 'object') {
        if (prefix) metaParts.push(prefix + '=' + formatToonCell(node))
        return true
      }
      if (Array.isArray(node)) {
        if (node.length >= 4) {
          const morphed = transcodeObjectArray(node, prefix || 'rows', queryText)
          if (morphed) {
            toonBlocks.push(morphed)
            return true
          }
        }
        if (node.length <= 8) {
          metaParts.push(prefix + '=' + JSON.stringify(node))
          return true
        }
        return false
      }
      const ks = Object.keys(node)
      if (ks.length > 16) return false
      for (const k of ks) {
        if (!visitNode(node[k], prefix ? (prefix + '.' + k) : k, depth + 1)) return false
      }
      return true
    }
    if (!visitNode(rootObj, '', 0) || toonBlocks.length === 0) return null
    const out = new Array()
    if (metaParts.length > 0) out.push(LBRK + 'Envelope meta: ' + metaParts.join(' | ') + RBRK)
    for (const tb of toonBlocks) out.push(tb)
    return out.join('\n')
  }

  function hasUnsafeJsonLexeme(rawJson) {
    if (/:\s*-?\d{16,}(?=[,\s}\]])/.test(rawJson)) return true
    let depth = 0
    let inStr = false
    let esc = false
    const keySets = []
    let i = 0
    const n = rawJson.length
    while (i < n) {
      const ch = rawJson[i]
      if (inStr) {
        if (esc) esc = false
        else if (ch === '\\') esc = true
        else if (ch === '"') inStr = false
        i += 1
        continue
      }
      if (ch === '{') {
        depth += 1
        keySets[depth] = new Set()
      } else if (ch === '}') {
        keySets[depth] = null
        depth = Math.max(0, depth - 1)
      } else if (ch === '"') {
        let j = i + 1
        let kEsc = false
        while (j < n) {
          const c2 = rawJson[j]
          if (kEsc) kEsc = false
          else if (c2 === '\\') kEsc = true
          else if (c2 === '"') break
          j += 1
        }
        const lit = rawJson.slice(i + 1, j)
        let k = j + 1
        while (k < n && /\s/.test(rawJson[k])) k += 1
        if (k < n && rawJson[k] === ':' && keySets[depth]) {
          if (keySets[depth].has(lit)) return true
          keySets[depth].add(lit)
        }
        i = j + 1
        continue
      }
      i += 1
    }
    return false
  }

  function tryTranscodeJsonString(jsonStr, queryText) {
    if (!jsonStr || typeof jsonStr !== 'string') return null
    const trimmed = jsonStr.replace(/\u00A0/g, ' ').trim()
    if (hasUnsafeJsonLexeme(trimmed)) return null
    if (!trimmed.startsWith(LBRK) && !trimmed.startsWith(LCURLY)) return null
    let parsed = null
    try { parsed = JSON.parse(trimmed) } catch (e) { return null }
    if (Array.isArray(parsed)) return transcodeObjectArray(parsed, 'rows', queryText)
    if (parsed && typeof parsed === 'object') return transcodeNestedEnvelope(parsed, queryText)
    return null
  }

  function parseJsonlObjectLine(ln) {
    const t = String(ln || '').trim()
    if (t.length < 4 || !t.startsWith(LCURLY) || !t.endsWith(RCURLY)) return null
    try {
      const obj = JSON.parse(t)
      if (obj && typeof obj === 'object' && !Array.isArray(obj) && !('_habituated_routine_items' in obj)) return obj
    } catch (e) {}
    return null
  }

  function tryTranscodeJsonlString(text, queryText) {
    const lines = String(text || '').split('\n').map((l) => l.trim()).filter(Boolean)
    if (lines.length < 4) return null
    const objs = new Array()
    for (const ln of lines) {
      const p = parseJsonlObjectLine(ln)
      if (!p) return null
      objs.push(p)
    }
    return transcodeObjectArray(objs, 'rows', queryText)
  }

  function transcodeJsonlBlocks(text, queryText, openTag, closeTag) {
    const lines = text.split('\n')
    const n = lines.length
    if (n < 4) return text
    const out = new Array()
    let i = 0
    while (i < n) {
      const firstObj = parseJsonlObjectLine(lines.at(i))
      if (firstObj && i + 3 < n) {
        const objs = Array.of(firstObj)
        let j = i + 1
        while (j < n) {
          const nxt = parseJsonlObjectLine(lines.at(j))
          if (!nxt) break
          objs.push(nxt)
          j += 1
        }
        if (objs.length >= 4) {
          const rawSpan = lines.slice(i, j).join('\n')
          const outsideQ = lines.slice(0, i).concat(lines.slice(j)).join('\n')
          const morphed = transcodeObjectArray(objs, 'rows', outsideQ || queryText)
          if (morphed && estimateTok(rawSpan) - estimateTok(morphed) >= 8) {
            out.push(openTag ? (openTag + morphed + closeTag) : morphed)
            i = j
            continue
          }
        }
      }
      out.push(lines.at(i))
      i += 1
    }
    return out.join('\n')
  }

  function findTopLevelJsonArraySpan(text) {
    const len = text.length
    let i = 0
    while (i < len) {
      const c0 = text.charAt(i)
      const isArr = c0 === LBRK
      const isObj = c0 === LCURLY
      if (isArr || isObj) {
        let peek = i + 1
        while (peek < len && /\s/.test(text.charAt(peek))) peek += 1
        const nextCh = peek < len ? text.charAt(peek) : ''
        if ((isArr && nextCh === LCURLY) || (isObj && nextCh === '"')) {
          const openSym = isArr ? LBRK : LCURLY
          const closeSym = isArr ? RBRK : RCURLY
          let depth = 0
          let inStr = false
          let esc = false
          let j = i
          while (j < len) {
            const ch = text.charAt(j)
            if (inStr) {
              if (esc) esc = false
              else if (ch === '\\') esc = true
              else if (ch === '"') inStr = false
            } else {
              if (ch === '"') inStr = true
              else if (ch === openSym) depth += 1
              else if (ch === closeSym) {
                depth -= 1
                if (depth === 0) {
                  if (j - i > (isArr ? 40 : 90)) return { start: i, end: j }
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

  function parseCsvLine(line) {
    if (!line || !line.includes(',') || line.includes('\t')) return null
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('|') || trimmed.startsWith(LBRK) || trimmed.startsWith(LCURLY) || trimmed.startsWith('//') || trimmed.startsWith('#')) return null
    const cells = new Array()
    let cur = ''
    let inQ = false
    let i = 0
    while (i < trimmed.length) {
      const ch = trimmed.charAt(i)
      if (inQ) {
        if (ch === '"') {
          if (i + 1 < trimmed.length && trimmed.charAt(i + 1) === '"') {
            cur += '"'
            i += 2
            continue
          }
          inQ = false
          i += 1
          continue
        }
        cur += ch
        i += 1
      } else {
        if (ch === '"' && cur.length === 0) { inQ = true }
        else if (ch === ',') { cells.push(cur.trim()) }
        else { cur += ch }
        if (ch === ',') cur = ''
        i += 1
      }
    }
    if (inQ) return null
    cells.push(cur.trim())
    return cells
  }

  function isValidCsvHeaderCells(cells) {
    if (!cells || cells.length < 4 || cells.length > 32) return false
    let ok = 0
    for (const c of cells) {
      if (!c || c.length > 36 || /[.!?\x3b=\x7b\x7d\x28\x29:]/.test(c)) return false
      if (CSV_HDR_CELL_RE.test(c)) ok += 1
    }
    return ok >= Math.ceil(cells.length * 0.75)
  }

  function transcodePipeAndTsvTables(text, queryText, openTag, closeTag) {
    const lines = text.split('\n')
    const n = lines.length
    const out = new Array()
    let i = 0
    while (i < n) {
      const ln = lines.at(i).trim()
      if (TOON_HDR_LINE_RE.test(ln) || ln.startsWith(LBRK + 'Envelope meta:')) {
        out.push(lines.at(i))
        i += 1
        while (i < n) {
          const nxt = lines.at(i).trim()
          if (!nxt || nxt.endsWith('?')) break
          out.push(lines.at(i))
          i += 1
        }
        continue
      }
      if (ln.startsWith('|') && ln.endsWith('|') && i + 3 < n) {
        let j = i
        const tblLines = new Array()
        while (j < n && lines.at(j).trim().startsWith('|') && lines.at(j).trim().endsWith('|')) {
          tblLines.push(lines.at(j).trim())
          j += 1
        }
        if (tblLines.length >= 4 && /^\|[\s:|-]+\|$/.test(tblLines.at(1))) {
          const headers = tblLines.at(0).slice(1, -1).split('|').map((h, idx) => h.trim() || ('col' + (idx + 1)))
          const objs = new Array()
          let r = 2
          while (r < tblLines.length) {
            if (!/^\|[\s:|-]+\|$/.test(tblLines.at(r))) {
              const cells = tblLines.at(r).slice(1, -1).split('|').map((c) => c.trim())
              const obj = {}
              let c = 0
              while (c < headers.length) {
                obj[headers.at(c)] = parseSafeCellValue(c < cells.length ? cells.at(c) : '')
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
            out.push(openTag ? (openTag + morphed + closeTag) : morphed)
            i = j
            continue
          }
        }
      } else if (lines.at(i).includes('\t') && (lines.at(i).match(/\t/g) || new Array()).length >= 2 && i + 3 < n) {
        const tabCnt = (lines.at(i).match(/\t/g) || new Array()).length
        let j = i
        const tsvLines = new Array()
        while (j < n && (lines.at(j).match(/\t/g) || new Array()).length === tabCnt) {
          tsvLines.push(lines.at(j))
          j += 1
        }
        if (tsvLines.length >= 4) {
          const headers = tsvLines.at(0).split('\t').map((h, idx) => h.trim() || ('col' + (idx + 1)))
          const objs = new Array()
          let r = 1
          while (r < tsvLines.length) {
            const cells = tsvLines.at(r).split('\t').map((c) => c.trim())
            const obj = {}
            let c = 0
            while (c < headers.length) {
              obj[headers.at(c)] = parseSafeCellValue(c < cells.length ? cells.at(c) : '')
              c += 1
            }
            objs.push(obj)
            r += 1
          }
          const rawTsv = lines.slice(i, j).join('\n')
          const outsideTsvQ = lines.slice(0, i).concat(lines.slice(j)).join('\n')
          const morphed = transcodeObjectArray(objs, 'table', outsideTsvQ || queryText)
          if (morphed && estimateTok(rawTsv) - estimateTok(morphed) >= 8) {
            out.push(openTag ? (openTag + morphed + closeTag) : morphed)
            i = j
            continue
          }
        }
      } else if (ln.includes(',') && i + 3 < n) {
        const hdrCells = parseCsvLine(lines.at(i))
        if (isValidCsvHeaderCells(hdrCells)) {
          const colLen = hdrCells.length
          const csvRows = new Array()
          let j = i + 1
          while (j < n) {
            const rc = parseCsvLine(lines.at(j))
            if (!rc || rc.length !== colLen) break
            csvRows.push(rc)
            j += 1
          }
          if (csvRows.length >= 3) {
            const objs = new Array()
            for (const rc of csvRows) {
              const obj = {}
              let c = 0
              while (c < colLen) {
                obj[hdrCells.at(c)] = parseSafeCellValue(rc.at(c))
                c += 1
              }
              objs.push(obj)
            }
            const rawCsv = lines.slice(i, j).join('\n')
            const outsideCsvQ = lines.slice(0, i).concat(lines.slice(j)).join('\n')
            const morphed = transcodeObjectArray(objs, 'table', outsideCsvQ || queryText)
            if (morphed && estimateTok(rawCsv) - estimateTok(morphed) >= 8) {
              out.push(openTag ? (openTag + morphed + closeTag) : morphed)
              i = j
              continue
            }
          }
        }
      }
      out.push(lines.at(i))
      i += 1
    }
    return out.join('\n')
  }

  function transcodeInPrompt(promptText, opts) {
    const prevOpts = activeCallOpts
    activeCallOpts = opts || null
    try {
      return transcodeInPromptInner(promptText, opts)
    } finally {
      activeCallOpts = prevOpts
    }
  }

  function transcodeInPromptInner(promptText, opts) {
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

    let working = promptText.replace(FENCED_JSON_RE, (fullMatch, rawLang, innerJson) => {
      const lang = String(rawLang || '').toLowerCase()
      let morphed = null
      if (!lang || lang === 'json' || lang === 'jsonl' || lang === 'ndjson') {
        morphed = tryTranscodeJsonString(innerJson, strippedForQuery) || tryTranscodeJsonlString(innerJson, strippedForQuery)
      }
      if (!morphed && (!lang || lang === 'csv' || lang === 'tsv')) {
        const tblTry = transcodePipeAndTsvTables(innerJson.trim(), strippedForQuery, '', '')
        if (tblTry !== innerJson.trim()) morphed = tblTry
      }
      if (morphed && estimateTok(fullMatch) - estimateTok(morphed) >= 8) {
        return openTag + morphed + closeTag
      }
      return fullMatch
    })

    const parts = working.split(new RegExp('\x28' + FENCE + '[\\s\\S]*?' + FENCE + '\x29', 'g'))
    let pIdx = 0
    while (pIdx < parts.length) {
      let chunk = parts.at(pIdx)
      if (chunk && !chunk.startsWith(FENCE)) {
        chunk = transcodeJsonlBlocks(chunk, strippedForQuery, openTag, closeTag)
        const subParts = chunk.split(new RegExp('\x28' + FENCE + '[\\s\\S]*?' + FENCE + '\x29', 'g'))
        let sIdx = 0
        while (sIdx < subParts.length) {
          let sub = subParts.at(sIdx)
          if (sub && !sub.startsWith(FENCE)) {
            const span = findTopLevelJsonArraySpan(sub)
            if (span) {
              const candidate = sub.slice(span.start, span.end + 1)
              const otherUnshielded = subParts.filter((p, idx) => idx !== sIdx && !p.startsWith(FENCE)).join(' ')
              const outsideQuery = (sub.slice(0, span.start) + ' ' + sub.slice(span.end + 1) + ' ' + otherUnshielded).trim()
              if (!FORMAT_GUARD_RE.test(outsideQuery)) {
                const morphed = tryTranscodeJsonString(candidate, outsideQuery)
                if (morphed && estimateTok(candidate) - estimateTok(morphed) >= 8) {
                  sub = sub.slice(0, span.start) + openTag + morphed + closeTag + sub.slice(span.end + 1)
                  if (subParts.length === 1) sub = sub.trim()
                }
              }
            }
            const tblParts = sub.split(new RegExp('\x28' + FENCE + '[\\s\\S]*?' + FENCE + '\x29', 'g'))
            let tIdx = 0
            while (tIdx < tblParts.length) {
              const tp = tblParts.at(tIdx)
              if (tp && !tp.startsWith(FENCE)) {
                tblParts.splice(tIdx, 1, transcodePipeAndTsvTables(tp, strippedForQuery, openTag, closeTag))
              }
              tIdx += 1
            }
            subParts.splice(sIdx, 1, tblParts.join(''))
          }
          sIdx += 1
        }
        chunk = subParts.join('')
        parts.splice(pIdx, 1, chunk)
      }
      pIdx += 1
    }
    working = parts.join('')
    const saved = beforeAll - estimateTok(working)
    if (saved < 8) return { text: promptText, savedTokens: 0, changed: false }
    return { text: working, savedTokens: saved, changed: true }
  }
  // Exact mode shares the verified lexical row codec with the original Pruner.
  function transcodeExact(raw) {
    if (typeof raw !== 'string' || raw.length > 250000 || !raw.trimStart().startsWith('[')) return null
    let rows
    try { rows = JSON.parse(raw) } catch { return null }
    return transcodeObjectArray(rows, 'rows', '', raw)
  }
  root.Waterbrr.chromamorph = {
    transcodeExact,
    _v060: true,
    simpleStem,
    parseSafeCellValue,
    findTopLevelJsonArraySpan,
    computeExactStats,
    transcodeObjectArray,
    transcodeInPrompt
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
