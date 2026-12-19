// Prune typed filler phrases, compact structured JSON or tables, and guard negations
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
  [/\bthank\s+you\s+(?:so\s+much\s+)?in\s+advance[.!]*/gi, ''],
  [/\bthanks\s+in\s+advance[.!]*/gi, '']
]

function tryCompactJson(block) {
  const trimmed = block.trim()
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    try {
      const parsed = JSON.parse(trimmed)
      return JSON.stringify(parsed)
    } catch {
      return null
    }
  }
  return null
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
  out = out.replace(/[ \t]{2,}/g, ' ')
  out = out.replace(/\n{3,}/g, '\n\n')
  out = out.replace(/^[ \t]+/gm, (spaces, offset, full) => {
    const lineEnd = full.indexOf('\n', offset)
    const rest = full.slice(offset + spaces.length, lineEnd === -1 ? full.length : lineEnd)
    if (/^[-*+\d]/.test(rest)) return spaces
    return spaces.length >= 4 ? spaces : ''
  })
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
      if (part.startsWith('```')) {
        const match = part.match(/^```(\w*)\n([\s\S]*?)```$/)
        if (match && (!match[1] || match[1].toLowerCase() === 'json')) {
          const min = tryCompactJson(match[2])
          if (min) return '```' + match[1] + '\n' + min + '\n```'
        }
        return part
      }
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