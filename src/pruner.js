// LevyPrune: Boundary-scoped BM25 + Dice k-mer homology foraging and sensory habituation
globalThis.Waterbrr = globalThis.Waterbrr || {}

const PHRASE_RULES = [
  [/^from\s+wikipedia,\s+the\s+free\s+encyclopedia\s*/gi, ''],
  [/(?:\[\d{1,3}\]|\[(?:citation\s+needed|edit|note\s+\d+|nb\s+\d+)\])+/gi, ''],
  [/(?<=[a-z\d\])])\[[a-d]\]/g, ''],
  [/\b(?:hi|hello|hey)(?:\s+there)?[,!]?\s+(?:could|can|would)\s+you\s+(?:please\s+)?(?:help\s+me\s+(?:to\s+)?)?/gi, ''],
  [/\b(?:could|can|would)\s+you\s+please\s+(?:help\s+me\s+(?:to\s+)?)?/gi, ''],
  [/\bi\s+was\s+wondering\s+if\s+you\s+could\s+(?:please\s+)?/gi, ''],
  [/\bi\s+would\s+like\s+you\s+to\s+/gi, ''],
  [/\bplease\s+make\s+sure\s+(?:that\s+)?you\s+/gi, ''],
  [/\bdue\s+to\s+the\s+fact\s+that\b/gi, 'because'],
  [/\bin\s+spite\s+of\s+the\s+fact\s+that\b/gi, 'although'],
  [/\bin\s+the\s+event\s+that\b/gi, 'if'],
  [/\bfor\s+the\s+purpose\s+of\b/gi, 'for'],
  [/\bin\s+order\s+to\b/gi, 'to'],
  [/\bwith\s+regard\s+to\b/gi, 'about'],
  [/\bin\s+regard\s+to\b/gi, 'about'],
  [/\bas\s+a\s+matter\s+of\s+fact\b/gi, ''],
  [/\bat\s+this\s+point\s+in\s+time\b/gi, 'now'],
  [/\bat\s+the\s+present\s+time\b/gi, 'now'],
  [/\bprior\s+to\b/gi, 'before'],
  [/\bsubsequent\s+to\b/gi, 'after'],
  [/\bin\s+close\s+proximity\s+to\b/gi, 'near'],
  [/\bhas\s+the\s+ability\s+to\b/gi, 'can'],
  [/\bis\s+able\s+to\b/gi, 'can'],
  [/\ba\s+large\s+number\s+of\b/gi, 'many'],
  [/\bit\s+is\s+important\s+to\s+note\s+that\b/gi, ''],
  [/\bit\s+is\s+worth\s+noting\s+that\b/gi, ''],
  [/\bneedless\s+to\s+say[,]?\s*/gi, ''],
  [/\bthank\s+you\s+(?:so\s+much\s+)?in\s+advance[.!]*/gi, ''],
  [/\bthanks\s+in\s+advance[.!]*/gi, '']
]

const WEB_FOOTER_LINE_REGEX = /^(?:\^\s*|v\s*·\s*t\s*·\s*e\b|categories\s*:|hidden\s+categories\s*:|privacy\s*policy\s*about\s*wikipedia|wikimedia\s+foundation$|powered\s+by\s+mediawiki$|retrieved\s+from\s+"https?:\/\/)/i
const CITATION_RETRIEVED_REGEX = /\b(?:retrieved|archived\s+from\s+the\s+original\s+on)\s+(?:january|february|march|april|may|june|july|august|september|october|november|december|\d{1,2}\s+[a-z]+)\s+\d{4}\b/i
const BIBLIO_SECTION_HEADER_REGEX = /^(?:references|notes|external\s+links|further\s+reading|see\s+also)(?:\s*\[edit\])?$/i

const STOPWORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'have', 'has', 'had', 'are', 'was',
  'were', 'been', 'being', 'will', 'would', 'could', 'should', 'into', 'about', 'than',
  'then', 'them', 'they', 'their', 'there', 'here', 'when', 'where', 'which', 'while',
  'what', 'who', 'whom', 'whose', 'your', 'ours', 'very', 'just', 'also', 'some', 'such'
])

