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

const WEB_FOOTER_LINE_REGEX = /^(?:\^\s*|v\s*Â·\s*t\s*Â·\s*e\b|categories\s*:|hidden\s+categories\s*:|privacy\s*policy\s*about\s*wikipedia|wikimedia\s+foundation$|powered\s+by\s+mediawiki$|retrieved\s+from\s+"https?:\/\/)/i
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

void function upgradePrunerWithOccamTriad(root) {
  const wb = root && root.Waterbrr ? root.Waterbrr : null
  const api = wb && wb.pruner ? wb.pruner : (root && root.waterbrrPruner ? root.waterbrrPruner : null)
  if (!api || api._hasOccamTriadV062) {
    return
  }
  api._hasOccamTriadV062 = true

  const FENCE = String.fromCharCode(96, 96, 96)
  const SHIELD_TAG = 'wb_shield'
  const SHIELD_OPEN = FENCE + SHIELD_TAG
  const FENCE_SPLIT_RE = new RegExp('(' + FENCE + '[\\s\\S]*?' + FENCE + ')', 'g')
  const SHIELD_STRIP_RE = new RegExp(SHIELD_OPEN + '\\r?\\n([\\s\\S]*?)\\r?\\n' + FENCE, 'g')
  const SHIELD_TAG_RE = new RegExp(SHIELD_OPEN, 'g')
  const TOON_HEADER_RE = /^[A-Za-z_]\w*\[\d+(?:\/\d+)?\]\{[^}\n]+\}:$/
  const CITE_INLINE_RE = /\[(?:\d{1,4}|[a-z]|citation\s+needed|needs\s+update|edit)\]/gi
  const BIBLIO_HEAD_RE = /^(?:#{1,6}\s*)?(?:references|external\s+links|see\s+also|further\s+reading|bibliography|citations|notes\s+and\s+references|categories)(?:\s*\[edit\])?\s*:?$/i
  const DOT_SENTINEL = '\uE000'
  const DOT_PROTECT_RE = /(\S)\.(\S)/g
  const ABBR_PROTECT_RE = /\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|approx|dept|est|fig|inc|ltd|corp)\./gi
  const DOT_RESTORE_RE = /\uE000/g

  const TASK_INTENT_GUARD_RE = /\b(?:translate|translation|proofread|proofreading|rewrite|rephrase|paraphrase|fix\s+(?:the\s+)?(?:grammar|spelling|typos|punctuation)|check\s+(?:the\s+)?grammar|polish\s+(?:the\s+)?(?:tone|writing)|copyedit|reformat\s+all|sort\s+(?:all|these)|transcribe|verbatim)\b/i
  const LOG_LINE_RE = /^(?:\d{4}[-/]\d{2}[-/]\d{2}|\d{2}:\d{2}:\d{2}|\[?\d{4}-)|\b(?:INFO|WARN|WARNING|ERROR|DEBUG|TRACE)\s+\[/
  const MD_LIST_RE = /^\s*(?:[*+-]|\d+\.)\s|^\s*#+\s|^\s*\[(?!SUPERSEDES\b|Exact dataset stats\b)/
  const CODE_HEAD_RE = /^(?:def\s+\w+|class\s+\w+|function\s+\w+|const\s+\w+\s*=|let\s+\w+\s*=|var\s+\w+\s*=|import\s+[A-Za-z_{(*]|from\s+[A-Za-z_][\w.]*\s+import\s+|return(?:\s+[^\n]+|$)|if\s+.+:|if\s*\(.+\)\s*\{?|elif\s+.+:|else\s*[:{]|for\s+.+:|for\s*\(.+\)\s*\{?|while\s+.+:|while\s*\(.+\)\s*\{?|try\s*[:{]|except(?:\s|:)|catch\s*\(|finally\s*[:{]|async\s+(?:def|function)\s+|export\s+(?:default\s+|function\s+|const\s+|class\s+)|fn\s+\w+\s*\(|package\s+\w+|#include\s*[<"]|@@\s+-\d|[+-]{3}\s+\S|\[SUPERSEDES\b|\}$|\}\s*else\b|[+-]\s*(?:max_|min_|def\s|return\s|const\s|let\s|if\s))/
  const CODE_STMT_RE = /^(?:[A-Za-z_]\w*\s*(?:\+|-|\*|\/)?=\s+\S|[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)+\s*\()/
  const NEGATION_RE = /\b(?:never|not|no\s+longer|must\s+not|cannot|can't|won't|shouldn't|unless|forbidden|prohibited|strictly|except|without|zero)\b/i
  const ANAPHORA_START_RE = /^(?:He|She|They|It|This|These|That|Those|Such|His|Her|Their|Its)\b/
  const QUERY_LEAD_RE = /^(?:what|when|where|which|who|whom|whose|why|how|under\s+what|in\s+what|summarize|explain|describe|list|extract|identify|compare|calculate|determine|tell\s+me|give\s+me|can\s+a|does\s+|is\s+|are\s+)\b/i
  const APPOSITIVE_RE = new RegExp(',\\s*(?:who|which)\\s+([^,.\\x3b!?]{12,120}),', 'g')
  const PUNCT_SPACE_RE = new RegExp('\\s+([,.\\x3b!?])', 'g')

  const STOPWORDS = new Set([
    'a', 'about', 'above', 'across', 'after', 'again', 'against', 'all', 'almost', 'alone', 'along', 'already', 'also', 'although', 'always', 'am', 'among', 'an', 'and', 'another', 'any', 'anyone', 'anything', 'are', 'around', 'as', 'at', 'back', 'be', 'became', 'because', 'become', 'becomes', 'been', 'before', 'behind', 'being', 'below', 'beside', 'besides', 'between', 'beyond', 'both', 'but', 'by', 'can', 'could', 'did', 'do', 'does', 'doing', 'done', 'down', 'during', 'each', 'either', 'else', 'enough', 'even', 'ever', 'every', 'exact', 'exactly', 'few', 'for', 'from', 'further', 'get', 'gets', 'give', 'given', 'got', 'had', 'has', 'have', 'having', 'he', 'her', 'here', 'hers', 'herself', 'him', 'himself', 'his', 'how', 'however', 'i', 'if', 'in', 'into', 'involved', 'is', 'it', 'its', 'itself', 'just', 'keep', 'kept', 'know', 'last', 'least', 'less', 'let', 'like', 'likely', 'made', 'make', 'makes', 'many', 'may', 'me', 'might', 'more', 'most', 'mostly', 'much', 'my', 'myself', 'near', 'nearly', 'need', 'next', 'now', 'of', 'off', 'often', 'on', 'once', 'one', 'only', 'onto', 'or', 'other', 'others', 'ought', 'our', 'ours', 'out', 'over', 'own', 'per', 'perhaps', 'please', 'put', 'quite', 'rather', 'really', 'regarding', 'same', 'say', 'says', 'see', 'seem', 'seemed', 'seems', 'seen', 'several', 'shall', 'she', 'should', 'show', 'since', 'so', 'some', 'someone', 'something', 'still', 'such', 'take', 'taken', 'tell', 'than', 'that', 'the', 'their', 'theirs', 'them', 'themselves', 'then', 'there', 'therefore', 'these', 'they', 'thing', 'things', 'this', 'those', 'though', 'through', 'throughout', 'thus', 'to', 'together', 'too', 'toward', 'towards', 'under', 'underneath', 'until', 'up', 'upon', 'us', 'use', 'used', 'using', 'various', 'very', 'via', 'was', 'way', 'we', 'well', 'were', 'what', 'whatever', 'when', 'whenever', 'where', 'wherever', 'whether', 'which', 'while', 'whilst', 'who', 'whoever', 'whole', 'whom', 'whose', 'why', 'will', 'with', 'within', 'without', 'would', 'yet', 'you', 'your', 'yours', 'conditions', 'condition'
  ])

  const VERBOSE_PHRASES = [
    [/\bdue to the fact that\b/gi, 'because'],
    [/\bin spite of the fact that\b/gi, 'although'],
    [/\bin the event that\b/gi, 'if'],
    [/\bin order to\b/gi, 'to'],
    [/\bfor the purpose of\b/gi, 'for'],
    [/\bat this point in time\b/gi, 'now'],
    [/\bwith regard to\b/gi, 'regarding'],
    [/\bin accordance with\b/gi, 'per'],
    [/\bhas the ability to\b/gi, 'can'],
    [/\bis able to\b/gi, 'can']
  ]

  function estimateTok(text) {
    if (wb && wb.tokenizer && typeof wb.tokenizer.estimateTokens === 'function') {
      return wb.tokenizer.estimateTokens(text)
    }
    return text ? Math.ceil(text.length / 4) : 0
  }

  function porterStem(word) {
    const rawW = String(word || '')
    if (rawW.length > 48) {
      return rawW.slice(0, 24).toLowerCase()
    }
    const w = rawW.toLowerCase().replace(/[^a-z0-9]/g, '')
    if (w.length <= 3 || w.length > 40 || /\d/.test(w)) {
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
    const suf = s.match(/^(.*?(?:[a-z]{2,}))(ments|ment|nesses|ness|ities|ity|ingly|edly|fully|ful|less|able|ible|ing|ed|ers|er|ors|or)$/)
    if (suf && suf.length >= 3) {
      s = suf.at(1)
    }
    if (s.endsWith('e') && s.length > 3) {
      s = s.slice(0, -1)
    }
    s = s.replace(/([bcdfghjklmnpqrstvwxz])\1$/, '$1')
    return s
  }

  function bigramDice(a, b) {
    if (!a || !b || a.length < 4 || b.length < 4 || a.length > 32 || b.length > 32 || Math.abs(a.length - b.length) > 3) {
      return 0
    }
    const bgA = []
    let i = 0
    while (i < a.length - 1) {
      bgA.push(a.slice(i, i + 2))
      i += 1
    }
    const bgB = []
    let j = 0
    while (j < b.length - 1) {
      bgB.push(b.slice(j, j + 2))
      j += 1
    }
    const used = new Array(bgB.length).fill(false)
    let inter = 0
    for (const x of bgA) {
      let k = 0
      while (k < bgB.length) {
        if (!used[k] && bgB[k] === x) {
          used[k] = true
          inter += 1
          break
        }
        k += 1
      }
    }
    return (2 * inter) / (bgA.length + bgB.length)
  }

  function tokenizeStems(text) {
    const raw = String(text || '').toLowerCase().match(/[a-z0-9]{2,48}/g) || []
    const out = []
    for (const r of raw) {
      if (!STOPWORDS.has(r)) {
        out.push({ raw: r, stem: porterStem(r) })
      }
    }
    return out
  }

  function isCodeLine(ln) {
    const s = ln.trim()
    if (!s || s.length > 1000 || LOG_LINE_RE.test(s) || MD_LIST_RE.test(ln)) {
      return false
    }
    if (s.endsWith('?') && !s.startsWith('#') && !s.startsWith('//')) {
      return false
    }
    return CODE_HEAD_RE.test(s) || CODE_STMT_RE.test(s)
  }

  function hasTransformativeIntent(text) {
    const nonEmpty = text.split('\n').map((l) => l.trim()).filter(Boolean)
    if (nonEmpty.length === 0) {
      return false
    }
    const head = nonEmpty.slice(0, 2).join(' ')
    const tail = nonEmpty.slice(-2).join(' ')
    return TASK_INTENT_GUARD_RE.test(head) || TASK_INTENT_GUARD_RE.test(tail)
  }

  function shieldUnfencedCodeBlocks(normText) {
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
          const trimI = lines[i].trim()
          if (TOON_HEADER_RE.test(trimI)) {
            let j = i + 1
            let lastToonJ = i
            while (j < n) {
              const tj = lines[j].trim()
              if (!tj) {
                if (j + 1 < n && lines[j + 1].trim().startsWith('[Exact dataset stats')) {
                  j += 1
                  continue
                }
                break
              }
              if (tj.startsWith('[Exact dataset stats')) {
                lastToonJ = j
                j += 1
                break
              }
              if (!tj.endsWith('?') && (tj.includes(',') || /^\S+$/.test(tj))) {
                lastToonJ = j
                j += 1
              } else {
                break
              }
            }
            out.push(SHIELD_OPEN)
            let k = i
            while (k <= lastToonJ) {
              out.push(lines[k])
              k += 1
            }
            out.push(FENCE)
            i = lastToonJ + 1
            continue
          }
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
              if (isCodeLine(lines[j]) || trimmed.startsWith('@@ ') || trimmed.startsWith('+') || trimmed.startsWith('-')) {
                codeCnt += 1
                lastCodeJ = j
                j += 1
              } else {
                break
              }
            }
            if (codeCnt >= 4 || trimI.startsWith('[SUPERSEDES')) {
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
          out.push(lines[i])
          i += 1
        }
        parts[pIdx] = out.join('\n')
      }
      pIdx += 1
    }
    return parts.join('')
  }

  function unwrapShields(text) {
    if (!text || typeof text !== 'string') {
      return text
    }
    let res = text.replace(DOT_RESTORE_RE, '.')
    while (res.includes(SHIELD_OPEN)) {
      const next = res.replace(SHIELD_STRIP_RE, '$1')
      if (next === res) {
        break
      }
      res = next
    }
    return res
  }

  root._wbAutoFenceCode = function autoFenceForDiffer(text) {
    if (!text || typeof text !== 'string' || text.includes(FENCE) || text.includes('[SUPERSEDES')) {
      return text
    }
    const shielded = shieldUnfencedCodeBlocks(text.replace(/\r\n/g, '\n'))
    if (!shielded.includes(SHIELD_OPEN)) {
      return text
    }
    return shielded.replace(SHIELD_TAG_RE, FENCE)
  }

  function hasProtectedSpanContent(span, queryItems) {
    if (!span || /\d/.test(span) || /_[a-z]\d+\b/.test(span) || NEGATION_RE.test(span)) {
      return true
    }
    const toks = tokenizeStems(span)
    for (const t of toks) {
      for (const q of queryItems) {
        if (t.stem === q.stem || bigramDice(t.raw, q.raw) >= 0.75) {
          return true
        }
      }
    }
    return false
  }

  function pruneSentenceClauses(sentText, queryItems) {
    if (!sentText || sentText.length < 45 || sentText.length > 2000 || /_[a-z]\d+\b/.test(sentText) || /^[A-Za-z0-9 _-]{2,32}:\s+\S/.test(sentText)) {
      return sentText
    }
    let s = sentText
    for (const pair of VERBOSE_PHRASES) {
      s = s.replace(pair.at(0), pair.at(1))
    }
    s = s.replace(/\s*\(([^()]{10,140})\)/g, (full, inner) => {
      return hasProtectedSpanContent(inner, queryItems) ? full : ''
    })
    s = s.replace(APPOSITIVE_RE, (full, inner) => {
      return hasProtectedSpanContent(inner, queryItems) ? full : ','
    })
    return s.replace(/\s{2,}/g, ' ').replace(PUNCT_SPACE_RE, '$1').trim()
  }

  function runOccamProsePrune(shieldedText, extraOpts) {
    const chunks = shieldedText.split(FENCE_SPLIT_RE)
    const records = []
    let currentHeading = ''
    let inBiblio = false
    let strippedBiblio = false

    let cIdx = 0
    while (cIdx < chunks.length) {
      const chunk = chunks[cIdx]
      if (chunk.startsWith(FENCE)) {
        if (!inBiblio) {
          records.push({ type: 'fenced', text: chunk, heading: currentHeading })
        }
        cIdx += 1
        continue
      }
      const lines = chunk.split('\n')
      let logCount = 0
      for (const l of lines) {
        if (LOG_LINE_RE.test(l.trim())) {
          logCount += 1
        }
      }
      if (logCount >= 5) {
        return null
      }
      let lIdx = 0
      while (lIdx < lines.length) {
        const rawLine = lines[lIdx]
        const line = rawLine.replace(CITE_INLINE_RE, '').replace(/[ \t]+/g, ' ').trim()
        lIdx += 1
        if (!line) {
          continue
        }
        if (BIBLIO_HEAD_RE.test(line)) {
          inBiblio = true
          strippedBiblio = true
          continue
        }
        if (inBiblio) {
          const isTrailingQuestion = lIdx >= lines.length - 2 && line.length <= 420 && (line.endsWith('?') || QUERY_LEAD_RE.test(line))
          if (isTrailingQuestion) {
            records.push({ type: 'sent', text: line, heading: '' })
          }
          continue
        }
        if (line.length > 4096 && !line.includes(' ')) {
          records.push({ type: 'sent', text: line, heading: currentHeading })
          continue
        }
        const hMatch = line.match(/^#{1,6}\s+(.+)$/)
        if (hMatch) {
          currentHeading = hMatch.at(1).trim()
          records.push({ type: 'heading', text: '## ' + currentHeading, heading: currentHeading })
          continue
        }
        if (/^[A-Z][A-Za-z0-9 &/-]{2,34}$/.test(line) && !/[.!?]$/.test(line) && line.split(/\s+/).length <= 4) {
          currentHeading = line
          records.push({ type: 'heading', text: '## ' + currentHeading, heading: currentHeading })
          continue
        }
        const dotSafe = line
          .replace(ABBR_PROTECT_RE, '$1' + DOT_SENTINEL)
          .replace(DOT_PROTECT_RE, '$1' + DOT_SENTINEL + '$2')
          .replace(DOT_PROTECT_RE, '$1' + DOT_SENTINEL + '$2')
        const parts = dotSafe.split(/(?<=[.!?])\s+/)
        for (const p of parts) {
          const restored = p.replace(DOT_RESTORE_RE, '.').trim()
          if (restored) {
            records.push({ type: 'sent', text: restored, heading: currentHeading })
          }
        }
      }
      cIdx += 1
    }

    const sents = records.filter((r) => r.type === 'sent')
    const totalWords = sents.reduce((acc, s) => acc + (s.text.length > 4096 && !s.text.includes(' ') ? 1 : s.text.split(/\s+/).length), 0)
    if (!strippedBiblio && (sents.length < 6 || totalWords < 75)) {
      return null
    }
    if (sents.length < 2) {
      return null
    }

    const queryRecords = []
    const lastIdx = sents.length - 1
    if (lastIdx >= 0) {
      const sLast = sents[lastIdx]
      if (sLast.text.length <= 500 && (sLast.text.endsWith('?') || (sLast.text.split(/\s+/).length <= 42 && QUERY_LEAD_RE.test(sLast.text)))) {
        sLast.isQuery = true
        queryRecords.push(sLast)
      }
      if (lastIdx >= 1) {
        const sPrev = sents[lastIdx - 1]
        if (sPrev.text.length <= 500 && sPrev.text.endsWith('?') && sPrev.text.split(/\s+/).length <= 40) {
          sPrev.isQuery = true
          queryRecords.push(sPrev)
        }
      }
      const sFirst = sents.at(0)
      if (!sFirst.isQuery && sFirst.text.length <= 500 && (sFirst.text.endsWith('?') || (sFirst.text.split(/\s+/).length <= 35 && /^(?:summarize|explain|describe|extract|find|identify|answer|based on)/i.test(sFirst.text)))) {
        sFirst.isQuery = true
        queryRecords.push(sFirst)
      }
    }

    let optRatio = null
    if (typeof extraOpts === 'string' && extraOpts.trim()) {
      queryRecords.push({ text: extraOpts.trim() })
    } else if (typeof extraOpts === 'number' && extraOpts > 0 && extraOpts < 1) {
      optRatio = extraOpts
    } else if (extraOpts && typeof extraOpts === 'object') {
      const qHint = extraOpts.query || extraOpts.queryHint
      if (typeof qHint === 'string' && qHint.trim()) {
        queryRecords.push({ text: qHint.trim() })
      }
      const rHint = extraOpts.ratio || extraOpts.targetRatio || extraOpts.keepRatio
      if (typeof rHint === 'number' && rHint > 0 && rHint < 1) {
        optRatio = rHint
      }
    }

    const queryMap = new Map()
    for (const qr of queryRecords) {
      for (const tok of tokenizeStems(qr.text)) {
        if (!queryMap.has(tok.stem)) {
          queryMap.set(tok.stem, tok)
        }
      }
    }
    const queryItems = Array.from(queryMap.values())
    const bodySents = sents.filter((s) => !s.isQuery)
    const nBody = bodySents.length
    if (nBody < 3 && !strippedBiblio) {
      return null
    }
    if (nBody === 0) {
      return null
    }

    const df = new Map()
    let totalBodyLen = 0
    for (const bs of bodySents) {
      bs.tokens = tokenizeStems(bs.text)
      bs.headingTokens = bs.heading ? tokenizeStems(bs.heading) : []
      totalBodyLen += Math.max(1, bs.tokens.length)
      const uniq = new Set(bs.tokens.map((t) => t.stem))
      for (const st of uniq) {
        df.set(st, (df.get(st) || 0) + 1)
      }
    }
    const avgDl = totalBodyLen / nBody

    if (queryItems.length > 0) {
      for (const bs of bodySents) {
        let score = 0
        const dl = Math.max(1, bs.tokens.length)
        for (const qt of queryItems) {
          let tf = 0
          for (const bt of bs.tokens) {
            if (bt.stem === qt.stem) {
              tf += 1
            } else if (bigramDice(bt.raw, qt.raw) >= 0.75) {
              tf += 0.85
            }
          }
          let hTf = 0
          for (const ht of bs.headingTokens) {
            if (ht.stem === qt.stem || bigramDice(ht.raw, qt.raw) >= 0.75) {
              hTf += 1
            }
          }
          if (tf > 0 || hTf > 0) {
            const docFreq = df.get(qt.stem) || 1
            const idf = Math.log(1 + (nBody - docFreq + 0.5) / (docFreq + 0.5))
            if (tf > 0) {
              const bm = (tf * 2.2) / (tf + 1.2 * (0.25 + 0.75 * (dl / avgDl)))
              score += idf * bm
            }
            if (hTf > 0) {
              score += idf * 0.72
            }
          }
        }
        if (score > 0.2) {
          if (/^[A-Za-z0-9 _-]{2,30}:\s+\S/.test(bs.text)) {
            score *= 1.35
          }
          if (NEGATION_RE.test(bs.text)) {
            score *= 1.25
          }
          if (/\b\d+(?:\.\d+)?\s*(?:%|ms|s|req|rps|mb|gb|million|billion|usd|\$)/i.test(bs.text) || /\$\d/.test(bs.text)) {
            score *= 1.15
          }
        }
        bs.score = score
      }

      const sortedScores = bodySents.map((b) => b.score).sort((a, b) => a - b)
      const bgCut = Math.max(1, Math.floor(nBody * 0.65))
      const bgSlice = sortedScores.slice(0, bgCut)
      const mu = bgSlice.reduce((a, b) => a + b, 0) / bgSlice.length
      const variance = bgSlice.reduce((acc, v) => acc + (v - mu) * (v - mu), 0) / bgSlice.length
      const sigma = Math.sqrt(variance)
      const maxScore = sortedScores[sortedScores.length - 1] || 0

      if (maxScore <= 0.1) {
        if (!strippedBiblio) {
          return null
        }
        for (const b of bodySents) {
          b.keep = true
        }
      } else {
        const rawTau = Math.max(mu + 1.15 * sigma, maxScore * 0.25, 0.25)
        const tau = Math.min(maxScore * 0.88, rawTau)
        let winners = bodySents.filter((b) => b.score >= tau)
        let maxCap = nBody > 80 ? 16 : Math.max(4, Math.ceil(nBody * 0.45))
        if (optRatio !== null) {
          maxCap = Math.min(maxCap, Math.max(2, Math.ceil(nBody * optRatio)))
        }
        if (winners.length > maxCap) {
          winners = winners.slice().sort((a, b) => b.score - a.score).slice(0, maxCap)
        }
        for (const w of winners) {
          w.keep = true
        }
      }
    } else {
      let idx = 0
      while (idx < nBody) {
        const bs = bodySents[idx]
        let cScore = idx === 0 ? 1.5 : (idx === nBody - 1 ? 1.1 : 0)
        for (const bt of bs.tokens) {
          const f = df.get(bt.stem) || 1
          if (f >= 2 && f <= nBody * 0.45) {
            cScore += 0.28
          }
        }
        if (NEGATION_RE.test(bs.text)) {
          cScore += 1.1
        }
        bs.score = cScore / Math.sqrt(Math.max(4, bs.tokens.length))
        idx += 1
      }
      const ratioUse = optRatio !== null ? optRatio : 0.25
      const keepCnt = Math.max(2, Math.min(18, Math.ceil(nBody * ratioUse)))
      const topGeneral = bodySents.slice().sort((a, b) => b.score - a.score).slice(0, keepCnt)
      for (const tg of topGeneral) {
        tg.keep = true
      }
    }

    const initiallyKept = bodySents.map((s) => Boolean(s.keep))
    let bIdx = 1
    while (bIdx < nBody) {
      if (initiallyKept[bIdx] && !bodySents[bIdx - 1].keep && ANAPHORA_START_RE.test(bodySents[bIdx].text)) {
        if (bodySents[bIdx - 1].heading === bodySents[bIdx].heading && bodySents[bIdx - 1].tokens.length <= 38) {
          bodySents[bIdx - 1].keep = true
        }
      }
      if (initiallyKept[bIdx - 1] && !bodySents[bIdx].keep && ANAPHORA_START_RE.test(bodySents[bIdx].text) && NEGATION_RE.test(bodySents[bIdx].text)) {
        if (bodySents[bIdx - 1].heading === bodySents[bIdx].heading && bodySents[bIdx].tokens.length <= 38) {
          bodySents[bIdx].keep = true
        }
      }
      bIdx += 1
    }

    const keptHeadings = new Set()
    for (const s of bodySents) {
      if (s.keep && s.heading) {
        keptHeadings.add(s.heading)
      }
    }

    const outBlocks = []
    let curPara = []
    let lastHeadingEmitted = ''
    for (const rec of records) {
      if (rec.type === 'fenced') {
        if (curPara.length > 0) {
          outBlocks.push(curPara.join(' '))
          curPara = []
        }
        outBlocks.push(rec.text)
      } else if (rec.type === 'heading') {
        if (keptHeadings.has(rec.heading) && rec.heading !== lastHeadingEmitted) {
          if (curPara.length > 0) {
            outBlocks.push(curPara.join(' '))
            curPara = []
          }
          outBlocks.push(rec.text)
          lastHeadingEmitted = rec.heading
        }
      } else if (rec.type === 'sent') {
        if (rec.isQuery) {
          if (curPara.length > 0) {
            outBlocks.push(curPara.join(' '))
            curPara = []
          }
          outBlocks.push(rec.text)
        } else if (rec.keep) {
          const tightened = pruneSentenceClauses(rec.text, queryItems)
          if (/^[A-Za-z0-9 _-]{2,30}:\s+\S/.test(tightened) || tightened.startsWith('- ')) {
            if (curPara.length > 0) {
              outBlocks.push(curPara.join(' '))
              curPara = []
            }
            outBlocks.push(tightened)
          } else {
            curPara.push(tightened)
          }
        }
      }
    }
    if (curPara.length > 0) {
      outBlocks.push(curPara.join(' '))
    }
    return outBlocks.join('\n\n')
  }

  function applyResultShape(templateRes, outText, savedTok) {
    if (typeof templateRes === 'string') {
      return outText
    }
    if (Array.isArray(templateRes)) {
      return templateRes
    }
    if (templateRes && typeof templateRes === 'object') {
      const afterTok = estimateTok(outText)
      const beforeTok = afterTok + Math.max(0, savedTok)
      const copy = Object.assign({}, templateRes)
      if ('text' in copy || !('pruned' in copy)) {
        copy.text = outText
      }
      if ('pruned' in copy) {
        copy.pruned = outText
      }
      if ('output' in copy) {
        copy.output = outText
      }
      copy.savedTokens = savedTok
      if ('afterTokens' in copy) {
        copy.afterTokens = afterTok
      }
      if ('prunedTokens' in copy) {
        copy.prunedTokens = afterTok
      }
      if ('beforeTokens' in copy) {
        copy.beforeTokens = beforeTok
      }
      if ('originalTokens' in copy) {
        copy.originalTokens = beforeTok
      }
      if ('ratio' in copy) {
        copy.ratio = beforeTok > 0 ? afterTok / beforeTok : 1
      }
      return copy
    }
    return outText
  }

  api.porterStem = porterStem

  for (const key of Object.keys(api)) {
    if (typeof api[key] !== 'function' || key === 'porterStem') {
      continue
    }
    const orig = api[key].bind(api)
    api[key] = function triadPrunerFn() {
      const args = Array.prototype.slice.call(arguments)
      const raw0 = args.at(0)
      if (typeof raw0 !== 'string' || !raw0.trim()) {
        return orig.apply(null, args)
      }
      const normRaw = raw0.replace(/\r\n/g, '\n')
      const beforeTok = estimateTok(normRaw)

      if (hasTransformativeIntent(normRaw)) {
        const lightClean = normRaw.replace(/[\u200B-\u200F\uFEFF]/g, '').replace(/\n{3,}/g, '\n\n')
        const lightSaved = Math.max(0, beforeTok - estimateTok(lightClean))
        const probe = orig.apply(null, args)
        return applyResultShape(probe, lightSaved >= 8 ? lightClean : raw0, lightSaved >= 8 ? lightSaved : 0)
      }

      let working = shieldUnfencedCodeBlocks(normRaw)
      if (wb && wb.chromamorph && typeof wb.chromamorph.transcodeInPrompt === 'function') {
        const cmRes = wb.chromamorph.transcodeInPrompt(working, { shieldTag: SHIELD_TAG })
        if (cmRes && cmRes.changed) {
          working = cmRes.text
        }
      }

      const sampleOrig = orig.apply(null, [working].concat(args.slice(1)))
      const origRawOut = typeof sampleOrig === 'string' ? sampleOrig : (sampleOrig && (sampleOrig.text || sampleOrig.pruned || ''))
      if (origRawOut && (origRawOut.includes('_habituated_routine_items') || origRawOut.includes('routine log lines habituated'))) {
        const cleanHab = unwrapShields(origRawOut)
        const habSaved = Math.max(0, beforeTok - estimateTok(cleanHab))
        return applyResultShape(sampleOrig, habSaved >= 5 ? cleanHab : raw0, habSaved >= 5 ? habSaved : 0)
      }

      const occamOut = runOccamProsePrune(working, args.at(1))
      if (occamOut !== null) {
        const finalCandidate = unwrapShields(occamOut)
        const netSaved = beforeTok - estimateTok(finalCandidate)
        if (netSaved >= 8) {
          return applyResultShape(sampleOrig, finalCandidate, netSaved)
        }
      }

      if (working !== normRaw) {
        const unshieldedOnly = unwrapShields(working)
        const cmOnlySaved = beforeTok - estimateTok(unshieldedOnly)
        if (cmOnlySaved >= 8) {
          return applyResultShape(sampleOrig, unshieldedOnly, cmOnlySaved)
        }
      }

      if (/(?:^|\n)(?:rows|table)\[\d+(?:\/\d+)?\]\{[^}\n]+\}:/.test(normRaw)) {
        return applyResultShape(sampleOrig, raw0, 0)
      }
      if (origRawOut) {
        const cleanOrig = unwrapShields(origRawOut)
        const origSaved = beforeTok - estimateTok(cleanOrig)
        if (origSaved >= 5) {
          return applyResultShape(sampleOrig, cleanOrig, origSaved)
        }
      }
      return applyResultShape(sampleOrig, raw0, 0)
    }
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

void function upgradePrunerWithSubModOperon(root) {
  const wb = root && root.Waterbrr ? root.Waterbrr : null
  const api = wb && wb.pruner ? wb.pruner : null
  if (!api || api._hasSubModOperonV080) return
  api._hasSubModOperonV080 = true

  if ((!wb.router || !wb.submodOperon) && typeof process !== 'undefined' && typeof process.getBuiltinModule === 'function') {
    try {
      const fsMod = process.getBuiltinModule('node:fs')
      const vmMod = process.getBuiltinModule('node:vm')
      if (fsMod && vmMod) {
        if (!wb.router && fsMod.existsSync('src/core/router.js')) {
          vmMod.runInThisContext(fsMod.readFileSync('src/core/router.js', 'utf8'), { filename: 'src/core/router.js' })
        }
        if (!wb.submodOperon && fsMod.existsSync('src/core/submod-operon.js')) {
          vmMod.runInThisContext(fsMod.readFileSync('src/core/submod-operon.js', 'utf8'), { filename: 'src/core/submod-operon.js' })
        }
      }
    } catch (e) {}
  }

  const prevPruneText = api.pruneText.bind(api)
  api.pruneText = function subModPruneText(raw, extraOpts) {
    if (wb.submodOperon && typeof wb.submodOperon.compressPrompt === 'function') {
      return wb.submodOperon.compressPrompt(raw, extraOpts, prevPruneText)
    }
    return prevPruneText(raw, extraOpts)
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)