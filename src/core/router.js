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