const STRICT_SPEC_MODAL_REGEX = /\b(?:must|never|shall|cannot|disallow|forbid|require|required|mandatory|strictly)\b|[<>!=]=|_[tuapihe]\d+|`[^`]+`/i
const SOFT_NEGATION_REGEX = /\b(?:not|no|none|neither|nor|only|except|unless|without|exact)\b/i
const NUMERIC_UNIT_REGEX = /(?:\$\d+|\d+(?:\.\d+)?\s*(?:%|ms|s|sec|minutes|million|billion|mb|gb|tb|kb|px|tok|x)\b)/i
const IMPERATIVE_ANCHOR_REGEX = /^(?:explain|summarize|compare|fix|debug|refactor|write|list|find|identify|calculate|why|how|what|where|when|which|tell|give|show)\b/i

const SALIENCE_REGEX = /\b(?:error|err|fail|failed|failure|fatal|warn|warning|exception|traceback|panic|critical|denied|unauthorized|timeout|invalid)\b|"status"\s*:\s*[45]\d\d\b|"ok"\s*:\s*false\b|"success"\s*:\s*false\b/i
const LOG_LINE_REGEX = /^(?:\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}|\d{2}:\d{2}:\d{2}(?:\.\d+)?\b|\[?(?:INFO|DEBUG|TRACE|WARN|WARNING|ERROR|FATAL|PASS|FAIL|OK)\]?(?:[\s:\]]|$)|(?:GET|POST|PUT|DELETE|PATCH)\s+\/\S+\s+\d{3}\b)/i
const LOG_SALIENCE_REGEX = /\b(?:error|err|fail|failed|failure|fatal|warn|warning|exception|traceback|panic|critical|denied|timeout|unhandled)\b|\s[45]\d\d(?:\s|$)/i

function isMashedNavboxLine(t) {
  if (t.length < 60) return false
  const glued = t.match(/[a-z0-9][A-Z]/g)
  return Boolean(glued && glued.length >= 4 && !/[{}()=]/.test(t))
}

function stripWebBibliography(text) {
  const lines = text.split('\n')
  const total = lines.length
  let inBiblioTail = false
  const out = []

  lines.forEach((line, idx) => {
    const t = line.trim()
    const isUserBoundary = idx < 2 || idx >= total - 3
    if (!t) {
      if (!inBiblioTail) out.push(line)
      return
    }
    if (isUserBoundary && (t.includes('?') || IMPERATIVE_ANCHOR_REGEX.test(t))) {
      out.push(line)
      return
    }
    if (total > 40 && idx > total * 0.45 && BIBLIO_SECTION_HEADER_REGEX.test(t)) {
      inBiblioTail = true
      return
    }
    if (inBiblioTail) return
    if (WEB_FOOTER_LINE_REGEX.test(t)) return
    if (CITATION_RETRIEVED_REGEX.test(t)) return
    if (isMashedNavboxLine(t)) return
    out.push(line)
  })
  return out.join('\n')
}

function habituateJsonNode(node, depth) {
  if (depth > 6 || node === null || typeof node !== 'object') return node
  if (Array.isArray(node)) {
    const len = node.length
    if (len <= 6) {
      return node.map((item) => habituateJsonNode(item, depth + 1))
    }
    const kept = []
    let omitted = 0
    let idx = 0
    while (idx < len) {
      const item = node[idx]
      const serialized = typeof item === 'string' ? item : JSON.stringify(item)
      const isBoundary = idx === 0 || idx === len - 1
      const isSalient = Boolean(serialized && SALIENCE_REGEX.test(serialized))
      if (isBoundary || isSalient) {
        if (omitted > 0) {
          kept.push({ _habituated_routine_items: omitted })
          omitted = 0
        }
        kept.push(habituateJsonNode(item, depth + 1))
      } else {
        omitted += 1
      }
      idx += 1
    }
    if (omitted > 0) {
      kept.push({ _habituated_routine_items: omitted })
    }
    return kept
  }
  const outObj = {}
  for (const key of Object.keys(node)) {
    outObj[key] = habituateJsonNode(node[key], depth + 1)
  }
  return outObj
}

function tryCompactJson(block) {
  const trimmed = block.trim()
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    try {
      const parsed = JSON.parse(trimmed)
      const habituated = habituateJsonNode(parsed, 0)
      return JSON.stringify(habituated)
    } catch {
      return null
    }
  }
  return null
}

function habituateLogLines(text) {
  const lines = text.split('\n')
  if (lines.length < 10) return text

  let nonEmpty = 0
  let logLike = 0
  for (const line of lines) {
    const t = line.trim()
    if (!t) continue
    nonEmpty += 1
    if (LOG_LINE_REGEX.test(t)) logLike += 1
  }
  if (nonEmpty < 10 || logLike / nonEmpty < 0.6) return text

  const len = lines.length
  const keep = new Uint8Array(len)
  keep[0] = 1
  keep[1] = 1
  keep[len - 2] = 1
  keep[len - 1] = 1

  let i = 0
  while (i < len) {
    if (LOG_SALIENCE_REGEX.test(lines[i]) || lines[i].includes('?')) {
      if (i > 0) keep[i - 1] = 1
      keep[i] = 1
      if (i + 1 < len) keep[i + 1] = 1
    }
    i += 1
  }

  const out = []
  let cur = 0
  while (cur < len) {
    if (keep[cur]) {
      out.push(lines[cur])
      cur += 1
      continue
    }
    let end = cur
    while (end < len && !keep[end]) {
      end += 1
    }
    const span = end - cur
    if (span >= 3) {
      out.push(`[... ${span} routine log lines habituated ...]`)
    } else {
      let k = cur
      while (k < end) {
        out.push(lines[k])
        k += 1
      }
    }
    cur = end
  }
  return out.join('\n')
}

function stemToken(word) {
  let w = word.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3)
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2)
  else if (w.length > 4 && w.endsWith('es')) w = w.slice(0, -2)
  else if (w.length > 3 && w.endsWith('s')) w = w.slice(0, -1)
  return w
}

function bigramDice(q, term) {
  if (q === term) return 1
  if (q.length < 4 || term.length < 4) return 0
  if (q[0] !== term[0] || Math.abs(q.length - term.length) > 3) return 0
  const ga = new Set()
  let i = 0
  while (i < q.length - 1) {
    ga.add(q.slice(i, i + 2))
    i += 1
  }
  const gb = new Set()
  let j = 0
  while (j < term.length - 1) {
    gb.add(term.slice(j, j + 2))
    j += 1
  }
  let shared = 0
  for (const g of ga) {
    if (gb.has(g)) shared += 1
  }
  return (2 * shared) / (ga.size + gb.size)
}

function extractTerms(sentence) {
  return sentence
    .split(/\s+/)
    .map(stemToken)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w))
}

function splitSentences(text) {
  const lines = text.split('\n')
  const items = []
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue
    if (/^(?:#{1,6}\s|[-*+]\s|\d+\.\s|\|.*\|)/.test(trimmed)) {
      items.push({ text: trimmed, isStructural: true, isLineStart: true })
      continue
    }
    const parts = trimmed.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) || [trimmed]
    parts.forEach((p, idx) => {
      const clean = p.trim()
      if (clean) items.push({ text: clean, isStructural: false, isLineStart: idx === 0 })
    })
  }
  return items
}

function levyForageProse(text) {
  const wordCount = text.trim().split(/\s+/).length
  if (wordCount < 90) return text

  const sentences = splitSentences(text)
  if (sentences.length < 6) return text

  const n = sentences.length
  const isLargeRagPaste = wordCount >= 350 && n > 30
  const docTerms = sentences.map((s) => extractTerms(s.text))
  const df = new Map()
  let totalTerms = 0

  for (const terms of docTerms) {
    totalTerms += terms.length
    const seen = new Set(terms)
    for (const t of seen) {
      df.set(t, (df.get(t) || 0) + 1)
    }
  }
  const avgDl = Math.max(1, totalTerms / n)

  const queryTerms = new Set()
  let hasExplicitQuery = false
  sentences.forEach((s, idx) => {
    const isUserBoundary = idx < 2 || idx >= n - 3
    if (isUserBoundary && (s.text.includes('?') || IMPERATIVE_ANCHOR_REGEX.test(s.text))) {
      hasExplicitQuery = true
      for (const t of docTerms[idx]) queryTerms.add(t)
    }
  })

  if (!hasExplicitQuery) {
    for (const t of docTerms[n - 1]) queryTerms.add(t)
  }

  if (!hasExplicitQuery && queryTerms.size < 3) {
    const tfGlobal = new Map()
    for (const terms of docTerms) {
      for (const t of terms) tfGlobal.set(t, (tfGlobal.get(t) || 0) + 1)
    }
    const ranked = [...tfGlobal.entries()]
      .filter(([_, c]) => c >= 2)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
    for (const [t] of ranked) queryTerms.add(t)
  }

  const queryList = [...queryTerms]
  const scores = sentences.map((s, idx) => {
    if (isLargeRagPaste && idx >= n - 2) return 0
    const terms = docTerms[idx]
    if (terms.length === 0) return 0
    const tf = new Map()
    for (const t of terms) tf.set(t, (tf.get(t) || 0) + 1)

    let bm25 = 0
    const k1 = 1.2
    const b = 0.75
    for (const q of queryList) {
      let f = tf.get(q) || 0
      let matchedTerm = q
      if (f === 0 && q.length >= 4) {
        for (const [cand, count] of tf.entries()) {
          if (bigramDice(q, cand) >= 0.75) {
            f = count * 0.85
            matchedTerm = cand
            break
          }
        }
      }
      if (f === 0) continue
      const docFreq = df.get(matchedTerm) || 1
      const idf = Math.log(1 + (n - docFreq + 0.5) / (docFreq + 0.5))
      bm25 += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + b * (terms.length / avgDl))))
    }
    const unitBonus = NUMERIC_UNIT_REGEX.test(s.text) ? 0.9 : 0
    const leadBonus = idx < 4 ? 0.5 : 0
    if (bm25 === 0) return hasExplicitQuery ? 0 : unitBonus + leadBonus
    const posBonus = idx === 0 || idx === n - 1 ? 1.0 : leadBonus
    return bm25 * 3 + posBonus + unitBonus
  })

  const keep = new Uint8Array(n)
  const rankedIndices = Array.from({ length: n }, (_, idx) => idx)

  let i = 0
  while (i < n) {
    const s = sentences[i]
    const isUserBoundary = i < 2 || i >= n - 3
    const hardModal = !isLargeRagPaste && STRICT_SPEC_MODAL_REGEX.test(s.text)
    const softNeg = !isLargeRagPaste && SOFT_NEGATION_REGEX.test(s.text)
    const structKeep = !isLargeRagPaste && s.isStructural
    if (
      i === n - 1 ||
      (i === 0 && !hasExplicitQuery) ||
      structKeep ||
      (isUserBoundary && (s.text.includes('?') || IMPERATIVE_ANCHOR_REGEX.test(s.text))) ||
      hardModal ||
      softNeg
    ) {
      keep[i] = 1
    }
    i += 1
  }

  const bm25Quota = isLargeRagPaste && hasExplicitQuery ? 16 : Math.max(4, Math.ceil(n * (n > 80 ? 0.22 : 0.42)))
  rankedIndices.sort((a, b) => scores[b] - scores[a])

  let bm25Added = 0
  let neighborBudget = 5
  for (const idx of rankedIndices) {
    if (bm25Added >= bm25Quota) break
    if (scores[idx] <= 0) break
    if (!keep[idx]) {
      keep[idx] = 1
      bm25Added += 1
      if (isLargeRagPaste && neighborBudget > 0 && idx + 1 < n - 1 && !keep[idx + 1]) {
        keep[idx + 1] = 1
        neighborBudget -= 1
      }
    }
  }

  if (bm25Added === 0) {
    let leadIdx = 0
    while (leadIdx < Math.min(n, 8)) {
      keep[leadIdx] = 1
      leadIdx += 1
    }
  }

  if (!isLargeRagPaste) {
    let gapStart = -1
    let cur = 0
    while (cur < n) {
      if (!keep[cur]) {
        if (gapStart === -1) gapStart = cur
      } else {
        if (gapStart !== -1 && cur - gapStart >= 5) {
          let bestIdx = -1
          let bestVal = 0
          let g = gapStart
          while (g < cur) {
            if (scores[g] > bestVal) {
              bestVal = scores[g]
              bestIdx = g
            }
            g += 1
          }
          if (bestIdx !== -1) keep[bestIdx] = 1
        }
        gapStart = -1
      }
      cur += 1
    }
  }

  const out = []
  let outIdx = 0
  while (outIdx < n) {
    if (keep[outIdx]) {
      if (out.length > 0 && sentences[outIdx].isLineStart) {
        out.push('\n' + sentences[outIdx].text)
      } else {
        out.push(sentences[outIdx].text)
      }
    }
    outIdx += 1
  }
  return out.join(' ').replace(/ \n/g, '\n')
}

function compactCodeBlock(fenced) {
  const match = fenced.match(/^```(\w*)\n([\s\S]*?)```$/)
  if (!match) return fenced
  const lang = match[1].toLowerCase()
  const body = match[2]
  if (!lang || lang === 'json') {
    const min = tryCompactJson(body)
    if (min) return '```' + match[1] + '\n' + min + '\n```'
  }
  const logFolded = !lang || lang === 'log' || lang === 'txt' || lang === 'text' || lang === 'console'
    ? habituateLogLines(body)
    : body
  const cleaned = logFolded
    .split('\n')
    .filter((line) => !/^\s*(?:\/\/|#)\s*[-=*_]{4,}\s*$/.test(line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
  return '```' + match[1] + '\n' + cleaned + '\n```'
}

function compactMarkdownTables(text) {
  return text
    .split('\n')
    .map((line) => {
      if (/^\s*\|.*\|\s*$/.test(line)) {
        if (/^\s*\|[\s:-]+\|\s*$/.test(line)) {
          return line.replace(/-{4,}/g, '---').replace(/\s+/g, '')
        }
        return line.replace(/\s*\|\s*/g, ' | ').trim()
      }
      return line
    })
    .join('\n')
}

function pruneProseSegment(seg) {
  let out = stripWebBibliography(seg)
  for (const [regex, replacement] of PHRASE_RULES) {
    out = out.replace(regex, replacement)
  }
  out = compactMarkdownTables(out)
  const afterLogs = habituateLogLines(out)
  out = afterLogs !== out ? afterLogs : levyForageProse(out)
  out = out.replace(/[ \t]{2,}/g, ' ')
  out = out.replace(/\n{3,}/g, '\n\n')
  return out.trim()
}

function pruneText(text) {
  if (!text || text.length < 18) return { text: text || '', savedTokens: 0 }

  const wholeJson = tryCompactJson(text)
  if (wholeJson && wholeJson.length < text.length) {
    const tok = globalThis.Waterbrr.tokenizer
    const saved = Math.max(0, tok.estimateTokens(text) - tok.estimateTokens(wholeJson))
    if (saved > 0) return { text: wholeJson, savedTokens: saved }
  }

  const parts = text.split(/(```[\s\S]*?```|`[^`\n]+`)/g)
  const rebuilt = parts
    .map((part) => {
      if (part.startsWith('```')) return compactCodeBlock(part)
      if (part.startsWith('`')) return part
      return pruneProseSegment(part)
    })
    .join('')

  const tok = globalThis.Waterbrr.tokenizer
  const before = tok.estimateTokens(text)
  const after = tok.estimateTokens(rebuilt)
  const saved = Math.max(0, before - after)
  if (saved <= 0 || rebuilt === text) {
    return { text, savedTokens: 0 }
  }
  return { text: rebuilt, savedTokens: saved }
}

