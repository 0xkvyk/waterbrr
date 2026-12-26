/* wb-iife-scope-guard-open */
void function wbIsolatedFileScope() {
// DeltaSpike: 64-bit SimHash matching and linear-space anchor diff for 5000+ line pastes
globalThis.Waterbrr = globalThis.Waterbrr || {}

const sentHistory = []
let lastSeenPath = (typeof location !== 'undefined' && location && location.pathname) ? location.pathname : '/'
const SCOPE_REGEX = /^\s*(?:export\s+)?(?:async\s+)?(?:function\s+([A-Za-z0-9_\$]+)|class\s+([A-Za-z0-9_\$]+)|def\s+([A-Za-z0-9_]+)|(?:const|let|var)\s+([A-Za-z0-9_$]+)\s*=\s*(?:async\s*)?\()/

function isRootChatPath(path) {
  return path === '/' || path === '/new' || path === '/app'
}

function syncRouteLifecycle() {
  const nowPath = (typeof location !== 'undefined' && location && location.pathname) ? location.pathname : '/'
  if (nowPath !== lastSeenPath) {
    const promotedFromRoot = isRootChatPath(lastSeenPath) && !isRootChatPath(nowPath)
    if (!promotedFromRoot) {
      sentHistory.length = 0
    }
    lastSeenPath = nowPath
  }
}

function splitCleanLines(text) {
  return (text || '').replace(/\r\n/g, '\n').trim().split('\n')
}

function hash32(str, seed) {
  let h = seed >>> 0
  let i = 0
  while (i < str.length) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
    i += 1
  }
  return h
}

function computeSimHash64(lines) {
  const weights = new Int32Array(64)
  for (const rawLine of lines) {
    const trimmed = rawLine.trim()
    if (!trimmed) continue
    const h1 = hash32(trimmed, 2166136261)
    const h2 = hash32(trimmed, 2654435761)
    let bit = 0
    while (bit < 32) {
      weights[bit] += (h1 >>> bit) & 1 ? 1 : -1
      weights[bit + 32] += (h2 >>> bit) & 1 ? 1 : -1
      bit += 1
    }
  }
  let lo = 0
  let hi = 0
  let b = 0
  while (b < 32) {
    if (weights[b] > 0) lo = (lo | (1 << b)) >>> 0
    if (weights[b + 32] > 0) hi = (hi | (1 << b)) >>> 0
    b += 1
  }
  return { lo, hi }
}

function popcount32(x) {
  let v = x >>> 0
  v = v - ((v >>> 1) & 0x55555555)
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333)
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24
}

