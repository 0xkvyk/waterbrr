/* wb-iife-scope-guard-open */
void function wbIsolatedFileScope() {
function isCompleteValidJSON(str) {
  if (typeof str !== 'string') return false
  const trimmed = str.replace(/\u00A0/g, ' ').trim()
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
  const out = []
  let inString = false
  let escape = false
  let i = 0
  const n = jsonStr.length
  while (i < n) {
    const ch = jsonStr[i]
    if (inString) {
      out.push(ch)
      if (escape) {
        escape = false
      } else if (ch === '\\') {
        escape = true
      } else if (ch === '"') {
        inString = false
      }
    } else if (ch !== ' ' && ch !== '\t' && ch !== '\n' && ch !== '\r' && ch !== '\u00A0') {
      out.push(ch)
      if (ch === '"') {
        inString = true
        escape = false
      }
    }
    i += 1
  }
  return out.join('')
}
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

const WEB_FOOTER_LINE_REGEX = /^(?:\^\s*|v\s*\u00B7\s*t\s*\u00B7\s*e\b|categories\s*:|hidden\s+categories\s*:|privacy\s*policy\s*about\s*wikipedia|wikimedia\s+foundation$|powered\s+by\s+mediawiki$|retrieved\s+from\s+"https?:\/\/)/i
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
  const lp = globalThis.Waterbrr && globalThis.Waterbrr.losslessPack
  if (lp && typeof lp.optimizeStructuredOrLogs === 'function') {
    const r = lp.optimizeStructuredOrLogs(block, { mode: 'balanced' })
    if (r && r.savedTokens > 0) return r.text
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
              const isExSt = (s) => s.startsWith('[Exact dataset stats') || s.startsWith('[Exact stats across all ')
              if (!tj) {
                if (j + 1 < n && isExSt(lines[j + 1].trim())) {
                  j += 1
                  continue
                }
                break
              }
              if (isExSt(tj)) {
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

  function splitTableJson(text, separator) {
    const parts = []
    let depth = 0
    let quoted = false
    let start = 0
    let i = -1
    while ((i += 1) < text.length) {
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

  api.factorJsonTable = function factorJsonTable(raw) {
    const compact = tryCompactJson(raw)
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
    const text = 'JSON table [columns, rows]. Values follow column order.\n' + payload
    const estimate = wb.tokenizer.estimateTokens
    const savedTokens = estimate(raw) - estimate(text)
    return savedTokens > 0 ? { text, savedTokens } : null
  }

  api.foldExactProseRepeats = function foldExactProseRepeats(raw) {
    const seen = new Set()
    return raw.split(/(?<=[.!?])(?=\s)|(?<=\n)/).filter(part => {
      const key = part.trim()
      if (!key || !/[.!?]$/.test(key) || /\d|\b(?:must|shall|never|not|cannot|should|required|prohibited|only|no)\b/i.test(key)) return true
      if (seen.has(key)) return false
      seen.add(key)
      return true
    }).join('')
  }
  api.compactJsonExact = tryCompactJson
  const prevPruneText = api.pruneText.bind(api)
  api.pruneText = function subModPruneText(raw, extraOpts) {
    const compact = tryCompactJson(raw)
    if (compact !== null) {
      const estimate = wb.tokenizer.estimateTokens
      const savedTokens = estimate(raw) - estimate(compact)
      return savedTokens > 0 ? { text: compact, savedTokens } : { text: raw, savedTokens: 0 }
    }
    const cleanInput = typeof raw === 'string' ? raw.replace(/\u00A0/g, ' ') : raw
    if (typeof cleanInput === 'string' && isCompleteValidJSON(cleanInput)) {
      if (wb.chromamorph && typeof wb.chromamorph.transcodeInPrompt === 'function') {
        const cmTry = wb.chromamorph.transcodeInPrompt(cleanInput, extraOpts)
        if (cmTry && cmTry.changed && cmTry.savedTokens > 0) {
          return { text: cmTry.text, savedTokens: cmTry.savedTokens }
        }
      }
      const lexMin = minifyJSONLexically(cleanInput.trim())
      const tokApi = wb.tokenizer
      const lexSaved = tokApi && typeof tokApi.estimateTokens === 'function'
        ? Math.max(0, tokApi.estimateTokens(cleanInput) - tokApi.estimateTokens(lexMin))
        : 0
      if (lexMin !== cleanInput.trim() && lexSaved > 0) {
        return { text: lexMin, savedTokens: lexSaved }
      }
      return { text: raw, savedTokens: 0 }
    }
    if (wb.submodOperon && typeof wb.submodOperon.compressPrompt === 'function') {
      return wb.submodOperon.compressPrompt(cleanInput, extraOpts, prevPruneText)
    }
    return prevPruneText(cleanInput, extraOpts)
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

void function attachLosslessV1ToPruner(root) {
  const wb = root && root.Waterbrr ? root.Waterbrr : null
  if (!wb || !wb.pruner || wb.pruner.wbLosslessV1Hook) return
  wb.pruner.wbLosslessV1Hook = true
  const basePrune = wb.pruner.pruneText.bind(wb.pruner)
  wb.pruner.pruneText = function v1PruneText(raw, opts) {
    if (typeof raw !== 'string' || !raw.trim()) return { text: raw || '', savedTokens: 0 }
    const lp = wb.losslessPack
    if (lp && typeof lp.optimizeStructuredOrLogs === 'function') {
      const fast = lp.optimizeStructuredOrLogs(raw, opts)
      if (fast !== null) {
        return { text: fast.text, savedTokens: fast.savedTokens, kind: fast.kind }
      }
    }
    return basePrune(raw, opts)
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

void function attachRecallSafeV102ToPruner(root) {
  const wb = root && root.Waterbrr ? root.Waterbrr : null
  if (!wb || !wb.pruner || wb.pruner.wbRecallSafeV102) return
  wb.pruner.wbRecallSafeV102 = true

  const WB_IRREGULAR_STEMS = {
    sent: 'send', built: 'build', ran: 'run', paid: 'pay', kept: 'keep',
    lost: 'lose', held: 'hold', wrote: 'write', written: 'write', took: 'take',
    taken: 'take', went: 'go', gone: 'go', broke: 'break', broken: 'break',
    fell: 'fall', fallen: 'fall', sold: 'sell', told: 'tell', found: 'find',
    made: 'make', said: 'say', left: 'leave', caught: 'catch', chosen: 'choos',
    chose: 'choos', spoke: 'speak', spoken: 'speak', driven: 'drive', drove: 'drive'
  }

  const WB_QUERY_STOPS = new Set([
    'the', 'and', 'for', 'with', 'from', 'that', 'this', 'these', 'those',
    'what', 'where', 'when', 'which', 'who', 'whom', 'whose', 'why', 'how',
    'are', 'was', 'were', 'been', 'being', 'have', 'has', 'had', 'having',
    'does', 'did', 'doing', 'can', 'could', 'should', 'would', 'will', 'shall',
    'may', 'might', 'must', 'into', 'onto', 'upon', 'about', 'above', 'below',
    'under', 'over', 'across', 'through', 'during', 'before', 'after', 'between',
    'among', 'exact', 'exactly', 'condition', 'conditions', 'all', 'any', 'some',
    'each', 'every', 'both', 'either', 'neither', 'not', 'only', 'just', 'also',
    'than', 'then', 'there', 'here', 'their', 'your', 'our', 'its', 'his', 'her'
  ])

  function stemQueryWord(word, porterFn) {
    const low = word.toLowerCase()
    const mapped = WB_IRREGULAR_STEMS[low] || low
    if (typeof porterFn === 'function') {
      return porterFn(mapped)
    }
    if (mapped.endsWith('ing') && mapped.length > 5) return mapped.slice(0, -3)
    if (mapped.endsWith('ies') && mapped.length > 5) return mapped.slice(0, -3) + 'y'
    if (mapped.endsWith('ed') && mapped.length > 4) return mapped.slice(0, -2)
    if (mapped.endsWith('es') && mapped.length > 4) return mapped.slice(0, -2)
    if (mapped.endsWith('s') && mapped.length > 3) return mapped.slice(0, -1)
    return mapped
  }

  function extractContentStems(text, porterFn) {
    const out = new Set()
    const words = String(text || '').toLowerCase().match(/[a-z0-9]+/g) || []
    for (const w of words) {
      if (w.length < 3 && !/^\d+$/.test(w)) continue
      if (WB_QUERY_STOPS.has(w)) continue
      if (/^[tuapihek]\d+$/.test(w)) continue
      out.add(stemQueryWord(w, porterFn))
    }
    return out
  }

  function repairUncoveredQueryConcepts(rawInput, prunedText, porterFn) {
    if (!rawInput || !prunedText || prunedText === rawInput) return prunedText
    const fenceSig = String.fromCharCode(96, 96, 96)
    if (rawInput.includes(fenceSig) || /(?:^|\n)[A-Za-z_]\w*\[\d+(?:\/\d+)?\]\{/.test(prunedText)) {
      return prunedText
    }

    const trimmedRaw = rawInput.trim()
    const lines = trimmedRaw.split(/\n+/).map((l) => l.trim()).filter(Boolean)
    if (lines.length === 0) return prunedText

    let questionStr = ''
    let bodyText = trimmedRaw
    const lastLine = lines.at(-1)
    if (lastLine && lastLine.includes('?')) {
      const qMatch = lastLine.match(/[^.!?\n]*\?\s*$/)
      questionStr = qMatch ? qMatch.at(0).trim() : lastLine
      const qPos = trimmedRaw.lastIndexOf(questionStr)
      if (qPos > 0) {
        bodyText = trimmedRaw.slice(0, qPos).trim()
      }
    }
    if (!questionStr) return prunedText

    const qStems = extractContentStems(questionStr, porterFn)
    if (qStems.size === 0) return prunedText

    const rawSents = bodyText
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s !== questionStr)
    if (rawSents.length <= 1) return prunedText

    const sentStemsList = rawSents.map((s) => extractContentStems(s, porterFn))
    const answerable = new Set()
    for (const stSet of sentStemsList) {
      for (const st of stSet) {
        if (qStems.has(st)) answerable.add(st)
      }
    }
    if (answerable.size === 0) return prunedText

    const qPosInPruned = prunedText.lastIndexOf(questionStr)
    const rawBeforeQ = qPosInPruned > 0 ? prunedText.slice(0, qPosInPruned) : prunedText
    const trimmedBeforeQ = rawBeforeQ.trimEnd()
    const covered = extractContentStems(trimmedBeforeQ, porterFn)

    const uncovered = new Set()
    for (const st of answerable) {
      if (!covered.has(st)) uncovered.add(st)
    }
    if (uncovered.size === 0) return prunedText

    const rescuedIndices = []
    while (uncovered.size > 0) {
      let bestIdx = -1
      let bestUncovHits = 0
      let bestTotalQHits = 0
      let idx = -1
      while ((idx += 1) < rawSents.length) {
        if (rescuedIndices.includes(idx)) continue
        const candidateSent = rawSents.at(idx)
        if (trimmedBeforeQ.includes(candidateSent)) continue
        const stSet = sentStemsList.at(idx)
        let uncovHits = 0
        let totalQHits = 0
        for (const st of stSet) {
          if (uncovered.has(st)) uncovHits += 1
          if (answerable.has(st)) totalQHits += 1
        }
        if (uncovHits > bestUncovHits || (uncovHits === bestUncovHits && uncovHits > 0 && totalQHits > bestTotalQHits)) {
          bestUncovHits = uncovHits
          bestTotalQHits = totalQHits
          bestIdx = idx
        }
      }
      if (bestIdx === -1) break
      rescuedIndices.push(bestIdx)
      for (const st of sentStemsList.at(bestIdx)) {
        uncovered.delete(st)
      }
    }

    if (rescuedIndices.length === 0) return prunedText
    rescuedIndices.sort((a, b) => a - b)
    const rescuedText = rescuedIndices.map((i) => rawSents.at(i)).join(' ')

    if (qPosInPruned > 0) {
      const separator = rawBeforeQ.slice(trimmedBeforeQ.length) || '\n\n'
      return (trimmedBeforeQ ? (trimmedBeforeQ + ' ' + rescuedText) : rescuedText) + separator + prunedText.slice(qPosInPruned)
    }
    return prunedText.trimEnd() + ' ' + rescuedText
  }

  const prevFn = wb.pruner.pruneText.bind(wb.pruner)
  const porterFn = typeof wb.pruner.porterStem === 'function' ? wb.pruner.porterStem.bind(wb.pruner) : null

  wb.pruner.pruneText = function recallSafePruneText(raw, opts) {
    const res = prevFn(raw, opts)
    const reqMode = opts && typeof opts.mode === 'string' ? opts.mode.toLowerCase() : 'balanced'
    if (reqMode === 'safe' || !res || typeof res.text !== 'string' || res.text === raw) {
      return res
    }
    const repaired = repairUncoveredQueryConcepts(raw, res.text, porterFn)
    if (repaired === res.text) return res
    const tok = wb.tokenizer
    const saved = tok && typeof tok.estimateTokens === 'function'
      ? Math.max(0, tok.estimateTokens(raw) - tok.estimateTokens(repaired))
      : res.savedTokens
    return Object.assign({}, res, { text: repaired, savedTokens: saved })
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

void function attachTelegraphicEngineV1(root) {
  const wb = root && root.Waterbrr ? root.Waterbrr : null
  if (!wb || !wb.pruner || wb.pruner.wbTelegraphicV1) return
  wb.pruner.wbTelegraphicV1 = true

  const FENCE = String.fromCharCode(96, 96, 96)
  const FENCE_BLOCK_RE = new RegExp(FENCE + '[\\s\\S]*?' + FENCE, 'g')
  const INLINE_CODE_RE = /`[^`\n]+`/g
  const QUOTED_SPECIMEN_RE = /"[^"\n]+\s+[^"\n]+\s+[^"\n]+"/g
  const URL_OR_HANDLE_RE = /https?:\/\/[^\s)>\]"']+|(?:\b_[tuapihekc]\d+\b)/gi
  const CONTRACT_LINE_RE = /^\[Handles _[^\]]*\]\r?\n?/

  const VERBATIM_INTENT_RE = /\b(?:proofread|grammar|spellcheck|spelling|fix\s+typos?|translate|translation|rewrite|rephrase|paraphrase|polite|politely|formal|empathetic|tone|email\s+to|letter\s+to|reply\s+to|message\s+to|verbatim|exact\s+wording|validate\s+json|pretty-print|prettify|format\s+json)\b/i
  const STRUCTURED_SKIP_RE = /(?:^|\n)(?:[A-Za-z_]\w*\[\d+(?:\/\d+)?\]\{|\[Envelope meta:|\[SUPERSEDES|\[THREAD CAPSULE|routine log lines habituated|vendor stack frames|log_date:\s*\d{4}|\s*\|.*\|.*\|)/
  const LOG_LINE_CHECK_RE = /^(?:\d{4}-\d{2}-\d{2}[T ]|\w{3}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}|\[\d{2}:\d{2}:\d{2})/m

  const LOCK_CLAUSE_RE = /\b(?:not|never|no|none|nobody|nothing|neither|nor|without|unless|except|only|instead|however|but|although|though|yet|otherwise|if|whether|until|before|after|must|cannot|can't|won't|shouldn't|don't|doesn't|didn't|isn't|aren't|wasn't|weren't|forbid|forbidden|prohibit|prohibited)\b|\d|\?|\x02S\d+\x03/i

  const CLAUSE_STOPWORDS = new Set([
    'a','an','the','and','or','so','for','to','of','in','on','at','by','with','from','into','about',
    'i','me','my','mine','myself','we','us','our','you','your','it','its','this','that','these','those',
    'am','is','are','was','were','be','been','being','do','does','did','have','has','had','will','would',
    'can','could','shall','should','may','might','want','wanted','wants','need','needed','wish','like',
    'love','truly','really','very','just','quite','super','extremely','totally','completely','basically',
    'essentially','actually','honestly','literally','simply','hence','therefore','thus','there','here'
  ])

  const PHATIC_ONLY_WORDS = new Set([
    'happy','glad','pleased','delighted','excited','thrilled','grateful','thankful','wonderful','awesome',
    'great','nice','good','fine','well','hope','hoping','find','found','see','saw','hear','heard','know',
    'say','said','share','today','morning','afternoon','evening','day','week','advance','help','time'
  ])

  const PHRASE_RULES = [
    [/^\s*(?:hi|hello|hey|greetings|good\s+(?:morning|afternoon|evening))(?:\s+(?:there|team|everyone|folks|all|chatgpt|claude|gemini|assistant))?[\s,!.]*/i, ''],
    [/^\s*(?:i\s+)?hope\s+(?:you(?:'re|\s+are)\s+(?:doing\s+well|having\s+a\s+\w+\s+(?:day|week))|this\s+(?:message\s+)?finds\s+you\s+well)[.!,\s]*/i, ''],
    [/\bmy\s+name\s+is\s+([A-Za-z][A-Za-z0-9_-]*)\s*(?:,\s*(?:and\s+)?|\s+and\s+)/gi, "I'm $1, "],
    [/\b(?:i\s+was\s+wondering\s+if\s+you\s+(?:could|would|can)|i\s+would\s+(?:really\s+|greatly\s+)?appreciate\s+(?:it\s+)?if\s+you\s+(?:could|would|can)|could\s+you\s+(?:please\s+|kindly\s+)?(?:help\s+me\s+(?:to\s+|with\s+)?)?|can\s+you\s+(?:please\s+|kindly\s+)?(?:help\s+me\s+(?:to\s+|with\s+)?)?|would\s+you\s+(?:please\s+|kindly\s+)(?:help\s+me\s+(?:to\s+|with\s+)?)?)\s*/gi, ''],
    [/\bplease\s+(?:help\s+me\s+(?:to\s+)?|kindly\s+)/gi, ''],
    [/\b(?:what\s+i\s+(?:am|'m)\s+trying\s+to\s+(?:say|do|ask|explain)\s+is\s+(?:that\s+)?|the\s+thing\s+is\s+that\s+|as\s+a\s+matter\s+of\s+fact[,\s]*|to\s+be\s+(?:completely\s+|totally\s+|entirely\s+)?honest(?:\s+with\s+you)?[,\s]*|to\s+tell\s+(?:you\s+)?the\s+truth[,\s]*)/gi, ''],
    [/\bi\s+would\s+(?:really\s+|truly\s+|just\s+|very\s+much\s+)?(?:love|like)\s+to\b/gi, 'want to'],
    [/\bi\s+(?:just\s+|really\s+|truly\s+)?wanted\s+to\s+(?:ask|know|check|see)\s+if\b/gi, 'if'],
    [/\b(?:due\s+to\s+the\s+fact\s+that|owing\s+to\s+the\s+fact\s+that|for\s+the\s+reason\s+that|on\s+account\s+of\s+the\s+fact\s+that|in\s+light\s+of\s+the\s+fact\s+that)\b/gi, 'because'],
    [/\bin\s+order\s+to\b/gi, 'to'],
    [/\bfor\s+the\s+purpose\s+of\b/gi, 'for'],
    [/\b(?:at\s+this\s+point\s+in\s+time|at\s+the\s+present\s+time|at\s+this\s+moment\s+in\s+time)\b/gi, 'now'],
    [/\bin\s+the\s+event\s+that\b/gi, 'if'],
    [/\b(?:with\s+regard\s+to|with\s+respect\s+to|in\s+reference\s+to|pertaining\s+to)\b/gi, 'regarding'],
    [/\b(?:is|are)\s+able\s+to\b/gi, 'can'],
    [/\b(?:was|were)\s+able\s+to\b/gi, 'could'],
    [/\b(?:has|have)\s+the\s+ability\s+to\b/gi, 'can'],
    [/\ba\s+(?:large|wide|vast)\s+(?:number|variety|array|majority)\s+of\b/gi, 'many'],
    [/\bmake\s+sure\s+that\b/gi, 'ensure'],
    [/\b(?:basically|essentially|literally)\s+(?=[a-z])/gi, ''],
    [/[\s,.!]*(?:thank\s+you(?:\s+very\s+much|\s+so\s+much)?(?:\s+in\s+advance|\s+for\s+your\s+(?:help|time|assistance))?|thanks(?:\s+a\s+lot|\s+so\s+much)?(?:\s+in\s+advance)?|much\s+appreciated|many\s+thanks)[.!\s]*$/i, '']
  ]

  function estTok(s) {
    const t = wb.tokenizer
    return t && typeof t.estimateTokens === 'function' ? t.estimateTokens(s || '') : Math.ceil(String(s || '').length / 4)
  }

  function normStem(word) {
    const porter = typeof wb.pruner.porterStem === 'function' ? wb.pruner.porterStem : null
    const low = word.toLowerCase()
    if (porter) return porter(low)
    if (low.endsWith('ing') && low.length > 5) return low.slice(0, -3)
    if (low.endsWith('ed') && low.length > 4) return low.slice(0, -2)
    if (low.endsWith('s') && low.length > 3) return low.slice(0, -1)
    return low
  }

  function isFuzzyTypoOrStemMatch(wA, wB) {
    if (wA === wB) return true
    if (normStem(wA) === normStem(wB)) return true
    const la = wA.length
    const lb = wB.length
    const minL = Math.min(la, lb)
    if (minL < 6) return false
    if (wA.slice(0, 3) !== wB.slice(0, 3)) return false
    const maxDist = minL >= 8 ? 2 : 1
    if (Math.abs(la - lb) > maxDist) return false

    let prev2 = Array.from({ length: lb + 1 }, (_, k) => k)
    let prev1 = Array.from({ length: lb + 1 }, (_, k) => k)
    const zIdx = 0
    let i = 0
    while ((i += 1) <= la) {
      const cur = new Array(lb + 1)
      cur[zIdx] = i
      let rowMin = i
      let j = 0
      while ((j += 1) <= lb) {
        const cost = wA.charCodeAt(i - 1) === wB.charCodeAt(j - 1) ? 0 : 1
        let best = Math.min(
          prev1[j] + 1,
          cur[j - 1] + 1,
          prev1[j - 1] + cost
        )
        if (
          i > 1 &&
          j > 1 &&
          wA.charCodeAt(i - 1) === wB.charCodeAt(j - 2) &&
          wA.charCodeAt(i - 2) === wB.charCodeAt(j - 1)
        ) {
          best = Math.min(best, prev2[j - 2] + 1)
        }
        cur[j] = best
        if (best < rowMin) rowMin = best
      }
      if (rowMin > maxDist) return false
      prev2 = prev1
      prev1 = cur
    }
    return prev1[lb] <= maxDist
  }

  function extractClauseDomainWords(clause) {
    const rawTokens = clause.match(/[A-Za-z0-9_']+/g) || []
    const domain = []
    const capNouns = []
    let tIdx = -1
    while ((tIdx += 1) < rawTokens.length) {
      const rawW = rawTokens.at(tIdx)
      const cleanW = rawW.replace(/^'+|'+$/g, '')
      if (!cleanW) continue
      const low = cleanW.toLowerCase()
      if (tIdx > 0 && /^[A-Z][a-z]{2,}$/.test(cleanW) && !CLAUSE_STOPWORDS.has(low)) {
        capNouns.push(low)
      }
      if (cleanW.length < 3 || CLAUSE_STOPWORDS.has(low)) continue
      domain.push(low)
    }
    return { domain, capNouns }
  }

  function capitalizeSentenceStart(str) {
    const t = str.trim()
    if (!t) return ''
    if (/^\x02S\d+\x03/.test(t) || /^_[tuapihekc]\d+/.test(t)) return t
    return t.charAt(0).toUpperCase() + t.slice(1)
  }

  function compressParagraphClauses(para) {
    let working = para.trim()
    if (!working) return ''

    for (const pair of PHRASE_RULES) {
      working = working.replace(pair.at(0), pair.at(1))
    }

    working = working.replace(/\s+(?:and\s+)?(?:hence|therefore|thus)\s+(?=(?:i\s+)?(?:want|would|need|wish|am\b))/gi, '. ')
    working = working.replace(/[ \t]{2,}/g, ' ').trim()
    if (!working) return ''

    const rawClauses = working
      .split(/(?<=[.!?])\s+/)
      .map((c) => c.trim())
      .filter(Boolean)

    if (rawClauses.length === 0) return ''

    const seenWords = []
    const seenCaps = new Set()
    const keptClauses = []

    for (const clause of rawClauses) {
      let cClean = clause
      for (const pair of PHRASE_RULES) {
        cClean = cClean.replace(pair.at(0), pair.at(1))
      }
      cClean = cClean.replace(/^[,\s]+/, '').replace(/[ \t]{2,}/g, ' ').trim()
      if (!cClean) continue

      const locked = LOCK_CLAUSE_RE.test(cClean)
      const info = extractClauseDomainWords(cClean)
      const domWords = info.domain

      if (!locked && keptClauses.length > 0) {
        const nonPhatic = domWords.filter((w) => !PHATIC_ONLY_WORDS.has(w))
        if (nonPhatic.length === 0) {
          continue
        }

        const hasNewCap = info.capNouns.some((cn) => !seenCaps.has(cn))
        if (!hasNewCap && domWords.length >= 2) {
          let matchedCnt = 0
          for (const w of domWords) {
            if (PHATIC_ONLY_WORDS.has(w)) {
              matchedCnt += 1
              continue
            }
            const hit = seenWords.some((sw) => isFuzzyTypoOrStemMatch(w, sw))
            if (hit) matchedCnt += 1
          }
          if (matchedCnt / domWords.length >= 0.75) {
            continue
          }
        }
      }

      for (const w of domWords) seenWords.push(w)
      for (const cn of info.capNouns) seenCaps.add(cn)

      let formatted = capitalizeSentenceStart(cClean)
      if (!/[.!?:)\x03]$/.test(formatted)) {
        formatted += '.'
      }
      keptClauses.push(formatted)
    }

    if (keptClauses.length === 0) {
      return capitalizeSentenceStart(working)
    }
    return keptClauses.join(' ')
  }

  function telegraphicCompress(rawInput, opts) {
    const mode = opts && typeof opts.mode === 'string' ? opts.mode.toLowerCase() : 'balanced'
    if (mode === 'safe') return null

    const src = String(rawInput || '')
      .replace(/[\u200B-\u200F\uFEFF]/g, '')
      .replace(/\u00A0/g, ' ')
      .replace(/\r\n/g, '\n')
    const trimmed = src.trim()
    if (trimmed.length < 32) return null

    let contractHeader = ''
    let bodySrc = trimmed
    const cm = bodySrc.match(CONTRACT_LINE_RE)
    if (cm) {
      contractHeader = cm.at(0).trim()
      bodySrc = bodySrc.slice(cm.at(0).length).trim()
    }

    if (VERBATIM_INTENT_RE.test(bodySrc)) return null
    if (STRUCTURED_SKIP_RE.test(bodySrc)) return null
    if (/[\u3000-\u9fff\uac00-\ud7af\u0400-\u04ff\u0600-\u06ff]/.test(bodySrc)) return null

    const nonEmptyLines = bodySrc.split('\n').filter((l) => l.trim())
    let logHits = 0
    for (const ln of nonEmptyLines) {
      if (LOG_LINE_CHECK_RE.test(ln.trim())) logHits += 1
    }
    if (logHits >= 3) return null

    const vaultSlots = []
    const shield = (match) => {
      const id = vaultSlots.length
      vaultSlots.push(match)
      return '\x02S' + id + '\x03'
    }

    let shielded = bodySrc
      .replace(FENCE_BLOCK_RE, shield)
      .replace(INLINE_CODE_RE, shield)
      .replace(QUOTED_SPECIMEN_RE, shield)
      .replace(URL_OR_HANDLE_RE, shield)

    const paragraphs = shielded.split(/\n{2,}/)
    const outParas = []
    for (const p of paragraphs) {
      if (/^\s*\x02S\d+\x03\s*$/.test(p)) {
        outParas.push(p.trim())
      } else {
        const cp = compressParagraphClauses(p)
        if (cp) outParas.push(cp)
      }
    }

    let restored = outParas.join('\n\n')
    restored = restored.replace(/\x02S(\d+)\x03/g, (_, idxStr) => vaultSlots.at(Number(idxStr)) || '')
    const finalOut = contractHeader ? (contractHeader + '\n' + restored) : restored

    const beforeTok = estTok(src)
    const afterTok = estTok(finalOut)
    const saved = beforeTok - afterTok
    if (saved < 3) return null

    return {
      text: finalOut,
      savedTokens: saved,
      kind: 'telegraphic'
    }
  }

  const prevPrune = wb.pruner.pruneText.bind(wb.pruner)
  wb.pruner.telegraphicCompress = telegraphicCompress
  wb.pruner.pruneText = function telegraphicAwarePruneText(raw, opts) {
    const baseRes = prevPrune(raw, opts)
    const mode = opts && typeof opts.mode === 'string' ? opts.mode.toLowerCase() : 'balanced'
    if (mode === 'safe') return baseRes

    const beforeTok = estTok(raw)
    const baseText = baseRes && typeof baseRes.text === 'string' ? baseRes.text : raw
    const baseSaved = Math.max(0, beforeTok - estTok(baseText))

    if (mode !== 'max' && baseSaved >= Math.max(8, Math.floor(beforeTok * 0.15))) {
      return baseRes
    }

    const teleRes = telegraphicCompress(baseText, opts)
    if (!teleRes) return baseRes

    const totalSaved = Math.max(0, beforeTok - estTok(teleRes.text))
    if (totalSaved <= baseSaved || totalSaved < 3) return baseRes

    return {
      text: teleRes.text,
      savedTokens: totalSaved,
      kind: teleRes.kind
    }
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

void function attachMetaShieldIdempotencyV13(root) {
  const wb = root && root.Waterbrr ? root.Waterbrr : null
  if (!wb || !wb.pruner || wb.pruner.wbMetaShieldV13) return
  wb.pruner.wbMetaShieldV13 = true

  const prevPrune = wb.pruner.pruneText.bind(wb.pruner)
  const META_TOON_PAIR_RE = /(?:^|\n)(meta:\s+[^\n]+)\n([A-Za-z_]\w*\[\d+(?:\/\d+)?\]\{[^}\n]+\}:)/g

  const STATUS_TAG_GUARD_RE = /\((?:DEPRECATED|OBSOLETE|SUPERSEDED|DO NOT USE|REQUIRED|MANDATORY)[^)]*\)/gi
  wb.pruner.pruneText = function metaSafePruneV13(raw, opts) {
    if (typeof raw === 'string' && STATUS_TAG_GUARD_RE.test(raw)) {
      STATUS_TAG_GUARD_RE.lastIndex = 0
      const tags = []
      const masked = raw.replace(STATUS_TAG_GUARD_RE, (m) => {
        const k = 'WBKEEPTAG' + tags.length + 'Z'
        tags.push(m)
        return k
      })
      const innerRes = metaSafePruneV13(masked, opts)
      const innerStr = typeof innerRes === 'string' ? innerRes : (innerRes && innerRes.text ? innerRes.text : masked)
      const unmasked = innerStr.replace(/WBKEEPTAG(\d+)Z/g, (_m, idx) => tags.at(Number(idx)) || '')
      return typeof innerRes === 'string' ? unmasked : Object.assign({}, innerRes, { text: unmasked })
    }
    if (typeof raw !== 'string' || !raw.includes('meta: ')) {
      return prevPrune(raw, opts)
    }
    const metaByHdr = new Map()
    const shielded = raw.replace(META_TOON_PAIR_RE, (full, metaLn, hdrLn) => {
      metaByHdr.set(hdrLn, metaLn)
      return (full.startsWith('\n') ? '\n' : '') + hdrLn
    })
    if (metaByHdr.size === 0) return prevPrune(raw, opts)

    const res = prevPrune(shielded, opts)
    const outStr = typeof res === 'string' ? res : (res && typeof res.text === 'string' ? res.text : shielded)
    let restored = outStr
    for (const pair of metaByHdr.entries()) {
      const hdr = pair.at(0)
      const mLn = pair.at(1)
      if (restored.includes(hdr) && !restored.includes(mLn + '\n' + hdr)) {
        restored = restored.replace(hdr, mLn + '\n' + hdr)
      }
    }
    if (typeof res === 'string') return restored
    if (res && typeof res === 'object') {
      const tokFn = wb.tokenizer && typeof wb.tokenizer.estimateTokens === 'function'
        ? wb.tokenizer.estimateTokens
        : (s) => Math.ceil(String(s || '').length / 4)
      const saved = Math.max(0, tokFn(raw) - tokFn(restored))
      return Object.assign({}, res, { text: restored, savedTokens: saved })
    }
    return res
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
/* wb-v160-code-symbol-guard-start */
void function installWaterbrrCodeSymbolGuardV16(root) {
  const wb = root && root.Waterbrr
  if (!wb || !wb.pruner || typeof wb.pruner.pruneText !== 'function') return
  if (wb.pruner.__wbCodeSymbolGuardV16) return

  const FENCE = String.fromCharCode(96, 96, 96)
  const STRUCT_FENCE_RE = new RegExp(FENCE + '(?:json|jsonl|ndjson|csv|tsv)\\b[\\s\\S]*?' + FENCE, 'gi')
  const origPrune = wb.pruner.pruneText
  const CODE_STACK_LINE_RE = /^(?:Traceback \x28most recent call last\x29:|\s+File "[^"]+", line \d+|\s+at\s+\S+\s+\x28[^)]+:\d+:\d+\x29|(?:\x5bA-Za-z_\x5d\w*\.)*\x5bA-Za-z_\x5d\w*(?:Error|Exception|Warning|Fault):|>>>\s|\.\.\.\s|\s{4,}\S)/
  const CODE_SIGNAL_RE = /(?:`+[^`\n]+`+|\b[A-Za-z0-9_./-]+\.(?:py|js|ts|tsx|jsx|mjs|rs|go|java|cpp|c|h|rb|php|cs|sql|yml|yaml|toml|json|html|css)\b|\b[A-Za-z_]\w*\.[A-Za-z_]\w*|\b_[A-Za-z0-9_]{2,}\b|\b[a-z]+_[a-z0-9_]+\b|\b[A-Z][a-z0-9]+[A-Z][A-Za-z0-9_]*\b|\b[a-z_][A-Za-z0-9_]{2,}\x28)/
  const IDENT_EXTRACT_RE = /`+([A-Za-z0-9_./:-]{2,80})`+|\b[A-Za-z0-9_./-]+\.(?:py|js|ts|tsx|jsx|mjs|rs|go|java|cpp|c|h|rb|php|cs|sql|yml|yaml|toml|json)\b|\b[A-Za-z_]\w*\.[A-Za-z_]\w+\b|\b_[A-Za-z0-9_]{2,}\b|\b[a-z]+_[a-z0-9_]+\b|\b[A-Z][a-z0-9]+[A-Z][A-Za-z0-9_]*\b|\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b|\b([A-Za-z_][A-Za-z0-9_]{2,})\x28|\b([A-Za-z_][A-Za-z0-9_]{3,})\s+(?:method|function|class|attribute|property|field|module|lookup|validator)\b/g
  const ISSUE_HEAD_RE = /^(?:#{1,6}\s*|\*\*)?(?:Description(?:\s*\x28last modified by [^)]+\x29)?|\x28last modified by [^)]+\x29|Bug\s+(?:description|summary|report)|Problem\s+description|Issue\s+description|Summary|Code\s+for\s+reproduction|Steps\s+to\s+reproduce|How\s+to\s+reproduce|Reproduction\s+steps|Reproducer|Minimal\s+reproducible\s+example|Expected\s+(?:behavio(?:u)?r|results?|output|outcome)|Actual\s+(?:behavio(?:u)?r|results?|output|outcome)|Current\s+behavio(?:u)?r|Additional\s+(?:context|information)|System\s+(?:details|information)|Environment|Versions?)(?:\*\*)?\s*:?\s*$/i
  const HR_LINE_RE = /^\s*(?:---+|===+|\*\*\*+)\s*$/
  const NORM_LOCK_RE = /\b(?:must|never|not|do\s+not|shall|cannot|can't|won't|shouldn't|forbid|forbidden|prohibit|prohibited|require|required|mandatory|unless|except|without|only)\b/i
  const VENV_PREFIX_RE = /^(?:[A-Za-z]:)?(?:\/|\\)?[^"\s]*?(?:(?:site-packages|dist-packages)(?:\/|\\)|(?:^|\/)testbed\/)/

  const PROSE_TIGHT_RULES = [
    [/\b(?:hi(?:\s+there|\s+all|\s+team)?,?\s+|hello(?:\s+there|\s+all|\s+team)?,?\s+|hey\s+team,?\s+|greetings,?\s+)/gi, ''],
    [/\b(?:thanks\s+in\s+advance[.!]?\s*|thank\s+you(?:\s+so\s+much|\s+very\s+much)?(?:\s+in\s+advance)?[.!]?\s*|many\s+thanks[.!]?\s*|best\s+regards,?\s*)/gi, ''],
    [/\b(?:here\s+is\s+(?:a\s+)?(?:minimal\s+)?(?:reproducible\s+|small\s+|simple\s+)?(?:example|reproducer|snippet|script|test\s+case)|minimal\s+reproducible\s+example|the\s+following\s+(?:code|example|snippet|test|model|models)\s+(?:reproduces|demonstrates|shows|triggers)\s+(?:the\s+(?:issue|bug|problem|error)|this)|consider\s+the\s+following\s+(?:example|code|snippet|model|models|case|setup))\s*:/gi, 'Repro:'],
    [/\b(?:raises|produces|gives|throws|results\s+in|fails\s+with|outputs|prints)\s+the\s+following\s+(?:exception|traceback|error|output|stack\s*trace|warning|message)\s*:/gi, 'raises:'],
    [/\b(?:it\s+(?:seems|appears|looks)\s+(?:that|like|as\s+if|as\s+though)\s+|i\s+(?:just\s+|recently\s+|have\s+)?(?:noticed|found|discovered|observed|ran\s+into|came\s+across|encountered)\s+(?:that\s+|an\s+issue\s+where\s+|a\s+bug\s+where\s+)?|as\s+far\s+as\s+i\s+can\s+(?:tell|see),?\s*)/gi, ''],
    [/\b(?:i\s+am\s+trying\s+to|i'm\s+trying\s+to|we\s+are\s+trying\s+to|when\s+(?:i|we)\s+(?:try|attempt)\s+to|when\s+trying\s+to)\b/gi, 'trying to'],
    [/\b(?:i\s+would\s+have\s+expected(?:\s+that)?|i\s+would\s+expect(?:\s+that)?|one\s+would\s+expect(?:\s+that)?|it\s+is\s+expected\s+that)\b/gi, 'expected'],
    [/\b(?:it\s+would\s+be\s+(?:nice|great|helpful|useful|better)\s+if|would\s+be\s+(?:nice|great)\s+if)\b/gi, 'should'],
    [/\b(?:due\s+to\s+the\s+fact\s+that|owing\s+to\s+the\s+fact\s+that|for\s+the\s+reason\s+that)\b/gi, 'because'],
    [/\bin\s+order\s+to\b/gi, 'to'],
    [/\bfor\s+the\s+purpose\s+of\b/gi, 'for'],
    [/\b(?:with\s+regard\s+to|with\s+respect\s+to|in\s+regard\s+to|in\s+reference\s+to)\b/gi, 'for'],
    [/\b(?:in\s+the\s+case\s+where|in\s+cases\s+where|in\s+situations\s+where)\b/gi, 'when'],
    [/\bin\s+the\s+case\s+of\b/gi, 'for'],
    [/\b(?:for\s+example,|for\s+instance,)\s*/gi, 'e.g. '],
    [/\b(?:in\s+other\s+words,|that\s+is\s+to\s+say,)\s*/gi, 'i.e. '],
    [/\b(?:at\s+this\s+point\s+in\s+time|at\s+the\s+present\s+time)\b/gi, 'now'],
    [/\bit\s+is\s+not\s+possible\s+to\b/gi, 'cannot'],
    [/\bit\s+is\s+possible\s+to\b/gi, 'can'],
    [/\b(?:is|are)\s+currently\b/gi, 'is'],
    [/\b(?:was|were)\s+previously\b/gi, 'was'],
    [/\b(?:is|are)\s+able\s+to\b/gi, 'can'],
    [/\bshould\s+be\s+able\s+to\b/gi, 'should'],
    [/\b(?:has|have)\s+the\s+ability\s+to\b/gi, 'can'],
    [/\ba\s+(?:large|wide)\s+(?:number|variety)\s+of\b/gi, 'many'],
    [/\bin\s+addition\s+to\b/gi, 'besides'],
    [/\bas\s+well\s+as\b/gi, 'and'],
    [/\bwhether\s+or\s+not\b/gi, 'whether'],
    [/\bprior\s+to\b/gi, 'before'],
    [/\bsubsequent\s+to\b/gi, 'after'],
    [/\b(?:basically|essentially|honestly|actually|simply|currently|apparently|obviously|clearly)\s+(?=[a-z])/gi, ''],
    [/\b(?:furthermore|moreover|additionally|specifically|unfortunately|interestingly),\s+/gi, ''],
    [/\bthere\s+(?:is|are)\s+([a-z]+\s+that)\b/gi, '$1']
  ]

  function isBugReportWithCode(text) {
    if (text.length < 160) return false
    if (/(?:^|\n)(?:meta:\s+|[A-Za-z_]\w*\x5b\d+(?:\/\d+)?\x5d\x7b)/.test(text)) return false
    const tsLogs = text.match(/^(?:\d{4}-\d{2}-\d{2}[T ]|[A-Z][a-z]{2}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2})/gm)
    if (tsLogs && tsLogs.length >= 5) return false
    const ragTitles = text.match(/^[A-Z][^\n:]{1,65}:\s+[A-Z]/gm)
    if (ragTitles && ragTitles.length >= 5 && /\n\nQuestion:\s+/i.test(text)) return false

    STRUCT_FENCE_RE.lastIndex = 0
    const hasStructFence = STRUCT_FENCE_RE.test(text)
    const stripped = hasStructFence ? text.replace(STRUCT_FENCE_RE, ' ') : text
    if (hasStructFence && !stripped.includes('Traceback (most recent call last)') && !/\n\s{4,}(?:def |class )/.test(stripped)) {
      return false
    }

    let hits = 0
    const nonShieldText = stripped.replace(new RegExp(FENCE + 'wb_shield[\\s\\S]*?' + FENCE, 'g'), ' ')
    if (nonShieldText.includes(FENCE) || nonShieldText.includes('~~~') || nonShieldText.includes('{{{')) hits += 2
    if (nonShieldText.includes('Traceback (most recent call last)') || nonShieldText.includes('>>> ')) hits += 2
    if (/\n\s{4,}(?:def |class |from |import |return |raise |assert |with |for |if )/.test(nonShieldText)) hits += 2
    if (/\b(?!(?:Node|Next|Nuxt|Vue|React|Angular|Three|Chart|D3)\.js\b)[A-Za-z0-9_./-]+\.(?:py|js|ts|go|rs|java|rb)\b/i.test(nonShieldText)) hits += 2
    const snakeMatches = nonShieldText.match(/\b[a-z]+_[a-z0-9_]+\b/g)
    if (snakeMatches && snakeMatches.length >= 1) hits += 1
    const tickMatches = nonShieldText.match(/`+[^`\n]{2,80}`+/g)
    if (tickMatches && tickMatches.length >= 1) hits += 1
    const dottedCalls = nonShieldText.match(/\b[A-Za-z_]\w*\.[A-Za-z_]\w*/g)
    if (dottedCalls && dottedCalls.length >= 2) hits += 1
    return hits >= 2
  }

  function normalizeProtectedToken(tok) {
    const clean = String(tok || '').trim().replace(VENV_PREFIX_RE, '')
    const dupRepo = clean.match(/^(?:[A-Za-z]:)?\/?(?:home|Users|root|var|tmp|opt|workspace|repos?|src|work)\/[^/\s]+\/([^/\s]+\/.+)$/)
    if (dupRepo) return dupRepo[1]
    return clean
  }

  function extractProtectedTokens(paragraph) {
    const syms = new Set()
    const matches = paragraph.matchAll(IDENT_EXTRACT_RE)
    for (const m of matches) {
      const rawTok = (m.at(1) || m.at(2) || m.at(3) || m.at(0) || '').trim()
      const tok = normalizeProtectedToken(rawTok)
      if (tok.length >= 3 && !/^(?:This|That|When|What|Where|With|From|Here|There|Does|Should|Could|Would|Steps|Expected|Actual|Note|Python|Django|Currently|However|Therefore|Instead)$/.test(tok)) {
        syms.add(tok)
      }
    }
    return Array.from(syms)
  }

  function shortenTracePathLine(rTrim) {
    let out = rTrim.replace(
      /^(\s*File ")(?:[A-Za-z]:)?(?:\/|\\)(?:[^"\n]*?(?:site-packages|dist-packages)(?:\/|\\)|(?:[^"\n]*?(?:\/|\\))?testbed(?:\/|\\))([^"]+")/,
      (full, pre, relTail) => pre + relTail
    )
    out = out.replace(
      /^(\s*File ")(?:[A-Za-z]:)?\/(?:home|Users|root|var|tmp|opt|workspace|repos?|work)\/[^/"\n]+\/(?:[^/"\n]+\/)?([A-Za-z_][A-Za-z0-9_]*\/[^"]+")/,
      (full, pre, relTail) => pre + relTail
    )
    return out
  }

  function compactCodeOrTraceLines(linesArr, isMax) {
    const cleaned = []
    let prevBlank = false
    for (const rawLn of linesArr) {
      const rTrim = rawLn.replace(/[ \t]+$/g, '')
      if (/^\s*#\s*[-=*_]{4,}\s*$/.test(rTrim)) continue
      if (isMax && /^\s*#\s+(?!(?:coding|type:|noqa|pylint|pragma|fmt:))/.test(rTrim) && rTrim.length > 28 && !/[()]/.test(rTrim)) {
        continue
      }
      if (rTrim === '') {
        if (!prevBlank) cleaned.push('')
        prevBlank = true
        continue
      }
      prevBlank = false
      if (/^\s*File "/.test(rTrim)) {
        cleaned.push(shortenTracePathLine(rTrim))
      } else {
        cleaned.push(rTrim)
      }
    }
    const compactBlank = []
    let bIdx = 0
    while (bIdx < cleaned.length) {
      if (
        cleaned[bIdx] === '' &&
        bIdx > 0 &&
        bIdx + 1 < cleaned.length &&
        /^\s*(?:import |from \S+ import |File "|@\w)/.test(cleaned[bIdx - 1]) &&
        /^\s*(?:import |from \S+ import |File "|def |class )/.test(cleaned[bIdx + 1])
      ) {
        bIdx += 1
        continue
      }
      compactBlank.push(cleaned[bIdx])
      bIdx += 1
    }
    const out = []
    let idx = 0
    while (idx < compactBlank.length) {
      const cur = compactBlank[idx]
      const nxt = idx + 1 < compactBlank.length ? compactBlank[idx + 1] : ''
      if (/^\s*File "/.test(cur) && nxt && !/^\s*File "/.test(nxt) && /^\s{4,}\S/.test(nxt)) {
        let pairRuns = 1
        while (
          idx + (pairRuns * 2) + 1 < compactBlank.length &&
          compactBlank[idx + (pairRuns * 2)] === cur &&
          compactBlank[idx + (pairRuns * 2) + 1] === nxt
        ) {
          pairRuns += 1
        }
        out.push(cur)
        out.push(nxt)
        if (pairRuns >= 2) {
          out.push('  [... ' + (pairRuns - 1) + 'x recursive frames omitted ...]')
        }
        idx += pairRuns * 2
        continue
      }
      if (/^\s*File "/.test(cur)) {
        let singleRuns = 1
        while (idx + singleRuns < compactBlank.length && compactBlank[idx + singleRuns] === cur) {
          singleRuns += 1
        }
        out.push(cur)
        if (singleRuns >= 2) {
          out.push('  [... ' + (singleRuns - 1) + 'x recursive frames omitted ...]')
        }
        idx += singleRuns
        continue
      }
      out.push(cur)
      idx += 1
    }
    return out.join('\n').trim()
  }

  function tightenLockedBugProse(paraText, mustSyms, isMax) {
    if (!paraText || paraText.length < 18) return paraText
    const slots = []
    const lock = (m) => {
      const id = slots.length
      slots.push(m)
      return '\x02K' + id + '\x03'
    }
    let work = paraText
      .replace(/`+[^`\n]+`+/g, lock)
      .replace(/"[^"\n]{2,120}"/g, lock)
      .replace(/'[^'\n]{2,80}'/g, lock)
      .replace(/https?:\/\/[^\s)>\x5d"']+/g, lock)
      .replace(/\b_[tuapihekc]\d+\b/g, lock)

    const sortedSyms = mustSyms.slice().sort((a, b) => b.length - a.length)
    for (const sym of sortedSyms) {
      if (sym && work.includes(sym)) {
        work = work.split(sym).join(lock(sym))
      }
    }

    for (const rule of PROSE_TIGHT_RULES) {
      work = work.replace(rule[0], rule[1])
    }

    work = work.replace(/\s*\x28([^\x28\x29\x02]{10,95})\x29/g, (full, inner) => {
      if (/\d/.test(inner) || NORM_LOCK_RE.test(inner)) return full
      return ''
    })

    work = work
      .replace(/\b(?:the|a|an)\s+(?=[a-z]{3,})/gi, '')
      .replace(/\b(?:that)\s+(?=(?:it|we|this|they|\x02K))/gi, '')
      .replace(/\b(?:in|on|of|for)\s+order\s+to\b/gi, 'to')

    if (isMax) {
      work = work
        .replace(/\b(?:which|that)\s+(?:is|are|was|were)\s+/gi, '')
        .replace(/\b(?:very|quite|really|rather|somewhat|fairly|particular|specific|certain|exact|existing|current)\s+(?=[a-z])/gi, '')
        .replace(/\b(?:as\s+shown\s+(?:below|above)|see\s+below(?:\s+for\s+details)?|as\s+follows|below\s+is)\s*:?/gi, ':')
        .replace(/\b(?:would|should)\s+like\s+to\s+/gi, '')
        .replace(/\b(?:for|in)\s+example\b/gi, 'e.g.')
    }

    work = work
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\s+([,.:!?])/g, (m, p1) => p1)
      .replace(/::+/g, ':')
      .trim()

    const restored = work.replace(/\x02K(\d+)\x03/g, (m, idStr) => slots[Number(idStr)] || '')
    for (const sym of mustSyms) {
      if (!restored.includes(sym)) return paraText
    }
    return restored || paraText
  }

  function pruneCodeAwareBugReport(raw, opts) {
    const isMax = Boolean(opts && String(opts.mode || '').toLowerCase() === 'max')
    const lines = raw.split('\n')
    const nonHeaderLines = lines.filter((l) => !ISSUE_HEAD_RE.test(l.trim()) && !HR_LINE_RE.test(l.trim()))
    const allMustSyms = extractProtectedTokens(nonHeaderLines.join('\n'))
    const outBlocks = []
    let proseBuf = []

    function flushProse() {
      if (proseBuf.length === 0) return
      const keptLines = []
      for (const pl of proseBuf) {
        const pt = pl.trim()
        if (ISSUE_HEAD_RE.test(pt) || HR_LINE_RE.test(pt)) continue
        if (isMax && /^(?:-\s*)?(?:OS|Operating\s+System|Browser|Platform|Installation\s+method)\s*:\s*[^\n]{2,40}$/i.test(pt) && !CODE_SIGNAL_RE.test(pt)) {
          continue
        }
        keptLines.push(pl)
      }
      proseBuf = []
      const joined = keptLines.join('\n').trim()
      if (!joined) return
      const paraList = joined.split(/\n{2,}/)
      const keptParas = []
      for (const p of paraList) {
        const trimmed = p.trim()
        if (!trimmed) continue
        if (/^\s*\|.*\|/.test(trimmed)) {
          keptParas.push(trimmed)
          continue
        }
        const mustSyms = extractProtectedTokens(p)
        let workingP = trimmed
        if (trimmed.length >= 48 && !/^\s*[#>|]/.test(trimmed)) {
          const sents = p.split(/(?<=[.!?])\s+(?=[A-Z"`'\x28])/)
          const prunedRes = origPrune.call(wb.pruner, p, opts)
          let cand = typeof prunedRes === 'string' ? prunedRes : (prunedRes && typeof prunedRes.text === 'string' ? prunedRes.text : p)
          if (typeof wb.pruner.telegraphicCompress === 'function') {
            const tele = wb.pruner.telegraphicCompress(cand, opts)
            if (tele && typeof tele.text === 'string' && tele.savedTokens > 0) {
              cand = tele.text
            }
          }
          if (mustSyms.length > 0 && mustSyms.some((sym) => !cand.includes(sym))) {
            const rescued = []
            for (const s of sents) {
              const st = s.trim()
              if (!st) continue
              if (mustSyms.some((sym) => st.includes(sym)) || CODE_SIGNAL_RE.test(st) || NORM_LOCK_RE.test(st) || cand.includes(st.slice(0, 20))) {
                rescued.push(st)
              }
            }
            workingP = rescued.length > 0 ? rescued.join(' ') : p
          } else {
            workingP = cand
          }
        }
        keptParas.push(tightenLockedBugProse(workingP, mustSyms, isMax))
      }
      if (keptParas.length > 0) {
        outBlocks.push(keptParas.join('\n'))
      }
    }

    let i = 0
    while (i < lines.length) {
      const ln = lines.at(i)
      const trimLn = ln.trim()
      if (trimLn.startsWith(FENCE) || trimLn.startsWith('~~~') || trimLn.startsWith('{{{')) {
        flushProse()
        const isTrac = trimLn.startsWith('{{{')
        const closeTag = isTrac ? '}}}' : (trimLn.startsWith('~~~') ? '~~~' : FENCE)
        const fenceGroup = [ln]
        i += 1
        while (i < lines.length) {
          const fl = lines.at(i)
          fenceGroup.push(fl)
          i += 1
          if (isTrac ? fl.trim() === '}}}' : fl.trim().startsWith(closeTag)) break
        }
        if (trimLn.startsWith(FENCE + 'wb_shield')) {
          outBlocks.push(fenceGroup.join('\n'))
        } else if (fenceGroup.length >= 3) {
          const openF = isTrac ? FENCE : fenceGroup[0].trim()
          const closeF = isTrac ? FENCE : fenceGroup[fenceGroup.length - 1].trim()
          const innerBody = compactCodeOrTraceLines(fenceGroup.slice(1, -1), isMax)
          outBlocks.push(openF + '\n' + innerBody + '\n' + closeF)
        } else {
          outBlocks.push(fenceGroup.join('\n'))
        }
        continue
      }
      if (CODE_STACK_LINE_RE.test(ln)) {
        flushProse()
        const stackGroup = [ln]
        i += 1
        while (i < lines.length) {
          const nl = lines.at(i)
          if (CODE_STACK_LINE_RE.test(nl) || (nl.trim() === '' && i + 1 < lines.length && CODE_STACK_LINE_RE.test(lines.at(i + 1)))) {
            stackGroup.push(nl)
            i += 1
          } else {
            break
          }
        }
        outBlocks.push(compactCodeOrTraceLines(stackGroup, isMax))
        continue
      }
      proseBuf.push(ln)
      i += 1
    }
    flushProse()
    const candidate = outBlocks.join('\n').replace(/\n{3,}/g, '\n\n').trim()
    if (!candidate || candidate.length >= raw.length) return raw
    for (const sym of allMustSyms) {
      if (!candidate.includes(sym)) return raw
    }
    return candidate
  }

  wb.pruner.pruneText = function pruneTextWithCodeGuard(rawText, opts) {
    if (opts && opts.mode === 'safe') {
      return origPrune.call(this, rawText, opts)
    }
    if (typeof rawText === 'string' && isBugReportWithCode(rawText)) {
      const guardedText = pruneCodeAwareBugReport(rawText, opts)
      const tokFn = wb.tokenizer && typeof wb.tokenizer.estimateTokens === 'function' ? wb.tokenizer.estimateTokens : (s) => Math.ceil(String(s || '').length / 4)
      const saved = Math.max(0, tokFn(rawText) - tokFn(guardedText))
      return {
        text: guardedText,
        savedTokens: saved,
        changed: guardedText !== rawText && saved > 0,
        kind: 'code-safe bug trim'
      }
    }
    return origPrune.call(this, rawText, opts)
  }
  wb.pruner.__wbCodeSymbolGuardV16 = true
}(typeof globalThis !== 'undefined' ? globalThis : window)
/* wb-v160-code-symbol-guard-end */

/* wb-tcoc-decision-clique-start */
void function installWaterbrrTcocDecisionCliqueShield(root) {
  const wb = root && root.Waterbrr
  if (!wb || !wb.pruner || typeof wb.pruner.pruneText !== 'function') return
  if (wb.pruner.__wbTcocCliqueV16) return
  wb.pruner.__wbTcocCliqueV16 = true

  const FENCE = String.fromCharCode(96, 96, 96)
  const SHIELD_OPEN = FENCE + 'wb_shield'
  const SHIELD_UNWRAP_RE = new RegExp(SHIELD_OPEN + '\\r?\\n([\\s\\S]*?)\\r?\\n' + FENCE, 'g')
  const BADGE_CAND_RE = /^(?:\d+(?:\.\d+)?\s*(?:points?|pts?|marks?)|\*?\s*required)$/i
  const LOG_OR_KV_HEAD_RE = /^(?:\d{4}[-/]\d{2}[-/]\d{2}|[A-Z][a-z]{2}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}|\[\w{3}\s+\w{3}\s+\d|\d{2}:\d{2}:\d{2}|https?:\/\/|[A-Za-z0-9_.-]+:\s+\S)/

  function estTok(s) {
    const t = wb.tokenizer
    return t && typeof t.estimateTokens === 'function' ? t.estimateTokens(s || '') : Math.ceil(String(s || '').length / 4)
  }

  function countSentenceEnds(s) {
    const m = s.match(/[.!?](?:\s+|$)/g)
    return m ? m.length : 0
  }

  function isExplicitStemLine(s) {
    const t = s.trim()
    if (!t || t.length > 360 || LOG_OR_KV_HEAD_RE.test(t)) return false
    if (/^(?:Q\d+[.:)]\s+\S|\d+[.)]\s+[^\n]{6,300}[?:]$)/i.test(t)) return true
    const wLen = t.split(/\s+/).length
    if (t.endsWith('?') && wLen >= 3 && !/^[A-E][.)]\s/i.test(t)) return true
    return false
  }

  function isColonCompletionStem(linesArr, idx) {
    const t = linesArr[idx].trim()
    if (!t || !t.endsWith(':') || t.length > 320 || LOG_OR_KV_HEAD_RE.test(t)) return false
    const wLen = t.split(/\s+/).length
    if (wLen < 3 || wLen > 42 || countSentenceEnds(t) >= 2) return false
    let sibCnt = 0
    let shortPhraseCnt = 0
    let k = idx + 1
    while (k < linesArr.length && sibCnt < 8) {
      const cand = linesArr[k].trim()
      if (!cand || isExplicitStemLine(cand) || BADGE_CAND_RE.test(cand)) break
      if (cand.endsWith(':') && cand.split(/\s+/).length >= 3) break
      const cw = cand.split(/\s+/).length
      const cEnds = countSentenceEnds(cand)
      if (cw > 36 || cEnds >= 2) break
      sibCnt += 1
      if (cEnds === 0 || /^[A-E][.)]\s+\S/i.test(cand)) shortPhraseCnt += 1
      k += 1
    }
    return sibCnt >= 2 && (shortPhraseCnt >= 1 || sibCnt >= 3)
  }

  function isStemAt(linesArr, idx) {
    return isExplicitStemLine(linesArr[idx]) || isColonCompletionStem(linesArr, idx)
  }

  function isCandidateOption(linesArr, idx) {
    const lineStr = linesArr[idx]
    const w = lineStr.split(/\s+/)
    if (w.length === 0 || w.length > 38) return false
    if (isStemAt(linesArr, idx)) return false
    if (countSentenceEnds(lineStr) >= 3) return false
    return true
  }

  function shieldDecisionCliques(rawText) {
    if (typeof rawText !== 'string' || rawText.length < 18) {
      return { text: rawText, shielded: false }
    }
    const norm = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
    const nonEmptyAll = norm.split('\n').map((l) => l.trim()).filter(Boolean)
    const totalWords = norm.trim().split(/\s+/).length

    if (nonEmptyAll.length >= 2 && nonEmptyAll.length <= 6 && totalWords <= 24) {
      const hasStandaloneVs = nonEmptyAll.some((l) => /^(?:vs\.?|versus|compared\s+(?:to|with))$/i.test(l))
      const hasInlineVs = nonEmptyAll.some((l) => /\s+(?:vs\.?|versus)\s+/i.test(l))
      if (hasStandaloneVs || hasInlineVs) {
        return { text: SHIELD_OPEN + '\n' + norm.trim() + '\n' + FENCE, shielded: true }
      }
    }

    if (norm.includes(FENCE) || /(?:^|\n)[A-Za-z_]\w*\[\d+(?:\/\d+)?\]\{/.test(norm)) {
      return { text: rawText, shielded: false }
    }

    let work = norm.replace(/(?:^|\n)[ \t]*(\d+)[.)]?[ \t]*\n+(?:[ \t]*\n)*[ \t]*(?:##[ \t]*)?Question[ \t]+\1\b[^\n]*/gi, '\nQ$' + '1.')
    work = work.replace(/(?:^|\n)[ \t]*(?:##[ \t]*)?Question[ \t]+(\d+)\b[^\n]*/gi, '\nQ$' + '1.')

    const rawLines = work.split('\n')
    const mergedLines = []
    let idx = 0
    while (idx < rawLines.length) {
      const cur = rawLines[idx].trim()
      if (/^Q\d+\.$/i.test(cur)) {
        let j = idx + 1
        while (j < rawLines.length) {
          const nxt = rawLines[j].trim()
          if (!nxt || /^\d+\s*(?:points?|pts?)$/i.test(nxt)) {
            j += 1
            continue
          }
          break
        }
        if (j < rawLines.length) {
          mergedLines.push(cur.toUpperCase() + ' ' + rawLines[j].trim())
          idx = j + 1
          continue
        }
      }
      if (/^\d+\s*(?:points?|pts?)$/i.test(cur)) {
        idx += 1
        continue
      }
      mergedLines.push(rawLines[idx])
      idx += 1
    }

    const nonEmptySeq = mergedLines.map((l) => l.trim()).filter(Boolean)
    const explicitStems = []
    let eIdx = 0
    while (eIdx < nonEmptySeq.length) {
      if (isExplicitStemLine(nonEmptySeq[eIdx])) explicitStems.push(eIdx)
      eIdx += 1
    }

    const postStemCounts = {}
    for (const si of explicitStems) {
      if (si + 1 < nonEmptySeq.length) {
        const nxt = nonEmptySeq[si + 1]
        if (nxt.length <= 45 && /\?\.?$/.test(nxt) && !/^(?:Q\d+[.:)]|\d+[.)]|[A-E][.)])\s/i.test(nxt)) {
          const lowNxt = nxt.toLowerCase()
          postStemCounts[lowNxt] = (postStemCounts[lowNxt] || 0) + 1
        }
      }
    }
    const trapSet = new Set()
    for (const k of Object.keys(postStemCounts)) {
      if (postStemCounts[k] >= 3 && postStemCounts[k] >= explicitStems.length - 1) {
        trapSet.add(k)
      }
    }

    const filteredLines = mergedLines.filter((l) => {
      const t = l.trim()
      return !(t && trapSet.has(t.toLowerCase()))
    })

    const neClean = filteredLines.map((l) => l.trim()).filter(Boolean)
    const stemIndices = []
    let sIdx = 0
    while (sIdx < neClean.length) {
      if (isStemAt(neClean, sIdx)) stemIndices.push(sIdx)
      sIdx += 1
    }

    if (stemIndices.length < 2) {
      const letterOpts = neClean.filter((l) => /^[A-E][.)]\s+\S/i.test(l))
      if (letterOpts.length >= 3 && stemIndices.length >= 1 && neClean.length <= 16) {
        return { text: SHIELD_OPEN + '\n' + neClean.join('\n') + '\n' + FENCE, shielded: true }
      }
      return { text: rawText, shielded: false }
    }

    const badgeCounts = {}
    const badgeDisplay = {}
    for (const ts of neClean) {
      if (BADGE_CAND_RE.test(ts)) {
        const lk = ts.toLowerCase()
        badgeCounts[lk] = (badgeCounts[lk] || 0) + 1
        if (!badgeDisplay[lk]) badgeDisplay[lk] = ts
      }
    }

    const nStems = stemIndices.length
    const periodicBadges = new Set()
    for (const b of Object.keys(badgeCounts)) {
      if ((nStems >= 3 && badgeCounts[b] >= Math.max(3, nStems - 1)) || (nStems === 2 && badgeCounts[b] === 2)) {
        periodicBadges.add(b)
      }
    }

    const compactNe = neClean.filter((l) => !periodicBadges.has(l.toLowerCase()))
    const badgeArr = []
    for (const b of periodicBadges) {
      badgeArr.push('[x' + badgeCounts[b] + ': ' + badgeDisplay[b] + ']')
    }
    const badgeHdr = badgeArr.join(' | ')

    const outBlocks = []
    let cliquesFound = 0
    const proseAcc = []
    const flushProse = () => {
      if (proseAcc.length > 0) {
        outBlocks.push(proseAcc.join('\n'))
        proseAcc.length = 0
      }
    }

    let i = 0
    const n = compactNe.length
    while (i < n) {
      const cur = compactNe[i]
      if (isStemAt(compactNe, i)) {
        const opts = []
        let j = i + 1
        while (j < n && opts.length < 8 && isCandidateOption(compactNe, j)) {
          opts.push(compactNe[j])
          j += 1
        }
        if (opts.length >= 2) {
          flushProse()
          cliquesFound += 1
          outBlocks.push(SHIELD_OPEN + '\n' + cur + '\n' + opts.join('\n') + '\n' + FENCE)
          i = j
          continue
        }
      }
      if (cliquesFound >= 1 && i === n - 1 && cur.split(/\s+/).length <= 24) {
        flushProse()
        outBlocks.push(SHIELD_OPEN + '\n' + cur + '\n' + FENCE)
        i += 1
        continue
      }
      proseAcc.push(cur)
      i += 1
    }
    flushProse()

    if (cliquesFound === 0) {
      return { text: rawText, shielded: false }
    }

    if (badgeHdr) {
      const firstBlk = outBlocks[0]
      if (firstBlk.startsWith(SHIELD_OPEN + '\n')) {
        outBlocks[0] = SHIELD_OPEN + '\n' + badgeHdr + '\n' + firstBlk.slice(SHIELD_OPEN.length + 1)
      } else {
        outBlocks.unshift(SHIELD_OPEN + '\n' + badgeHdr + '\n' + FENCE)
      }
    }

    return { text: outBlocks.join('\n\n'), shielded: true }
  }

  function unwrapCliqueShields(str) {
    if (typeof str !== 'string') return str
    let cur = str
    while (cur.includes(SHIELD_OPEN)) {
      const nxt = cur.replace(SHIELD_UNWRAP_RE, '$' + '1')
      if (nxt === cur) break
      cur = nxt
    }
    return cur
  }

  const prevPrune = wb.pruner.pruneText
  wb.pruner.pruneText = function pruneWithTcocDecisionCliques(rawText, opts) {
    if (typeof rawText !== 'string') return prevPrune.call(this, rawText, opts)
    const part = shieldDecisionCliques(rawText)
    if (!part.shielded) {
      return prevPrune.call(this, rawText, opts)
    }
    const innerRes = prevPrune.call(this, part.text, opts)
    const rawOut = typeof innerRes === 'string' ? innerRes : (innerRes && typeof innerRes.text === 'string' ? innerRes.text : part.text)
    const unwrapped = unwrapCliqueShields(rawOut).trim()
    const saved = Math.max(0, estTok(rawText) - estTok(unwrapped))
    const finalOut = saved > 0 ? unwrapped : rawText
    if (typeof innerRes === 'string') return finalOut
    if (innerRes && typeof innerRes === 'object') {
      return Object.assign({}, innerRes, {
        text: finalOut,
        savedTokens: saved,
        changed: finalOut !== rawText && saved > 0
      })
    }
    return { text: finalOut, savedTokens: saved, changed: finalOut !== rawText && saved > 0 }
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
/* wb-tcoc-decision-clique-end */
}()
/* wb-iife-scope-guard-close */
