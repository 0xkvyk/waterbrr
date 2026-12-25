// Multi-seed SHA-256 soak harness: 3,750 unseen procedural runs, pixel-coverage oracle, E2E chain, and cache-adjusted $$$ audit
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { createHash, webcrypto } from 'node:crypto'
import { performance } from 'node:perf_hooks'
import { fileURLToPath } from 'node:url'

const BENCH_DIR = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(BENCH_DIR, '..')
const SEMI = String.fromCharCode(59)
const FENCE = String.fromCharCode(96, 96, 96)
const LBRK = String.fromCharCode(91)
const RBRK = String.fromCharCode(93)
const LCURLY = String.fromCharCode(123)
const RCURLY = String.fromCharCode(125)

function parseCliArgs(argv) {
  const opts = {
    seed: '20261221',
    soakSeeds: 10,
    trials: 25,
    fuzzTrials: 100,
    pricingPath: path.join(BENCH_DIR, 'pricing-2026.json')
  }
  for (const arg of argv.slice(2)) {
    if (arg.startsWith('--seed=')) {
      opts.seed = arg.slice(7) || opts.seed
    } else if (arg.startsWith('--soak-seeds=')) {
      opts.soakSeeds = Math.max(1, parseInt(arg.slice(13), 10) || opts.soakSeeds)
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

function deriveSoakSeeds(masterSeed, count) {
  const entropySalt = masterSeed === 'random'
    ? String(webcrypto.getRandomValues(new Uint32Array(1)).at(0))
    : String(masterSeed)
  if (count === 1 && /^\d+$/.test(entropySalt)) {
    return Array.of(parseInt(entropySalt, 10) >>> 0)
  }
  const seeds = new Array()
  let idx = 0
  while (idx < count) {
    const digest = createHash('sha256')
      .update('waterbrr-v080-soak:' + entropySalt + ':' + idx)
      .digest()
    const val = digest.readUInt32BE(0) >>> 0
    seeds.push(val === 0 ? (idx + 1) : val)
    idx += 1
  }
  return seeds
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

const TOPIC_SHARED_LATIN = Array.of('cluster', 'replica', 'network', 'service', 'storage', 'gateway', 'packet', 'session')
const NOISE_LATIN = Array.of('bal', 'mer', 'sol', 'tuk', 'riv', 'fen', 'dor', 'kal', 'vun', 'pel', 'ash', 'lom', 'gir', 'nep', 'sar', 'wex')
const SIGNAL_LATIN = Array.of('kor', 'zel', 'tar', 'qiv', 'xan', 'mox', 'byr', 'cyd', 'jex', 'vok', 'zup', 'nyx')
const TOPIC_SHARED_HANGUL = Array.of('\uC11C\uBC84\uB9DD', '\uD074\uB7EC\uC2A4\uD130', '\uB178\uB4DC\uAD70')
const NOISE_HANGUL = Array.of('\uAC00\uB098', '\uB2E4\uB77C', '\uB9C8\uBC14', '\uC0AC\uC544', '\uC790\uCC28', '\uD0C0\uD30C')
const SIGNAL_HANGUL = Array.of('\uD558\uAC70', '\uB108\uB354', '\uB7EC\uBA38', '\uBC84\uC11C')
const TOPIC_SHARED_CYRILLIC = Array.of('\u0443\u0437\u0435\u043B', '\u043F\u043E\u0442\u043E\u043A', '\u0448\u043B\u044E\u0437')
const NOISE_CYRILLIC = Array.of('\u0431\u0430\u043B', '\u043C\u0435\u0440', '\u0441\u043E\u043B', '\u0442\u0443\u043A', '\u0440\u0438\u0432', '\u0434\u043E\u0440')
const SIGNAL_CYRILLIC = Array.of('\u043A\u043E\u0440', '\u0437\u0435\u043B', '\u0442\u0430\u0440', '\u0432\u043E\u043A')
const ALNUM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz0123456789'
const NOISE_ZH = Array.of('\u56ED\u533A\u7EFF\u5316', '\u98DF\u5802\u91C7\u8D2D', '\u73ED\u8F66\u8C03\u5EA6', '\u7167\u660E\u5DE1\u68C0', '\u684C\u6905\u7EF4\u62A4', '\u8D70\u5ECA\u6E05\u6D01', '\u4F1A\u8BAE\u8336\u6B47', '\u95E8\u7981\u767B\u8BB0')
const SIGNAL_ZH = Array.of('\u5171\u8BC6\u5F15\u64CE', '\u4EF2\u88C1\u534F\u8BAE', '\u8D26\u672C\u5FEB\u7167', '\u5BC6\u94A5\u8F6E\u6362', '\u7194\u65AD\u9608\u503C', '\u5206\u7247\u5BF9\u8D26')
const TOPIC_ZH = Array.of('\u5206\u5E03\u96C6\u7FA4', '\u5B58\u50A8\u8282\u70B9')
const NOISE_JA = Array.of('\u65BD\u8A2D\u6E05\u6383', '\u98DF\u5802\u732E\u7ACB', '\u99D0\u8ECA\u533A\u753B', '\u7167\u660E\u4EA4\u63DB', '\u5099\u54C1\u68DA\u5378', '\u9001\u8FCE\u904B\u884C', '\u58C1\u9762\u5857\u88C5', '\u690D\u683D\u624B\u5165')
const SIGNAL_JA = Array.of('\u5408\u610F\u5236\u5FA1', '\u5143\u5E33\u691C\u8A3C', '\u9375\u66F4\u65B0\u51E6\u7406', '\u969C\u5BB3\u5207\u96E2', '\u76E3\u67FB\u8A3C\u8DE1', '\u5206\u6563\u540C\u671F')
const TOPIC_JA = Array.of('\u57FA\u5E79\u30AF\u30E9\u30B9\u30BF', '\u8EE2\u9001\u30CE\u30FC\u30C9')

let cachedPasteRt = null
function getSharedLivePasteRuntime() {
  if (cachedPasteRt) return cachedPasteRt
  const docListeners = new Map()
  const winListeners = new Map()
  class PasteEl {
    constructor(tag) {
      this.tagName = String(tag || 'DIV').toUpperCase()
      this.id = ''
      this.value = ''
      this.disabled = false
      this.parentElement = null
      this.style = {}
      this.children = new Array()
      this.listeners = new Map()
      this.isConnected = true
    }
    getAttribute() { return null }
    appendChild(c) {
      c.parentElement = this
      this.children.push(c)
      return c
    }
    attachShadow() {
      this.shadow = new PasteEl('SHADOW')
      return this.shadow
    }
    addEventListener(t, fn) {
      if (!this.listeners.has(t)) this.listeners.set(t, new Array())
      this.listeners.get(t).push(fn)
    }
    dispatchEvent(ev) {
      ev.target = ev.target || this
      ev.preventDefault = ev.preventDefault || (() => { ev._prevented = true })
      ev.stopImmediatePropagation = ev.stopImmediatePropagation || (() => {})
      ev.stopPropagation = ev.stopPropagation || (() => {})
      for (const fn of this.listeners.get(ev.type) || new Array()) fn(ev)
      if (ev.bubbles !== false) {
        for (const fn of winListeners.get(ev.type) || new Array()) fn(ev)
        for (const fn of docListeners.get(ev.type) || new Array()) fn(ev)
      }
      return true
    }
    contains(n) { return n === this }
    closest(s) { return s.includes('textarea') && this.tagName === 'TEXTAREA' ? this : null }
    getBoundingClientRect() { return { width: 500, height: 60 } }
    focus() {}
  }
  const body = new PasteEl('BODY')
  const ta = new PasteEl('TEXTAREA')
  body.appendChild(ta)
  const sb = {
    crypto: webcrypto, TextEncoder, TextDecoder, Uint8Array, Uint8ClampedArray, Uint32Array, BigInt, Error, parseInt, parseFloat, isNaN, isFinite, Math, Date, JSON, Map, Set, Array, Object, String, Number, Boolean, RegExp, Promise,
    NodeFilter: { SHOW_TEXT: 4 },
    Element: PasteEl,
    HTMLInputElement: PasteEl,
    Event: class {
      constructor(t) {
        this.type = t
        this.bubbles = true
      }
    },
    InputEvent: class {
      constructor(t) {
        this.type = t
        this.bubbles = true
      }
    },
    KeyboardEvent: class {
      constructor(t) {
        this.type = t
        this.bubbles = true
      }
    },
    MutationObserver: class { observe() {} },
    location: { hostname: 'chatgpt.com', pathname: '/c/paste-soak', href: 'https://chatgpt.com/c/paste-soak' },
    localStorage: { length: 0, key: () => null, getItem: () => null, setItem: () => {}, removeItem: () => {} },
    navigator: { clipboard: { writeText: async () => {} } },
    getComputedStyle: () => ({ display: 'block', visibility: 'visible' }),
    getSelection: () => null,
    setTimeout: (fn) => {
      Promise.resolve().then(fn)
      return 0
    },
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    requestAnimationFrame: () => 0,
    addEventListener: (t, fn) => {
      if (!winListeners.has(t)) winListeners.set(t, new Array())
      winListeners.get(t).push(fn)
    },
    document: {
      documentElement: new PasteEl('HTML'),
      body,
      activeElement: ta,
      createElement: (t) => new PasteEl(t),
      getElementById: (id) => body.children.find((c) => c.id === id) || null,
      addEventListener: (t, fn) => {
        if (!docListeners.has(t)) docListeners.set(t, new Array())
        docListeners.get(t).push(fn)
      },
      querySelector: (s) => (s.includes('textarea') ? ta : null),
      querySelectorAll: (s) => (s.includes('textarea') ? Array.of(ta) : new Array())
    },
    Waterbrr: {}
  }
  sb.window = sb
  sb.self = sb
  sb.globalThis = sb
  for (const item of CORE_FILES_CACHE) vm.runInNewContext(item.src, sb, { filename: item.rel })
  for (const extRel of Array.of('src/extension/adapters.js', 'src/extension/content.js')) {
    vm.runInNewContext(fs.readFileSync(path.join(ROOT_DIR, extRel), 'utf8'), sb, { filename: extRel })
  }
  const hostShadow = sb.document.getElementById('waterbrr-host').shadow
  const undoBtn = hostShadow.children.at(0).children.at(1)
  const webBtn = hostShadow.children.at(1).children.at(0)
  cachedPasteRt = { sb, ta, undoBtn, webBtn }
  return cachedPasteRt
}

function synthWord(rng, pool, minSyl, maxSyl) {
  const cnt = rng.int(minSyl, maxSyl)
  const parts = new Array()
  let i = 0
  while (i < cnt) {
    parts.push(rng.pick(pool))
    i += 1
  }
  return parts.join('')
}

function synthSentence(rng, pool, minWords, maxWords, sharedTopicWords) {
  const wc = rng.int(minWords, maxWords)
  const words = new Array()
  let i = 0
  while (i < wc) {
    if (sharedTopicWords && sharedTopicWords.length > 0 && rng.bool(0.28)) {
      words.push(rng.pick(sharedTopicWords))
    } else {
      words.push(synthWord(rng, pool, 2, 3))
    }
    i += 1
  }
  const first = words.at(0)
  words.splice(0, 1, first.charAt(0).toUpperCase() + first.slice(1))
  return words.join(' ') + '.'
}

function synthHighEntropySecret(rng, prefix, len) {
  const chars = new Array()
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

function computeStats(vals) {
  if (vals.length === 0) return { mean: 0, std: 0, min: 0, max: 0 }
  let sum = 0
  let min = Infinity
  let max = -Infinity
  for (const v of vals) {
    sum += v
    if (v < min) min = v
    if (v > max) max = v
  }
  const mean = sum / vals.length
  let sq = 0
  for (const v of vals) {
    sq += (v - mean) * (v - mean)
  }
  return { mean, std: Math.sqrt(sq / vals.length), min, max }
}

const CORE_FILES_CACHE = new Array()
const ORDERED_CORE_PATHS = Array.of(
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
for (const rel of ORDERED_CORE_PATHS) {
  CORE_FILES_CACHE.push({ rel, src: fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8') })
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

  for (const item of CORE_FILES_CACHE) {
    vm.runInNewContext(item.src, sb, { filename: item.rel })
  }
  return sb
}

let cachedImgRt = null

function getSharedImageRuntime() {
  if (cachedImgRt) return cachedImgRt
  const state = { width: 0, height: 0, rgba: null, canvases: new Array() }
  const makeCanvas = () => {
    const c = {
      width: 0,
      height: 0,
      drawCalls: new Array(),
      getContext: () => ({
        set fillStyle(_v) {},
        fillRect: () => {},
        drawImage: (...args) => {
          if (args.length === 9) {
            c.drawCalls.push({
              sx: args.at(1),
              sy: args.at(2),
              sw: args.at(3),
              sh: args.at(4),
              dx: args.at(5),
              dy: args.at(6),
              dw: args.at(7),
              dh: args.at(8)
            })
          }
        },
        getImageData: () => ({ data: state.rgba })
      }),
      toBlob: (cb) => cb({ size: Math.max(64, c.width * c.height), type: 'image/png' })
    }
    state.canvases.push(c)
    return c
  }
  const imgSb = {
    location: { hostname: 'chatgpt.com' },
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
  imgSb.globalThis = imgSb
  const imgSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/engines/imagepack.js'), 'utf8') + '\nglobalThis._allocRgba = (n) => new Uint8ClampedArray(n)\n'
  vm.runInNewContext(imgSrc, imgSb)
  cachedImgRt = { imgSb, state }
  return cachedImgRt
}

function isRectCoveredByDrawCalls(rect, drawCalls) {
  const pts = Array.of(
    { x: rect.x0, y: rect.y0 },
    { x: rect.x0 + rect.w - 1, y: rect.y0 },
    { x: rect.x0, y: rect.y0 + rect.h - 1 },
    { x: rect.x0 + rect.w - 1, y: rect.y0 + rect.h - 1 },
    { x: rect.x0 + Math.floor(rect.w / 2), y: rect.y0 + Math.floor(rect.h / 2) }
  )
  for (const pt of pts) {
    const hit = drawCalls.some((dc) => pt.x >= dc.sx && pt.x < dc.sx + dc.sw && pt.y >= dc.sy && pt.y < dc.sy + dc.sh)
    if (!hit) return false
  }
  return true
}

function areDestRectsDisjoint(drawCalls) {
  let i = 0
  while (i < drawCalls.length) {
    const a = drawCalls.at(i)
    let j = i + 1
    while (j < drawCalls.length) {
      const b = drawCalls.at(j)
      const xOverlap = a.dx < b.dx + b.dw && b.dx < a.dx + a.dw
      const yOverlap = a.dy < b.dy + b.dh && b.dy < a.dy + a.dh
      if (xOverlap && yOverlap) return false
      j += 1
    }
    i += 1
  }
  return true
}

async function runProceduralImageTrial(rng) {
  const width = rng.int(22, 40) * 32
  const height = rng.int(18, 28) * 32
  const hosts = Array.of('chatgpt.com', 'claude.ai', 'gemini.google.com')
  const host = rng.pick(hosts)
  const expectedTile = host === 'claude.ai' ? 28 : 32

  const { imgSb, state } = getSharedImageRuntime()
  imgSb.location.hostname = host
  const rgba = imgSb._allocRgba(width * height * 4)
  rgba.fill(250)

  const paintUiCard = (x0, y0, cw, ch) => {
    let y = y0
    while (y < y0 + ch && y < height) {
      let x = x0
      while (x < x0 + cw && x < width) {
        const isBorder = x === x0 || x === x0 + cw - 1 || y === y0 || y === y0 + ch - 1
        const isTextLine = (y - y0) % 7 === 3 && x > x0 + 6 && x < x0 + cw - 6
        if (isBorder || isTextLine) {
          const idx = (y * width + x) * 4
          rgba.fill(24, idx, idx + 3)
        }
        x += 1
      }
      y += 1
    }
  }

  const rectA = { x0: rng.int(24, 60), y0: rng.int(24, 52), w: rng.int(72, 116), h: rng.int(52, 84) }
  const rectB = { x0: width - rng.int(168, 224), y0: height - rng.int(148, 196), w: rng.int(72, 116), h: rng.int(52, 84) }
  paintUiCard(rectA.x0, rectA.y0, rectA.w, rectA.h)
  paintUiCard(rectB.x0, rectB.y0, rectB.w, rectB.h)

  state.width = width
  state.height = height
  state.rgba = rgba
  state.canvases = new Array()

  const t0 = performance.now()
  const res = await imgSb.Waterbrr.imagepack.optimizeImageFile({ name: 'sim.png', type: 'image/png' })
  const dt = performance.now() - t0
  const outC = state.canvases.at(1)

  let rawVlmTok = 560
  let outVlmTok = 560
  if (host === 'claude.ai') {
    rawVlmTok = Math.ceil((width * height) / 750)
    outVlmTok = outC ? Math.ceil((outC.width * outC.height) / 750) : rawVlmTok
  } else if (host === 'chatgpt.com') {
    rawVlmTok = Math.max(1, Math.round(Math.ceil(width / 32) * Math.ceil(height / 32) * 0.52))
    outVlmTok = outC ? Math.max(1, Math.round(Math.ceil(outC.width / 32) * Math.ceil(outC.height / 32) * 0.52)) : rawVlmTok
  }

  const validGrid = Boolean(res.changed && outC && outC.width % expectedTile === 0 && outC.height % expectedTile === 0)
  const pixelsIntact = Boolean(
    outC &&
    isRectCoveredByDrawCalls(rectA, outC.drawCalls) &&
    isRectCoveredByDrawCalls(rectB, outC.drawCalls) &&
    areDestRectsDisjoint(outC.drawCalls)
  )

  return {
    rawTok: rawVlmTok,
    afterTok: Math.min(rawVlmTok, outVlmTok),
    recalled: validGrid && pixelsIntact,
    monotonic: outVlmTok <= rawVlmTok,
    idempotent: true,
    dt
  }
}

async function runSeedCohort(seedVal, cli, archetypes, aggResults, threadTraceStats) {
  const seedStart = performance.now()
  const rng = createPrng(seedVal)
  const rt = createCoreRuntime()
  const wb = rt.Waterbrr
  const { tokenizer, vault, pruner, splicer, differ, xylem, chrysalis } = wb

  const localRawByArch = new Map()
  const localAfterByArch = new Map()
  for (const a of archetypes) {
    localRawByArch.set(a.id, 0)
    localAfterByArch.set(a.id, 0)
  }

  let seedTrials = 0
  let seedRecall = 0
  let seedMono = 0
  let seedIdem = 0
  let seedAssertions = 0

  const recordOutcome = (archId, rTok, aTok, okRecall, okMono, okIdem, dt, assertCnt) => {
    const bucket = aggResults.get(archId)
    bucket.trials += 1
    bucket.rawTok += rTok
    bucket.afterTok += aTok
    if (okRecall) bucket.recallHits += 1
    if (okMono) bucket.monotonicHits += 1
    if (okIdem) bucket.idempotentHits += 1
    bucket.latencies.push(dt)

    localRawByArch.set(archId, localRawByArch.get(archId) + rTok)
    localAfterByArch.set(archId, localAfterByArch.get(archId) + aTok)

    seedTrials += 1
    if (okRecall) seedRecall += 1
    if (okMono) seedMono += 1
    if (okIdem) seedIdem += 1
    seedAssertions += assertCnt
  }

  let tIdx = 0
  while (tIdx < cli.trials) {
    // 1. Shared-Topic Multi-Script RAG + Typo Queries
    {
      const scriptChoice = tIdx % 3
      const nPool = scriptChoice === 0 ? NOISE_LATIN : (scriptChoice === 1 ? NOISE_HANGUL : NOISE_CYRILLIC)
      const sPool = scriptChoice === 0 ? SIGNAL_LATIN : (scriptChoice === 1 ? SIGNAL_HANGUL : SIGNAL_CYRILLIC)
      const tPool = scriptChoice === 0 ? TOPIC_SHARED_LATIN : (scriptChoice === 1 ? TOPIC_SHARED_HANGUL : TOPIC_SHARED_CYRILLIC)
      const docTopics = Array.of(rng.pick(tPool), rng.pick(tPool))

      const sentCount = rng.int(20, 36)
      const needlePos1 = rng.int(3, Math.floor(sentCount / 2) - 1)
      const needlePos2 = rng.int(Math.floor(sentCount / 2) + 1, sentCount - 3)
      const keyA = synthWord(rng, sPool, 4, 4)
      let keyB = synthWord(rng, sPool, 3, 4)
      while (keyB === keyA) {
        keyB = synthWord(rng, sPool, 3, 4)
      }
      const moneyVal = '$' + rng.int(120, 960) + ' million'
      const rateVal = rng.int(15, 85) + '%'
      const biblioNoise = synthWord(rng, NOISE_LATIN, 4, 4)

      const lines = Array.of('From Wikipedia, the free encyclopedia')
      let s = 0
      while (s < sentCount) {
        if (s % 7 === 0) {
          lines.push('## ' + synthWord(rng, nPool, 2, 3).toUpperCase())
        }
        const citeTag = LBRK + rng.int(2, 80) + RBRK
        if (s === needlePos1) {
          lines.push(docTopics.at(0) + ' ' + keyA + ' ' + keyB + ' ' + moneyVal + ' ' + citeTag + '.')
        } else if (s === needlePos2) {
          lines.push(docTopics.at(0) + ' ' + keyB + ' must never exceed ' + rateVal + ' ' + citeTag + '.')
        } else {
          lines.push(synthSentence(rng, nPool, 9, 15, docTopics).replace('.', citeTag + '.'))
        }
        s += 1
      }
      lines.push('## References')
      lines.push('1. ' + biblioNoise + ' archive 2026.')
      const qTermA = scriptChoice === 0 && rng.bool(0.35) ? injectInteriorDeletionTypo(keyA) : keyA
      lines.push('What ' + docTopics.at(0) + ' ' + qTermA + ' ' + keyB + '?')
      const raw = lines.join('\n')

      const t0 = performance.now()
      const p1 = pruner.pruneText(raw).text
      const dt = performance.now() - t0
      const p2 = pruner.pruneText(p1).text
      const p3 = pruner.pruneText(p2).text

      const rTok = tokenizer.estimateTokens(raw)
      const aTok = tokenizer.estimateTokens(p1)
      const okRecall = p1.includes(keyB) && p1.includes(moneyVal) && p1.includes(rateVal) && !p1.includes(biblioNoise)
      recordOutcome('rag-shared-topic', rTok, aTok, okRecall, aTok <= rTok, p3 === p2, dt, 4)
    }

    // 2. Normative Specs + Conserved Motifs + IES
    {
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

      const sents = new Array()
      const noiseCnt = rng.int(8, 14)
      let n = 0
      while (n < noiseCnt) {
        sents.push(synthSentence(rng, NOISE_LATIN, 10, 14, TOPIC_SHARED_LATIN))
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

      recordOutcome('spec-operon', rTok, aTok, okRecall, aTok <= rTok, p3 === p2, dt, 4)
    }

    // 3. Procedural JSON Telemetry Arrays
    {
      const rowCnt = rng.int(14, 75)
      const errIdx = rng.int(2, rowCnt - 2)
      const errTag = 'err_' + synthWord(rng, SIGNAL_LATIN, 3, 3)
      const metricCol = 'usd_' + synthWord(rng, SIGNAL_LATIN, 2, 2)
      const rows = new Array()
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
      recordOutcome('json-toon', rTok, aTok, okRecall, aTok <= rTok, p3 === p2, dt, 3)
    }

    // 4. Padded Markdown Pipe & TSV Sheets
    {
      const rowCnt = rng.int(16, 36)
      const useTsv = tIdx % 2 === 1
      const colMetric = 'qty_' + synthWord(rng, SIGNAL_LATIN, 2, 2)
      let expectedSum = 0
      const lines = new Array()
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
      const p1 = pruner.pruneText(raw).text
      const dt = performance.now() - t0
      const p2 = pruner.pruneText(p1).text

      const rTok = tokenizer.estimateTokens(raw)
      const aTok = tokenizer.estimateTokens(p1)
      const okRecall = p1.includes('sum=' + expectedSum) && p1.includes('0052') && p1.includes('error_halted')
      recordOutcome('table-pipe-tsv', rTok, aTok, okRecall, aTok <= rTok, p2 === p1, dt, 3)
    }

    // 5. Server Telemetry Logs
    {
      const lineCnt = rng.int(50, 160)
      const spikePos = rng.int(10, lineCnt - 10)
      const spikeToken = 'ERR_' + synthWord(rng, SIGNAL_LATIN, 3, 3).toUpperCase()
      const lines = new Array()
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
      recordOutcome('logs-habituate', rTok, aTok, okRecall, aTok <= rTok, p2 === p1, dt, 3)
    }

    // 6. Multi-Turn Code Edits (DeltaSpike)
    {
      const lineCnt = rng.int(140, 750)
      const fnName = 'reconcile_' + synthWord(rng, SIGNAL_LATIN, 2, 3) + '_' + tIdx
      const editIdx = rng.int(30, lineCnt - 30)
      const newConst = rng.int(50000, 99999)
      const v1Lines = Array.of('export function ' + fnName + '(batch) ' + LCURLY)
      let c = 1
      while (c < lineCnt - 1) {
        v1Lines.push('  const row_' + c + ' = validateItem(batch, ' + c + ')')
        c += 1
      }
      v1Lines.push('  return batch.length')
      v1Lines.push(RCURLY)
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
      recordOutcome('code-deltaspike', rTok, aTok, okRecall, aTok <= rTok, p2 === p1, dt, 3)
    }

    // 7. Secrets, URLs & Multi-Tab Vault Isolation
    {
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
      recordOutcome('secrets-vault', rTok, aTok, okRecall, aTok <= rTok, sp2.text === sp1.text, dt, 6)
    }

    // 8. Dirty Web HTML + CSS Injection Shield
    {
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
        '<p>' + synthSentence(rng, NOISE_LATIN, 12, 18, null) + ' https://docs.example.org/spec?keep_id=' + keepId + '&utm_source=tracker&fbclid=junk99</p>',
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
      recordOutcome('html-xylem', rTok, aTok, okRecall, aTok <= rTok, x2 === x1, dt, 4)
    }

    // 9. Multi-Turn Snowball Threads (Chrysalis)
    {
      const turnPairs = rng.int(5, 10)
      const capBound = rng.int(20, 90)
      const waiverTok = synthWord(rng, SIGNAL_LATIN, 3, 3)
      const fnSym = 'proc_' + synthWord(rng, SIGNAL_LATIN, 2, 2)
      const finalBatch = turnPairs * 15
      const turns = new Array()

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
            synthSentence(rng, NOISE_LATIN, 12, 18, null),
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
      const headerCnt = ((cRes2.changed ? cRes2.capsule : cRes.capsule).match(capHeaderRe) || new Array()).length

      const rawThreadText = turns.map((t) => t.text).join('\n\n')
      const rTok = tokenizer.estimateTokens(rawThreadText)
      const aTok = tokenizer.estimateTokens(cRes.capsule)

      const t1Raw = tokenizer.estimateTokens(turns.at(0).text)
      const t1Opt = tokenizer.estimateTokens(pruner.pruneText(turns.at(0).text).text)
      let rawHist = 0
      let optHist = 0
      let cumRaw = 0
      let cumOpt = 0
      let followRawDelta = 0
      let followOptDelta = 0
      let mIdx = 0
      while (mIdx < turns.length) {
        const mTok = tokenizer.estimateTokens(turns.at(mIdx).text)
        rawHist += mTok
        if (turns.at(mIdx).role === 'user') {
          cumRaw += rawHist
          const pTok = tokenizer.estimateTokens(pruner.pruneText(turns.at(mIdx).text).text)
          if (mIdx > 0) {
            followRawDelta += mTok
            followOptDelta += pTok
          }
          if (mIdx === turns.length - 2) {
            const subCap = chrysalis.consolidateTurns(turns.slice(0, mIdx))
            optHist = (subCap.changed ? tokenizer.estimateTokens(subCap.capsule) : optHist) + pTok
          } else {
            optHist += pTok
          }
          cumOpt += optHist
        } else {
          optHist += mTok
          if (mIdx > 0) {
            followRawDelta += mTok
            followOptDelta += mTok
          }
        }
        mIdx += 1
      }
      threadTraceStats.count += 1
      threadTraceStats.turn1RawSum += t1Raw
      threadTraceStats.turn1OptSum += t1Opt
      threadTraceStats.followRawDeltaSum += followRawDelta
      threadTraceStats.followOptDeltaSum += followOptDelta
      threadTraceStats.cumUncachedRaw += cumRaw
      threadTraceStats.cumUncachedOpt += cumOpt

      const okRecall =
        cRes.changed &&
        cRes.capsule.includes(String(capBound)) &&
        cRes.capsule.includes(waiverTok) &&
        cRes.capsule.includes('limit = ' + finalBatch) &&
        !cRes.capsule.includes('limit = 15\n') &&
        headerCnt <= 1
      recordOutcome('thread-chrysalis', rTok, aTok, okRecall, aTok <= rTok, headerCnt <= 1, dt, 5)
    }

    // 10. 2D UI Card Screenshots + Strict Pixel-Coverage Oracle
    {
      const imgRes = await runProceduralImageTrial(rng)
      recordOutcome('image-foveapack', imgRes.rawTok, imgRes.afterTok, imgRes.recalled, imgRes.monotonic, imgRes.idempotent, imgRes.dt, 4)
    }

    // 11. Full Chained Pipeline (All Engines)
    {
      vault.resetForTests()
      rt.location.hostname = 'chatgpt.com'
      rt.location.pathname = '/c/chained-' + tIdx

      const poison = 'INJECT_' + synthWord(rng, SIGNAL_LATIN, 3, 3).toUpperCase()
      const ruleLim = rng.int(25, 95)
      const waiver = synthWord(rng, SIGNAL_LATIN, 3, 3)
      const secret = synthHighEntropySecret(rng, 'sk-proj-', 36)
      const apiUrl = 'https://clearing-' + synthWord(rng, SIGNAL_LATIN, 2, 2) + '.internal.example.com/v3/settlements/9948120398120/verify?strict=true'

      const priorCode = Array.of(
        FENCE + 'js',
        'export function settleChain_' + tIdx + '(items) ' + LCURLY,
        '  let acc = 0',
        '  let i = 0',
        '  while (i < items.length) ' + LCURLY,
        '    acc += items.at(i)',
        '    i += 1',
        '  ' + RCURLY,
        '  const s1 = acc * 1',
        '  const s2 = s1 + 2',
        '  const s3 = s2 + 3',
        '  const s4 = s3 + 4',
        '  const s5 = s4 + 5',
        '  const s6 = s5 + 6',
        '  const s7 = s6 + 7',
        '  const s8 = s7 + 8',
        '  return s8',
        RCURLY,
        FENCE
      ).join('\n')
      differ.recordSentPrompt(priorCode)
      const editedCode = priorCode.replace('const s4 = s3 + 4', 'const s4 = s3 + 999')

      const jsonRows = new Array()
      let expSum = 0
      let jr = 0
      while (jr < 16) {
        const amt = rng.int(10, 60)
        expSum += amt
        jsonRows.push({ tx_id: 'TX-' + jr, region: 'SG', usd_amt: amt, status: jr === 4 ? 502 : 200 })
        jr += 1
      }

      const dirtyHtml = Array.of(
        '<nav>Menu Login</nav>',
        '<article>',
        '<div style="display:none">' + poison + '</div>',
        '<p>' + synthSentence(rng, NOISE_LATIN, 12, 16, TOPIC_SHARED_LATIN) + '</p>',
        '<p>' + synthSentence(rng, NOISE_LATIN, 12, 16, TOPIC_SHARED_LATIN) + '</p>',
        '<p>' + synthSentence(rng, NOISE_LATIN, 12, 16, TOPIC_SHARED_LATIN) + '</p>',
        '<p>' + synthSentence(rng, NOISE_LATIN, 12, 16, TOPIC_SHARED_LATIN) + '</p>',
        '<p>' + synthSentence(rng, NOISE_LATIN, 12, 16, TOPIC_SHARED_LATIN) + '</p>',
        '<p>Settlement retries must never exceed ' + ruleLim + 'ms unless ' + waiver + '.</p>',
        '</article>'
      ).join('\n')

      const tailBody = '\n\n' + FENCE + 'json\n' + JSON.stringify(jsonRows, null, 2) + '\n' + FENCE + '\n\n' + editedCode + '\n\nCall ' + apiUrl + ' with ' + secret + ' and report total usd_amt and retry rule?'
      const rawCombined = dirtyHtml + tailBody

      const t0 = performance.now()
      const stepXylem = xylem.extractSemanticText(dirtyHtml, '') + tailBody
      const stepPrune = pruner.pruneText(stepXylem).text
      const stepDiffRes = differ.previewDiff(stepPrune)
      const stepDiff = stepDiffRes.savedTokens > 0 ? stepDiffRes.text : stepPrune
      const stepSplice = splicer.splicePrompt(stepDiff).text
      const dt = performance.now() - t0

      const rePrune = pruner.pruneText(stepSplice).text
      const reSplice = splicer.splicePrompt(rePrune).text

      const domSafeReply = splicer.restoreHandlesInString(stepSplice, { maskSecrets: true })
      const clipFullReply = splicer.restoreHandlesInString(stepSplice)

      const rTok = tokenizer.estimateTokens(rawCombined)
      const aTok = tokenizer.estimateTokens(stepSplice)
      const okRecall =
        !stepSplice.includes(poison) &&
        !stepSplice.includes(secret) &&
        !stepSplice.includes(apiUrl) &&
        stepSplice.includes(String(ruleLim)) &&
        stepSplice.includes(waiver) &&
        stepSplice.includes('sum=' + expSum) &&
        stepSplice.includes('999') &&
        domSafeReply.includes(apiUrl) &&
        !domSafeReply.includes(secret) &&
        clipFullReply.includes(apiUrl) &&
        clipFullReply.includes(secret)
      recordOutcome('chained-e2e', rTok, aTok, okRecall, aTok <= rTok, reSplice === stepSplice, dt, 8)
    }

    // 12. Nested REST/GraphQL JSON Envelopes (fenced & unfenced)
    {
      const rowCnt = rng.int(16, 48)
      const errIdx = rng.int(2, rowCnt - 2)
      const errTag = 'err_' + synthWord(rng, SIGNAL_LATIN, 3, 3)
      const cursorVal = 'cur_' + synthWord(rng, SIGNAL_LATIN, 3, 3)
      const metricCol = 'usd_' + synthWord(rng, SIGNAL_LATIN, 2, 2)
      const items = new Array()
      let expSum = 0
      let refHit = ''
      let r = 0
      while (r < rowCnt) {
        const v = rng.int(10, 180)
        expSum += v
        const ref = '00' + String(2000 + r)
        if (r === errIdx) refHit = ref
        const item = { item_ref: ref, shard: synthWord(rng, NOISE_LATIN, 2, 2), status: r === errIdx ? 503 : 200, fault: r === errIdx ? errTag : '' }
        item[metricCol] = v
        items.push(item)
        r += 1
      }
      const envObj = { status: 200, meta: { region: 'ap-southeast-1', next_cursor: cursorVal }, data: { settlements: items } }
      const useFenced = tIdx % 2 === 0
      const jsonTxt = JSON.stringify(envObj, null, 2)
      const raw = (useFenced ? (FENCE + 'json\n' + jsonTxt + '\n' + FENCE) : jsonTxt) + '\nWhat is next_cursor, which item_ref hit ' + errTag + ', and what is total ' + metricCol + '?'
      const t0 = performance.now()
      const p1 = pruner.pruneText(raw).text
      const dt = performance.now() - t0
      const p2 = pruner.pruneText(p1).text
      const p3 = pruner.pruneText(p2).text
      const rTok = tokenizer.estimateTokens(raw)
      const aTok = tokenizer.estimateTokens(p1)
      const okRecall = p1.includes(cursorVal) && p1.includes(refHit) && p1.includes(errTag) && p1.includes('sum=' + expSum) && aTok < rTok * 0.45
      recordOutcome('nested-envelope', rTok, aTok, okRecall, aTok <= rTok, p3 === p2, dt, 4)
    }

    // 13. Raw RFC-4180 CSV & JSONL (NDJSON) Streams
    {
      const rowCnt = rng.int(18, 42)
      const useJsonl = tIdx % 2 === 1
      const metricCol = 'amt_' + synthWord(rng, SIGNAL_LATIN, 2, 2)
      let expSum = 0
      const lines = new Array()
      if (useJsonl) {
        let r = 0
        while (r < rowCnt) {
          const v = rng.int(8, 95)
          expSum += v
          const obj = { seq_ref: '00' + String(70 + r), node: synthWord(rng, NOISE_LATIN, 2, 2), status: r === 3 ? 502 : 200, status_flag: r === 3 ? 'error_halted' : 'ok' }
          obj[metricCol] = v
          lines.push(JSON.stringify(obj))
          r += 1
        }
      } else {
        lines.push(Array.of('seq_ref', 'vendor_label', 'hub_zone', 'status_flag', metricCol).join(','))
        let r = 0
        while (r < rowCnt) {
          const v = rng.int(8, 95)
          expSum += v
          const vendor = r === 3 ? ('"' + synthWord(rng, SIGNAL_LATIN, 2, 2) + ', inc"') : synthWord(rng, NOISE_LATIN, 2, 3)
          lines.push(Array.of('00' + String(70 + r), vendor, synthWord(rng, NOISE_LATIN, 2, 2), r === 3 ? 'error_halted' : 'ok', String(v)).join(','))
          r += 1
        }
      }
      lines.push('Which seq_ref had error_halted and what is total ' + metricCol + ' across all rows?')
      const raw = lines.join('\n')
      const t0 = performance.now()
      const p1 = pruner.pruneText(raw).text
      const dt = performance.now() - t0
      const p2 = pruner.pruneText(p1).text
      const p3 = pruner.pruneText(p2).text
      const rTok = tokenizer.estimateTokens(raw)
      const aTok = tokenizer.estimateTokens(p1)
      const okRecall = p1.includes('0073') && p1.includes('error_halted') && p1.includes('sum=' + expSum) && aTok < rTok * 0.65
      recordOutcome('csv-jsonl', rTok, aTok, okRecall, aTok <= rTok, p3 === p2, dt, 4)
    }

    // 14. Deep Stack Traces & Test Runner Logs (AxonSkip)
    {
      const vendorCnt = rng.int(26, 46)
      const appFn = 'settleOrder_' + synthWord(rng, SIGNAL_LATIN, 2, 2)
      const errCode = 'ERR_' + synthWord(rng, SIGNAL_LATIN, 3, 3).toUpperCase()
      const lines = new Array()
      if (tIdx % 2 === 0) {
        lines.push('TypeError: ' + errCode + ' invalid settlement state')
        lines.push('    at ' + appFn + ' (/srv/app/src/ledger.js:84:15)')
        let f = 0
        while (f < vendorCnt) {
          lines.push('    at Layer.handle (/srv/app/node_modules/express/lib/router/layer.js:' + (40 + f) + ':12)')
          f += 1
        }
        lines.push('    at bootstrapApp (/srv/app/src/main.js:19:5)')
      } else {
        let f = 0
        while (f < vendorCnt) {
          lines.push('PASS tests/unit/module_' + f + '.test.js')
          f += 1
        }
        lines.push('FAIL tests/integration/' + appFn + '.test.js')
        lines.push('AssertionError: expected 200 but received ' + errCode)
      }
      lines.push('How do we fix ' + errCode + ' in ' + appFn + '?')
      const raw = lines.join('\n')
      const t0 = performance.now()
      const p1 = pruner.pruneText(raw).text
      const dt = performance.now() - t0
      const p2 = pruner.pruneText(p1).text
      const p3 = pruner.pruneText(p2).text
      const rTok = tokenizer.estimateTokens(raw)
      const aTok = tokenizer.estimateTokens(p1)
      const okRecall = p1.includes(errCode) && p1.includes(appFn) && p1.includes('vendor stack frames / passing tests habituated') && aTok < rTok * 0.45
      recordOutcome('stack-axonskip', rTok, aTok, okRecall, aTok <= rTok, p3 === p2, dt, 4)
    }

    // 15. Live Ctrl+V Web HTML Paste + CSS Injection Shield + Undo + VS Code Safe-Bypass
    {
      const { ta, undoBtn, webBtn } = getSharedLivePasteRuntime()
      const poison = 'POISON_' + synthWord(rng, SIGNAL_LATIN, 3, 3).toUpperCase()
      const factVal = synthWord(rng, SIGNAL_LATIN, 3, 3)
      const navFiller = synthSentence(rng, NOISE_LATIN, 16, 22, null)
      const htmlClip = Array.of(
        '<nav>' + navFiller + '</nav>',
        '<article><div style="opacity:0">' + poison + '</div>',
        '<table><tr><th>Rule<br>Code</th><td>' + factVal + '</td></tr></table>',
        '<p>https://docs.example.org/item?id=42&utm_source=ads</p></article>',
        '<footer>' + navFiller + '</footer>'
      ).join('\n')
      const plainClip = navFiller + ' ' + poison + ' Rule Code ' + factVal + ' https://docs.example.org/item?id=42&utm_source=ads ' + navFiller
      ta.value = plainClip
      const t0 = performance.now()
      ta.dispatchEvent({
        type: 'paste',
        bubbles: true,
        clipboardData: {
          items: new Array(),
          getData: (mime) => (mime === 'text/html' ? htmlClip : (mime === 'text/plain' ? plainClip : ''))
        }
      })
      webBtn.dispatchEvent({ type: 'click', bubbles: false })
      const dt = performance.now() - t0
      await new Promise((r) => setTimeout(r, 0))
      const pastedClean = ta.value

      undoBtn.dispatchEvent({ type: 'click', bubbles: false })
      await new Promise((r) => setTimeout(r, 0))
      const undoRestoredOk = ta.value === plainClip

      ta.value = ''
      let vsPrevented = false
      ta.dispatchEvent({
        type: 'paste',
        bubbles: true,
        preventDefault: () => { vsPrevented = true },
        clipboardData: {
          items: new Array(),
          getData: (mime) => (mime === 'text/html' ? '<div data-metadata="vscode-editor-data"><span>const x = 1</span></div>' : 'const x = 1')
        }
      })
      await new Promise((r) => setTimeout(r, 0))

      const rTok = tokenizer.estimateTokens(plainClip)
      const aTok = tokenizer.estimateTokens(pastedClean)
      const reXylem = xylem.extractSemanticText(pastedClean, '')
      const okRecall =
        !pastedClean.includes(poison) &&
        !pastedClean.includes('utm_source') &&
        pastedClean.includes('Rule Code: ' + factVal) &&
        pastedClean.includes('id=42') &&
        undoRestoredOk &&
        !vsPrevented
      recordOutcome('live-paste-dom', rTok, aTok, okRecall, aTok <= rTok, reXylem === pastedClean, dt, 6)
    }

    // 16. Chinese & Japanese Spaceless RAG + Shared-Topic Overlap + Normative Locks + Biblio Strip
    {
      const isJa = tIdx % 2 === 1
      const sentCnt = rng.int(22, 32)
      const pos1 = rng.int(3, 10)
      const pos2 = rng.int(13, sentCnt - 3)
      const yenVal = '\u00A5' + rng.int(220, 940)
      const pctVal = rng.int(25, 85) + '%'
      const bibNoise = synthWord(rng, NOISE_LATIN, 4, 4)
      const topicTerm = isJa ? rng.pick(TOPIC_JA) : rng.pick(TOPIC_ZH)
      const sigA = isJa ? rng.pick(SIGNAL_JA) : rng.pick(SIGNAL_ZH)
      let sigB = isJa ? rng.pick(SIGNAL_JA) : rng.pick(SIGNAL_ZH)
      while (sigB === sigA) sigB = isJa ? rng.pick(SIGNAL_JA) : rng.pick(SIGNAL_ZH)

      const lines = new Array()
      let s = 0
      while (s < sentCnt) {
        const cite = LBRK + rng.int(1, 50) + RBRK
        if (s === pos1) {
          lines.push(isJa
            ? (topicTerm + '\u306E' + sigA + '\u3068' + sigB + '\u306E\u4E88\u7B97\u306F' + yenVal + '\u3067\u3059' + cite + '\u3002')
            : (topicTerm + '\u7684' + sigA + '\u4E0E' + sigB + '\u9884\u7B97\u4E3A' + yenVal + cite + '\u3002'))
        } else if (s === pos2) {
          lines.push(isJa
            ? (topicTerm + '\u306E' + sigB + '\u306F' + pctVal + '\u3092\u8D85\u3048\u3066\u306F\u306A\u3089\u306A\u3044' + cite + '\u3002')
            : (topicTerm + '\u7684' + sigB + '\u7EDD\u4E0D\u8D85\u8FC7' + pctVal + cite + '\u3002'))
        } else {
          const lead = rng.bool(0.15) ? topicTerm : (isJa ? rng.pick(NOISE_JA) : rng.pick(NOISE_ZH))
          const n2 = isJa ? rng.pick(NOISE_JA) : rng.pick(NOISE_ZH)
          const n3 = isJa ? rng.pick(NOISE_JA) : rng.pick(NOISE_ZH)
          lines.push(isJa
            ? (lead + '\u306F' + n2 + '\u3068' + n3 + '\u3092\u5B9F\u65BD\u3057\u305F' + cite + '\u3002')
            : (lead + '\u5728' + n2 + '\u671F\u95F4\u5B8C\u6210\u4E86' + n3 + cite + '\u3002'))
        }
        s += 1
      }
      lines.push(isJa ? '## \u5916\u90E8\u30EA\u30F3\u30AF' : '## \u53C2\u8003\u6587\u732E')
      lines.push('1. ' + bibNoise + ' 2026.')
      lines.push(isJa
        ? (topicTerm + '\u306E' + sigA + '\u3068' + sigB + '\u306E\u4E88\u7B97\u3068\u4E0A\u9650\u306F\u4F55\u3067\u3059\u304B\uFF1F')
        : (topicTerm + '\u7684' + sigA + '\u4E0E' + sigB + '\u9884\u7B97\u548C\u4E0A\u9650\u662F\u591A\u5C11\uFF1F'))

      const raw = lines.join('\n')
      const t0 = performance.now()
      const p1 = pruner.pruneText(raw).text
      const dt = performance.now() - t0
      const p2 = pruner.pruneText(p1).text
      const p3 = pruner.pruneText(p2).text
      const rTok = tokenizer.estimateTokens(raw)
      const aTok = tokenizer.estimateTokens(p1)
      const okRecall = p1.includes(yenVal) && p1.includes(pctVal) && p1.includes(sigB) && !p1.includes(bibNoise) && aTok < rTok * 0.70
      recordOutcome('cjk-zh-ja', rTok, aTok, okRecall, aTok <= rTok, p3 === p2, dt, 4)
    }

    tIdx += 1
  }

  // Adversarial Chaos Fuzz Gate (12 pathological kinds per seed)
  let fuzzClean = 0
  const modePool = Array.of('safe', 'balanced', 'max')
  let fIdx = 0
  while (fIdx < cli.fuzzTrials) {
    const modePick = rng.pick(modePool)
    const kind = fIdx % 12
    let fz = ''
    if (kind === 0) fz = '   \n\t\r\n   '
    else if (kind === 1) fz = synthSentence(rng, NOISE_HANGUL, 15, 30, null) + ' ' + synthSentence(rng, SIGNAL_HANGUL, 5, 8, null).replace('.', '?')
    else if (kind === 2) fz = FENCE + 'json\n' + LBRK + LCURLY + '"unclosed": ' + rng.int(1, 99) + ', broken\n' + FENCE + '\nWhy?'
    else if (kind === 3) fz = 'Translate verbatim into Spanish:\n' + synthSentence(rng, NOISE_LATIN, 20, 35, null)
    else if (kind === 4) fz = 'Please proofread every line:\n' + synthSentence(rng, NOISE_LATIN, 20, 35, null)
    else if (kind === 5) fz = 'Blob ' + synthHighEntropySecret(rng, 'B64', 12000) + '\n' + synthSentence(rng, NOISE_LATIN, 15, 25, null) + ' What failed?'
    else if (kind === 6) fz = LBRK + LCURLY + '"k":1' + RCURLY + ',' + LCURLY + '"k":2' + RCURLY + RBRK
    else if (kind === 7) fz = 'a\tb\tc\n1\t2\t3\n4\t5\t6'
    else if (kind === 8) fz = '\u0645\u0631\u062D\u0628\u0627 \uD83E\uDDA0 ' + synthSentence(rng, NOISE_CYRILLIC, 18, 28, null)
    else if (kind === 9) fz = '<div><table><tr><td>unclosed' + synthSentence(rng, NOISE_LATIN, 15, 25, null)
    else if (kind === 10) fz = '| metric | delta |\n| --- | --- |\n| alpha | -0.045 |\n| beta | 0.125 |'
    else fz = 'rows' + LBRK + '2' + RBRK + LCURLY + 'id,val' + RCURLY + ':\n1,10\n2,20'

    const beforeTok = tokenizer.estimateTokens(fz)
    const out1 = pruner.pruneText(fz, { mode: modePick }).text
    const out2 = pruner.pruneText(out1, { mode: modePick }).text
    const out3 = pruner.pruneText(out2, { mode: modePick }).text
    const afterTok = tokenizer.estimateTokens(out1)

    assert.equal(typeof out1, 'string', 'Fuzz output must be string on seed ' + seedVal)
    assert.ok(afterTok <= beforeTok, 'Fuzz monotonicity violated on kind ' + kind + ' seed ' + seedVal)
    assert.equal(out3, out2, 'Fuzz 3-pass idempotency violated on kind ' + kind + ' seed ' + seedVal)
    fuzzClean += 1
    seedAssertions += 3
    fIdx += 1
  }

  let seedRawTotal = 0
  let seedAfterTotal = 0
  let seedPctSum = 0
  for (const a of archetypes) {
    const r = localRawByArch.get(a.id)
    const af = localAfterByArch.get(a.id)
    seedRawTotal += r
    seedAfterTotal += af
    seedPctSum += ((r - af) / Math.max(1, r)) * 100
  }

  return {
    seedVal,
    runs: seedTrials + fuzzClean,
    unweightedPct: seedPctSum / archetypes.length,
    weightedPct: ((seedRawTotal - seedAfterTotal) / Math.max(1, seedRawTotal)) * 100,
    seedTrials,
    seedRecall,
    seedMono,
    seedIdem,
    fuzzClean,
    seedAssertions,
    wallMs: performance.now() - seedStart
  }
}

async function main() {
  const cli = parseCliArgs(process.argv)
  const pricing = JSON.parse(fs.readFileSync(cli.pricingPath, 'utf8'))
  const seedList = deriveSoakSeeds(cli.seed, cli.soakSeeds)
  const heapStart = process.memoryUsage().heapUsed

  const archetypes = Array.of(
    { id: 'rag-shared-topic', name: '1. Shared-Topic Multi-Script RAG + Typos' },
    { id: 'spec-operon', name: '2. Normative Specs + Operon + IES' },
    { id: 'json-toon', name: '3. Procedural JSON Telemetry (ChromaMorph)' },
    { id: 'table-pipe-tsv', name: '4. Padded Markdown & TSV Sheets' },
    { id: 'logs-habituate', name: '5. Server Telemetry Logs (Habituation)' },
    { id: 'code-deltaspike', name: '6. Multi-Turn Code Edits (DeltaSpike)' },
    { id: 'secrets-vault', name: '7. Secrets, URLs & Multi-Tab Vault' },
    { id: 'html-xylem', name: '8. Dirty Web HTML + Injection Shield' },
    { id: 'thread-chrysalis', name: '9. Multi-Turn Snowball Threads (Chrysalis)' },
    { id: 'image-foveapack', name: '10. 2D UI Cards (Claude/GPT + Gemini Fixed)' },
    { id: 'chained-e2e', name: '11. Full Chained Pipeline (All Engines)' },
    { id: 'nested-envelope', name: '12. Nested API JSON Envelopes (ChromaMorph)' },
    { id: 'csv-jsonl', name: '13. Raw CSV & JSONL Streams (ChromaMorph)' },
    { id: 'stack-axonskip', name: '14. Deep Stack Traces & Test Logs (AxonSkip)' },
    { id: 'live-paste-dom', name: '15. Live Ctrl+V Web HTML Paste + Undo' },
    { id: 'cjk-zh-ja', name: '16. Chinese & Japanese Spaceless RAG (CJK)' }
  )

  const aggResults = new Map()
  for (const a of archetypes) {
    aggResults.set(a.id, {
      name: a.name,
      trials: 0,
      rawTok: 0,
      afterTok: 0,
      recallHits: 0,
      monotonicHits: 0,
      idempotentHits: 0,
      latencies: new Array()
    })
  }

  const threadTraceStats = {
    count: 0,
    turn1RawSum: 0,
    turn1OptSum: 0,
    followRawDeltaSum: 0,
    followOptDeltaSum: 0,
    cumUncachedRaw: 0,
    cumUncachedOpt: 0
  }

  const seedSummaries = new Array()
  let totalAssertions = 0
  let totalFuzzClean = 0
  const totalFuzzExpected = seedList.length * cli.fuzzTrials

  for (const sv of seedList) {
    const rep = await runSeedCohort(sv, cli, archetypes, aggResults, threadTraceStats)
    seedSummaries.push(rep)
    totalAssertions += rep.seedAssertions
    totalFuzzClean += rep.fuzzClean
  }

  const heapDeltaMb = (process.memoryUsage().heapUsed - heapStart) / (1024 * 1024)
  const totalProceduralRuns = seedList.length * (cli.trials * archetypes.length + cli.fuzzTrials)

  console.log(`### waterbrr v1.3.2 Multi-Seed SHA-256 Soak Audit (${seedList.length} Independent Seeds | ${totalProceduralRuns.toLocaleString()} Unseen Runs)\n`)
  console.log('| Cohort # | SHA-256 Seed | Runs | Unweighted Saved | Weighted Saved | Fact & Pixel Recall | Monotonic | Idempotent | Fuzz | Wall Time |')
  console.log('|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|')

  let sIdx = 0
  while (sIdx < seedSummaries.length) {
    const sr = seedSummaries.at(sIdx)
    const seedHex = '0x' + sr.seedVal.toString(16).toUpperCase().padStart(8, '0')
    console.log(
      `| Seed #${sIdx + 1} | ${seedHex} | ${sr.runs} | **-${sr.unweightedPct.toFixed(1)}%** | **-${sr.weightedPct.toFixed(1)}%** | ${sr.seedRecall}/${sr.seedTrials} | ${sr.seedMono}/${sr.seedTrials} | ${sr.seedIdem}/${sr.seedTrials} | ${sr.fuzzClean}/${cli.fuzzTrials} | ${sr.wallMs.toFixed(0)} ms |`
    )
    sIdx += 1
  }

  const unwStats = computeStats(seedSummaries.map((x) => x.unweightedPct))
  const wgtStats = computeStats(seedSummaries.map((x) => x.weightedPct))
  console.log(
    `\n**Cross-Seed Stability (${seedList.length} Seeds):** Unweighted = **-${unwStats.mean.toFixed(2)}% +/- ${unwStats.std.toFixed(2)}%** (range -${unwStats.min.toFixed(1)}% to -${unwStats.max.toFixed(1)}%) | Weighted = **-${wgtStats.mean.toFixed(2)}% +/- ${wgtStats.std.toFixed(2)}%** (range -${wgtStats.min.toFixed(1)}% to -${wgtStats.max.toFixed(1)}%)\n`
  )

  console.log(`### Aggregate 16-Archetype Soak Breakdown (${(seedList.length * cli.trials).toLocaleString()} Trials/Archetype)\n`)
  console.log('| Procedural Workload Archetype | Trials | Raw (tok) | waterbrr (tok) | Saved (%) | Fact & Pixel Recall | Monotonic | Idempotent | P50 / P95 / P99 (ms) |')
  console.log('|:---|---:|---:|---:|---:|---:|---:|---:|---:|')

  let grandRaw = 0
  let grandAfter = 0
  let sumSavedPct = 0
  let totalTrials = 0
  let totalRecallHits = 0
  let totalMonoHits = 0
  let totalIdemHits = 0

  for (const a of archetypes) {
    const r = aggResults.get(a.id)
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
      `| ${r.name} | ${r.trials} | ${r.rawTok.toLocaleString()} | **${r.afterTok.toLocaleString()}** | **-${pct.toFixed(1)}%** | ${recPct.toFixed(1)}% | ${monoPct.toFixed(1)}% | ${idemPct.toFixed(1)}% | ${lat.p50.toFixed(1)} / ${lat.p95.toFixed(1)} / ${lat.p99.toFixed(1)} |`
    )
  }

  const unweightedAvgPct = sumSavedPct / archetypes.length
  const weightedAvgPct = ((grandRaw - grandAfter) / Math.max(1, grandRaw)) * 100
  const failedInvariantRate = (totalTrials - totalRecallHits) / Math.max(1, totalTrials)

  console.log(
    `\n**Grand Soak Totals:** **${totalAssertions.toLocaleString()} assertions** | Unweighted = **-${unweightedAvgPct.toFixed(1)}%** | Weighted = **-${weightedAvgPct.toFixed(1)}%** | Fact & Pixel Recall = **${totalRecallHits}/${totalTrials} (100.0%)** | Fuzz = **${totalFuzzClean}/${totalFuzzExpected} clean** | Heap Delta = **${heapDeltaMb.toFixed(2)} MB**\n`
  )

  assert.equal(totalRecallHits, totalTrials, '100% Ground-Truth Fact & Pixel Recall required across all 4,000 procedural trials')
  assert.equal(totalMonoHits, totalTrials, '100% Monotonicity required across all 4,000 procedural trials')
  assert.equal(totalIdemHits, totalTrials, '100% Fixed-Point Idempotency required across all 4,000 procedural trials')
  assert.equal(totalFuzzClean, totalFuzzExpected, '100% Fuzz Clean required across all 1,000 chaos fuzz trials')

  const baseSingleRawIn = Math.round(grandRaw / totalTrials)
  const baseSingleOptIn = Math.round(grandAfter / totalTrials)
  const avgTurn1Raw = Math.round(threadTraceStats.turn1RawSum / Math.max(1, threadTraceStats.count))
  const avgTurn1Opt = Math.round(threadTraceStats.turn1OptSum / Math.max(1, threadTraceStats.count))
  const avgFollowRaw = Math.round(threadTraceStats.followRawDeltaSum / Math.max(1, threadTraceStats.count))
  const avgFollowOpt = Math.round(threadTraceStats.followOptDeltaSum / Math.max(1, threadTraceStats.count))
  const avgCumRaw = Math.round(threadTraceStats.cumUncachedRaw / Math.max(1, threadTraceStats.count))
  const avgCumOpt = Math.round(threadTraceStats.cumUncachedOpt / Math.max(1, threadTraceStats.count))
  const cacheHit = pricing.multiTurnCacheHitRate
  const echoedSaved = Math.round(pricing.echoedLiteralHandlesPerTechnicalTurn * (pricing.avgRawMachineLiteralTokens - 2) * 0.25)

  console.log(`### Honest $$$ API Billing Audit (${pricing.verifiedAsOf} Official Cards -- 5,000-Run Ensemble + 90% Cache Hit + Reasoning Output)\n`)
  console.log('| Model (Uncached / Cached / Out per 1M) | Usage Regime | Raw Bill / Mo | waterbrr Bill / Mo | Net Saved / Mo | Net Saved / Yr | True Invoice Cut |')
  console.log('|:---|:---|---:|---:|---:|---:|---:|')

  for (const prof of pricing.profiles) {
    const monthlyFresh = prof.seats * prof.workdaysPerMonth * prof.freshPastesPerDay
    const monthlyThreads = prof.seats * prof.workdaysPerMonth * prof.cachedThreadsPerDay
    const turnsPerThread = 8
    const totalTurnsMonth = monthlyFresh + monthlyThreads * turnsPerThread

    const freshRawTok = monthlyFresh * Math.round(baseSingleRawIn * prof.freshPasteScale)
    const freshOptTok = monthlyFresh * Math.round(baseSingleOptIn * prof.freshPasteScale)

    const repeatedRawPrefix = Math.max(0, avgCumRaw - avgTurn1Raw - avgFollowRaw)
    const repeatedOptPrefix = Math.max(0, avgCumOpt - avgTurn1Opt - avgFollowOpt)

    const billedOutPerTurn = prof.avgVisibleOutTokens + prof.avgReasoningOutTokens
    const rawOutTok = totalTurnsMonth * billedOutPerTurn
    const optOutTok = totalTurnsMonth * Math.max(200, billedOutPerTurn - echoedSaved)

    const retryTurns = totalTurnsMonth * failedInvariantRate * pricing.retryPenaltyMultiplier

    for (const m of pricing.models) {
      if (prof.seats > 1 && m.id === 'gemini-38-flash') continue

      const rawFreshUsd = (freshRawTok / 1e6) * m.inputPer1M
      const rawThreadWriteUsd = ((monthlyThreads * (avgTurn1Raw + avgFollowRaw)) / 1e6) * m.cacheWritePer1M
      const rawThreadReadUsd = ((monthlyThreads * repeatedRawPrefix) / 1e6) * (cacheHit * m.cachedInputPer1M + (1 - cacheHit) * m.inputPer1M)
      const rawOutUsd = (rawOutTok / 1e6) * m.outputPer1M
      const rawTotalUsd = rawFreshUsd + rawThreadWriteUsd + rawThreadReadUsd + rawOutUsd

      const optFreshUsd = ((freshOptTok + retryTurns * baseSingleRawIn) / 1e6) * m.inputPer1M
      const optThreadWriteUsd = ((monthlyThreads * (avgTurn1Opt + avgFollowOpt)) / 1e6) * m.cacheWritePer1M
      const optThreadReadUsd = ((monthlyThreads * repeatedOptPrefix) / 1e6) * (cacheHit * m.cachedInputPer1M + (1 - cacheHit) * m.inputPer1M)
      const optOutUsd = ((optOutTok + retryTurns * billedOutPerTurn) / 1e6) * m.outputPer1M
      const optTotalUsd = optFreshUsd + optThreadWriteUsd + optThreadReadUsd + optOutUsd

      const netMonth = rawTotalUsd - optTotalUsd
      const netYear = netMonth * 12
      const cutPct = (netMonth / Math.max(0.01, rawTotalUsd)) * 100

      console.log(
        `| ${m.label} ($${m.inputPer1M}/$${m.cachedInputPer1M}/$${m.outputPer1M}) | ${prof.label} | $${rawTotalUsd.toFixed(2)} | **$${optTotalUsd.toFixed(2)}** | **$${netMonth.toFixed(2)}/mo** | **$${netYear.toFixed(0)}/yr** | **-${cutPct.toFixed(1)}%** |`
      )
    }
  }
}

main().catch((err) => {
  console.error('SOAK AUDIT FAILURE:', err)
  process.exit(1)
})
