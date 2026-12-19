// Compare normalized code pastes across sent turns without recording preview clicks
globalThis.Waterbrr = globalThis.Waterbrr || {}

const sentHistory = []
let lastSeenPath = location.pathname

function isRootChatPath(path) {
  return path === '/' || path === '/new' || path === '/app'
}

function syncRouteLifecycle() {
  const nowPath = location.pathname
  if (nowPath !== lastSeenPath) {
    if (!isRootChatPath(lastSeenPath) && isRootChatPath(nowPath)) {
      sentHistory.length = 0
    }
    lastSeenPath = nowPath
  }
}

function splitCleanLines(text) {
  return (text || '').replace(/\r\n/g, '\n').trim().split('\n')
}

function computeLineSimilarity(linesA, linesB) {
  const counts = new Map()
  for (const line of linesA) {
    const key = line.trim()
    if (!key) continue
    counts.set(key, (counts.get(key) || 0) + 1)
  }
  let shared = 0
  let nonEmptyB = 0
  for (const line of linesB) {
    const key = line.trim()
    if (!key) continue
    nonEmptyB += 1
    const left = counts.get(key) || 0
    if (left > 0) {
      shared += 1
      counts.set(key, left - 1)
    }
  }
  const denom = Math.max(linesA.length, nonEmptyB, 1)
  return shared / denom
}

function buildUnifiedDiff(oldLines, newLines, refId) {
  const m = oldLines.length
  const n = newLines.length
  if (m * n > 90000) return null

  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1))
  let i = m - 1
  while (i >= 0) {
    let j = n - 1
    while (j >= 0) {
      if (oldLines[i] === newLines[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1]
      }
      j -= 1
    }
    i -= 1
  }

  const ops = []
  let x = 0
  let y = 0
  while (x < m && y < n) {
    if (oldLines[x] === newLines[y]) {
      ops.push({ type: ' ', text: oldLines[x], newLine: y + 1 })
      x += 1
      y += 1
    } else if (dp[x + 1][y] >= dp[x][y + 1]) {
      ops.push({ type: '-', text: oldLines[x], newLine: y + 1 })
      x += 1
    } else {
      ops.push({ type: '+', text: newLines[y], newLine: y + 1 })
      y += 1
    }
  }
  while (x < m) {
    ops.push({ type: '-', text: oldLines[x], newLine: n })
    x += 1
  }
  while (y < n) {
    ops.push({ type: '+', text: newLines[y], newLine: y + 1 })
    y += 1
  }

  const keep = new Uint8Array(ops.length)
  let idx = 0
  let hasChanges = false
  while (idx < ops.length) {
    if (ops[idx].type !== ' ') {
      hasChanges = true
      let k = Math.max(0, idx - 1)
      const end = Math.min(ops.length - 1, idx + 1)
      while (k <= end) {
        keep[k] = 1
        k += 1
      }
    }
    idx += 1
  }

  if (!hasChanges) {
    return `[Same block as earlier paste ${refId} with no changes]`
  }

  const out = [`[Updated earlier paste ${refId} - unified diff]:`]
  let inHunk = false
  let p = 0
  while (p < ops.length) {
    if (keep[p]) {
      if (!inHunk) {
        out.push(`@@ line ${ops[p].newLine} @@`)
        inHunk = true
      }
      out.push(`${ops[p].type}${ops[p].text}`)
    } else {
      inHunk = false
    }
    p += 1
  }
  return out.join('\n')
}

function previewDiff(text) {
  syncRouteLifecycle()
  if (!text || text.startsWith('[Updated earlier paste #c') || text.startsWith('[Same block as earlier paste #c')) {
    return { text: text || '', savedTokens: 0, matchedId: null }
  }
  const lines = splitCleanLines(text)
  if (lines.length < 6 || text.length < 140 || sentHistory.length === 0) {
    return { text, savedTokens: 0, matchedId: null }
  }

  let bestEntry = null
  let bestScore = 0
  for (const entry of sentHistory) {
    const score = computeLineSimilarity(entry.lines, lines)
    if (score >= 0.55 && score > bestScore) {
      bestScore = score
      bestEntry = entry
    }
  }

  if (!bestEntry) {
    return { text, savedTokens: 0, matchedId: null }
  }

  const diffText = buildUnifiedDiff(bestEntry.lines, lines, bestEntry.id)
  if (!diffText) {
    return { text, savedTokens: 0, matchedId: null }
  }

  const tokenizer = globalThis.Waterbrr.tokenizer
  const before = tokenizer.estimateTokens(text)
  const after = tokenizer.estimateTokens(diffText)
  const saved = before - after
  if (saved < 10) {
    return { text, savedTokens: 0, matchedId: null }
  }

  return { text: diffText, savedTokens: saved, matchedId: bestEntry.id }
}

function recordSentPrompt(rawText) {
  syncRouteLifecycle()
  if (!rawText) return
  if (rawText.startsWith('[Updated earlier paste #c') || rawText.startsWith('[Same block as earlier paste #c')) {
    return
  }
  const lines = splitCleanLines(rawText)
  if (lines.length < 6 || rawText.length < 140) return

  for (const entry of sentHistory) {
    const score = computeLineSimilarity(entry.lines, lines)
    if (score >= 0.55) {
      entry.lines = lines
      return
    }
  }

  const nextId = `#c${sentHistory.length + 1}`
  sentHistory.push({ id: nextId, lines })
  if (sentHistory.length > 12) {
    sentHistory.shift()
  }
}

globalThis.Waterbrr.differ = {
  previewDiff,
  recordSentPrompt
}