// Local token and bloat estimator without double counting nested patterns
globalThis.Waterbrr = globalThis.Waterbrr || {}

const HIGH_TOKEN_PATTERNS = [
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
  /https?:\/\/[^\s)>\]"']{18,}/g,
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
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
  const before = estimateTokens(text)
  let simulated = text.replace(/\n{3,}/g, '\n\n')
  let changed = simulated !== text

  for (const pattern of HIGH_TOKEN_PATTERNS) {
    simulated = simulated.replace(pattern, (match) => {
      const rawCost = Math.ceil(match.length / 2.4)
      if (rawCost <= 3) return match
      changed = true
      return '_u1'
    })
  }

  if (!changed) return 0
  const after = estimateTokens(simulated)
  return Math.max(0, before - after)
}

globalThis.Waterbrr.tokenizer = {
  estimateTokens,
  estimateTrimmableTokens
}