globalThis.Waterbrr.pruner = {
  pruneText
}

void function shieldUnfencedCodeInPruner(root) {
  const wb = root && root.Waterbrr ? root.Waterbrr : null
  const api = wb && wb.pruner ? wb.pruner : (root && root.waterbrrPruner ? root.waterbrrPruner : null)
  if (!api || api._hasCodeShieldV9) {
    return
  }
  api._hasCodeShieldV9 = true

  const FENCE = String.fromCharCode(96, 96, 96)
  const SHIELD_OPEN = FENCE + 'wb_shield'
  const FENCE_SPLIT_RE = new RegExp('(' + FENCE + '[\\s\\S]*?' + FENCE + ')', 'g')
  const SHIELD_STRIP_RE = new RegExp(SHIELD_OPEN + '\\r?\\n([\\s\\S]*?)\\r?\\n' + FENCE, 'g')
  const SHIELD_TAG_RE = new RegExp(SHIELD_OPEN, 'g')
  const DOT_SENTINEL = '\uE000'
  const DOT_PROTECT_RE = /(\S)\.(\S)/g
  const DOT_RESTORE_RE = /\uE000/g

  const LOG_LINE_RE = /^(?:\d{4}[-/]\d{2}[-/]\d{2}|\d{2}:\d{2}:\d{2}|\[?\d{4}-)|\b(?:INFO|WARN|WARNING|ERROR|DEBUG|TRACE)\s+\[/
  const MD_LIST_RE = /^\s*(?:[*+-]|\d+\.)\s|^\s*#+\s|^\s*\[(?!SUPERSEDES\b)/
  const CODE_HEAD_RE = /^(?:def\s+\w+|class\s+\w+|function\s+\w+|const\s+\w+\s*=|let\s+\w+\s*=|var\s+\w+\s*=|import\s+[A-Za-z_{(*]|from\s+[A-Za-z_][\w.]*\s+import\s+|return(?:\s+[^\n]+|$)|if\s+.+:|if\s*\(.+\)\s*\{?|elif\s+.+:|else\s*[:{]|for\s+.+:|for\s*\(.+\)\s*\{?|while\s+.+:|while\s*\(.+\)\s*\{?|try\s*[:{]|except(?:\s|:)|catch\s*\(|finally\s*[:{]|async\s+(?:def|function)\s+|export\s+(?:default\s+|function\s+|const\s+|class\s+)|fn\s+\w+\s*\(|package\s+\w+|#include\s*[<"]|@@\s+-\d|[+-]{3}\s+\S|\[SUPERSEDES\b|\}$|\}\s*else\b|[+-]\s*(?:max_|min_|def\s|return\s|const\s|let\s|if\s))/
  const CODE_STMT_RE = /^(?:[A-Za-z_]\w*\s*(?:\+|-|\*|\/)?=\s+\S|[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)+\s*\()/

  function isCodeLine(ln) {
    const s = ln.trim()
    if (!s || LOG_LINE_RE.test(s) || MD_LIST_RE.test(ln)) {
      return false
    }
    if (s.endsWith('?') && !s.startsWith('#') && !s.startsWith('//')) {
      return false
    }
    return CODE_HEAD_RE.test(s) || CODE_STMT_RE.test(s)
  }

  function wrapUnfencedForPruner(rawText) {
    if (!rawText || typeof rawText !== 'string' || rawText.includes(SHIELD_OPEN)) {
      return rawText
    }
    const normText = rawText.replace(/\r\n/g, '\n')
    const parts = normText.split(FENCE_SPLIT_RE)
    let pIdx = 0
    while (pIdx < parts.length) {
      const chunk = parts[pIdx]
      if (!chunk.startsWith(FENCE)) {
        const lines = chunk.split('\n')
        const n = lines.length
        const out = []
        let i = 0
        while (i < n) {
          if (isCodeLine(lines[i])) {
            let j = i
            let codeCnt = 0
            let lastCodeJ = i
            while (j < n) {
              const trimmed = lines[j].trim()
              if (!trimmed) {
                j += 1
                continue
              }
              if (isCodeLine(lines[j]) || lines[j].startsWith('@@ ') || lines[j].startsWith('+') || lines[j].startsWith('-')) {
                codeCnt += 1
                lastCodeJ = j
                j += 1
              } else {
                break
              }
            }
            if (codeCnt >= 4 || lines[i].trim().startsWith('[SUPERSEDES')) {
              out.push(SHIELD_OPEN)
              let k = i
              while (k <= lastCodeJ) {
                out.push(lines[k])
                k += 1
              }
              out.push(FENCE)
              i = lastCodeJ + 1
              continue
            }
          }
          out.push(lines[i].replace(DOT_PROTECT_RE, '$1' + DOT_SENTINEL + '$2').replace(DOT_PROTECT_RE, '$1' + DOT_SENTINEL + '$2'))
          i += 1
        }
        parts[pIdx] = out.join('\n')
      }
      pIdx += 1
    }
    return parts.join('')
  }

  function unwrapShield(text) {
    if (!text || typeof text !== 'string') {
      return text
    }
    let clean = text.replace(DOT_RESTORE_RE, '.')
    if (clean.includes(SHIELD_OPEN)) {
      clean = clean.replace(SHIELD_STRIP_RE, '$1')
    }
    return clean
  }

  root._wbAutoFenceCode = function autoFenceForDiffer(text) {
    if (!text || typeof text !== 'string' || text.includes(FENCE) || text.includes('[SUPERSEDES')) {
      return text
    }
    const wrapped = wrapUnfencedForPruner(text).replace(DOT_RESTORE_RE, '.')
    if (!wrapped.includes(SHIELD_OPEN)) {
      return text
    }
    return wrapped.replace(SHIELD_TAG_RE, FENCE)
  }

  for (const key of Object.keys(api)) {
    if (typeof api[key] !== 'function') {
      continue
    }
    const orig = api[key].bind(api)
    api[key] = function shieldedPrunerFn() {
      const args = Array.prototype.slice.call(arguments)
      const raw0 = args[0]
      if (typeof raw0 === 'string') {
        args[0] = wrapUnfencedForPruner(raw0)
      }
      const res = orig.apply(null, args)
      if (typeof res === 'string') {
        return unwrapShield(res)
      }
      if (res && typeof res === 'object' && typeof res.text === 'string') {
        const copy = Object.assign({}, res)
        copy.text = unwrapShield(copy.text)
        const normRaw = typeof raw0 === 'string' ? raw0.replace(/\r\n/g, '\n') : raw0
        if (copy.text === normRaw && typeof copy.savedTokens === 'number') {
          copy.savedTokens = 0
        }
        return copy
      }
      return res
    }
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
