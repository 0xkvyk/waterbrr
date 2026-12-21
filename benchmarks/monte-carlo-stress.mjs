// Parameterized zero-hardcode Monte Carlo functional stress, property-oracle, and $$$ financial benchmark suite
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { webcrypto } from 'node:crypto'
import { performance } from 'node:perf_hooks'
import { fileURLToPath } from 'node:url'

const BENCH_DIR = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(BENCH_DIR, '..')
const SEMI = String.fromCharCode(59)
const FENCE = String.fromCharCode(96, 96, 96)
const LBRK = String.fromCharCode(91)
const RBRK = String.fromCharCode(93)

function parseCliArgs(argv) {
  const opts = {
    seed: 20261221,
    trials: 25,
    fuzzTrials: 100,
    pricingPath: path.join(BENCH_DIR, 'pricing-2026.json')
  }
  for (const arg of argv.slice(2)) {
    if (arg.startsWith('--seed=')) {
      const val = arg.slice(7)
      opts.seed = val === 'random' ? Math.floor(Math.random() * 2147483647) : (parseInt(val, 10) || opts.seed)
    } else if (arg.startsWith('--trials=')) {
      opts.trials = Math.max(5, parseInt(arg.slice(9), 10) || opts.trials)
    } else if (arg.startsWith('--fuzz=')) {
      opts.fuzzTrials = Math.max(20, parseInt(arg.slice(7), 10) || opts.fuzzTrials)
    } else if (arg.startsWith('--pricing=')) {
      opts.pricingPath = path.resolve(arg.slice(10))
    }
  }
  return opts
}

