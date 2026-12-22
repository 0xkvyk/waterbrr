// Competitor ablation benchmark across prose, dense specs, logs, JSON arrays, secrets, and 1500-line code edits
import fs from 'node:fs'
import vm from 'node:vm'
import { performance } from 'node:perf_hooks'

globalThis.location = { hostname: 'chatgpt.com', pathname: '/c/bench-1' }
globalThis.Waterbrr = {}

const memoryMap = new Map()
const reverseMap = new Map()
const counters = {}

globalThis.Waterbrr.vault = {
  findExistingHandle(val) {
    return reverseMap.get(val) || null
  },
  nextIndex(prefix) {
    counters[prefix] = (counters[prefix] || 0) + 1
    return counters[prefix]
  },
  saveMapping(handle, original) {
    memoryMap.set(handle, original)
    reverseMap.set(original, handle)
  },
  lookupSync(handle) {
    return memoryMap.has(handle) ? memoryMap.get(handle) : null
  }
}

const benchFiles = [
  'src/core/tokenizer.js',
  'src/core/router.js',
  'src/engines/xylem.js',
  'src/engines/chromamorph.js',
  'src/engines/pruner.js',
  'src/core/submod-operon.js',
  'src/engines/splicer.js',
  'src/engines/differ.js',
  'src/engines/chrysalis.js'
]
for (const file of benchFiles) {
  vm.runInThisContext(fs.readFileSync(file, 'utf8'), { filename: file })
}

const { tokenizer, pruner, splicer, differ } = globalThis.Waterbrr

const codeLines = Array.from({ length: 1500 }, (_, i) => (i === 750 ? 'export function reconcileLedger(batch) {' : `  const item${i} = validateRow(batch, ${i})`))
const seedCode = codeLines.join('\n')
differ.recordSentPrompt(seedCode)

const logLines = Array.from({ length: 150 }, (_, i) =>
  i === 92
    ? '2026-12-19 09:01:32 ERROR [shard-4] status 503 upstream Raft lease expired'
    : `2026-12-19 09:00:${String(i % 60).padStart(2, '0')} INFO [gateway] healthcheck passed latency=3ms`
).concat(['2026-12-19 09:02:00 INFO [ops] Why did shard-4 return 503?'])

const jsonItems = JSON.stringify(
  Array.from({ length: 80 }, (_, i) =>
    i === 47
      ? { seq: i, status: 500, error: 'deadlock detected on tx_lock', retryable: false }
      : { seq: i, status: 200, region: 'ap-southeast-1', ok: true }
  ),
  null,
  2
)

const wikiDoc = [
  'From Wikipedia, the free encyclopedia',
  'The municipal archive building opened in 1984 near the riverfront park[2].',
  'Local volunteers planted twenty oak trees along the brick walkway in 1998[3].',
  'Seasonal photography exhibits were hosted in the east hallway every winter[4][5].',
  'Benches in the courtyard were repainted dark green during summer maintenance[6].',
  'Visitor brochures were translated into four languages at the welcome kiosk[7].',
  'Gift shop postcards featured watercolor paintings of historic bridges[8].',
  'Meanwhile, Raft consensus elects a single leader to replicate log entries across cluster followers[9].',
  'Split-brain partitions are prevented because a candidate must receive votes from a strict quorum majority[10].',
  'Followers never append uncommitted entries from a stale term number lower than their current term[11].',
  'How does Raft quorum voting prevent split-brain writes during network partitions?'
].join(' ')

const denseSpecDoc = [
  'Hi team, hope everyone had a relaxing weekend!',
  'Attendees received canvas tote bags during the 2021 summit, and hallway LED panels were replaced in March.',
  'Please note that the ap-southeast-1 settlement gateway, which was migrated by platform ops in March, must never exceed 25 requests per second unless holding a signed waiver.',
  'Furthermore, it is worth noting that the ap-southeast-1 settlement gateway strictly forbids payload compression whenever p99 round-trip latency exceeds 120ms.',
  'As mentioned earlier, the ap-southeast-1 settlement gateway cannot exceed 25 req/s without a waiver.',
  'Finally, in accordance with our security audit, the ap-southeast-1 settlement gateway requires mTLS v1.3 certificates on all webhook endpoints.',
  'In order to launch safely, under what exact conditions can a merchant exceed 25 requests per second?'
].join(' ')

const workloads = [
  {
    name: '1. Machine Bloat (Stack Trace + URL + API Secret)',
    input: 'Debug crash at C:\\Users\\svc\\AppData\\Local\\Programs\\Python\\Python312\\site-packages\\uvicorn\\protocols\\http\\h11_impl.py:408 calling https://api.prod.internal.example.org/v2/orgs/550e8400-e29b-41d4-a716-446655440000/webhooks with key sk-proj-9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c'
  },
  {
    name: '2. Wikipedia / RAG Prose + Question (SubMod-Inhibit)',
    input: wikiDoc
  },
  {
    name: '3. Dense Enterprise Spec + Rules (SubMod-Operon)',
    input: denseSpecDoc
  },
  {
    name: '4. 150-Line Production Server Log (Sensory Habituation)',
    input: logLines.join('\n')
  },
  {
    name: '5. 80-Item JSON Telemetry Array (ChromaMorph TOON)',
    input: jsonItems
  },
  {
    name: '6. 1,500-Line Edited Code Paste (SimHash DeltaSpike)',
    input: seedCode.replace('const item755 = validateRow(batch, 755)', 'const item755 = validateRow(batch, 99999)')
  }
]

function regexBaseline(str) {
  return str.replace(/\s{2,}/g, ' ').trim()
}

console.log('### waterbrr v0.8.0 (SubMod-Operon) Benchmark Results\n')
console.log('| Modality Workload | Raw (tok) | Whitespace Baseline | waterbrr (tok) | Input Saved (%) | Latency (ms) |')
console.log('|:---|---:|---:|---:|---:|---:|')

let sumPct = 0
let sumRaw = 0
let sumFinal = 0

for (const w of workloads) {
  const t0 = performance.now()
  const rawTok = tokenizer.estimateTokens(w.input)
  const baseTok = tokenizer.estimateTokens(regexBaseline(w.input))

  let working = pruner.pruneText(w.input).text
  const d = differ.previewDiff(working)
  if (d.savedTokens > 0) working = d.text
  const s = splicer.splicePrompt(working)
  if (s.savedTokens > 0) working = s.text

  const finalTok = tokenizer.estimateTokens(working)
  const dt = (performance.now() - t0).toFixed(2)
  const pct = ((rawTok - finalTok) / rawTok) * 100
  sumPct += pct
  sumRaw += rawTok
  sumFinal += finalTok

  console.log(`| ${w.name} | ${rawTok} | ${baseTok} | **${finalTok}** | **-${pct.toFixed(1)}%** | ${dt} ms |`)
}

const avgUnweighted = (sumPct / workloads.length).toFixed(1)
const avgWeighted = (((sumRaw - sumFinal) / sumRaw) * 100).toFixed(1)
console.log(`\n**Summary:** Unweighted Avg = **-${avgUnweighted}%** | Token-Weighted Avg = **-${avgWeighted}%** (${sumRaw} -> ${sumFinal} tok)`)
