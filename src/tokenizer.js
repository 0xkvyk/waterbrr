// Local token and bloat estimator tuned for cl100k and o200k splits
globalThis.Waterbrr = globalThis.Waterbrr || {}

const HIGH_TOKEN_PATTERNS = [
  /https?:\/\/[^\s)>\]"']+/g,
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
  /\b[0-9a-f]{32,128}\b/gi
]

function estimateTokens(text) {
  if (!text) return 0
  const words = text.trim().split(/\s+/).filter(Boolean)
  let total = 0
  for (const word of words) {
    if (word.length <= 4) {
      total += 1
    } else if (/^https?:\/\/|^[0-9a-f-]{20,}$/i.test(word)) {
      total += Math.ceil(word.length / 2.4)
    } else {
      total += Math.ceil(word.length / 3.8)
    }
  }
  return total
}

function estimateTrimmableTokens(text) {
  if (!text) return 0
  let saved = 0
  for (const pattern of HIGH_TOKEN_PATTERNS) {
    const matches = text.match(pattern) || []
    for (const match of matches) {
      const rawCost = Math.ceil(match.length / 2.4)
      if (rawCost > 3) {
        saved += rawCost - 2
      }
    }
  }
  const extraBlankRuns = text.match(/\n{3,}/g) || []
  for (const run of extraBlankRuns) {
    saved += run.length - 2
  }
  return saved
}

globalThis.Waterbrr.tokenizer = {
  estimateTokens,
  estimateTrimmableTokens
}