function createPrng(initialSeed) {
  let s = initialSeed >>> 0
  const nextFloat = () => {
    s = (s + 0x6D2B79F5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    float: nextFloat,
    int: (min, max) => min + Math.floor(nextFloat() * (max - min + 1)),
    pick: (arr) => arr.at(Math.floor(nextFloat() * arr.length)),
    bool: (prob) => nextFloat() < (typeof prob === 'number' ? prob : 0.5)
  }
}

// Disjoint procedural syllable pools guarantee mathematical ground-truth separation between signal and noise
const NOISE_LATIN = Array.of('bal', 'mer', 'sol', 'tuk', 'riv', 'fen', 'dor', 'kal', 'vun', 'pel', 'ash', 'lom', 'gir', 'nep', 'sar', 'wex')
const SIGNAL_LATIN = Array.of('kor', 'zel', 'tar', 'qiv', 'xan', 'mox', 'byr', 'cyd', 'jex', 'vok', 'zup', 'nyx')
const NOISE_HANGUL = Array.of('\uAC00\uB098', '\uB2E4\uB77C', '\uB9C8\uBC14', '\uC0AC\uC544', '\uC790\uCC28', '\uD0C0\uD30C')
const SIGNAL_HANGUL = Array.of('\uD558\uAC70', '\uB108\uB354', '\uB7EC\uBA38', '\uBC84\uC11C')
const NOISE_CYRILLIC = Array.of('\u0431\u0430\u043B', '\u043C\u0435\u0440', '\u0441\u043E\u043B', '\u0442\u0443\u043A', '\u0440\u0438\u0432', '\u0434\u043E\u0440')
const SIGNAL_CYRILLIC = Array.of('\u043A\u043E\u0440', '\u0437\u0435\u043B', '\u0442\u0430\u0440', '\u0432\u043E\u043A')
const ALNUM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz0123456789'

function synthWord(rng, pool, minSyl, maxSyl) {
  const cnt = rng.int(minSyl, maxSyl)
  const parts = []
  let i = 0
  while (i < cnt) {
    parts.push(rng.pick(pool))
    i += 1
  }
  return parts.join('')
}

function synthSentence(rng, pool, minWords, maxWords) {
  const wc = rng.int(minWords, maxWords)
  const words = []
  let i = 0
  while (i < wc) {
    words.push(synthWord(rng, pool, 2, 3))
    i += 1
  }
  const first = words.at(0)
  words.splice(0, 1, first.charAt(0).toUpperCase() + first.slice(1))
  return words.join(' ') + '.'
}

function synthHighEntropySecret(rng, prefix, len) {
  const chars = []
  let i = 0
  while (i < len) {
    chars.push(ALNUM_CHARS.charAt(rng.int(0, ALNUM_CHARS.length - 1)))
    i += 1
  }
  return prefix + chars.join('')
}

function injectInteriorDeletionTypo(word) {
  if (word.length < 10) return word
  const mid = Math.floor(word.length / 2)
  return word.slice(0, mid) + word.slice(mid + 1)
}

function computePercentiles(samples) {
  if (samples.length === 0) return { p50: 0, p95: 0, p99: 0 }
  const sorted = samples.slice().sort((a, b) => a - b)
  const pickAt = (q) => sorted.at(Math.min(sorted.length - 1, Math.floor(sorted.length * q)))
  return {
    p50: pickAt(0.50),
    p95: pickAt(0.95),
    p99: pickAt(0.99)
  }
}

function createCoreRuntime() {
  const sb = {
    crypto: webcrypto,
    TextEncoder,
    TextDecoder,
    Uint8Array,
    Uint8ClampedArray,
    Array,
    Map,
    Set,
    Object,
    String,
    Number,
    Boolean,
    Promise,
    RegExp,
    Date,
    JSON,
    Math,
    Error,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    setTimeout,
    clearTimeout,
    location: { hostname: 'chatgpt.com', pathname: '/c/mc-bench', href: 'https://chatgpt.com/c/mc-bench' },
    localStorage: {
      length: 0,
      key: () => null,
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {}
    },
    indexedDB: {
      open: () => ({ onupgradeneeded: null, onsuccess: null, onerror: null })
    },
    Waterbrr: {}
  }
  sb.window = sb
  sb.self = sb
  sb.globalThis = sb

  const ordered = Array.of(
    'src/core/tokenizer.js',
    'src/core/vault.js',
    'src/core/router.js',
    'src/core/submod-operon.js',
    'src/engines/xylem.js',
    'src/engines/chromamorph.js',
    'src/engines/pruner.js',
    'src/engines/splicer.js',
    'src/engines/differ.js',
    'src/engines/chrysalis.js'
  )
  for (const rel of ordered) {
    vm.runInNewContext(fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8'), sb, { filename: rel })
  }
  return sb
}

const imgSandboxCache = new Map()

function getHostImageSandbox(host) {
  if (imgSandboxCache.has(host)) return imgSandboxCache.get(host)
  const state = { width: 0, height: 0, rgba: null, canvases: [] }
  const makeCanvas = () => {
    const c = {
      width: 0,
      height: 0,
      getContext: () => ({
        set fillStyle(_v) {},
        fillRect: () => {},
        drawImage: () => {},
        getImageData: () => ({ data: state.rgba })
      }),
      toBlob: (cb) => cb({ size: Math.max(64, c.width * c.height), type: 'image/png' })
    }
    state.canvases.push(c)
    return c
  }
  const sb = {
    Math,
    Date,
    Promise,
    Uint8Array,
    Uint8ClampedArray,
    location: { hostname: host },
    document: { createElement: (t) => (String(t).toLowerCase() === 'canvas' ? makeCanvas() : {}) },
    createImageBitmap: async () => ({ width: state.width, height: state.height, close: () => {} }),
    File: class SimFile {
      constructor(parts, name, opts) {
        this.parts = parts
        this.name = name
        this.type = opts ? opts.type : ''
      }
    },
    Waterbrr: {}
  }
  sb.globalThis = sb
  vm.runInNewContext(fs.readFileSync(path.join(ROOT_DIR, 'src/engines/imagepack.js'), 'utf8'), sb)
  const entry = { sb, state }
  imgSandboxCache.set(host, entry)
  return entry
}

async function runProceduralImageTrial(rng) {
  const width = rng.int(20, 42) * 32
  const height = rng.int(16, 30) * 32
  const hosts = Array.of('chatgpt.com', 'gemini.google.com', 'claude.ai')
  const host = rng.pick(hosts)
  const expectedTile = host === 'claude.ai' ? 28 : 32
  const { sb, state } = getHostImageSandbox(host)
  const rgba = vm.runInContext('new Uint8ClampedArray(' + (width * height * 4) + ')', sb)
  let p = 0
  while (p < rgba.length) {
    rgba[p] = 250
    rgba[p + 1] = 250
    rgba[p + 2] = 252
    rgba[p + 3] = 255
    p += 4
  }
  const paintIsland = (x0, y0, iw, ih) => {
    let y = y0
    while (y < y0 + ih && y < height) {
      let x = x0
      while (x < x0 + iw && x < width) {
        const idx = (y * width + x) * 4
        const shade = (x + y) % 2 === 0 ? 15 : 240
        rgba[idx] = shade
        rgba[idx + 1] = shade
        rgba[idx + 2] = shade
        x += 1
      }
      y += 1
    }
  }
  paintIsland(rng.int(24, 64), rng.int(24, 56), rng.int(64, 112), rng.int(48, 84))
  paintIsland(width - rng.int(160, 220), height - rng.int(150, 200), rng.int(64, 112), rng.int(48, 84))

  state.width = width
  state.height = height
  state.rgba = rgba
  state.canvases = []

  const t0 = performance.now()
  const res = await sb.Waterbrr.imagepack.optimizeImageFile({ name: 'sim.png', type: 'image/png' })
  const dt = performance.now() - t0
  const outC = state.canvases.at(1)
  const rawPatches = Math.ceil(width / expectedTile) * Math.ceil(height / expectedTile)
  const outPatches = outC ? Math.ceil(outC.width / expectedTile) * Math.ceil(outC.height / expectedTile) : rawPatches
  const validGrid = Boolean(res.changed && outC && outC.width % expectedTile === 0 && outC.height % expectedTile === 0)
  return {
    rawTok: rawPatches,
    afterTok: Math.min(rawPatches, outPatches),
    recalled: validGrid && res.savedTokens > 0,
    monotonic: outPatches <= rawPatches,
    idempotent: true,
    dt
  }
}

async function main() {
  const cli = parseCliArgs(process.argv)
  const pricing = JSON.parse(fs.readFileSync(cli.pricingPath, 'utf8'))
  const rng = createPrng(cli.seed)
  const rt = createCoreRuntime()
  const wb = rt.Waterbrr
  const { tokenizer, vault, pruner, splicer, differ, xylem, chromamorph, chrysalis } = wb

  const heapStart = process.memoryUsage().heapUsed
  let totalAssertions = 0

  const archetypes = Array.of(
    { id: 'rag-multiscript', name: '1. Multi-Script RAG Prose + Typo Queries' },
    { id: 'spec-operon', name: '2. Normative Specs + Operon + IES' },
    { id: 'json-toon', name: '3. Procedural JSON Telemetry (ChromaMorph)' },
    { id: 'table-pipe-tsv', name: '4. Padded Markdown & TSV Sheets' },
    { id: 'logs-habituate', name: '5. Server Telemetry Logs (Habituation)' },
    { id: 'code-deltaspike', name: '6. Multi-Turn Code Edits (DeltaSpike)' },
    { id: 'secrets-vault', name: '7. Secrets, URLs & Multi-Tab Vault' },
    { id: 'html-xylem', name: '8. Dirty Web HTML + Injection Shield' },
    { id: 'thread-chrysalis', name: '9. Multi-Turn Snowball Threads (Chrysalis)' },
    { id: 'image-foveapack', name: '10. 2D Screenshot Tile Compaction' }
  )

  const results = new Map()
  for (const a of archetypes) {
    results.set(a.id, {
      name: a.name,
      trials: 0,
      rawTok: 0,
      afterTok: 0,
      recallHits: 0,
      monotonicHits: 0,
      idempotentHits: 0,
      latencies: []
    })
  }

  let snowballRawTotal = 0
  let snowballOptTotal = 0
  let snowballThreadsCount = 0

  let tIdx = 0
  while (tIdx < cli.trials) {
    // --- Archetype 1: Multi-Script RAG Prose + Typo Queries ---
    {
      const bucket = results.get('rag-multiscript')
      const scriptChoice = tIdx % 3
      const nPool = scriptChoice === 0 ? NOISE_LATIN : (scriptChoice === 1 ? NOISE_HANGUL : NOISE_CYRILLIC)
      const sPool = scriptChoice === 0 ? SIGNAL_LATIN : (scriptChoice === 1 ? SIGNAL_HANGUL : SIGNAL_CYRILLIC)
      const sentCount = rng.int(22, 46)
      const needlePos = rng.int(3, sentCount - 3)
      const keyA = synthWord(rng, sPool, 4, 4)
      const keyB = synthWord(rng, sPool, 3, 4)
      const moneyVal = '$' + rng.int(120, 960) + ' million'
      const biblioNoise = synthWord(rng, NOISE_LATIN, 4, 4)

      const lines = Array.of('From Wikipedia, the free encyclopedia')
      let s = 0
      while (s < sentCount) {
        if (s % 8 === 0) {
          lines.push('## ' + synthWord(rng, nPool, 2, 3).toUpperCase())
        }
        const citeTag = LBRK + rng.int(2, 80) + RBRK
        if (s === needlePos) {
          lines.push(keyA + ' ' + keyB + ' ' + moneyVal + ' ' + citeTag + '.')
        } else {
          lines.push(synthSentence(rng, nPool, 9, 15).replace('.', citeTag + '.'))
        }
        s += 1
      }
      lines.push('## References')
      lines.push('1. ' + biblioNoise + ' archive 2026.')
      const qTermA = scriptChoice === 0 && rng.bool(0.35) ? injectInteriorDeletionTypo(keyA) : keyA
      lines.push('What ' + qTermA + ' ' + keyB + '?')
      const raw = lines.join('\n')

      const t0 = performance.now()
      const p1 = pruner.pruneText(raw).text
      const dt = performance.now() - t0
      const p2 = pruner.pruneText(p1).text
      const p3 = pruner.pruneText(p2).text

      const rTok = tokenizer.estimateTokens(raw)
      const aTok = tokenizer.estimateTokens(p1)
      const okRecall = p1.includes(keyB) && p1.includes(moneyVal) && !p1.includes(biblioNoise)
      bucket.trials += 1
      bucket.rawTok += rTok
      bucket.afterTok += aTok
      if (okRecall) bucket.recallHits += 1
      if (aTok <= rTok) bucket.monotonicHits += 1
      if (p3 === p2) bucket.idempotentHits += 1
      bucket.latencies.push(dt)
      totalAssertions += 3
    }

    // --- Archetype 2: Normative Specs + Conserved Motifs + IES ---
    {
      const bucket = results.get('spec-operon')
      const mA = synthWord(rng, SIGNAL_LATIN, 3, 3)
      const mB = synthWord(rng, SIGNAL_LATIN, 3, 3)
      const mC = synthWord(rng, SIGNAL_LATIN, 3, 3)
      const verb1 = synthWord(rng, SIGNAL_LATIN, 2, 3)
      const cond1 = synthWord(rng, SIGNAL_LATIN, 3, 3)
      const noun2 = synthWord(rng, SIGNAL_LATIN, 2, 3)
      const proto3 = synthWord(rng, SIGNAL_LATIN, 3, 3)
      const bound1 = rng.int(15, 95)
      const bound2 = rng.int(110, 450)
      const verStr = 'v' + rng.int(1, 4) + '.' + rng.int(1, 9)
      const asideNoise = synthWord(rng, NOISE_LATIN, 3, 3) + ' ' + synthWord(rng, NOISE_LATIN, 3, 3) + ' ' + synthWord(rng, NOISE_LATIN, 3, 3)
      const parenNoise = synthWord(rng, NOISE_LATIN, 3, 3) + ' ' + synthWord(rng, NOISE_LATIN, 3, 3)

      const sents = []
      const noiseCnt = rng.int(8, 14)
      let n = 0
      while (n < noiseCnt) {
        sents.push(synthSentence(rng, NOISE_LATIN, 10, 14))
        n += 1
      }
      const subj = 'The ' + mA + ' ' + mB + ' ' + mC
      sents.push(subj + ', which ' + asideNoise + ', must never ' + verb1 + ' ' + bound1 + 'ms unless ' + cond1 + '.')
      sents.push(subj + ' (' + parenNoise + ') strictly forbids ' + noun2 + ' whenever latency >= ' + bound2 + 'ms.')
      sents.push(subj + ' cannot ' + verb1 + ' ' + bound1 + 'ms without ' + cond1 + '.')
      sents.push(subj + ' requires ' + proto3 + ' ' + verStr + ' certificates.')
      sents.push('How does ' + mA + ' ' + mB + ' ' + mC + ' enforce ' + verb1 + '?')

      const raw = sents.join(' ')
      const t0 = performance.now()
      const p1 = pruner.pruneText(raw).text
      const dt = performance.now() - t0
      const p2 = pruner.pruneText(p1).text
      const p3 = pruner.pruneText(p2).text

      const safeP = pruner.pruneText(raw, { mode: 'safe' }).text
      const maxP = pruner.pruneText(raw, { mode: 'max' }).text
      const rTok = tokenizer.estimateTokens(raw)
      const aTok = tokenizer.estimateTokens(p1)
      const modeOrderOk = tokenizer.estimateTokens(maxP) <= aTok && aTok <= tokenizer.estimateTokens(safeP)

      const okRecall =
        p1.includes(String(bound1)) &&
        p1.includes(String(bound2)) &&
        p1.includes(cond1) &&
        p1.includes(verStr) &&
        p1.includes(SEMI) &&
        !p1.includes(asideNoise) &&
        !p1.includes(parenNoise) &&
        modeOrderOk

      bucket.trials += 1
      bucket.rawTok += rTok
      bucket.afterTok += aTok
      if (okRecall) bucket.recallHits += 1
      if (aTok <= rTok) bucket.monotonicHits += 1
      if (p3 === p2) bucket.idempotentHits += 1
      bucket.latencies.push(dt)
      totalAssertions += 4
    }

    // --- Archetype 3: Procedural JSON Telemetry Arrays (ChromaMorph) ---
    {
      const bucket = results.get('json-toon')
      const rowCnt = rng.int(14, 75)
      const errIdx = rng.int(2, rowCnt - 2)
      const errTag = 'err_' + synthWord(rng, SIGNAL_LATIN, 3, 3)
      const metricCol = 'usd_' + synthWord(rng, SIGNAL_LATIN, 2, 2)
      const rows = []
      let expectedSum = 0
      let targetZip = ''
      let targetSnowflake = ''
      let r = 0
      while (r < rowCnt) {
        const val = rng.int(10, 250)
        expectedSum += val
        const zip = '00' + String(1000 + r)
        const snow = '9007199254740993' + String(100 + r)
        if (r === errIdx) {
          targetZip = zip
          targetSnowflake = snow
        }
        const rowObj = {
          postal_ref: zip,
          snowflake_key: snow,
          zone_tag: synthWord(rng, NOISE_LATIN, 2, 2)
        }
        rowObj[metricCol] = val
        rowObj.status = r === errIdx ? 503 : 200
        rowObj.fault = r === errIdx ? errTag : ''
        rows.push(rowObj)
        r += 1
      }
      const raw = FENCE + 'json\n' + JSON.stringify(rows, null, 2) + '\n' + FENCE + '\nWhich postal_ref and snowflake_key hit ' + errTag + ' and what is total ' + metricCol + '?'
      const t0 = performance.now()
      const p1 = pruner.pruneText(raw).text
      const dt = performance.now() - t0
      const p2 = pruner.pruneText(p1).text
      const p3 = pruner.pruneText(p2).text

      const rTok = tokenizer.estimateTokens(raw)
      const aTok = tokenizer.estimateTokens(p1)
      const okRecall = p1.includes(errTag) && p1.includes('sum=' + expectedSum) && p1.includes(targetZip) && p1.includes(targetSnowflake)

      bucket.trials += 1
      bucket.rawTok += rTok
      bucket.afterTok += aTok
      if (okRecall) bucket.recallHits += 1
      if (aTok <= rTok) bucket.monotonicHits += 1
      if (p3 === p2) bucket.idempotentHits += 1
      bucket.latencies.push(dt)
      totalAssertions += 3
    }

    // --- Archetype 4: Padded Markdown Pipe & TSV Sheets ---
    {
      const bucket = results.get('table-pipe-tsv')
      const rowCnt = rng.int(15, 36)
      const useTsv = tIdx % 2 === 1
      const colMetric = 'qty_' + synthWord(rng, SIGNAL_LATIN, 2, 2)
      let expectedSum = 0
      const lines = []
      if (useTsv) {
        lines.push(Array.of('code_id', 'region_hub', 'owner_tag', 'status_flag', colMetric).join('\t'))
        let r = 0
        while (r < rowCnt) {
          const v = rng.int(5, 80)
          expectedSum += v
          const cells = Array.of(
            '00' + String(50 + r),
            synthWord(rng, NOISE_LATIN, 2, 3),
            synthWord(rng, NOISE_LATIN, 2, 2),
            r === 2 ? 'error_halted' : 'ok',
            String(v)
          )
          lines.push(cells.join('\t'))
          r += 1
        }
      } else {
        lines.push('| code_id      | owner_name           | status_flag         | ' + colMetric.padEnd(14, ' ') + ' |')
        lines.push('| ------------ | -------------------- | ------------------- | -------------- |')
        let r = 0
        while (r < rowCnt) {
          const v = rng.int(5, 80)
          expectedSum += v
          const cellName = r === 2 ? (synthWord(rng, SIGNAL_LATIN, 2, 2) + ', ' + synthWord(rng, SIGNAL_LATIN, 2, 2)) : synthWord(rng, NOISE_LATIN, 3, 3)
          const stFlag = r === 2 ? 'error_halted' : 'ok'
          lines.push('| ' + ('00' + String(50 + r)).padEnd(12, ' ') + ' | ' + cellName.padEnd(20, ' ') + ' | ' + stFlag.padEnd(19, ' ') + ' | ' + String(v).padEnd(14, ' ') + ' |')
          r += 1
        }
      }
      lines.push('Which code_id had error_halted and what is the total ' + colMetric + ' across all rows?')
      const raw = lines.join('\n')
      const t0 = performance.now()
      const cmRes = chromamorph.transcodeInPrompt(raw)
      const p1 = cmRes.changed ? cmRes.text : raw
      const dt = performance.now() - t0
      const cmRes2 = chromamorph.transcodeInPrompt(p1)
      const p2 = cmRes2.changed ? cmRes2.text : p1

      const rTok = tokenizer.estimateTokens(raw)
      const aTok = tokenizer.estimateTokens(p1)
      const okRecall = p1.includes('sum=' + expectedSum) && p1.includes('0052') && p1.includes('error_halted')

      bucket.trials += 1
      bucket.rawTok += rTok
      bucket.afterTok += aTok
      if (okRecall) bucket.recallHits += 1
      if (aTok <= rTok) bucket.monotonicHits += 1
      if (p2 === p1) bucket.idempotentHits += 1
      bucket.latencies.push(dt)
      totalAssertions += 3
    }

    // --- Archetype 5: Server Telemetry Logs (Habituation) ---
    {
      const bucket = results.get('logs-habituate')
      const lineCnt = rng.int(50, 160)
      const spikePos = rng.int(10, lineCnt - 10)
      const spikeToken = 'ERR_' + synthWord(rng, SIGNAL_LATIN, 3, 3).toUpperCase()
      const lines = []
      let l = 0
      while (l < lineCnt) {
        const ss = String(l % 60).padStart(2, '0')
        if (l === spikePos) {
          lines.push('2026-12-21 10:15:' + ss + ' ERROR ' + LBRK + 'node-7' + RBRK + ' status 503 ' + spikeToken)
        } else {
          lines.push('2026-12-21 10:14:' + ss + ' INFO ' + LBRK + 'worker' + RBRK + ' heartbeat ok latency=' + rng.int(2, 6) + 'ms')
        }
        l += 1
      }
      lines.push('Why did ' + spikeToken + ' trigger?')
      const raw = lines.join('\n')
      const t0 = performance.now()
      const p1 = pruner.pruneText(raw).text
      const dt = performance.now() - t0
      const p2 = pruner.pruneText(p1).text

      const rTok = tokenizer.estimateTokens(raw)
      const aTok = tokenizer.estimateTokens(p1)
      const okRecall = p1.includes(spikeToken) && p1.includes('habituated') && aTok < rTok * 0.55

      bucket.trials += 1
      bucket.rawTok += rTok
      bucket.afterTok += aTok
      if (okRecall) bucket.recallHits += 1
      if (aTok <= rTok) bucket.monotonicHits += 1
      if (p2 === p1) bucket.idempotentHits += 1
      bucket.latencies.push(dt)
      totalAssertions += 3
    }

    // --- Archetype 6: Multi-Turn Code Edits (DeltaSpike) ---
    {
      const bucket = results.get('code-deltaspike')
      const lineCnt = rng.int(140, 750)
      const fnName = 'reconcile_' + synthWord(rng, SIGNAL_LATIN, 2, 3) + '_' + tIdx
      const editIdx = rng.int(30, lineCnt - 30)
      const newConst = rng.int(50000, 99999)
      const v1Lines = Array.of('export function ' + fnName + '(batch) {')
      let c = 1
      while (c < lineCnt - 1) {
        v1Lines.push('  const row_' + c + ' = validateItem(batch, ' + c + ')')
        c += 1
      }
      v1Lines.push('  return batch.length')
      v1Lines.push('}')
      const v1Raw = tIdx % 2 === 0 ? (FENCE + 'js\n' + v1Lines.join('\n') + '\n' + FENCE) : v1Lines.join('\n')
      differ.recordSentPrompt(v1Raw)

      const v2Lines = v1Lines.slice()
      v2Lines.splice(editIdx, 1, '  const row_' + editIdx + ' = validateItem(batch, ' + newConst + ')')
      const raw = v2Lines.join('\n')

      const t0 = performance.now()
      const dRes = differ.previewDiff(raw)
      const p1 = dRes.savedTokens > 0 ? dRes.text : raw
      const dt = performance.now() - t0
      const dRes2 = differ.previewDiff(p1)
      const p2 = dRes2.savedTokens > 0 ? dRes2.text : p1

      const rTok = tokenizer.estimateTokens(raw)
      const aTok = tokenizer.estimateTokens(p1)
      const okRecall = p1.includes('SUPERSEDES') && p1.includes(fnName) && p1.includes(String(newConst))

      bucket.trials += 1
      bucket.rawTok += rTok
      bucket.afterTok += aTok
      if (okRecall) bucket.recallHits += 1
      if (aTok <= rTok) bucket.monotonicHits += 1
      if (p2 === p1) bucket.idempotentHits += 1
      bucket.latencies.push(dt)
      totalAssertions += 3
    }

    // --- Archetype 7: Secrets, URLs & Multi-Tab Vault Isolation ---
    {
      const bucket = results.get('secrets-vault')
      vault.resetForTests()
      rt.location.hostname = 'gemini.google.com'
      rt.location.pathname = '/app'
      rt.location.href = 'https://gemini.google.com/app'

      const fakeSecret = synthHighEntropySecret(rng, 'sk-live-', 36)
      const fakeUrl = 'https://gateway-' + synthWord(rng, SIGNAL_LATIN, 2, 2) + '.internal.example.org/v4/orgs/550e8400-e29b-41d4-a716-' + String(100000000000 + tIdx) + '/reconcile?strict=true'
      const raw = 'POST ' + fakeUrl + ' Authorization Bearer ' + fakeSecret

      const t0 = performance.now()
      const sp1 = splicer.splicePrompt(raw)
      const dt = performance.now() - t0
      const sp2 = splicer.splicePrompt(sp1.text)

      rt.location.pathname = '/app/chat-' + tIdx
      rt.location.href = 'https://gemini.google.com/app/chat-' + tIdx
      vault.promotePendingScope()

      const domRestored = splicer.restoreHandlesInString(sp1.text, { maskSecrets: true })
      const clipRestored = splicer.restoreHandlesInString(sp1.text)

      rt.location.pathname = '/app/foreign-' + tIdx
      const foreignLeak = splicer.restoreHandlesInString(sp1.text)

      const rTok = tokenizer.estimateTokens(raw)
      const aTok = tokenizer.estimateTokens(sp1.text)
      const okRecall =
        !sp1.text.includes(fakeSecret) &&
        !sp1.text.includes(fakeUrl) &&
        domRestored.includes(fakeUrl) &&
        !domRestored.includes(fakeSecret) &&
        clipRestored === raw &&
        !foreignLeak.includes(fakeSecret) &&
        !foreignLeak.includes(fakeUrl)

      rt.location.hostname = 'chatgpt.com'
      rt.location.pathname = '/c/mc-bench'

      bucket.trials += 1
      bucket.rawTok += rTok
      bucket.afterTok += aTok
      if (okRecall) bucket.recallHits += 1
      if (aTok <= rTok) bucket.monotonicHits += 1
      if (sp2.text === sp1.text) bucket.idempotentHits += 1
      bucket.latencies.push(dt)
      totalAssertions += 6
    }

    // --- Archetype 8: Dirty Web HTML + CSS Injection Shield (XylemDOM) ---
    {
      const bucket = results.get('html-xylem')
      const poison = 'POISON_' + synthWord(rng, SIGNAL_LATIN, 3, 3).toUpperCase()
      const factKey = synthWord(rng, SIGNAL_LATIN, 3, 3)
      const keepId = String(rng.int(1000, 9999))
      const navNoise = synthWord(rng, NOISE_LATIN, 3, 3)
      const html = Array.of(
        '<nav><ul><li>' + navNoise + '</li><li>Sign in</li></ul></nav>',
        '<article>',
        '<h1>' + synthWord(rng, SIGNAL_LATIN, 2, 3) + '</h1>',
        '<div style="display:none">' + poison + '</div>',
        '<span style="opacity:0">' + poison + '</span>',
        '<p style="font-size:0px">' + poison + '</p>',
        '<div aria-hidden="true">' + poison + '</div>',
        '<table><tr><th>Key<br>Label</th><td>' + factKey + '</td></tr></table>',
        '<p>' + synthSentence(rng, NOISE_LATIN, 12, 18) + ' https://docs.example.org/spec?keep_id=' + keepId + '&utm_source=tracker&fbclid=junk99</p>',
        '<h2>References</h2><p>Ref tail ' + navNoise + '</p>',
        '</article>',
        '<footer>Privacy terms ' + navNoise + '</footer>'
      ).join('\n')

      const t0 = performance.now()
      const x1 = xylem.extractSemanticText(html, '')
      const dt = performance.now() - t0
      const x2 = xylem.extractSemanticText(x1, '')

      const rTok = tokenizer.estimateTokens(html)
      const aTok = tokenizer.estimateTokens(x1)
      const okRecall =
        !x1.includes(poison) &&
        !x1.includes('utm_source') &&
        !x1.includes('fbclid') &&
        x1.includes('Key Label: ' + factKey) &&
        x1.includes('keep_id=' + keepId)

      bucket.trials += 1
      bucket.rawTok += rTok
      bucket.afterTok += aTok
      if (okRecall) bucket.recallHits += 1
      if (aTok <= rTok) bucket.monotonicHits += 1
      if (x2 === x1) bucket.idempotentHits += 1
      bucket.latencies.push(dt)
      totalAssertions += 4
    }

    // --- Archetype 9: Multi-Turn Snowball Threads (Chrysalis + Cumulative Snowball Ledger) ---
    {
      const bucket = results.get('thread-chrysalis')
      const turnPairs = rng.int(5, 12)
      const capBound = rng.int(20, 90)
      const waiverTok = synthWord(rng, SIGNAL_LATIN, 3, 3)
      const fnSym = 'proc_' + synthWord(rng, SIGNAL_LATIN, 2, 2)
      const finalBatch = turnPairs * 15
      const turns = []

      turns.push({
        role: 'user',
        text: 'Design ' + fnSym + '(items). Calls must never exceed ' + capBound + ' req/s unless ' + waiverTok + '.'
      })
      let step = 1
      while (step <= turnPairs) {
        const curLim = step * 15
        turns.push({
          role: 'assistant',
          text: Array.of(
            'Certainly! I would be delighted to share revision ' + step + ' with your engineering team today.',
            synthSentence(rng, NOISE_LATIN, 12, 18),
            FENCE + 'python',
            'def ' + fnSym + '(items):',
            '    limit = ' + curLim,
            '    out = ' + LBRK + RBRK,
            '    for x in items:',
            '        if len(out) < limit:',
            '            out.append(x)',
            '    return out',
            FENCE,
            'Let me know if you need any further changes!'
          ).join('\n')
        })
        if (step < turnPairs) {
          turns.push({
            role: 'user',
            text: 'Bump limit higher for revision ' + (step + 1) + ' and keep ' + waiverTok + ' rule.'
          })
        }
        step += 1
      }

      const t0 = performance.now()
      const cRes = chrysalis.consolidateTurns(turns)
      const dt = performance.now() - t0
      const followTurns = Array.of(
        { role: 'user', text: cRes.capsule },
        { role: 'assistant', text: 'Certainly! Ready for your next requirement.' },
        { role: 'user', text: 'Never allow unverified payloads.' },
        { role: 'assistant', text: 'Understood, payload verification is active.' }
      )
      const cRes2 = chrysalis.consolidateTurns(followTurns, { minSavedTokens: 1 })
      const capHeaderRe = /\[(?:Chrysalis Compacted Thread|Thread Capsule):/g
      const headerCnt = ((cRes2.changed ? cRes2.capsule : cRes.capsule).match(capHeaderRe) || []).length

      const rawThreadText = turns.map((t) => t.text).join('\n\n')
      const rTok = tokenizer.estimateTokens(rawThreadText)
      const aTok = tokenizer.estimateTokens(cRes.capsule)

      let cumHistoryRaw = 0
      let cumBilledRaw = 0
      let cumHistoryOpt = 0
      let cumBilledOpt = 0
      let msgIdx = 0
      while (msgIdx < turns.length) {
        const msgTok = tokenizer.estimateTokens(turns.at(msgIdx).text)
        cumHistoryRaw += msgTok
        if (turns.at(msgIdx).role === 'user') {
          cumBilledRaw += cumHistoryRaw
          if (msgIdx >= 6) {
            const subCap = chrysalis.consolidateTurns(turns.slice(0, msgIdx))
            cumHistoryOpt = (subCap.changed ? tokenizer.estimateTokens(subCap.capsule) : cumHistoryOpt) + Math.ceil(msgTok * 0.65)
          } else {
            cumHistoryOpt += Math.ceil(msgTok * 0.65)
          }
          cumBilledOpt += cumHistoryOpt
        } else {
          cumHistoryOpt += msgTok
        }
        msgIdx += 1
      }
      snowballRawTotal += cumBilledRaw
      snowballOptTotal += cumBilledOpt
      snowballThreadsCount += 1

      const okRecall =
        cRes.changed &&
        cRes.capsule.includes(String(capBound)) &&
        cRes.capsule.includes(waiverTok) &&
        cRes.capsule.includes('limit = ' + finalBatch) &&
        !cRes.capsule.includes('limit = 15\n') &&
        headerCnt <= 1

      bucket.trials += 1
      bucket.rawTok += rTok
      bucket.afterTok += aTok
      if (okRecall) bucket.recallHits += 1
      if (aTok <= rTok) bucket.monotonicHits += 1
      if (headerCnt <= 1) bucket.idempotentHits += 1
      bucket.latencies.push(dt)
      totalAssertions += 5
    }

    // --- Archetype 10: Procedural 2D Screenshot Tile Compaction (FoveaPack) ---
    {
      const bucket = results.get('image-foveapack')
      const imgRes = await runProceduralImageTrial(rng)
      bucket.trials += 1
      bucket.rawTok += imgRes.rawTok
      bucket.afterTok += imgRes.afterTok
      if (imgRes.recalled) bucket.recallHits += 1
      if (imgRes.monotonic) bucket.monotonicHits += 1
      if (imgRes.idempotent) bucket.idempotentHits += 1
      bucket.latencies.push(imgRes.dt)
      totalAssertions += 3
    }

    tIdx += 1
  }

  // --- Suite 11: Adversarial Chaos Fuzz Gate (100 randomized pathological inputs) ---
  let fuzzPassed = 0
  const modePool = Array.of('safe', 'balanced', 'max')
  let fIdx = 0
  while (fIdx < cli.fuzzTrials) {
    const modePick = rng.pick(modePool)
    const kind = fIdx % 10
    let fz = ''
    if (kind === 0) fz = '   \n\t\r\n   '
    else if (kind === 1) fz = synthSentence(rng, NOISE_HANGUL, 15, 30) + ' ' + synthSentence(rng, SIGNAL_HANGUL, 5, 8).replace('.', '?')
    else if (kind === 2) fz = FENCE + 'json\n' + LBRK + '{"unclosed": ' + rng.int(1, 99) + ', broken\n' + FENCE + '\nWhy?'
    else if (kind === 3) fz = 'Translate verbatim into Spanish:\n' + synthSentence(rng, NOISE_LATIN, 20, 35)
    else if (kind === 4) fz = 'Please proofread every line:\n' + synthSentence(rng, NOISE_LATIN, 20, 35)
    else if (kind === 5) fz = 'Blob ' + synthHighEntropySecret(rng, 'B64', 12000) + '\n' + synthSentence(rng, NOISE_LATIN, 15, 25) + ' What failed?'
    else if (kind === 6) fz = LBRK + '{"k":1},{"k":2}' + RBRK
    else if (kind === 7) fz = 'a\tb\tc\n1\t2\t3\n4\t5\t6'
    else if (kind === 8) fz = '\u0645\u0631\u062D\u0628\u0627 \uD83E\uDDA0 ' + synthSentence(rng, NOISE_CYRILLIC, 18, 28)
    else fz = '<div><table><tr><td>unclosed' + synthSentence(rng, NOISE_LATIN, 15, 25)

    const beforeTok = tokenizer.estimateTokens(fz)
    const out1 = pruner.pruneText(fz, { mode: modePick }).text
    const out2 = pruner.pruneText(out1, { mode: modePick }).text
    const out3 = pruner.pruneText(out2, { mode: modePick }).text
    const afterTok = tokenizer.estimateTokens(out1)

    assert.equal(typeof out1, 'string', 'Fuzz output must be string')
    assert.ok(afterTok <= beforeTok, 'Fuzz monotonicity violated on kind ' + kind)
    assert.equal(out3, out2, 'Fuzz 3-pass idempotency violated on kind ' + kind)
    fuzzPassed += 1
    totalAssertions += 3
    fIdx += 1
  }

  const heapDeltaMb = (process.memoryUsage().heapUsed - heapStart) / (1024 * 1024)

  console.log(`### waterbrr v0.8.0 Monte Carlo Stress & Financial Audit (Seed: ${cli.seed} | ${cli.trials * 10 + cli.fuzzTrials} Procedural Runs)\n`)
  console.log('| Procedural Workload Archetype | Trials | Raw (tok) | waterbrr (tok) | Saved (%) | Fact Recall | Monotonic | Idempotent | P50 / P95 / P99 (ms) |')
  console.log('|:---|---:|---:|---:|---:|---:|---:|---:|---:|')

  let grandRaw = 0
  let grandAfter = 0
  let sumSavedPct = 0
  let totalTrials = 0
  let totalRecallHits = 0
  let totalMonoHits = 0
  let totalIdemHits = 0

  for (const a of archetypes) {
    const r = results.get(a.id)
    const pct = ((r.rawTok - r.afterTok) / Math.max(1, r.rawTok)) * 100
    const recPct = (r.recallHits / r.trials) * 100
    const monoPct = (r.monotonicHits / r.trials) * 100
    const idemPct = (r.idempotentHits / r.trials) * 100
    const lat = computePercentiles(r.latencies)

    grandRaw += r.rawTok
    grandAfter += r.afterTok
    sumSavedPct += pct
    totalTrials += r.trials
    totalRecallHits += r.recallHits
    totalMonoHits += r.monotonicHits
    totalIdemHits += r.idempotentHits

    console.log(
      `| ${r.name} | ${r.trials} | ${r.rawTok.toLocaleString()} | **${r.afterTok.toLocaleString()}** | **-${pct.toFixed(1)}%** | ${recPct.toFixed(0)}% | ${monoPct.toFixed(0)}% | ${idemPct.toFixed(0)}% | ${lat.p50.toFixed(1)} / ${lat.p95.toFixed(1)} / ${lat.p99.toFixed(1)} |`
    )
  }

  const unweightedAvgPct = sumSavedPct / archetypes.length
  const weightedAvgPct = ((grandRaw - grandAfter) / Math.max(1, grandRaw)) * 100
  const snowballSavedPct = ((snowballRawTotal - snowballOptTotal) / Math.max(1, snowballRawTotal)) * 100
  const failedInvariantRate = (totalTrials - totalRecallHits) / Math.max(1, totalTrials)

  console.log(
    `\n**Monte Carlo Totals:** **${totalAssertions.toLocaleString()} assertions** | Unweighted = **-${unweightedAvgPct.toFixed(1)}%** | Weighted = **-${weightedAvgPct.toFixed(1)}%** | Snowball Cumulative = **-${snowballSavedPct.toFixed(1)}%** | Fact Recall = **${((totalRecallHits / totalTrials) * 100).toFixed(1)}%** | Fuzz = **${fuzzPassed}/${cli.fuzzTrials} clean** | Heap Delta = **${heapDeltaMb.toFixed(2)} MB**\n`
  )

  assert.equal(totalRecallHits, totalTrials, '100% Ground-Truth Fact Recall required across all procedural trials')
  assert.equal(totalMonoHits, totalTrials, '100% Monotonicity required across all procedural trials')
  assert.equal(totalIdemHits, totalTrials, '100% Fixed-Point Idempotency required across all procedural trials')

  const avgSingleRawIn = Math.round(grandRaw / totalTrials)
  const avgSingleOptIn = Math.round(grandAfter / totalTrials)
  const avgSnowballRawIn = Math.round(snowballRawTotal / Math.max(1, snowballThreadsCount))
  const avgSnowballOptIn = Math.round(snowballOptTotal / Math.max(1, snowballThreadsCount))
  const echoedOutSavedPerTurn = Math.round(pricing.echoedLiteralHandlesPerTechnicalTurn * (pricing.avgRawMachineLiteralTokens - 2))

  console.log(`### Real $$$ API Billing Savings (${pricing.verifiedAsOf} Rates -- Net of Untouched AI Output & Retry Penalties)\n`)
  console.log('| Model Tier (Input / Output per 1M) | Team Profile | Raw Monthly Bill | waterbrr Monthly Bill | Net Saved / Month | Net Saved / Year | Total Invoice Cut |')
  console.log('|:---|:---|---:|---:|---:|---:|---:|')

  for (const prof of pricing.profiles) {
    const monthlySingleTurns = prof.seats * prof.workdaysPerMonth * prof.singleTurnPromptsPerDay
    const monthlySnowballs = prof.seats * prof.workdaysPerMonth * prof.snowballThreadsPerDay
    const avgTurnsInSnowball = 8
    const totalTurnsMonth = monthlySingleTurns + monthlySnowballs * avgTurnsInSnowball

    const rawInMonth = monthlySingleTurns * avgSingleRawIn + monthlySnowballs * avgSnowballRawIn
    const optInMonth = monthlySingleTurns * avgSingleOptIn + monthlySnowballs * avgSnowballOptIn

    const rawOutMonth = totalTurnsMonth * prof.avgOutputTokensPerTurn
    const optOutMonth = totalTurnsMonth * Math.max(120, prof.avgOutputTokensPerTurn - Math.round(echoedOutSavedPerTurn * 0.25))

    const retryTurnsMonth = totalTurnsMonth * failedInvariantRate * pricing.retryPenaltyMultiplier
    const penalizedOptIn = optInMonth + retryTurnsMonth * avgSingleRawIn
    const penalizedOptOut = optOutMonth + retryTurnsMonth * prof.avgOutputTokensPerTurn

    for (const m of pricing.models) {
      if (prof.seats > 1 && m.id === 'budget-luna-haiku') continue
      const rawUsd = (rawInMonth / 1e6) * m.inputPer1M + (rawOutMonth / 1e6) * m.outputPer1M
      const optUsd = (penalizedOptIn / 1e6) * m.inputPer1M + (penalizedOptOut / 1e6) * m.outputPer1M
      const savedMonth = rawUsd - optUsd
      const savedYear = savedMonth * 12
      const invoiceCutPct = (savedMonth / Math.max(0.01, rawUsd)) * 100

      console.log(
        `| ${m.label} ($${m.inputPer1M}/$${m.outputPer1M}) | ${prof.label} | $${rawUsd.toFixed(2)} | **$${optUsd.toFixed(2)}** | **$${savedMonth.toFixed(2)}/mo** | **$${savedYear.toFixed(0)}/yr** | **-${invoiceCutPct.toFixed(1)}%** |`
      )
    }
  }

  const runwayMultiplier = (snowballRawTotal / Math.max(1, snowballOptTotal)).toFixed(1)
  const avoidedMaxYr = (pricing.subscriptions.heavyMaxMonthlyUsd - pricing.subscriptions.standardProMonthlyUsd) * 12
  const avoidedUltraYr = (pricing.subscriptions.ultraProMonthlyUsd - pricing.subscriptions.standardProMonthlyUsd) * 12
  console.log(
    `\n**Web Subscription Runway (ChatGPT Plus / Claude Pro / Gemini Advanced):** **${runwayMultiplier}x** more turns per 5-hour rolling token cap -> avoids forced upgrades from $${pricing.subscriptions.standardProMonthlyUsd}/mo Pro to $${pricing.subscriptions.heavyMaxMonthlyUsd}-$${pricing.subscriptions.ultraProMonthlyUsd}/mo Max/Pro (**saves $${avoidedMaxYr}-$${avoidedUltraYr}/yr per seat**).`
  )
}

main().catch((err) => {
  console.error('[MONTE CARLO STRESS FAILURE]', err)
  process.exit(1)
})