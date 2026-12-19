// LevyPrune: Query-scented BM25 + Levy-step sentence foraging with hard Anti-Rebound Gate
globalThis.Waterbrr = globalThis.Waterbrr || {}

const PHRASE_RULES = [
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

const STOPWORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'have', 'has', 'had', 'are', 'was',
  'were', 'been', 'being', 'will', 'would', 'could', 'should', 'into', 'about', 'than',
  'then', 'them', 'they', 'their', 'there', 'here', 'when', 'where', 'which', 'while',
  'what', 'who', 'whom', 'whose', 'your', 'ours', 'very', 'just', 'also', 'some', 'such'
])

const ANTI_REBOUND_REGEX = /\b(?:not|never|no|none|neither|nor|must|shall|only|except|unless|without|cannot|disallow|forbid|require|required|mandatory|exact|strictly)\b|[<>!=]=|\d+(?:\.\d+)?%?|_[tuapihe]\d+|`[^`]+`/i
const IMPERATIVE_ANCHOR_REGEX = /^(?:explain|summarize|compare|fix|debug|refactor|write|list|find|identify|calculate|why|how|what|where|when|which)\b/i

function stemToken(word) {
  let w = word.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3)
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2)
  else if (w.length > 4 && w.endsWith('es')) w = w.slice(0, -2)
  else if (w.length > 3 && w.endsWith('s')) w = w.slice(0, -1)
  return w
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
  if (wordCount < 95) return text

  const sentences = splitSentences(text)
  if (sentences.length < 6) return text

  const n = sentences.length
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

  // Extract query scent from explicit questions, imperatives, and final instruction sentence
  const queryTerms = new Set()
  sentences.forEach((s, idx) => {
    if (s.text.includes('?') || IMPERATIVE_ANCHOR_REGEX.test(s.text) || idx === n - 1) {
      for (const t of docTerms[idx]) queryTerms.add(t)
    }
  })

  // Fallback to top IDF-TF centroid terms if prose has no explicit question
  if (queryTerms.size < 2) {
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

  // Score each sentence using BM25 + positional boundary prior
  const scores = sentences.map((s, idx) => {
    const terms = docTerms[idx]
    if (terms.length === 0) return 0
    const tf = new Map()
    for (const t of terms) tf.set(t, (tf.get(t) || 0) + 1)

    let bm25 = 0
    const k1 = 1.2
    const b = 0.75
    for (const q of queryTerms) {
      const f = tf.get(q) || 0
      if (f === 0) continue
      const docFreq = df.get(q) || 1
      const idf = Math.log(1 + (n - docFreq + 0.5) / (docFreq + 0.5))
      bm25 += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + b * (terms.length / avgDl))))
    }
    const posBonus = idx === 0 || idx === n - 1 ? 2.5 : idx === 1 ? 0.6 : 0
    return bm25 + posBonus
  })

  const keep = new Uint8Array(n)
  const rankedIndices = Array.from({ length: n }, (_, i) => i)

  // Step 1: Hard Anti-Rebound Gate (always retain constraints, numbers, questions, headings, endpoints)
  let keptCount = 0
  for (let i = 0; i < n; i += 1) {
    const s = sentences[i]
    if (
      i === 0 ||
      i === n - 1 ||
      s.isStructural ||
      s.text.includes('?') ||
      IMPERATIVE_ANCHOR_REGEX.test(s.text) ||
      ANTI_REBOUND_REGEX.test(s.text)
    ) {
      keep[i] = 1
      keptCount += 1
    }
  }

  // Step 2: Retain top BM25 query-scented sentences up to 52% target budget
  const targetKeep = Math.max(keptCount, Math.ceil(n * 0.52))
  rankedIndices.sort((a, b) => scores[b] - scores[a])
  for (const idx of rankedIndices) {
    if (keptCount >= targetKeep) break
    if (!keep[idx] && scores[idx] > 0) {
      keep[idx] = 1
      keptCount += 1
    }
  }

  // Step 3: Levy-step structural bridge across long dropped voids (>= 4 consecutive dropped sentences)
  let gapStart = -1
  for (let i = 0; i < n; i += 1) {
    if (!keep[i]) {
      if (gapStart === -1) gapStart = i
    } else {
      if (gapStart !== -1 && i - gapStart >= 4) {
        let bestIdx = gapStart + Math.floor((i - gapStart) / 2)
        let bestVal = -1
        for (let g = gapStart; g < i; g += 1) {
          if (scores[g] > bestVal) {
            bestVal = scores[g]
            bestIdx = g
          }
        }
        keep[bestIdx] = 1
      }
      gapStart = -1
    }
  }

  const out = []
  for (let i = 0; i < n; i += 1) {
    if (!keep[i]) continue
    if (out.length > 0 && sentences[i].isLineStart) {
      out.push('\n' + sentences[i].text)
    } else {
      out.push(sentences[i].text)
    }
  }
  return out.join(' ').replace(/ \n/g, '\n')
}

function tryCompactJson(block) {
  const trimmed = block.trim()
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    try {
      return JSON.stringify(JSON.parse(trimmed))
    } catch {
      return null
    }
  }
  return null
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
  // Strip decorative comment banners and collapse multiple blank lines inside Turn-1 code blocks
  const cleaned = body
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
  let out = seg
  for (const [regex, replacement] of PHRASE_RULES) {
    out = out.replace(regex, replacement)
  }
  out = compactMarkdownTables(out)
  out = levyForageProse(out)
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