function simHashDistance(a, b) {
  return popcount32(a.lo ^ b.lo) + popcount32(a.hi ^ b.hi)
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

function findEnclosingScope(lines, targetIdx) {
  let idx = Math.min(lines.length - 1, Math.max(0, targetIdx))
  while (idx >= 0) {
    const m = lines[idx].match(SCOPE_REGEX)
    if (m) {
      return m[1] || m[2] || m[3] || m[4] || ''
    }
    idx -= 1
  }
  return ''
}

function smallSliceOps(oldSlice, newSlice, newOffset) {
  const m = oldSlice.length
  const n = newSlice.length
  if (m === 0 && n === 0) return []
  if (m === 0) {
    return newSlice.map((t, idx) => ({ type: '+', text: t, newLine: newOffset + idx + 1 }))
  }
  if (n === 0) {
    return oldSlice.map((t) => ({ type: '-', text: t, newLine: newOffset + 1 }))
  }
  if (m * n > 40000) {
    const out = []
    for (const t of oldSlice) out.push({ type: '-', text: t, newLine: newOffset + 1 })
    newSlice.forEach((t, idx) => out.push({ type: '+', text: t, newLine: newOffset + idx + 1 }))
    return out
  }

  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1))
  let i = m - 1
  while (i >= 0) {
    let j = n - 1
    while (j >= 0) {
      if (oldSlice[i] === newSlice[j]) {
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
    if (oldSlice[x] === newSlice[y]) {
      ops.push({ type: ' ', text: oldSlice[x], newLine: newOffset + y + 1 })
      x += 1
      y += 1
    } else if (dp[x + 1][y] >= dp[x][y + 1]) {
      ops.push({ type: '-', text: oldSlice[x], newLine: newOffset + y + 1 })
      x += 1
    } else {
      ops.push({ type: '+', text: newSlice[y], newLine: newOffset + y + 1 })
      y += 1
    }
  }
  while (x < m) {
    ops.push({ type: '-', text: oldSlice[x], newLine: newOffset + n })
    x += 1
  }
  while (y < n) {
    ops.push({ type: '+', text: newSlice[y], newLine: newOffset + y + 1 })
    y += 1
  }
  return ops
}

function findUniqueAnchors(oldLines, oldStart, oldEnd, newLines, newStart, newEnd) {
  const oldFreq = new Map()
  const oldPos = new Map()
  let i = oldStart
  while (i < oldEnd) {
    const s = oldLines[i]
    if (s.length >= 4) {
      oldFreq.set(s, (oldFreq.get(s) || 0) + 1)
      oldPos.set(s, i)
    }
    i += 1
  }

  const newFreq = new Map()
  let j = newStart
  while (j < newEnd) {
    const s = newLines[j]
    if (oldFreq.get(s) === 1) {
      newFreq.set(s, (newFreq.get(s) || 0) + 1)
    }
    j += 1
  }

  const pairs = []
  let k = newStart
  while (k < newEnd) {
    const s = newLines[k]
    if (oldFreq.get(s) === 1 && newFreq.get(s) === 1) {
      pairs.push({ oldIdx: oldPos.get(s), newIdx: k })
    }
    k += 1
  }

  if (pairs.length === 0) return []

  const tails = []
  const parent = new Int32Array(pairs.length).fill(-1)
  let p = 0
  while (p < pairs.length) {
    const val = pairs[p].oldIdx
    let lo = 0
    let hi = tails.length
    while (lo < hi) {
      const mid = (lo + hi) >>> 1
      if (pairs[tails[mid]].oldIdx < val) lo = mid + 1
      else hi = mid
    }
    if (lo > 0) parent[p] = tails[lo - 1]
    tails[lo] = p
    p += 1
  }

  const anchors = []
  let cur = tails[tails.length - 1]
  while (cur !== -1) {
    anchors.push(pairs[cur])
    cur = parent[cur]
  }
  anchors.reverse()
  return anchors
}

function buildAnchoredOps(oldLines, newLines) {
  let start = 0
  const minLen = Math.min(oldLines.length, newLines.length)
  while (start < minLen && oldLines[start] === newLines[start]) {
    start += 1
  }

  let oldEnd = oldLines.length
  let newEnd = newLines.length
  while (oldEnd > start && newEnd > start && oldLines[oldEnd - 1] === newLines[newEnd - 1]) {
    oldEnd -= 1
    newEnd -= 1
  }

  const ops = []
  let pre = 0
  while (pre < start) {
    ops.push({ type: ' ', text: oldLines[pre], newLine: pre + 1 })
    pre += 1
  }

  const anchors = findUniqueAnchors(oldLines, start, oldEnd, newLines, start, newEnd)
  let curOld = start
  let curNew = start

  for (const anc of anchors) {
    const sub = smallSliceOps(oldLines.slice(curOld, anc.oldIdx), newLines.slice(curNew, anc.newIdx), curNew)
    for (const op of sub) ops.push(op)
    ops.push({ type: ' ', text: newLines[anc.newIdx], newLine: anc.newIdx + 1 })
    curOld = anc.oldIdx + 1
    curNew = anc.newIdx + 1
  }

  const tailSub = smallSliceOps(oldLines.slice(curOld, oldEnd), newLines.slice(curNew, newEnd), curNew)
  for (const op of tailSub) ops.push(op)

  let suf = newEnd
  while (suf < newLines.length) {
    ops.push({ type: ' ', text: newLines[suf], newLine: suf + 1 })
    suf += 1
  }
  return ops
}

function buildUnifiedDiff(oldLines, newLines, refId) {
  const ops = buildAnchoredOps(oldLines, newLines)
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
    return `[SUPERSEDES ${refId}: identical block with 0 line changes]`
  }

  const out = [`[SUPERSEDES ${refId} (your earlier code paste in this chat) - apply unified diff]:`]
  let inHunk = false
  let p = 0
  while (p < ops.length) {
    if (keep[p]) {
      if (!inHunk) {
        const scope = findEnclosingScope(newLines, ops[p].newLine - 1)
        const scopeLabel = scope ? ` (${scope})` : ''
        out.push(`@@ line ${ops[p].newLine}${scopeLabel} @@`)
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
  if (!text || text.startsWith('[SUPERSEDES #c') || text.startsWith('[Updated earlier paste #c')) {
    return { text: text || '', savedTokens: 0, matchedId: null }
  }
  const lines = splitCleanLines(text)
  if (lines.length < 6 || text.length < 140 || sentHistory.length === 0) {
    return { text, savedTokens: 0, matchedId: null }
  }

  const incomingHash = computeSimHash64(lines)
  let bestEntry = null
  let bestScore = 0
  for (const entry of sentHistory) {
    const hamming = simHashDistance(entry.simHash, incomingHash)
    if (hamming <= 22 || lines.length >= 40) {
      const score = computeLineSimilarity(entry.lines, lines)
      if (score >= 0.45 && score > bestScore) {
        bestScore = score
        bestEntry = entry
      }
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
  if (rawText.startsWith('[SUPERSEDES #c') || rawText.startsWith('[Updated earlier paste #c')) {
    return
  }
  const lines = splitCleanLines(rawText)
  if (lines.length < 6 || rawText.length < 140) return

  const incomingHash = computeSimHash64(lines)
  for (const entry of sentHistory) {
    const score = computeLineSimilarity(entry.lines, lines)
    if (score >= 0.45) {
      entry.lines = lines
      entry.simHash = incomingHash
      return
    }
  }

  const nextId = `#c${sentHistory.length + 1}`
  sentHistory.push({ id: nextId, lines, simHash: incomingHash })
  if (sentHistory.length > 12) {
    sentHistory.shift()
  }
}

// Exact, explicit baseline path. Uses the original anchored diff, never chat history.
function diffAgainst(base, next) {
  if (!base || base === next || base.length + next.length > 200000) return null
  const oldLines = base.split('\n')
  const newLines = next.split('\n')
  if (oldLines.length + newLines.length > 12000) return null
  const ops = buildAnchoredOps(oldLines, newLines)
  const edits = []
  let index = 0
  let run = null
  for (const op of ops) {
    if (op.type === ' ') {
      index += 1
      run = null
      continue
    }
    if (!run) {
      run = [index, 0, []]
      edits.push(run)
    }
    if (op.type === '-') {
      index += 1
      run.splice(1, 1, run.at(1) + 1)
    }
    else if (op.type === '+') run[2].push(op.text)
    else return null
  }
  const restored = oldLines.slice()
  for (const [at, count, lines] of edits.slice().reverse()) restored.splice(at, count, ...lines)
  if (!edits.length || restored.join('\n') !== next) return null
  const text = 'Apply these edits to the exact earlier baseline, from last to first. Each edit is [zero-based line index, delete count, inserted lines]. Split and join on LF, preserving empty lines: ' + JSON.stringify(edits)
  return { text, edits }
}

globalThis.Waterbrr.differ = {
  diffAgainst,
  computeSimHash64,
  simHashDistance,
  previewDiff,
  recordSentPrompt
}

void function supportUnfencedCodeInDiffer(root) {
  const wb = root && root.Waterbrr ? root.Waterbrr : null
  const api = wb && wb.differ ? wb.differ : (root && root.waterbrrDiffer ? root.waterbrrDiffer : null)
  if (!api || api._hasUnfencedDifferV9) {
    return
  }
  api._hasUnfencedDifferV9 = true
  const FENCE = String.fromCharCode(96, 96, 96)

  for (const key of Object.keys(api)) {
    if (typeof api[key] !== 'function') {
      continue
    }
    const lower = key.toLowerCase()
    if (lower.includes('clear') || lower.includes('reset') || lower.includes('simhash')) {
      continue
    }
    const orig = api[key].bind(api)
    api[key] = function unfencedAwareDifferFn() {
      const args = Array.prototype.slice.call(arguments)
      const raw0 = args[0]
      let didAutoFence = false
if (typeof raw0 === 'string' && raw0.includes(FENCE)) {
        const fenceRe = new RegExp('^' + FENCE + '[a-zA-Z0-9_+-]*\\r?\\n([\\s\\S]*?)\\r?\\n' + FENCE + '$')
        const strippedFence = raw0.replace(fenceRe, (m, inner) => inner)
        if (strippedFence !== raw0) {
          args[0] = strippedFence
          didAutoFence = true
        }
      }
      const res = orig.apply(null, args)
      if (!didAutoFence) {
        return res
      }
      if (typeof res === 'string') {
        return res === args[0] ? raw0 : res
      }
      if (res && typeof res === 'object' && typeof res.text === 'string') {
        if (res.text === args[0] || res.savedTokens === 0) {
          const copy = Object.assign({}, res)
          copy.text = raw0
          copy.savedTokens = 0
          return copy
        }
      }
      return res
    }
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

void function attachMaxSurgicalDiffV13(root) {
  const wb = root && root.Waterbrr ? root.Waterbrr : null
  if (!wb || !wb.differ || wb.differ.wbMaxSurgicalDiffV13) return
  wb.differ.wbMaxSurgicalDiffV13 = true

  let baselineCounts = new Map()

  function indexBaseText(baseStr) {
    const counts = new Map()
    if (typeof baseStr !== 'string' || !baseStr) return counts
    for (const ln of baseStr.split('\n')) {
      const t = ln.trim()
      if (t) counts.set(t, (counts.get(t) || 0) + 1)
    }
    return counts
  }

  function compactUnifiedDiffForMax(diffText, countsMap) {
    if (typeof diffText !== 'string' || !diffText.startsWith('[SUPERSEDES #c')) return diffText
    const lines = diffText.split('\n')
    const out = []
    const hdr = lines.at(0) || ''
    const mHdr = hdr.match(/^\[SUPERSEDES #c\d+/)
    const compactHdr = mHdr ? (mHdr.at(0) + ']:') : hdr
    out.push(compactHdr)

    let i = 1
    while (i < lines.length) {
      const cur = lines.at(i)
      if (cur.startsWith('@@')) {
        const hunk = [cur]
        const minusTrimmed = []
        let j = i + 1
        while (j < lines.length && !lines.at(j).startsWith('@@')) {
          const hLn = lines.at(j)
          hunk.push(hLn)
          if (hLn.startsWith('-') && !hLn.startsWith('---')) {
            minusTrimmed.push(hLn.slice(1).trim())
          }
          j += 1
        }
        const hasUniqueAnchor = minusTrimmed.length > 0 && minusTrimmed.some((m) => m && (!countsMap.size || countsMap.get(m) === 1))
        for (const hLn of hunk) {
          if (hasUniqueAnchor && hLn.startsWith(' ')) continue
          out.push(hLn)
        }
        i = j
      } else {
        out.push(cur)
        i += 1
      }
    }
    return out.join('\n')
  }

  const tokEst = (s) => (wb.tokenizer && typeof wb.tokenizer.estimateTokens === 'function'
    ? wb.tokenizer.estimateTokens(s)
    : Math.max(1, Math.ceil(String(s || '').length / 4)))

  for (const key of Object.keys(wb.differ)) {
    if (typeof wb.differ[key] !== 'function') continue
    const orig = wb.differ[key].bind(wb.differ)
    if (/^record/i.test(key)) {
      wb.differ[key] = function wrappedRecordBase() {
        const first = Array.from(arguments).at(0)
        if (typeof first === 'string') baselineCounts = indexBaseText(first)
        return orig.apply(wb.differ, arguments)
      }
    } else if (!/^(?:reset|clear|is|has|get|set)/i.test(key)) {
      wb.differ[key] = function wrappedDiffMethod() {
        const args = Array.from(arguments)
        const optsArg = args.find((a) => a && typeof a === 'object')
        const res = orig.apply(wb.differ, arguments)
        if (!optsArg || String(optsArg.mode || '').toLowerCase() !== 'max' || !res) return res

        const strArgs = args.filter((a) => typeof a === 'string')
        const activeCounts = strArgs.length >= 2 ? indexBaseText(strArgs.at(0)) : baselineCounts
        const rawDiff = typeof res === 'string' ? res : (typeof res.text === 'string' ? res.text : '')
        if (!rawDiff || !rawDiff.startsWith('[SUPERSEDES #c')) return res

        const tighter = compactUnifiedDiffForMax(rawDiff, activeCounts)
        if (tighter === rawDiff) return res
        const extraSaved = Math.max(0, tokEst(rawDiff) - tokEst(tighter))
        if (typeof res === 'string') return tighter
        return Object.assign({}, res, {
          text: tighter,
          savedTokens: (typeof res.savedTokens === 'number' ? res.savedTokens : 0) + extraSaved
        })
      }
    }
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
}()
/* wb-iife-scope-guard-close */
