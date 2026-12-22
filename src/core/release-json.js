void function (root) {
  function tryCompactJson(block) {
    if (typeof block !== 'string' || block.length > 250000 || !/^[ \t\r\n]*[\[{]/.test(block)) return null
    try { JSON.parse(block) } catch { return null }
    const parts = []
    let start = 0
    let i = 0
    let inString = false
    while (i < block.length) {
      const c = block[i]
      if (inString && c === '\\') {
        i += 2
        continue
      }
      if (c === '"') inString = !inString
      if (!inString && /[ \t\r\n]/.test(c)) {
        if (start < i) parts.push(block.slice(start, i))
        do { i += 1 } while (i < block.length && /[ \t\r\n]/.test(block[i]))
        start = i
        continue
      }
      i += 1
    }
    parts.push(block.slice(start))
    return parts.join('')
  }

  function splitTableJson(text, separator) {
    const parts = []
    let depth = 0
    let quoted = false
    let start = 0
    let i = -1
    while (++i < text.length) {
      const c = text[i]
      if (quoted && c === '\\') {
        i += 1
        continue
      }
      if (c === '"') {
        quoted = !quoted
        continue
      }
      if (quoted) continue
      if (c === '[' || c === '{') depth += 1
      if (c === ']' || c === '}') depth -= 1
      if (c === separator && depth === 0) {
        parts.push(text.slice(start, i))
        start = i + 1
      }
    }
    if (text.length) parts.push(text.slice(start))
    return parts
  }

  const TABLE_PREFIX = 'JSON table [columns, rows]. Values follow column order: '
  function factorJsonTable(compact) {
    if (!compact || compact[0] !== '[') return null
    const objects = splitTableJson(compact.slice(1, -1), ',')
    if (objects.length < 2) return null
    let keys = null
    const rows = []
    for (const object of objects) {
      if (object[0] !== '{' || object.at(-1) !== '}') return null
      const fields = splitTableJson(object.slice(1, -1), ',')
      if (!fields.length) return null
      const pairs = fields.map(field => splitTableJson(field, ':'))
      const current = pairs.map(pair => pair[0])
      if (!keys) {
        if (new Set(current.map(key => JSON.parse(key))).size !== current.length) return null
        keys = current
      } else if (current.length !== keys.length || current.some((key, i) => key !== keys[i])) {
        return null
      }
      rows.push('[' + pairs.map(pair => pair[1]).join(',') + ']')
    }
    const payload = '[[' + keys.join(',') + '],[' + rows.join(',') + ']]'
    const [header, body] = splitTableJson(payload.slice(1, -1), ',')
    const columns = splitTableJson(header.slice(1, -1), ',')
    const rebuilt = splitTableJson(body.slice(1, -1), ',').map(row => {
      const values = splitTableJson(row.slice(1, -1), ',')
      return '{' + columns.map((key, i) => key + ':' + values[i]).join(',') + '}'
    })
    if ('[' + rebuilt.join(',') + ']' !== compact) return null
    return TABLE_PREFIX + payload
  }

  const LOG = /^(?:\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}|\[?(?:TRACE|DEBUG|INFO|WARN|WARNING|ERROR|FATAL)\b)/i
  const JSONL_PREFIX = 'NDJSON table. First array is columns, second is rows. Rebuild one object per line in order: '
  const LOG_PREFIX = 'Log lines in order. A [count, line] pair repeats that exact line count times: '
  const FENCE = String.fromCharCode(96).repeat(3)
  function compactFenced(raw) {
    // Recognize only standalone, unindented Markdown fence lines. Never scan inside other fences.
    const lines = raw.match(/[^\n]*\n|[^\n]+$/g) || []
    const output = []
    let fence = null
    let start = 0
    let copied = 0
    let i = -1
    while ((i += 1) < lines.length) {
      const line = lines[i].replace(/\r?\n$/, '')
      if (!fence) {
        const m = /^( {0,3})(\x60{3,}|~{3,})([^\r\n]*)$/.exec(line)
        if (m) {
          fence = { mark: m[2], json: !m[1] && m[3].trim().toLowerCase() === 'json' }
          start = i + 1
        }
        continue
      }
      const close = /^( {0,3})(\x60{3,}|~{3,})[ \t]*$/.exec(line)
      if (!close || close[2][0] !== fence.mark[0] || close[2].length < fence.mark.length) continue
      if (fence.json && !close[1]) {
        const body = lines.slice(start, i).join('')
        const compact = tryCompactJson(body)
        if (compact !== null && !compact.includes(fence.mark)) {
          const eol = body.endsWith('\r\n') ? '\r\n' : '\n'
          output.push(lines.slice(copied, start).join(''), compact + eol)
          copied = i
        }
      }
      fence = null
    }
    output.push(lines.slice(copied).join(''))
    return output.join('')
  }
  function compactNdjson(raw, pack) {
    const lines = raw.split(/\r?\n/)
    if (lines.at(-1) === '') lines.pop()
    if (lines.length < 3 || lines.length > 10000) return null
    const objects = []
    for (const line of lines) {
      const compact = tryCompactJson(line)
      if (!compact || compact[0] !== '{') return null
      objects.push(compact)
    }
    if (raw.includes('\r\n') && /(?<!\r)\n/.test(raw)) return null
    const eol = raw.includes('\r\n') ? '\r\n' : '\n'
    const plain = objects.join(eol) + (raw.endsWith('\n') ? eol : '')
    const table = pack ? factorJsonTable('[' + objects.join(',') + ']') : null
    return { plain, table: table ? JSONL_PREFIX + table.slice(TABLE_PREFIX.length) : null }
  }
  function packLogs(raw) {
    const lines = raw.split('\n')
    if (lines.length < 4 || lines.length > 20000 || raw.includes('\r')) return null
    const trailing = lines.at(-1) === ''
    if (trailing) lines.pop()
    if (!lines.every(line => LOG.test(line))) return null
    const runs = []
    for (const line of lines) {
      const last = runs.at(-1)
      if (last && last[1] === line) last[0] += 1
      else runs.push([1, line])
    }
    if (!runs.some(r => r[0] >= 3)) return null
    const entries = runs.map(([count, line]) => count === 1 ? line : [count, line])
    const rebuilt = entries.flatMap(e => typeof e === 'string' ? [e] : Array(e[0]).fill(e[1])).join('\n') + (trailing ? '\n' : '')
    if (rebuilt !== raw) return null
    return LOG_PREFIX + JSON.stringify(entries) + (trailing ? ' Original ended with a newline.' : '')
  }
  function plan(raw, options = {}) {
    if (typeof raw !== 'string' || raw.length > 250000 || !raw.trim()) return null
    const estimate = root.Waterbrr.tokenizer.estimateTokens
    const before = estimate(raw)
    let best = null
    function offer(text, format, changesFormat = false) {
      if (!text || text === raw) return
      const after = estimate(text)
      if (after > before || (after === before && (changesFormat || text.length >= raw.length))) return
      if (best && (after > best.after || (after === best.after && text.length >= best.text.length))) return
      best = { text, before, after, format, changesFormat }
    }
    const pack = options.pack === true
    const compact = root.Waterbrr.pruner?.compactJsonExact(raw) ?? tryCompactJson(raw)
    if (compact !== null) {
      offer(compact, 'Compact JSON')
      if (pack) offer(root.Waterbrr.chromamorph?.transcodeExact(raw)?.text ?? factorJsonTable(compact), 'ChromaMorph JSON table', true)
      return best
    }
    if (raw.includes(FENCE) || raw.includes('~~~')) {
      offer(compactFenced(raw), 'Compact fenced JSON')
      return best
    }
    if (raw.trimStart().startsWith('{') && raw.includes('\n')) {
      const nd = compactNdjson(raw, pack)
      if (nd) {
        offer(nd.plain, 'Compact NDJSON')
        offer(nd.table, 'NDJSON table', true)
      }
      return best
    }
    if (pack) offer(packLogs(raw), 'Repeated log lines', true)
    return best
  }
  root.Waterbrr.releaseJson = { plan }
}(globalThis)
