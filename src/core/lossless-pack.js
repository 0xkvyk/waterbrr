void function initWaterbrrLosslessPack(root) {
  if (!root) return
  root.Waterbrr = root.Waterbrr || {}

  const FENCE = String.fromCharCode(96, 96, 96)
  const FENCED_JSON_RE = new RegExp(FENCE + '(?:json)?[ \\t]*\\r?\\n([\\s\\S]*?)\\r?\\n' + FENCE, 'gi')
  const FORMAT_GUARD_RE = /\b(?:prettify|pretty-print|format\s+json|validate\s+json|keep\s+valid\s+json|convert\s+to\s+(?:yaml|xml|sql|typescript|schema)|translate|proofread|rewrite|verbatim)\b/i
  const AGG_INTENT_RE = /\b(?:sum|total|average|avg|mean|count|how\s+many|min|minimum|lowest|smallest|max|maximum|highest|largest|aggregate|across\s+all)\b/i
  const NON_METRIC_KEY_RE = /^(?:id|tx_id|uuid|shard|index|idx|row|zip|zipcode|postal|phone|tel|code|sku|status|port|version|year)$/i
  const ID_KEY_RE = /(?:^|_)(?:id|key|code|sku|name|title|tx|inv|emp|node|host|service)(?:$|\b)/i
  const STATUS_KEY_RE = /(?:status|state|err|error|fail|code|type|level|flag)/i
  const UNQUOTED_SAFE_STR_RE = /^[A-Za-z_][A-Za-z0-9_./:@-]{0,63}$/
  const RESERVED_LIT_RE = /^(?:null|true|false)$/
  const LOG_HEAD_RE = /^(?:\[[A-Za-z]{3}\s+[A-Za-z]{3}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}(?:\.\d+)?\s+\d{4}\]|\d{1,3}(?:\.\d{1,3}){3}\s+\S+\s+\S+\s+\[\d{1,2}\/[A-Za-z]{3}\/\d{4}:\d{2}:\d{2}:\d{2}[^\]]*\]|\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d+)?(?:Z|[+-]\d{2}:?\d{2})?|\w{3}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}|\[\d{2}:\d{2}:\d{2}(?:\.\d+)?\]|\d{2}:\d{2}:\d{2}(?:\.\d+)?)\s+|^(?:\[(?:INFO|DEBUG|TRACE|WARN|WARNING|ERROR|FATAL|CRITICAL|NOTICE)\]|(?:INFO|DEBUG|TRACE|WARN|WARNING|ERROR|FATAL|CRITICAL|NOTICE)\b[:\s-])/i
  const CRITICAL_LOG_RE = /\b(?:ERROR|WARN|WARNING|FATAL|CRITICAL|PANIC|EXCEPTION|TRACEBACK|FAIL|FAILED|TIMEOUT|REFUSED|STANDBY|FAILOVER|OUT OF MEMORY|OOM|SEGFAULT|DENIED|UNAVAILABLE|CORRUPT|DEADLOCK|4\d\d|5\d\d)\b/i
  const STACK_FRAME_RE = /^\s+(?:at\s+|File\s+"|\.\.\.\s+\d+\s+more)|^(?:Traceback|Caused by:)/

  function cleanText(s) {
    return String(s || '').replace(/[\u200B-\u200F\uFEFF]/g, '').replace(/\u00A0/g, ' ').replace(/\r\n/g, '\n')
  }

  function estTok(s) {
    const t = root.Waterbrr && root.Waterbrr.tokenizer
    return t && typeof t.estimateTokens === 'function' ? t.estimateTokens(s || '') : Math.ceil(String(s || '').length / 4)
  }

  function isCompleteValidJSON(str) {
    if (typeof str !== 'string') return false
    const trimmed = cleanText(str).trim()
    if (!((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']')))) {
      return false
    }
    try {
      JSON.parse(trimmed)
      return true
    } catch (e) {
      return false
    }
  }

  function minifyJSONLexically(jsonStr) {
    const src = cleanText(jsonStr).trim()
    const out = []
    let inString = false
    let escape = false
    let i = -1
    const n = src.length
    while ((i += 1) < n) {
      const ch = src.charAt(i)
      if (inString) {
        out.push(ch)
        if (escape) escape = false
        else if (ch === '\\') escape = true
        else if (ch === '"') inString = false
      } else if (ch !== ' ' && ch !== '\t' && ch !== '\n' && ch !== '\r') {
        out.push(ch)
        if (ch === '"') {
          inString = true
          escape = false
        }
      }
    }
    return out.join('')
  }

  function hasUnsafeJsonLexeme(rawJson) {
    if (/:\s*-?\d{16,}(?=[,\s}\]])/.test(rawJson)) return true
    let depth = 0
    const keySets = []
    let i = -1
    const n = rawJson.length
    while ((i += 1) < n) {
      const ch = rawJson.charAt(i)
      if (ch === '{') {
        depth += 1
        keySets[depth] = new Set()
      } else if (ch === '}') {
        keySets[depth] = null
        depth = Math.max(0, depth - 1)
      } else if (ch === '"') {
        let j = i + 1
        let esc = false
        while (j < n) {
          const c2 = rawJson.charAt(j)
          if (esc) esc = false
          else if (c2 === '\\') esc = true
          else if (c2 === '"') break
          j += 1
        }
        const lit = rawJson.slice(i + 1, j)
        let k = j + 1
        while (k < n && /\s/.test(rawJson.charAt(k))) k += 1
        if (k < n && rawJson.charAt(k) === ':' && keySets[depth]) {
          if (keySets[depth].has(lit)) return true
          keySets[depth].add(lit)
        }
        i = j
      }
    }
    return false
  }

  function encodeCell(val, present) {
    if (!present || typeof val === 'undefined') return '~'
    if (val === null) return 'null'
    if (typeof val === 'boolean') return val ? 'true' : 'false'
    if (typeof val === 'number') {
      if (!Number.isFinite(val)) return 'null'
      return Object.is(val, -0) ? '-0' : String(val)
    }
    if (typeof val === 'string') {
      if (UNQUOTED_SAFE_STR_RE.test(val) && !RESERVED_LIT_RE.test(val)) {
        return val
      }
      return JSON.stringify(val)
    }
    return null
  }

  function splitToonRow(line) {
    const cells = []
    let cur = ''
    let inQuotes = false
    let esc = false
    let i = -1
    const n = line.length
    while ((i += 1) < n) {
      const ch = line.charAt(i)
      if (inQuotes) {
        cur += ch
        if (esc) esc = false
        else if (ch === '\\') esc = true
        else if (ch === '"') inQuotes = false
      } else if (ch === ',') {
        cells.push(cur)
        cur = ''
      } else {
        if (ch === '"' && cur.length === 0) inQuotes = true
        cur += ch
      }
    }
    cells.push(cur)
    return cells
  }

  function decodeCell(cell) {
    if (cell === '~') return { present: false, value: undefined }
    if (cell === 'null') return { present: true, value: null }
    if (cell === 'true') return { present: true, value: true }
    if (cell === 'false') return { present: true, value: false }
    if (cell.startsWith('"') && cell.endsWith('"')) {
      return { present: true, value: JSON.parse(cell) }
    }
    if (/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(cell)) {
      return { present: true, value: Number(cell) }
    }
    return { present: true, value: cell }
  }

  function verifyToonRoundTrip(rows, keys, bodyLines) {
    if (bodyLines.length !== rows.length) return false
    let rIdx = -1
    while ((rIdx += 1) < rows.length) {
      const orig = rows.at(rIdx)
      const cells = splitToonRow(bodyLines.at(rIdx))
      if (cells.length !== keys.length) return false
      let cIdx = -1
      while ((cIdx += 1) < keys.length) {
        const k = keys.at(cIdx)
        const hadKey = Object.prototype.hasOwnProperty.call(orig, k) && typeof orig[k] !== 'undefined'
        const dec = decodeCell(cells.at(cIdx))
        if (dec.present !== hadKey) return false
        if (hadKey && !Object.is(dec.value, orig[k])) return false
      }
    }
    return true
  }

  function formatScaledBigInt(sumBig, scale) {
    if (scale === 0) return sumBig.toString()
    const neg = sumBig < 0n
    const absStr = (neg ? -sumBig : sumBig).toString().padStart(scale + 1, '0')
    const intPart = absStr.slice(0, absStr.length - scale)
    const fracPart = absStr.slice(absStr.length - scale).replace(/0+$/, '')
    const prefix = neg ? '-' : ''
    return fracPart ? (prefix + intPart + '.' + fracPart) : (prefix + intPart)
  }

  const EXPLICIT_COL_QUERY_RE = /\?|\b(?:which|what|who|where|when|how\s+many|sum|total|average|avg|mean|min|minimum|lowest|max|maximum|highest|only\s+show|filter\s+by)\b/i

  function hasExplicitColumnQuery(qStr, cols, qLow, qWords) {
    if (!qStr || qStr.length < 8 || cols.length < 4 || !EXPLICIT_COL_QUERY_RE.test(qStr)) return false
    let cIdx = -1
    while ((cIdx += 1) < cols.length) {
      const col = cols.at(cIdx)
      if (cIdx > 0 && !ID_KEY_RE.test(col) && keyMatchesQuery(col, qLow, qWords)) {
        return true
      }
    }
    return false
  }

  function keyMatchesQuery(k, qLow, qWords) {
    const kl = k.toLowerCase()
    if (qLow.includes(kl)) return true
    const parts = kl.split(/[_\-.]+/).filter((p) => p.length >= 3 && !/^(?:usd|sgd|eur|num|val|cnt)$/.test(p))
    return parts.some((p) => qWords.has(p))
  }

  function computeExactColumnStats(rows, allKeys, queryContext) {
    const qLow = String(queryContext || '').toLowerCase()
    const qWords = new Set(qLow.match(/[a-z0-9]+/g) || [])
    const metricCandidates = []

    for (const k of allKeys) {
      if (NON_METRIC_KEY_RE.test(k)) continue
      let numCount = 0
      for (const r of rows) {
        if (typeof r[k] === 'number' && Number.isFinite(r[k])) numCount += 1
      }
      if (numCount >= 3) metricCandidates.push(k)
    }
    if (metricCandidates.length === 0) return []

    const matchedMetrics = metricCandidates.filter((k) => keyMatchesQuery(k, qLow, qWords))
    const targetKeys = matchedMetrics.length > 0 ? matchedMetrics : metricCandidates.slice(0, 4)

    const summaries = []
    for (const k of targetKeys) {
      const nums = []
      let canBigInt = true
      let maxScale = 0
      for (const r of rows) {
        const v = r[k]
        if (typeof v === 'number' && Number.isFinite(v)) {
          nums.push(v)
          const s = String(v)
          if (/[eE]/.test(s)) {
            canBigInt = false
          } else {
            const dot = s.indexOf('.')
            if (dot !== -1) {
              const sc = s.length - dot - 1
              if (sc > 12) canBigInt = false
              else if (sc > maxScale) maxScale = sc
            }
          }
        }
      }
      if (nums.length < 3) continue
      let minVal = nums.at(0)
      let maxVal = nums.at(0)
      for (const n of nums) {
        if (n < minVal) minVal = n
        if (n > maxVal) maxVal = n
      }
      let sumStr = ''
      let avgStr = ''
      if (canBigInt) {
        let sumBig = 0n
        for (const n of nums) {
          const s = String(n)
          const neg = s.startsWith('-')
          const unsigned = neg ? s.slice(1) : s
          const parts = unsigned.split('.')
          const whole = parts.at(0) || '0'
          const frac = (parts.at(1) || '').padEnd(maxScale, '0')
          const scaled = BigInt(whole + frac)
          sumBig += neg ? -scaled : scaled
        }
        sumStr = formatScaledBigInt(sumBig, maxScale)
        const avgNum = Number(sumStr) / nums.length
        avgStr = Math.abs(avgNum) > 0 && Math.abs(avgNum) < 0.001
          ? Number(avgNum.toPrecision(6)).toString()
          : (Math.round(avgNum * 1000000) / 1000000).toString()
      } else {
        let fSum = 0
        for (const n of nums) fSum += n
        sumStr = Number(fSum.toPrecision(10)).toString()
        const avgF = fSum / nums.length
        avgStr = Number(avgF.toPrecision(6)).toString()
      }
      summaries.push(k + ': count=' + nums.length + ' sum=' + sumStr + ' avg=' + avgStr + ' min=' + String(minVal) + ' max=' + String(maxVal))
    }
    return summaries
  }

  function tryEncodeLosslessToon(rawJsonStr, queryContext, allowMaxProj) {
    const cleaned = cleanText(rawJsonStr).trim()
    if (!cleaned || hasUnsafeJsonLexeme(cleaned)) return null
    let parsed = null
    try {
      parsed = JSON.parse(cleaned)
    } catch (e) {
      return null
    }

    let label = 'rows'
    let rows = null
    const metaPairs = []

    if (Array.isArray(parsed)) {
      rows = parsed
    } else if (parsed && typeof parsed === 'object') {
      const entries = Object.entries(parsed)
      let arrKey = null
      for (const pair of entries) {
        const k = pair.at(0)
        const v = pair.at(1)
        if (Array.isArray(v) && !arrKey) {
          arrKey = k
          rows = v
        } else if (v === null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
          metaPairs.push(k + '=' + (typeof v === 'string' ? JSON.stringify(v) : String(v)))
        } else {
          return null
        }
      }
      if (arrKey && /^[A-Za-z_]\w*$/.test(arrKey)) label = arrKey
    }

    if (!Array.isArray(rows) || rows.length < 3) return null

    function decommuteNestedRows(srcRows) {
      const pathObjFreq = new Map()
      const minExpandCnt = Math.ceil(srcRows.length * 0.75)
      const countPlainObjects = (node, pfx, depth) => {
        for (const k of Object.keys(node)) {
          const fullK = pfx ? (pfx + '.' + k) : k
          const v = node[k]
          if (v !== null && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0 && Object.keys(v).length <= 24) {
            pathObjFreq.set(fullK, (pathObjFreq.get(fullK) || 0) + 1)
            if (depth < 1) countPlainObjects(v, fullK, depth + 1)
          }
        }
      }
      for (const item of srcRows) {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          countPlainObjects(item, '', 0)
        }
      }

      const outRows = []
      for (const item of srcRows) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) return null
        const flat = {}
        const walk = (node, pfx, depth) => {
          const ks = Object.keys(node)
          if (ks.length === 0 && pfx) {
            flat[pfx] = '{}'
            return true
          }
          for (const k of ks) {
            const fullK = pfx ? (pfx + '.' + k) : k
            if (!/^[A-Za-z0-9_.+-]+$/.test(fullK)) return false
            const v = node[k]
            const canExpand =
              v !== null &&
              typeof v === 'object' &&
              !Array.isArray(v) &&
              depth < 2 &&
              (pathObjFreq.get(fullK) || 0) >= minExpandCnt
            if (canExpand) {
              if (!walk(v, fullK, depth + 1)) return false
            } else if (v !== null && typeof v === 'object') {
              flat[fullK] = minifyJSONLexically(JSON.stringify(v))
            } else {
              flat[fullK] = v
            }
          }
          return true
        }
        if (!walk(item, '', 0)) return null
        if (Object.keys(flat).length === 0 || Object.keys(flat).length > 96) return null
        outRows.push(flat)
      }
      return outRows
    }

    let needsDecommute = false
    for (const item of rows) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return null
      const ks = Object.keys(item)
      if (ks.length === 0) return null
      for (const k of ks) {
        if (!/^[A-Za-z0-9_.+-]+$/.test(k)) return null
        const val = item[k]
        if (val !== null && typeof val === 'object') needsDecommute = true
      }
    }
    if (needsDecommute) {
      const flatRows = decommuteNestedRows(rows)
      if (!flatRows) return null
      rows = flatRows
    }

    const keyFreq = new Map()
    for (const item of rows) {
      const ks = Object.keys(item)
      for (const k of ks) {
        keyFreq.set(k, (keyFreq.get(k) || 0) + 1)
      }
    }

    const allKeys = Array.from(keyFreq.keys())
    if (allKeys.length === 0) return null
    let cov = 0
    for (const c of keyFreq.values()) cov += c / rows.length
    if (cov / allKeys.length < 0.72) return null

    let activeKeys = allKeys
    const constantPairs = []
    const qTrim = queryContext ? queryContext.trim() : ''
    const qLow = qTrim.toLowerCase()
    const qWords = new Set(qLow.match(/[a-z\d]+/g) || [])
    const hasExplicitCol = hasExplicitColumnQuery(qTrim, allKeys, qLow, qWords)

    if (allowMaxProj && hasExplicitCol) {
      const kept = []
      let idKept = false
      let kIdx = -1
      while ((kIdx += 1) < allKeys.length) {
        const k = allKeys.at(kIdx)
        const matchesQ = keyMatchesQuery(k, qLow, qWords)
        const firstVal = rows.at(0)[k]
        const allSame = rows.every((r) => Object.prototype.hasOwnProperty.call(r, k) && Object.is(r[k], firstVal))
        if (allSame && kIdx > 0 && !ID_KEY_RE.test(k) && !matchesQ) {
          const cCell = encodeCell(firstVal, true)
          if (cCell !== null) constantPairs.push(k + '=' + cCell)
          continue
        }
        if (matchesQ || STATUS_KEY_RE.test(k) || (!idKept && (kIdx === 0 || ID_KEY_RE.test(k)))) {
          kept.push(k)
          if (kIdx === 0 || ID_KEY_RE.test(k)) idKept = true
        }
      }
      if (kept.length >= 2 && kept.length < allKeys.length) {
        activeKeys = kept
      } else {
        constantPairs.length = 0
      }
    }

    if (activeKeys === allKeys && (allKeys.length >= 6 || (needsDecommute && allKeys.length >= 5)) && rows.length >= 5) {
      const nonConstKeys = []
      let kIdx = -1
      while ((kIdx += 1) < allKeys.length) {
        const k = allKeys.at(kIdx)
        const matchesQ = qTrim.length >= 4 && keyMatchesQuery(k, qLow, qWords)
        const firstVal = rows.at(0)[k]
        const allSame = rows.every((r) => Object.prototype.hasOwnProperty.call(r, k) && Object.is(r[k], firstVal))
        if (allSame && kIdx > 0 && !ID_KEY_RE.test(k) && !matchesQ) {
          const cCell = encodeCell(firstVal, true)
          if (cCell !== null) {
            constantPairs.push(k + '=' + cCell)
            continue
          }
        }
        nonConstKeys.push(k)
      }
      if (nonConstKeys.length >= 1 && nonConstKeys.length < allKeys.length) {
        activeKeys = nonConstKeys
      } else {
        constantPairs.length = 0
      }
    }

    const encodedMatrix = []
    const baseBodyLines = []
    for (const item of rows) {
      const encodedCells = []
      for (const k of activeKeys) {
        const hasK = Object.prototype.hasOwnProperty.call(item, k)
        const cell = encodeCell(item[k], hasK)
        if (cell === null) return null
        encodedCells.push(cell)
      }
      encodedMatrix.push(encodedCells)
      baseBodyLines.push(encodedCells.join(','))
    }

    if (!verifyToonRoundTrip(rows, activeKeys, baseBodyLines)) return null

    const jsonColStrings = activeKeys.map((k) => {
      const list = []
      for (const rObj of rows) {
        const v = rObj[k]
        if (v === null || typeof v === 'undefined') {
          list.push(null)
        } else if (typeof v === 'string') {
          list.push(v)
        } else {
          return null
        }
      }
      return list
    })
    const displayHeaders = applyCircumfixToColumns(
      activeKeys,
      allKeys.length,
      jsonColStrings,
      encodedMatrix,
      formatCsvCellVerbatim
    )
    const bodyLines = encodedMatrix.map((rowArr) => rowArr.join(','))

    const outParts = []
    const allMeta = metaPairs.concat(constantPairs)
    if (allMeta.length > 0) outParts.push('meta: ' + allMeta.join(' '))
    outParts.push(label + '[' + rows.length + ']{' + displayHeaders.join(',') + '}:')
    for (const ln of bodyLines) outParts.push(ln)

    if (queryContext && AGG_INTENT_RE.test(queryContext)) {
      const stats = computeExactColumnStats(rows, allKeys, queryContext)
      if (stats.length > 0) {
        outParts.push('[Exact stats across all ' + rows.length + ' rows: ' + stats.join(' | ') + ']')
      }
    }

    return outParts.join('\n')
  }

  function findJsonSpanInPrompt(text) {
    let start = -1
    let openCh = ''
    let closeCh = ''
    let i = -1
    const n = text.length
    while ((i += 1) < n) {
      const c = text.charAt(i)
      if (c === '[' || c === '{') {
        const after = text.slice(i + 1).trimStart()
        if ((c === '[' && after.startsWith('{')) || (c === '{' && after.startsWith('"'))) {
          start = i
          openCh = c
          closeCh = c === '[' ? ']' : '}'
          break
        }
      }
    }
    if (start === -1) return null
    let depth = 0
    let inStr = false
    let esc = false
    let j = start - 1
    while ((j += 1) < n) {
      const ch = text.charAt(j)
      if (inStr) {
        if (esc) esc = false
        else if (ch === '\\') esc = true
        else if (ch === '"') inStr = false
      } else {
        if (ch === '"') inStr = true
        else if (ch === openCh) depth += 1
        else if (ch === closeCh) {
          depth -= 1
          if (depth === 0) {
            return { start, end: j }
          }
        }
      }
    }
    return null
  }

  function logTemplateSignature(line) {
    return line
      .trim()
      .replace(/^\[[A-Za-z]{3}\s+[A-Za-z]{3}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}(?:\.\d+)?\s+\d{4}\]\s*/, '<TS> ')
      .replace(/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d+)?(?:Z|[+-]\d{2}:?\d{2})?\s*/, '<TS> ')
      .replace(/^\w{3}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}\s*/, '<TS> ')
      .replace(/\[\d{1,7}\](?=:|\s)/g, '[<PID>]')
      .replace(/\b(slot|child|pid|uid|euid|tty|port|worker|seq|attempt)\s+\d+\b/gi, '$1 <N>')
      .replace(/\b\d{2}:\d{2}:\d{2}(?:\.\d+)?\b/g, '<TIME>')
      .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '<UUID>')
      .replace(/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/g, '<IP>')
      .replace(/\b0x[0-9a-f]+\b/gi, '<HEX>')
      .replace(/\b\d+(?:\.\d+)?(?:ms|us|ns|s|sec|m|min|h|%|kb|mb|gb|tb|b|rps)\b/gi, '<UNIT>')
      .replace(/\b(?!(?:status|status_code|code|http|err|errno|error|exit|exit_code|rc|ret)\b)([A-Za-z_]\w*[=:])-?\d+(?:\.\d+)?%?/gi, '$1<N>')
      .replace(/(?<!HTTP )(?<!HTTP\/1\.)(?<!status )(?<!code )\b\d{4,}\b/g, '<ID>')
  }

  function foldRepeatedLogsSafe(text) {
    const src = cleanText(text)
    const lines = src.split('\n')
    if (lines.length < 8) return null

    let nonEmpty = 0
    let logCount = 0
    for (const ln of lines) {
      const t = ln.trim()
      if (!t) continue
      nonEmpty += 1
      if (LOG_HEAD_RE.test(t) || STACK_FRAME_RE.test(ln)) logCount += 1
    }
    if (nonEmpty < 7 || logCount / nonEmpty < 0.55) return null

    const sigCounts = new Map()
    const lineSigs = []
    let idx = -1
    while ((idx += 1) < lines.length) {
      const ln = lines.at(idx)
      const t = ln.trim()
      if (!t || STACK_FRAME_RE.test(ln) || ln.includes('?')) {
        lineSigs.push(null)
      } else {
        const sig = logTemplateSignature(ln)
        lineSigs.push(sig)
        sigCounts.set(sig, (sigCounts.get(sig) || 0) + 1)
      }
    }

    const seenPerSig = new Map()
    const out = []
    let foldedRun = 0
    let k = -1
    while ((k += 1) < lines.length) {
      const curLn = lines.at(k)
      const sig = lineSigs.at(k)
      const freq = sig ? (sigCounts.get(sig) || 0) : 0
      if (!sig || freq < 3) {
        if (foldedRun > 0) {
          out.push('[... ' + foldedRun + 'x repeated routine log omitted ...]')
          foldedRun = 0
        }
        if (STACK_FRAME_RE.test(curLn) && /(?:node_modules|internal\/modules|site-packages|java\.base\/)/.test(curLn)) {
          let vRun = 1
          while (k + 1 < lines.length && STACK_FRAME_RE.test(lines.at(k + 1)) && /(?:node_modules|internal\/modules|site-packages|java\.base\/)/.test(lines.at(k + 1))) {
            vRun += 1
            k += 1
          }
          if (vRun >= 2) {
            out.push('    [... ' + vRun + 'x vendor stack frames omitted ...]')
            continue
          }
        }
        out.push(curLn)
      } else {
        const seen = (seenPerSig.get(sig) || 0) + 1
        seenPerSig.set(sig, seen)
        if (seen === 1) {
          if (foldedRun > 0) {
            out.push('[... ' + foldedRun + 'x repeated routine log omitted ...]')
            foldedRun = 0
          }
          out.push(curLn)
        } else {
          foldedRun += 1
        }
      }
    }
    if (foldedRun > 0) {
      out.push('[... ' + foldedRun + 'x repeated routine log omitted ...]')
    }

    const extraOpts = Array.from(arguments).at(1)
    const isMaxLog = Boolean(extraOpts && String(extraOpts.mode || '').toLowerCase() === 'max')
    const hasMathWord = /\b(?:avg|average|sum|mean|median|exact|every)\b/i.test(src)
    let finalLines = out

    if (isMaxLog && !hasMathWord && out.length >= 2) {
      const msVals = []
      const msRe = /\bms=(\d+(?:\.\d+)?)\b/
      for (const origLn of lines) {
        if (/\b(?:INFO|DEBUG|TRACE)\b/.test(origLn)) {
          const mm = origLn.match(msRe)
          if (mm) msVals.push(Number(mm.at(1)))
        }
      }
      let minMs = Infinity
      let maxMs = -Infinity
      for (const mv of msVals) {
        if (mv < minMs) minMs = mv
        if (mv > maxMs) maxMs = mv
      }
      const rangeTag = msVals.length >= 2 ? ('ms=' + minMs + '..' + maxMs) : ''
      const compacted = []
      let p = -1
      while ((p += 1) < out.length) {
        const curOut = out.at(p)
        const nxtOut = p + 1 < out.length ? out.at(p + 1) : ''
        const omMatch = nxtOut ? nxtOut.match(/^\[\.\.\.\s*(\d+)x repeated routine log omitted\s*\.\.\.\]$/) : null
        if (omMatch) {
          const totalCnt = Number(omMatch.at(1)) + 1
          let stripped = curOut
            .replace(/^\[[A-Za-z]{3}\s+[A-Za-z]{3}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}(?:\.\d+)?\s+\d{4}\]\s+/, '')
            .replace(/^\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?\s+/, '')
            .replace(/^\w{3}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}\s+/, '')
          if (rangeTag && /\bms=\d+(?:\.\d+)?\b/.test(stripped)) {
            stripped = stripped.replace(/\bms=\d+(?:\.\d+)?\b/, rangeTag)
          }
          compacted.push('[' + totalCnt + 'x ' + stripped + ']')
          p += 1
        } else {
          compacted.push(curOut)
        }
      }
      finalLines = compacted
    }

    const candidate = finalLines.join('\n')
    const saved = estTok(src) - estTok(candidate)
    return saved >= 6 ? { text: candidate, savedTokens: saved, kind: 'logs folded' } : null
  }

  const PIPE_SEP_LINE_RE = /^\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?\s*$/
  const STRICT_METRIC_NUM_RE = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/

  function splitMarkdownPipeRow(line) {
    let s = line.trim()
    if (s.startsWith('|')) s = s.slice(1)
    if (s.endsWith('|')) s = s.slice(0, -1)
    return s.split('|').map((c) => c.replace(/<br\s*\/?>/gi, ' ').replace(/\s+/g, ' ').trim())
  }

  function formatCsvCellVerbatim(val) {
    if (/[,"\r\n]/.test(val)) {
      return '"' + val.replace(/"/g, '""') + '"'
    }
    return val
  }

  function applyCircumfixToColumns(hdrNames, totalOrigCols, colStringLists, gridRows, cellEncoder) {
    const outHdrs = hdrNames.slice()
    if (totalOrigCols < 6 || gridRows.length < 5) return outHdrs
    const DELIM_SET = '.-/_:'
    const PURE_NUM_RE = /^[+-]?\d+(?:\.\d+)?$/
    const HANDLE_RE = /_[tuapihekc]\d+\b|\[REDACTED/i
    const SAFE_AFFIX_RE = /^[A-Za-z\d._:/{}-]+$/
    const HEX_PFX_RE = /^(?:sha)?[\da-f]{10,}$/i
    const URL_COL0_RE = /(?:^|[._])(?:url|uri|href|endpoint|repo_api)$/i

    let pos = -1
    while ((pos += 1) < outHdrs.length) {
      const colName = outHdrs.at(pos)
      if (ID_KEY_RE.test(colName)) continue
      if (pos === 0 && !URL_COL0_RE.test(colName)) continue
      const vals = colStringLists.at(pos)
      if (!Array.isArray(vals) || vals.length !== gridRows.length) continue

      const nonNullStrs = []
      let invalidType = false
      for (const s of vals) {
        if (s === null || typeof s === 'undefined') continue
        if (typeof s !== 'string' || PURE_NUM_RE.test(s) || HANDLE_RE.test(s) || s.startsWith('[') || s.startsWith('{')) {
          invalidType = true
          break
        }
        if (s.length >= 7) nonNullStrs.push(s)
      }
      const minMatchedRows = Math.max(5, Math.ceil(vals.length * 0.72))
      if (invalidType || nonNullStrs.length < minMatchedRows) continue

      const prefixCounts = new Map()
      for (const s of nonNullStrs) {
        let d = -1
        while ((d += 1) < s.length - 1) {
          if (DELIM_SET.includes(s.charAt(d)) && d >= 2) {
            const candP = s.slice(0, d + 1)
            prefixCounts.set(candP, (prefixCounts.get(candP) || 0) + 1)
          }
        }
        if (/^(?:sha)?[\da-f]{12,}$/i.test(s)) {
          const hexP = s.slice(0, s.length - 4)
          if (hexP.length >= 10 && HEX_PFX_RE.test(hexP)) {
            prefixCounts.set(hexP, (prefixCounts.get(hexP) || 0) + 1)
          }
        }
      }

      let snapP = ''
      for (const pair of prefixCounts.entries()) {
        const cand = pair.at(0)
        const cnt = pair.at(1)
        if (cnt >= minMatchedRows && cand.length > snapP.length) {
          snapP = cand
        }
      }

      const matchingAfterP = nonNullStrs.filter((s) => !snapP || s.startsWith(snapP))
      if (matchingAfterP.length < minMatchedRows) continue

      let snapS = ''
      const rem0 = matchingAfterP.at(0).slice(snapP.length)
      let sLen = rem0.length
      let mIdx = 0
      while ((mIdx += 1) < matchingAfterP.length) {
        const rem = matchingAfterP.at(mIdx).slice(snapP.length)
        const lim = Math.min(sLen, rem.length)
        let k = 0
        while (k < lim && rem0.charCodeAt(rem0.length - 1 - k) === rem.charCodeAt(rem.length - 1 - k)) k += 1
        sLen = k
      }
      const rawS = sLen > 0 ? rem0.slice(rem0.length - sLen) : ''
      if (rawS.length >= 3) {
        let firstD = -1
        let si = -1
        while ((si += 1) < rawS.length) {
          if (DELIM_SET.includes(rawS.charAt(si))) {
            firstD = si
            break
          }
        }
        if (firstD !== -1 && rawS.length - firstD >= 3) snapS = rawS.slice(firstD)
      }

      const totAffix = snapP.length + snapS.length
      if (totAffix < 6) continue
      if (snapP && !SAFE_AFFIX_RE.test(snapP)) snapP = ''
      if (snapS && !SAFE_AFFIX_RE.test(snapS)) snapS = ''
      if (!snapP && !snapS) continue

      const nextCells = []
      let origCost = 0
      let newCost = 0
      let matchedCnt = 0
      let outlierCnt = 0
      let roundOk = true

      let rPtr = -1
      while ((rPtr += 1) < vals.length) {
        const s = vals.at(rPtr)
        if (s === null || typeof s === 'undefined') {
          nextCells.push(gridRows.at(rPtr).at(pos))
          continue
        }
        const fitsAffix = s.length > totAffix && (!snapP || s.startsWith(snapP)) && (!snapS || s.endsWith(snapS))
        if (fitsAffix) {
          const ePos = snapS ? (s.length - snapS.length) : s.length
          const mid = s.slice(snapP.length, ePos)
          if (!mid || mid.startsWith('=') || mid === 'null' || mid === '~' || (snapP + mid + snapS) !== s) {
            roundOk = false
            break
          }
          const encMid = cellEncoder(mid)
          if (encMid === null) {
            roundOk = false
            break
          }
          nextCells.push(encMid)
          origCost += estTok(s)
          newCost += estTok(encMid)
          matchedCnt += 1
        } else {
          outlierCnt += 1
          if (outlierCnt > Math.max(2, Math.floor(vals.length * 0.2))) {
            roundOk = false
            break
          }
          const escOutlier = cellEncoder('=' + s)
          if (escOutlier === null) {
            roundOk = false
            break
          }
          nextCells.push(escOutlier)
          origCost += estTok(s)
          newCost += estTok(escOutlier)
        }
      }
      if (!roundOk || matchedCnt < minMatchedRows) continue

      const spec = '(' + snapP.replace(/\{/g, '%7B').replace(/\}/g, '%7D') + '*' + snapS.replace(/\{/g, '%7B').replace(/\}/g, '%7D') + ')'
      if (origCost - (estTok(spec) + newCost) < 8) continue

      outHdrs.splice(pos, 1, colName + spec)
      let gIdx = -1
      while ((gIdx += 1) < gridRows.length) {
        gridRows.at(gIdx).splice(pos, 1, nextCells.at(gIdx))
      }
    }
    return outHdrs
  }

  function tryTranscodeMarkdownPipeTable(src, allowMaxProj) {
    const lines = src.split('\n')
    const n = lines.length
    let startLine = -1
    let endLine = -1
    let headers = null
    let rawMatrix = null

    let i = -1
    while ((i += 1) + 2 < n) {
      const hdrLn = lines.at(i).trim()
      const sepLn = lines.at(i + 1).trim()
      if (hdrLn.includes('|') && PIPE_SEP_LINE_RE.test(sepLn)) {
        const hCols = splitMarkdownPipeRow(hdrLn)
        const sCols = splitMarkdownPipeRow(sepLn)
        if (hCols.length >= 2 && hCols.length === sCols.length && hCols.every(Boolean)) {
          const rowsFound = []
          let j = i + 2
          while (j < n) {
            const cur = lines.at(j).trim()
            if (!cur || !cur.includes('|')) break
            const cCols = splitMarkdownPipeRow(cur)
            if (cCols.length !== hCols.length) break
            rowsFound.push(cCols)
            j += 1
          }
          if (rowsFound.length >= 4) {
            startLine = i
            endLine = j - 1
            headers = hCols
            rawMatrix = rowsFound
            break
          }
        }
      }
    }

    if (!headers || !rawMatrix) return null

    const preLines = lines.slice(0, startLine).join('\n').trimEnd()
    const postLines = lines.slice(endLine + 1).join('\n').trimStart()
    const outsideQ = (preLines + ' ' + postLines).trim()
    if (FORMAT_GUARD_RE.test(outsideQ)) return null

    const rowObjs = rawMatrix.map((cells) => {
      const obj = {}
      let cIdx = -1
      while ((cIdx += 1) < headers.length) {
        const key = headers.at(cIdx)
        const cellStr = cells.at(cIdx)
        if (STRICT_METRIC_NUM_RE.test(cellStr) && cellStr.replace(/^-/, '').replace(/\..*$/, '').length <= 15) {
          obj[key] = Number(cellStr)
        } else {
          obj[key] = cellStr
        }
      }
      return obj
    })

    let keepIndices = headers.map((_, idx) => idx)
    const constantPairs = []
    const qLow = outsideQ.toLowerCase()
    const qWords = new Set(qLow.match(/[a-z\d]+/g) || [])
    const hasExplicit = hasExplicitColumnQuery(outsideQ, headers, qLow, qWords)

    if (allowMaxProj && hasExplicit) {
      const chosen = []
      let idKept = false
      let cIdx = -1
      while ((cIdx += 1) < headers.length) {
        const h = headers.at(cIdx)
        const matchesQ = keyMatchesQuery(h, qLow, qWords)
        const firstCell = rawMatrix.at(0).at(cIdx)
        const allSame = rawMatrix.every((r) => r.at(cIdx) === firstCell)
        if (allSame && cIdx > 0 && !ID_KEY_RE.test(h) && !matchesQ) {
          constantPairs.push(h + '=' + formatCsvCellVerbatim(firstCell))
          continue
        }
        if (matchesQ || STATUS_KEY_RE.test(h) || (!idKept && (cIdx === 0 || ID_KEY_RE.test(h)))) {
          chosen.push(cIdx)
          if (cIdx === 0 || ID_KEY_RE.test(h)) idKept = true
        }
      }
      if (chosen.length >= 2 && chosen.length < headers.length) {
        keepIndices = chosen
      } else {
        constantPairs.length = 0
      }
    }

    if (keepIndices.length === headers.length && headers.length >= 6 && rawMatrix.length >= 5) {
      const nonConst = []
      let cIdx = -1
      while ((cIdx += 1) < headers.length) {
        const h = headers.at(cIdx)
        const matchesQ = outsideQ.length >= 4 && keyMatchesQuery(h, qLow, qWords)
        const firstCell = rawMatrix.at(0).at(cIdx)
        const allSame = rawMatrix.every((r) => r.at(cIdx) === firstCell)
        if (allSame && cIdx > 0 && !ID_KEY_RE.test(h) && !matchesQ) {
          constantPairs.push(h + '=' + formatCsvCellVerbatim(firstCell))
          continue
        }
        nonConst.push(cIdx)
      }
      if (nonConst.length >= 1 && nonConst.length < headers.length) {
        keepIndices = nonConst
      } else {
        constantPairs.length = 0
      }
    }

    const activeHeaders = keepIndices.map((idx) => headers.at(idx))
    const pipeGrid = rawMatrix.map((rCells) => keepIndices.map((idx) => formatCsvCellVerbatim(rCells.at(idx))))
    const pipeColStrings = keepIndices.map((idx) => rawMatrix.map((rCells) => String(rCells.at(idx) || '')))
    const dispPipeHeaders = applyCircumfixToColumns(
      activeHeaders,
      headers.length,
      pipeColStrings,
      pipeGrid,
      formatCsvCellVerbatim
    )
    const outTableLines = []
    if (constantPairs.length > 0) outTableLines.push('meta: ' + constantPairs.join(' '))
    outTableLines.push('rows[' + rawMatrix.length + ']{' + dispPipeHeaders.join(',') + '}:')
    for (const rCells of pipeGrid) {
      outTableLines.push(rCells.join(','))
    }

    if (outsideQ && AGG_INTENT_RE.test(outsideQ)) {
      const stats = computeExactColumnStats(rowObjs, headers, outsideQ)
      if (stats.length > 0) {
        outTableLines.push('[Exact stats across all ' + rawMatrix.length + ' rows: ' + stats.join(' | ') + ']')
      }
    }

    const packedTable = outTableLines.join('\n')
    const rebuilt = [preLines, packedTable, postLines].filter(Boolean).join('\n\n')
    const saved = estTok(src) - estTok(rebuilt)
    return saved >= 6 ? { text: rebuilt, savedTokens: saved, kind: 'table packed' } : null
  }

  function tryTranscodeTsvTable(src, allowMaxProj) {
    if (!src.includes('\t')) return null
    const lines = src.split('\n')
    const n = lines.length
    let startLine = -1
    let endLine = -1
    let headers = null
    let rawMatrix = null

    let i = -1
    while ((i += 1) + 4 < n) {
      const ln = lines.at(i).trim()
      if (ln.includes('\t')) {
        const hCols = lines.at(i).split('\t').map((c) => c.trim())
        if (hCols.length >= 3 && hCols.every((c) => /^[A-Za-z_][A-Za-z0-9_ .-]{0,39}$/.test(c))) {
          const rowsFound = []
          let j = i + 1
          while (j < n) {
            const curRaw = lines.at(j)
            if (!curRaw.trim() || !curRaw.includes('\t')) break
            const cCols = curRaw.split('\t').map((c) => c.trim())
            if (cCols.length !== hCols.length) break
            rowsFound.push(cCols)
            j += 1
          }
          if (rowsFound.length >= 4) {
            startLine = i
            endLine = j - 1
            headers = hCols
            rawMatrix = rowsFound
            break
          }
        }
      }
    }

    if (!headers || !rawMatrix) return null

    const preLines = lines.slice(0, startLine).join('\n').trimEnd()
    const postLines = lines.slice(endLine + 1).join('\n').trimStart()
    const outsideQ = (preLines + ' ' + postLines).trim()
    if (FORMAT_GUARD_RE.test(outsideQ)) return null

    const rowObjs = rawMatrix.map((cells) => {
      const obj = {}
      let cIdx = -1
      while ((cIdx += 1) < headers.length) {
        const key = headers.at(cIdx)
        const cellStr = cells.at(cIdx)
        if (STRICT_METRIC_NUM_RE.test(cellStr) && cellStr.replace(/^-/, '').replace(/\..*$/, '').length <= 15) {
          obj[key] = Number(cellStr)
        } else {
          obj[key] = cellStr
        }
      }
      return obj
    })

    const qLow = outsideQ.toLowerCase()
    const qWords = new Set(qLow.match(/[a-z0-9]+/g) || [])
    const hasExplicit = hasExplicitColumnQuery(outsideQ, headers, qLow, qWords)

    const keepIndices = []
    const constantPairs = []
    let idKept = false
    let cIdx = -1
    while ((cIdx += 1) < headers.length) {
      const h = headers.at(cIdx)
      const matchesQ = keyMatchesQuery(h, qLow, qWords)
      const firstCell = rawMatrix.at(0).at(cIdx)
      const allSame = rawMatrix.every((r) => r.at(cIdx) === firstCell)

      if (allSame && cIdx > 0 && headers.length >= 6 && !ID_KEY_RE.test(h) && !matchesQ && rawMatrix.length >= 5) {
        constantPairs.push(h + '=' + formatCsvCellVerbatim(firstCell))
        continue
      }
      if (!allowMaxProj || !hasExplicit || matchesQ || STATUS_KEY_RE.test(h) || (!idKept && ID_KEY_RE.test(h))) {
        keepIndices.push(cIdx)
        if (ID_KEY_RE.test(h)) idKept = true
      }
    }

    if (keepIndices.length === 0) {
      let k = -1
      while ((k += 1) < headers.length) keepIndices.push(k)
      constantPairs.length = 0
    }

    const activeHeaders = keepIndices.map((idx) => headers.at(idx))
    const tsvGrid = rawMatrix.map((rCells) => keepIndices.map((idx) => formatCsvCellVerbatim(rCells.at(idx))))
    const tsvColStrings = keepIndices.map((idx) => rawMatrix.map((rCells) => String(rCells.at(idx) || '')))
    const dispTsvHeaders = applyCircumfixToColumns(
      activeHeaders,
      headers.length,
      tsvColStrings,
      tsvGrid,
      formatCsvCellVerbatim
    )
    const outTableLines = []
    if (constantPairs.length > 0) outTableLines.push('meta: ' + constantPairs.join(' '))
    outTableLines.push('rows[' + rawMatrix.length + ']{' + dispTsvHeaders.join(',') + '}:')
    for (const rCells of tsvGrid) {
      outTableLines.push(rCells.join(','))
    }

    if (outsideQ && AGG_INTENT_RE.test(outsideQ)) {
      const stats = computeExactColumnStats(rowObjs, headers, outsideQ)
      if (stats.length > 0) {
        outTableLines.push('[Exact stats across all ' + rawMatrix.length + ' rows: ' + stats.join(' | ') + ']')
      }
    }

    const packedTable = outTableLines.join('\n')
    const rebuilt = [preLines, packedTable, postLines].filter(Boolean).join('\n\n')
    const saved = estTok(src) - estTok(rebuilt)
    return saved >= 6
      ? { text: rebuilt, savedTokens: saved, kind: 'table packed' }
      : { text: src, savedTokens: 0, kind: 'optimal' }
  }

  function optimizeStructuredOrLogs(rawInput, opts) {
    const src = cleanText(rawInput)
    const trimmed = src.trim()
    if (!trimmed) return null
    const mode = opts && typeof opts.mode === 'string' ? opts.mode.toLowerCase() : 'balanced'
    const isMax = mode === 'max'

    if (mode === 'safe') {
      if (isCompleteValidJSON(trimmed)) {
        const min = minifyJSONLexically(trimmed)
        const saved = Math.max(0, estTok(src) - estTok(min))
        return min !== trimmed && saved > 0 ? { text: min, savedTokens: saved, kind: 'minified' } : { text: rawInput, savedTokens: 0, kind: 'optimal' }
      }
      if (src.includes(FENCE)) {
        const explicitJsonFenceRe = new RegExp(FENCE + 'json\\s*\\n([\\s\\S]*?)\\n?' + FENCE, 'gi')
        let safeFenceChanged = false
        const safeOut = src.replace(explicitJsonFenceRe, (full, inner) => {
          const innerT = String(inner || '').trim()
          if (!isCompleteValidJSON(innerT)) return full
          const minBody = minifyJSONLexically(innerT)
          const rebuiltFence = FENCE + 'json\n' + minBody + '\n' + FENCE
          if (estTok(rebuiltFence) < estTok(full)) {
            safeFenceChanged = true
            return rebuiltFence
          }
          return full
        })
        if (safeFenceChanged) {
          const svSafe = Math.max(0, estTok(src) - estTok(safeOut))
          if (svSafe > 0) return { text: safeOut, savedTokens: svSafe, kind: 'minified' }
        }
      }
      return { text: rawInput, savedTokens: 0, kind: 'untouched' }
    }

    const queryCheck = src.replace(FENCED_JSON_RE, ' ')
    if (FORMAT_GUARD_RE.test(queryCheck)) return null
    if (/(?:^|\n)[A-Za-z_]\w*\[\d+(?:\/\d+)?\]\{[^}\n]+\}:/.test(queryCheck)) return null

    if (isCompleteValidJSON(trimmed)) {
      const min = minifyJSONLexically(trimmed)
      const toon = tryEncodeLosslessToon(trimmed, '', isMax)
      if (toon && estTok(toon) + 4 < estTok(min)) {
        return { text: toon, savedTokens: Math.max(0, estTok(src) - estTok(toon)), kind: 'table packed' }
      }
      const minSaved = Math.max(0, estTok(src) - estTok(min))
      if (min !== trimmed && minSaved > 0) {
        return { text: min, savedTokens: minSaved, kind: 'minified' }
      }
      return { text: rawInput, savedTokens: 0, kind: 'optimal' }
    }

    if (src.includes(FENCE)) {
      let changedFence = false
      const outsideQ = src.replace(FENCED_JSON_RE, ' ').trim()
      const replaced = src.replace(FENCED_JSON_RE, (full, inner) => {
        const innerTrim = inner.trim()
        if (!isCompleteValidJSON(innerTrim)) return full
        const toon = tryEncodeLosslessToon(innerTrim, outsideQ, isMax)
        if (toon && estTok(toon) + 4 < estTok(full)) {
          changedFence = true
          return toon
        }
        const min = minifyJSONLexically(innerTrim)
        const fencedMin = FENCE + 'json\n' + min + '\n' + FENCE
        if (estTok(fencedMin) + 3 < estTok(full)) {
          changedFence = true
          return fencedMin
        }
        return full
      })
      if (changedFence) {
        const sv = Math.max(0, estTok(src) - estTok(replaced))
        if (sv > 0) return { text: replaced, savedTokens: sv, kind: 'table packed' }
      }
    }

    const span = findJsonSpanInPrompt(src)
    if (span) {
      const jsonPart = src.slice(span.start, span.end + 1)
      if (isCompleteValidJSON(jsonPart)) {
        let pre = src.slice(0, span.start).trimEnd()
        let post = src.slice(span.end + 1).trimStart()
        const unclosedFenceTailRe = new RegExp('(?:^|\\n)' + FENCE + '(?:json|jsonl|ndjson)?[ \\t]*$', 'i')
        if (unclosedFenceTailRe.test(pre)) {
          pre = pre.replace(unclosedFenceTailRe, '').trimEnd()
          const closeFenceHeadRe = new RegExp('^' + FENCE + '[ \\t]*(?:\\n|$)')
          if (closeFenceHeadRe.test(post)) {
            post = post.replace(closeFenceHeadRe, '').trimStart()
          }
        }
        const outsideQ = (pre + ' ' + post).trim()
        if (!FORMAT_GUARD_RE.test(outsideQ)) {
          const toon = tryEncodeLosslessToon(jsonPart, outsideQ, isMax)
          const min = minifyJSONLexically(jsonPart)
          const bestJson = (toon && estTok(toon) < estTok(min)) ? toon : min
          const rebuilt = [pre, bestJson, post].filter(Boolean).join('\n\n')
          const sv = Math.max(0, estTok(src) - estTok(rebuilt))
          if (sv >= 5) {
            return { text: rebuilt, savedTokens: sv, kind: bestJson === toon ? 'table packed' : 'minified' }
          }
        }
      }
    }

    const pipePacked = tryTranscodeMarkdownPipeTable(src, isMax)
    if (pipePacked) return pipePacked

    const tsvPacked = tryTranscodeTsvTable(src, isMax)
    if (tsvPacked) return tsvPacked

    if (root.Waterbrr.chromamorph && typeof root.Waterbrr.chromamorph.transcodeInPrompt === 'function') {
      const cm = root.Waterbrr.chromamorph.transcodeInPrompt(src, Object.assign({}, opts, { allowProjection: isMax }))
      if (cm && cm.changed && cm.savedTokens >= 6) {
        return { text: cm.text, savedTokens: cm.savedTokens, kind: 'table packed' }
      }
    }

    const logFolded = foldRepeatedLogsSafe(src, opts)
    if (logFolded) return logFolded

    return null
  }

  root.Waterbrr.losslessPack = {
    isCompleteValidJSON,
    minifyJSONLexically,
    tryEncodeLosslessToon,
    foldRepeatedLogsSafe,
    optimizeStructuredOrLogs
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
/* wb-mixed-log-traceback-synergy */
void function wbEnableMixedLogTracebackFolding() {
  const lp = globalThis.Waterbrr && globalThis.Waterbrr.losslessPack
  if (!lp || lp.__wbLogTraceSynergy || typeof lp.optimizeStructuredOrLogs !== 'function') return
  const origOpt = lp.optimizeStructuredOrLogs.bind(lp)
  const TRACE_PATH_SHORT_RE = /^(\s*File ")(?:[A-Za-z]:)?(?:\/|\\)(?:[^"\n]*?(?:site-packages|dist-packages)(?:\/|\\)|(?:[^"\n]*?(?:\/|\\))?testbed(?:\/|\\))([^"]+")/gm

  function compactEmbeddedTraceback(txt) {
    if (typeof txt !== 'string' || txt.indexOf('File "') === -1) return txt
    let next = txt.replace(TRACE_PATH_SHORT_RE, '$1$2')
    const lines = next.split('\n')
    const out = []
    let i = 0
    while (i < lines.length) {
      if (i + 3 < lines.length && /^\s*File "/.test(lines[i]) && lines[i] === lines[i + 2] && lines[i + 1] === lines[i + 3]) {
        const f1 = lines[i]
        const f2 = lines[i + 1]
        let reps = 1
        let j = i + 2
        while (j + 1 < lines.length && lines[j] === f1 && lines[j + 1] === f2) {
          reps += 1
          j += 2
        }
        out.push(f1)
        out.push(f2)
        if (reps >= 2) {
          out.push('  [... ' + (reps - 1) + 'x recursive frames omitted ...]')
        }
        i = j
        continue
      }
      out.push(lines[i])
      i += 1
    }
    return out.join('\n')
  }

  lp.optimizeStructuredOrLogs = function wbTraceAwareOptimizeStructuredOrLogs(text, opts) {
    const res = origOpt(text, opts)
    if (!res || typeof res.text !== 'string' || (opts && opts.mode === 'safe')) return res
    if (res.text.indexOf('Traceback (most recent call last):') === -1) return res
    const compacted = compactEmbeddedTraceback(res.text)
    if (compacted === res.text) return res
    const tok = globalThis.Waterbrr && globalThis.Waterbrr.tokenizer
    const extraTok = tok ? Math.max(0, tok.estimateTokens(res.text) - tok.estimateTokens(compacted)) : 0
    return Object.assign({}, res, {
      text: compacted,
      savedTokens: (res.savedTokens || 0) + extraTok
    })
  }
  lp.__wbLogTraceSynergy = true
}()
