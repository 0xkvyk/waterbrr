// Exclusive typed block partitioner, attention-sink sanitizer, and CAP short-circuit gate
globalThis.Waterbrr = globalThis.Waterbrr || {}

void function initWbRouter(root) {
  if (!root) return
  root.Waterbrr = root.Waterbrr || {}

  const FENCE = String.fromCharCode(96, 96, 96)
  const FENCE_SPLIT_RE = new RegExp('(' + FENCE + '[\\s\\S]*?' + FENCE + ')', 'g')
  const LOG_LINE_RE = /^(?:\d{4}[-/]\d{2}[-/]\d{2}[T\s]\d{2}:\d{2}|\d{2}:\d{2}:\d{2}(?:\.\d+)?\b|\[?(?:INFO|WARN|WARNING|ERROR|FATAL|DEBUG|TRACE)\b|(?:GET|POST|PUT|DELETE|PATCH)\s+\/\S+\s+\d{3}\b)/i
  const TOON_HEAD_RE = /^[A-Za-z_]\w*\[\d+(?:\/\d+)?\]\{[^}\n]+\}:$/
  const PIPE_ROW_RE = /^\s*\|.+\|\s*$/
  const CODE_HEAD_RE = /^(?:def\s+\w+|class\s+\w+|function\s+\w+|const\s+\w+\s*=|let\s+\w+\s*=|var\s+\w+\s*=|import\s+[A-Za-z_{*]|from\s+[A-Za-z_][\w.]*\s+import\s+|return(?:\s+[^\n]+|$)|if\s+.+:|if\s*\(.+\)\s*\{?|elif\s+.+:|else\s*[:{]|for\s+.+:|for\s*\(.+\)\s*\{?|while\s+.+:|while\s*\(.+\)\s*\{?|try\s*[:{]|except(?:\s|:)|catch\s*\(|finally\s*[:{]|async\s+(?:def|function)\s+|export\s+(?:default\s+|function\s+|const\s+|class\s+)|fn\s+\w+\s*\(|package\s+\w+|#include\s*[<"]|@@\s+-\d|\[SUPERSEDES\b|\}$|\}\s*else\b)/
  const CODE_STMT_RE = /^(?:[A-Za-z_]\w*\s*(?:\+|-|\*|\/)?=\s+\S|[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)+\s*\()/
  const MD_LIST_RE = /^\s*(?:[*+-]|\d+\.)\s|^\s*#+\s/
  const CONSTRAINT_GUARD_RE = /\b(?:must|never|shall|cannot|forbid|forbidden|prohibit|prohibited|unless|except|require|required|mandatory)\b|\d/i
  const VERBOSE_TRIGGER_RE = /\b(?:due to the fact|in order to|in spite of|for the purpose of|at this point in time|with regard to|in accordance with|it is (?:worth noting|important to note)|please note that|as mentioned earlier)\b|\([^()]{12,140}\)|,\s*(?:which|who)\s+[^,.!?]{12,120},/i

  function isCodeLine(line) {
    const t = line.trim()
    if (!t || t.length > 1000 || LOG_LINE_RE.test(t) || MD_LIST_RE.test(line)) return false
    if (t.endsWith('?') && !t.startsWith('#') && !t.startsWith('//')) return false
    return CODE_HEAD_RE.test(t) || CODE_STMT_RE.test(t)
  }

  function classifyFenced(chunk) {
    const m = chunk.match(/^```(\w*)\r?\n([\s\S]*?)```$/)
    if (!m) return 'code'
    const lang = String(m.at(1) || '').toLowerCase()
    const body = String(m.at(2) || '').trim()
    if (lang === 'json' || lang === 'csv' || lang === 'tsv') return 'structured'
    if (!lang && ((body.startsWith('{') && body.endsWith('}')) || (body.startsWith('[') && body.endsWith(']')))) {
      return 'structured'
    }
    if (lang === 'log' || lang === 'logs' || lang === 'console') return 'logs'
    return 'code'
  }

  function partitionPrompt(rawText) {
    if (!rawText || typeof rawText !== 'string') return []
    const norm = rawText.replace(/\r\n/g, '\n')
    const trimmedAll = norm.trim()
    if ((trimmedAll.startsWith('{') && trimmedAll.endsWith('}')) || (trimmedAll.startsWith('[') && trimmedAll.endsWith(']'))) {
      try {
        JSON.parse(trimmedAll)
        return [{ type: 'structured', text: norm }]
      } catch (e) {}
    }

    const parts = norm.split(FENCE_SPLIT_RE)
    const blocks = []
    let pIdx = 0
    while (pIdx < parts.length) {
      const part = parts[pIdx]
      pIdx += 1
      if (!part) continue
      if (part.startsWith(FENCE)) {
        blocks.push({ type: classifyFenced(part), text: part })
        continue
      }

      const lines = part.split('\n')
      const n = lines.length
      let proseBuf = []
      const flushProse = () => {
        if (proseBuf.length > 0) {
          blocks.push({ type: 'prose', text: proseBuf.join('\n') })
          proseBuf = []
        }
      }

      let i = 0
      while (i < n) {
        const line = lines[i]
        const t = line.trim()

        if (TOON_HEAD_RE.test(t)) {
          flushProse()
          const buf = [line]
          let j = i + 1
          while (j < n) {
            const tj = lines[j].trim()
            const isExactFooter = (s) => s.startsWith('[Exact dataset stats') || s.startsWith('[Exact stats across all ')
            if (!tj) {
              if (j + 1 < n && isExactFooter(lines[j + 1].trim())) {
                buf.push(lines[j])
                j += 1
                continue
              }
              break
            }
            if (isExactFooter(tj) || (!tj.endsWith('?') && (tj.includes(',') || /^\S+$/.test(tj)))) {
              buf.push(lines[j])
              j += 1
              if (isExactFooter(tj)) break
            } else {
              break
            }
          }
          blocks.push({ type: 'structured', text: buf.join('\n') })
          i = j
          continue
        }

        if (PIPE_ROW_RE.test(t) && i + 1 < n && PIPE_ROW_RE.test(lines[i + 1].trim())) {
          flushProse()
          const buf = []
          let j = i
          while (j < n && PIPE_ROW_RE.test(lines[j].trim())) {
            buf.push(lines[j])
            j += 1
          }
          blocks.push({ type: 'structured', text: buf.join('\n') })
          i = j
          continue
        }

        if (LOG_LINE_RE.test(t)) {
          let j = i
          let logCnt = 0
          while (j < n && (LOG_LINE_RE.test(lines[j].trim()) || !lines[j].trim())) {
            if (LOG_LINE_RE.test(lines[j].trim())) logCnt += 1
            j += 1
          }
          if (logCnt >= 6) {
            flushProse()
            blocks.push({ type: 'logs', text: lines.slice(i, j).join('\n') })
            i = j
            continue
          }
        }

        if (isCodeLine(line)) {
          let j = i
          let codeCnt = 0
          let lastCode = i
          while (j < n) {
            const tj = lines[j].trim()
            if (!tj) {
              j += 1
              continue
            }
            if (isCodeLine(lines[j]) || tj.startsWith('@@ ') || tj.startsWith('+') || tj.startsWith('-')) {
              codeCnt += 1
              lastCode = j
              j += 1
            } else {
              break
            }
          }
          if (codeCnt >= 2 || t.startsWith('[SUPERSEDES')) {
            flushProse()
            blocks.push({ type: 'code', text: lines.slice(i, lastCode + 1).join('\n') })
            i = lastCode + 1
            continue
          }
        }

        proseBuf.push(line)
        i += 1
      }
      flushProse()
    }
    return blocks
  }

  function sanitizeAttentionSinks(text) {
    if (!text || typeof text !== 'string') return text
    const chunks = text.split(FENCE_SPLIT_RE)
    const counts = new Map()
    for (const ch of chunks) {
      if (ch.startsWith(FENCE)) continue
      for (const l of ch.split('\n')) {
        const k = l.trim()
        if (k.length >= 16 && k.length <= 160 && !CONSTRAINT_GUARD_RE.test(k) && !isCodeLine(l)) {
          counts.set(k, (counts.get(k) || 0) + 1)
        }
      }
    }
    const seenSinks = new Set()
    const outChunks = []
    for (const ch of chunks) {
      if (ch.startsWith(FENCE)) {
        outChunks.push(ch)
        continue
      }
      const outLines = []
      for (const l of ch.split('\n')) {
        const k = l.trim()
        if ((counts.get(k) || 0) >= 3) {
          if (seenSinks.has(k)) continue
          seenSinks.add(k)
        }
        outLines.push(l)
      }
      outChunks.push(outLines.join('\n'))
    }
    return outChunks.join('').replace(/\n{3,}/g, '\n\n')
  }

  function shouldShortCircuitCap(text) {
    if (!text || typeof text !== 'string') return true
    const clean = text.trim()
    if (!clean) return true
    const words = clean.split(/\s+/).length
    if (words < 32 && !VERBOSE_TRIGGER_RE.test(clean)) return true
    return false
  }

  function normalizeForVerify(str) {
    if (!str || typeof str !== 'string') return ''
    return str.replace(/[\u00A0\s]+/g, ' ').trim()
  }

  root.Waterbrr.router = {
    _v080: true,
    partitionPrompt,
    sanitizeAttentionSinks,
    shouldShortCircuitCap,
    normalizeForVerify,
    isCodeLine
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

/* wb-router-url-cred-hygiene */
void function wbInstallRouterUrlCredHygiene() {
  const rt = globalThis.Waterbrr && globalThis.Waterbrr.router
  if (!rt || rt.__wbRouterUrlReady) return
  const TRACKER_PARAM_RE = /^(?:utm_[a-z0-9_]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|_hsenc|_hsmi|igshid)$/i
  const EMBED_CRED_URL_RE = /(?:sk-(?:proj-|ant-|live-|test-)[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{22,}|xox[baprs]-[A-Za-z0-9-]{16,}|(?:AKIA|ASIA)[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{32,}|eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})/g

  function cleanUrlSpanText(src, vaultRef, commitOk, dropTrackers) {
    if (typeof src !== 'string' || src.indexOf('http') === -1) return { text: src, secHits: 0 }
    let secHits = 0
    const next = src.replace(/https?:\/\/[^\s"'<>)\]]+/gi, (u) => {
      if (/^https:\/\/(?:hooks\.slack\.com\/services\/|(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/)/i.test(u)) {
        return u
      }
      let cur = u.replace(EMBED_CRED_URL_RE, (cred) => {
        secHits += 1
        if (commitOk && vaultRef && typeof vaultRef.getOrCreateHandle === 'function') {
          return vaultRef.getOrCreateHandle('k', cred)
        }
        return '_k1'
      })
      if (!dropTrackers || cur.indexOf('?') === -1) return cur
      const qIdx = cur.indexOf('?')
      const hIdx = cur.indexOf('#', qIdx)
      const base = cur.slice(0, qIdx)
      const qRaw = hIdx === -1 ? cur.slice(qIdx + 1) : cur.slice(qIdx + 1, hIdx)
      const hRaw = hIdx === -1 ? '' : cur.slice(hIdx)
      const kept = qRaw.split('&').filter((kv) => {
        const eq = kv.indexOf('=')
        const k = (eq === -1 ? kv : kv.slice(0, eq)).trim()
        return Boolean(k) && !TRACKER_PARAM_RE.test(k)
      })
      return (kept.length > 0 ? base + '?' + kept.join('&') : base) + hRaw
    })
    return { text: next, secHits }
  }

  const rKeys = Object.keys(rt)
  let rIdx = 0
  while (rIdx < rKeys.length) {
    const rk = rKeys[rIdx]
    if (typeof rt[rk] === 'function' && !/^(?:get|set|is|has|select|classify)/i.test(rk)) {
      const origR = rt[rk].bind(rt)
      rt[rk] = function wbUrlHygieneRouterCall(text, opts, extra) {
        if (typeof text !== 'string') return origR(text, opts, extra)
        const o = (opts && typeof opts === 'object') ? opts : {}
        const vRef = o.vault || (globalThis.Waterbrr && globalThis.Waterbrr.vault) || null
        const commitOk = !(o.commit === false || o.dryRun === true)
        const dropTrackers = o.mode !== 'safe'
        const pre = cleanUrlSpanText(text, vRef, commitOk, dropTrackers)
        const out = origR(pre.text, opts, extra)
        if (out && typeof out === 'object' && typeof out.text === 'string') {
          const post = cleanUrlSpanText(out.text, vRef, commitOk, dropTrackers)
          out.text = post.text
          const totalSec = pre.secHits + post.secHits
          if (totalSec > 0) {
            if (typeof out.secretCount === 'number') out.secretCount += totalSec
            if (typeof out.secretsProtected === 'number') out.secretsProtected += totalSec
            if (out.text.indexOf('_k') !== -1 && out.text.indexOf('[Handles ') === -1) {
              out.text = '[Handles _u1/_k1/_t1/_e1/_c1: keep exact]\n' + out.text
            }
          }
          const tok = globalThis.Waterbrr && globalThis.Waterbrr.tokenizer
          if (tok && typeof tok.estimateTokens === 'function' && typeof out.savedTokens === 'number') {
            const savedNow = Math.max(0, tok.estimateTokens(text) - tok.estimateTokens(out.text))
            out.savedTokens = Math.max(out.savedTokens, savedNow)
          }
        }
        return out
      }
    }
    rIdx += 1
  }
  rt.__wbRouterUrlReady = true
}()
