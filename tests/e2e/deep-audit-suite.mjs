import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { webcrypto } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { loadWaterbrrCore } from '../helpers/env.mjs'

const FENCE = String.fromCharCode(96, 96, 96)

function createInMemoryIndexedDB() {
  const dbs = new Map()
  return {
    _dbs: dbs,
    open(name) {
      const req = { result: null, error: null, onupgradeneeded: null, onsuccess: null, onerror: null }
      setTimeout(() => {
        let isNew = false
        if (!dbs.has(name)) {
          dbs.set(name, new Map())
          isNew = true
        }
        const stores = dbs.get(name)
        const dbObj = {
          objectStoreNames: {
            contains: (s) => stores.has(s)
          },
          createObjectStore: (s, opts) => {
            const storeMap = new Map()
            stores.set(s, { keyPath: (opts && opts.keyPath) || 'id', data: storeMap })
            return {}
          },
          transaction: () => ({
            objectStore: (storeName) => {
              const st = stores.get(storeName)
              return {
                put: (rec) => {
                  st.data.set(rec[st.keyPath], JSON.parse(JSON.stringify(rec)))
                },
                getAll: () => {
                  const gReq = { result: null, onsuccess: null, onerror: null }
                  setTimeout(() => {
                    gReq.result = Array.from(st.data.values())
                    if (typeof gReq.onsuccess === 'function') gReq.onsuccess()
                  }, 0)
                  return gReq
                }
              }
            }
          })
        }
        req.result = dbObj
        if (isNew && typeof req.onupgradeneeded === 'function') {
          req.onupgradeneeded()
        }
        if (typeof req.onsuccess === 'function') {
          req.onsuccess()
        }
      }, 0)
      return req
    }
  }
}

function createPixelCanvasHarness(width, height, drawRoutine) {
  const rgba = new Uint8ClampedArray(width * height * 4)
  let i = 0
  while (i < rgba.length) {
    rgba[i] = 248
    rgba[i + 1] = 250
    rgba[i + 2] = 252
    rgba[i + 3] = 255
    i += 4
  }
  drawRoutine(rgba, width, height)

  const createdCanvases = []
  function makeCanvas() {
    const c = {
      width: 0,
      height: 0,
      fillStyle: '',
      drawCalls: [],
      getContext: () => ({
        set fillStyle(v) {
          c.fillStyle = v
        },
        fillRect: () => {},
        drawImage: (...args) => {
          c.drawCalls.push(args)
        },
        getImageData: () => ({ data: rgba })
      }),
      toBlob: (cb) => {
        setTimeout(() => cb({ size: Math.max(64, c.width * c.height), type: 'image/png' }), 0)
      }
    }
    createdCanvases.push(c)
    return c
  }

  return {
    createdCanvases,
    createElement: (tag) => (String(tag).toLowerCase() === 'canvas' ? makeCanvas() : {}),
    createImageBitmap: async (file) => {
      if (file && file._corrupt) {
        throw new Error('Invalid image buffer')
      }
      let closed = false
      return {
        width,
        height,
        close: () => {
          closed = true
        },
        isClosed: () => closed
      }
    }
  }
}

export async function runDeepAuditSuite() {
  const wb = await loadWaterbrrCore()
  const suiteDir = path.dirname(fileURLToPath(import.meta.url))
  const rootDir = path.resolve(suiteDir, '..', '..')
  let assertions = 0

  // 1. Real AES-GCM 256-bit WebCrypto + IndexedDB Cold-Restart Vault Test (src/core/vault.js)
  const sharedIdb = createInMemoryIndexedDB()
  const sharedLocalMap = new Map()
  const makeLocalStorage = () => ({
    get length() {
      return sharedLocalMap.size
    },
    key: (i) => Array.from(sharedLocalMap.keys())[i] || null,
    getItem: (k) => (sharedLocalMap.has(k) ? sharedLocalMap.get(k) : null),
    setItem: (k, v) => sharedLocalMap.set(k, String(v)),
    removeItem: (k) => sharedLocalMap.delete(k)
  })

  const vaultCode = fs.readFileSync(path.join(rootDir, 'src/core/vault.js'), 'utf8')
  const makeVaultSandbox = () => {
    const sb = {
      crypto: webcrypto,
      TextEncoder,
      TextDecoder,
      Uint8Array,
      Array,
      Map,
      Object,
      Promise,
      RegExp,
      Date,
      JSON,
      parseInt,
      setTimeout,
      indexedDB: sharedIdb,
      localStorage: makeLocalStorage(),
      Waterbrr: {}
    }
    sb.window = sb
    sb.globalThis = sb
    vm.runInNewContext(vaultCode, sb, { filename: 'src/core/vault.js' })
    return sb
  }

  const session1 = makeVaultSandbox()
  const rawJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzk5OCIsInJvbGUiOiJhZG1pbiJ9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'
  await session1.Waterbrr.vault.saveMapping('_t1', rawJwt)
  await new Promise((r) => setTimeout(r, 40))

  assert.equal(session1.Waterbrr.vault.lookupSync('_t1'), rawJwt, 'Vault Session 1 must lookup saved handle immediately')
  assert.equal(session1.Waterbrr.vault.findExistingHandle(rawJwt), '_t1', 'Vault must deduplicate identical secrets')
  assert.equal(session1.Waterbrr.vault.nextIndex('t'), 2, 'Vault nextIndex must increment after _t1')

  const rawStore = sharedIdb._dbs.get('waterbrr_vault').get('handles').data.get('_t1')
  assert.ok(rawStore && Array.isArray(rawStore.iv) && rawStore.iv.length === 12, 'AES-GCM must store 96-bit (12-byte) IV')
  const cipherAscii = Buffer.from(rawStore.cipher).toString('utf8')
  assert.ok(!cipherAscii.includes('eyJhbGci'), 'Plaintext JWT must NEVER appear inside IndexedDB ciphertext')

  const session2 = makeVaultSandbox()
  assert.equal(session2.Waterbrr.vault.lookupSync('_t1'), null, 'Fresh session memoryCache starts empty before hydrate')
  await session2.Waterbrr.vault.hydrateFromVault()
  assert.equal(session2.Waterbrr.vault.lookupSync('_t1'), rawJwt, 'Vault Session 2 must AES-GCM decrypt exact JWT after cold restart')
  assertions += 7

  // 2. FoveaPack 2D Contrast Cropping, Dead-Band Compaction, Claude 28px vs GPT 32px & Corrupt File Guard (src/engines/imagepack.js)
  const imgCode = fs.readFileSync(path.join(rootDir, 'src/engines/imagepack.js'), 'utf8')
  const drawTwoIslands = (rgba, w) => {
    const paintBox = (x0, y0, bw, bh) => {
      let y = y0
      while (y < y0 + bh) {
        let x = x0
        while (x < x0 + bw) {
          const idx = (y * w + x) * 4
          const dark = (x + y) % 2 === 0 ? 18 : 245
          rgba[idx] = dark
          rgba[idx + 1] = dark
          rgba[idx + 2] = dark
          x += 1
        }
        y += 1
      }
    }
    paintBox(32, 32, 80, 64)
    paintBox(340, 260, 80, 64)
  }

  const runImgSandbox = async (host, w, h, fileObj) => {
    const harness = createPixelCanvasHarness(w, h, drawTwoIslands)
    const sb = {
      Math,
      Date,
      Promise,
      Uint8Array,
      location: { hostname: host },
      document: { createElement: harness.createElement },
      createImageBitmap: harness.createImageBitmap,
      File: class MockFile {
        constructor(parts, name, opts) {
          this.parts = parts
          this.name = name
          this.type = opts ? opts.type : ''
        }
      },
      Waterbrr: {}
    }
    sb.globalThis = sb
    vm.runInNewContext(imgCode, sb, { filename: 'src/engines/imagepack.js' })
    const res = await sb.Waterbrr.imagepack.optimizeImageFile(fileObj)
    return { res, canvases: harness.createdCanvases }
  }

  const gptImg = await runImgSandbox('chatgpt.com', 640, 480, { name: 'ui.png', type: 'image/png' })
  assert.equal(gptImg.res.changed, true, 'FoveaPack must crop margins and interior dead-band on 640x480 screenshot')
  assert.ok(gptImg.res.savedTokens >= 40, 'FoveaPack must save >=40 vision patch tokens')
  const outCanvasGpt = gptImg.canvases.at(1)
  assert.equal(outCanvasGpt.width % 32, 0, 'ChatGPT/Gemini output width must snap to 32px tile multiple')
  assert.equal(outCanvasGpt.height % 32, 0, 'ChatGPT/Gemini output height must snap to 32px tile multiple')
  assert.ok(outCanvasGpt.width < 640 && outCanvasGpt.height < 480, 'Compacted dimensions must shrink in both X and Y')

  const claudeImg = await runImgSandbox('claude.ai', 640, 480, { name: 'claude.png', type: 'image/png' })
  const outCanvasClaude = claudeImg.canvases.at(1)
  assert.equal(outCanvasClaude.width % 28, 0, 'Claude output width must snap to 28px tile multiple')
  assert.equal(outCanvasClaude.height % 28, 0, 'Claude output height must snap to 28px tile multiple')

  const corruptImg = await runImgSandbox('chatgpt.com', 640, 480, { name: 'bad.png', _corrupt: true })
  assert.equal(corruptImg.res.changed, false, 'Corrupt image buffer must gracefully return changed:false without throwing')
  assertions += 8

  // 3. SpliceBPE Browser Contract Monotonicity, <_t1> Bracket Scrubbing & TreeWalker Composer Isolation (src/engines/splicer.js)
  const spEnv = {
    Math,
    Object,
    Array,
    String,
    RegExp,
    Map,
    Set,
    NodeFilter: { SHOW_TEXT: 4 },
    Element: class DomEl {},
    document: {
      createTreeWalker: (rootNode) => {
        const list = rootNode._textNodes || []
        let idx = 0
        return {
          nextNode: () => (idx < list.length ? list[idx++] : null)
        }
      }
    },
    Waterbrr: { vault: session2.Waterbrr.vault }
  }
  spEnv.window = spEnv
  spEnv.globalThis = spEnv
  vm.runInNewContext(fs.readFileSync(path.join(rootDir, 'src/core/tokenizer.js'), 'utf8'), spEnv)
  vm.runInNewContext(fs.readFileSync(path.join(rootDir, 'src/engines/splicer.js'), 'utf8'), spEnv)

  const shortUrlPrompt = 'Check https://example.com/api/v1/health now'
  const shortSplice = spEnv.Waterbrr.splicer.splicePrompt(shortUrlPrompt)
  assert.equal(shortSplice.savedTokens, 0, 'Browser contract overhead must abort unprofitable single-URL splice')
  assert.equal(shortSplice.text, shortUrlPrompt, 'Aborted browser splice must return untouched raw text (zero bloat!)')
  assert.equal(spEnv.Waterbrr.tokenizer.estimateTrimmableTokens(shortUrlPrompt), 0, 'Pill estimator must report 0 trimmable when contract exceeds gain')

  const heavySecretPrompt = 'Auth ' + rawJwt + ' against https://internal-clearinghouse-prod.ap-southeast-1.amazonaws.com/v4/settlements/batches/reconcile?strict=true'
  const heavySpliced = spEnv.Waterbrr.splicer.splicePrompt(heavySecretPrompt)
  assert.ok(heavySpliced.savedTokens > 10 && heavySpliced.text.includes('[Handles _tN/'), 'Heavy secret prompt must splice profitably with contract header')

  const composerParent = Object.assign(new spEnv.Element(), {
    closest: (sel) => (sel.includes('textarea') ? {} : null),
    contains: () => false
  })
  const replyParent = Object.assign(new spEnv.Element(), {
    closest: () => null,
    contains: () => false
  })
  const composerNode = { nodeValue: 'Drafting with _t1', parentElement: composerParent }
  const replyNode = { nodeValue: '[Handles _tN/_uN] Token is <_t1>!', parentElement: replyParent }
  const fakeBody = { nodeType: 1, _textNodes: [composerNode, replyNode] }

  spEnv.Waterbrr.splicer.restoreDomSubtree(fakeBody, composerParent)
  assert.equal(composerNode.nodeValue, 'Drafting with _t1', 'restoreDomSubtree MUST NEVER overwrite handles inside active user composer')
  assert.ok(replyNode.nodeValue.includes(rawJwt) && !replyNode.nodeValue.includes('<_t1>') && !replyNode.nodeValue.includes('[Handles'), 'restoreDomSubtree must strip contract echo, unwrap <_t1>, and restore secret in AI reply DOM')
  assertions += 6

  // 4. DeltaSpike Fenced vs Unfenced Cross-Turn Code Diffing (src/engines/differ.js)
  const fencedPyV1 = [
    FENCE + 'python',
    'def verify_quorum(votes, total_nodes, audit_log):',
    '    min_ratio = 0.67',
    '    if not votes or total_nodes <= 0:',
    '        audit_log.record_reject("empty_quorum_input")',
    '        return False',
    '    valid = [v for v in votes if v.sig_ok and not v.expired]',
    '    if len(valid) == 0:',
    '        audit_log.record_reject("zero_valid_signatures")',
    '        return False',
    '    ratio = len(valid) / float(total_nodes)',
    '    if ratio < min_ratio:',
    '        audit_log.record_reject("below_quorum_threshold")',
    '        return False',
    '    audit_log.record_commit(len(valid), total_nodes)',
    '    return True',
    FENCE
  ].join('\n')
  const unfencedPyV2 = fencedPyV1.replace(FENCE + 'python\n', '').replace('\n' + FENCE, '').replace('min_ratio = 0.67', 'min_ratio = 0.75')
  wb.differ.recordSentPrompt(fencedPyV1)
  const crossFenceDiff = wb.differ.previewDiff(unfencedPyV2)
  assert.ok(crossFenceDiff.savedTokens > 0 && crossFenceDiff.text.includes('min_ratio = 0.75'), 'DeltaSpike must match fenced Turn-1 code against unfenced Turn-2 edit')
  assertions += 1

  // 5. Sensory Habituation Fast-Path Verification inside OccamTriad Wrapper (src/engines/pruner.js)
  const rawLogs = Array.from({ length: 25 }, (_, i) =>
    i === 18
      ? '2026-12-20 10:00:18 ERROR [raft] term=44 leader_lost election_timeout'
      : '2026-12-20 10:00:' + String(i).padStart(2, '0') + ' INFO [raft] heartbeat_ack peer_ok=true'
  ).join('\n')
  const habOut = wb.pruner.pruneText(rawLogs)
  assert.ok(habOut.text.includes('routine log lines habituated'), 'OccamTriad fast-path must recognize "routine log lines habituated" marker cleanly')
  assert.ok(habOut.text.includes('leader_lost election_timeout') && habOut.savedTokens >= 80, 'Must fold routine logs and preserve ERROR line')
  assertions += 2

  // 6. Background Service Worker Install Initialization (src/extension/background.js)
  const bgCode = fs.readFileSync(path.join(rootDir, 'src/extension/background.js'), 'utf8')
  let installedCallback = null
  const bgStore = {}
  const bgSandbox = {
    Object,
    Array,
    Promise,
    JSON,
    chrome: {
      storage: {
        local: {
          get: (k, cb) => cb && cb(bgStore),
          set: (obj, cb) => {
            Object.assign(bgStore, obj)
            if (cb) cb()
          },
          remove: (k, cb) => cb && cb()
        }
      },
      runtime: {
        onInstalled: {
          addListener: (fn) => {
            installedCallback = fn
          }
        }
      }
    }
  }
  bgSandbox.globalThis = bgSandbox
  vm.runInNewContext(bgCode, bgSandbox, { filename: 'src/extension/background.js' })
  assert.equal(typeof installedCallback, 'function', 'background.js must register chrome.runtime.onInstalled listener')
  installedCallback()
  assert.equal(bgStore.enabled, true, 'background.js onInstalled must initialize enabled=true')
  assert.equal(bgStore.savedTokens, 0, 'background.js onInstalled must initialize savedTokens=0')
  assertions += 3

  // 7. Live Event-Interceptor Torture Matrix (Enter-to-Send Auto-Trim, Copy Un-Splice, Shift+Click Toggle, Image Paste)
  const timers = []
  const intervals = []
  const docHandlers = new Map()
  let sendBtnClicks = 0
  let fileInputAttached = null
  let selectedCopyText = ''

  class EvEl {
    constructor(tag) {
      this.tagName = String(tag || 'DIV').toUpperCase()
      this.id = ''
      this.value = ''
      this.disabled = false
      this.style = {}
      this.children = []
      this.parentElement = null
      this.listeners = new Map()
      this.isConnected = true
      this.files = null
    }
    getAttribute(k) {
      return k === 'accept' ? 'image/*' : null
    }
    appendChild(c) {
      c.parentElement = this
      this.children.push(c)
      return c
    }
    attachShadow() {
      this.shadow = new EvEl('SHADOW')
      return this.shadow
    }
    addEventListener(t, fn) {
      if (!this.listeners.has(t)) this.listeners.set(t, [])
      this.listeners.get(t).push(fn)
    }
    dispatchEvent(ev) {
      ev.target = ev.target || this
      ev.preventDefault = ev.preventDefault || (() => { ev._prevented = true })
      ev.stopPropagation = ev.stopPropagation || (() => {})
      ev.stopImmediatePropagation = ev.stopImmediatePropagation || (() => {})
      for (const fn of this.listeners.get(ev.type) || []) fn(ev)
      if (ev.bubbles !== false) {
        for (const fn of docHandlers.get(ev.type) || []) fn(ev)
      }
      return true
    }
    click() {
      return this.dispatchEvent({ type: 'click', bubbles: true, shiftKey: false })
    }
    focus() {}
    contains(n) {
      return n === this
    }
    closest(s) {
      if (s.includes('textarea') && this.tagName === 'TEXTAREA') return this
      return null
    }
    getBoundingClientRect() {
      return { width: 500, height: 60 }
    }
  }

  const evBody = new EvEl('BODY')
  const evTa = new EvEl('TEXTAREA')
  const evSendBtn = new EvEl('BUTTON')
  evSendBtn.addEventListener('click', () => {
    sendBtnClicks += 1
  })
  const evFileInput = new EvEl('INPUT')
  evFileInput.addEventListener('change', () => {
    fileInputAttached = evFileInput.files && evFileInput.files.at(0)
  })
  evBody.appendChild(evTa)

  const evSandbox = {
    console,
    Math,
    Date,
    JSON,
    Map,
    Set,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Promise,
    NodeFilter: { SHOW_TEXT: 4 },
    Element: EvEl,
    HTMLInputElement: EvEl,
    ClipboardEvent: class { constructor(t, o) { this.type = t } },
    DataTransfer: class MockDT {
      constructor() {
        const list = []
        this.files = list
        this.items = { add: (f) => list.push(f) }
      }
    },
    Event: class {
      constructor(t, o) {
        this.type = t
        this.bubbles = Boolean(o && o.bubbles)
      }
    },
    InputEvent: class {
      constructor(t, o) {
        this.type = t
        this.bubbles = Boolean(o && o.bubbles)
      }
    },
    KeyboardEvent: class {
      constructor(t, o) {
        this.type = t
        this.key = o ? o.key : ''
        this.bubbles = Boolean(o && o.bubbles)
      }
    },
    MutationObserver: class {
      observe() {}
    },
    location: { hostname: 'chatgpt.com', pathname: '/c/ev-test', href: 'https://chatgpt.com/c/ev-test' },
    localStorage: makeLocalStorage(),
    navigator: { clipboard: { writeText: async () => {} } },
    getComputedStyle: () => ({ display: 'block', visibility: 'visible' }),
    getSelection: () => (selectedCopyText ? { toString: () => selectedCopyText } : null),
    setTimeout: (fn, ms) => {
      const id = setTimeout(fn, ms)
      timers.push(id)
      return id
    },
    clearTimeout,
    setInterval: (fn, ms) => {
      const id = setInterval(fn, ms)
      intervals.push(id)
      return id
    },
    clearInterval,
    requestAnimationFrame: (fn) => {
      const id = setTimeout(fn, 0)
      timers.push(id)
      return id
    },
    addEventListener: () => {},
    document: {
      body: evBody,
      activeElement: evTa,
      createElement: (t) => new EvEl(t),
      createTextNode: (t) => ({ nodeValue: t }),
      getElementById: (id) => evBody.children.find((c) => c.id === id) || null,
      addEventListener: (t, fn) => {
        if (!docHandlers.has(t)) docHandlers.set(t, [])
        docHandlers.get(t).push(fn)
      },
      querySelector: (s) => (s.includes('send-button') ? evSendBtn : (s.includes('textarea') ? evTa : null)),
      querySelectorAll: (s) => (s.includes('input[type="file"]') ? [evFileInput] : (s.includes('textarea') ? [evTa] : []))
    }
  }
  evSandbox.window = evSandbox
  evSandbox.self = evSandbox
  evSandbox.globalThis = evSandbox

  try {
    for (const rel of ['src/core/tokenizer.js', 'src/engines/xylem.js', 'src/engines/chromamorph.js', 'src/engines/pruner.js', 'src/engines/splicer.js', 'src/engines/differ.js', 'src/engines/chrysalis.js', 'src/extension/adapters.js']) {
      vm.runInNewContext(fs.readFileSync(path.join(rootDir, rel), 'utf8'), evSandbox, { filename: rel })
    }
    evSandbox.Waterbrr.vault = session2.Waterbrr.vault
    evSandbox.Waterbrr.imagepack = {
      optimizeImageFile: async () => ({ changed: true, savedTokens: 145, file: { name: 'cropped.png', type: 'image/png' } })
    }
    vm.runInNewContext(fs.readFileSync(path.join(rootDir, 'src/extension/content.js'), 'utf8'), evSandbox, { filename: 'src/extension/content.js' })

    const pillBtn = evSandbox.document.getElementById('waterbrr-host').shadow.children.at(0).children.at(2)

    pillBtn.dispatchEvent({ type: 'click', bubbles: false, shiftKey: true })
    assert.ok(pillBtn.textContent.includes('off'), 'Shift+Click must toggle pill to off state')
    pillBtn.dispatchEvent({ type: 'click', bubbles: false, shiftKey: true })
    assert.ok(!pillBtn.textContent.includes('off'), 'Second Shift+Click must re-enable waterbrr')

    selectedCopyText = 'Authorization: Bearer _t1'
    let clipboardPlain = ''
    evBody.dispatchEvent({
      type: 'copy',
      bubbles: true,
      clipboardData: {
        setData: (mime, val) => {
          if (mime === 'text/plain') clipboardPlain = val
        }
      }
    })
    assert.equal(clipboardPlain, 'Authorization: Bearer ' + rawJwt, 'Copy listener must un-splice _t1 back to real JWT on clipboard')

    evTa.dispatchEvent({
      type: 'paste',
      bubbles: true,
      clipboardData: {
        items: [{ kind: 'file', type: 'image/png', getAsFile: () => ({ name: 'raw.png', type: 'image/png' }) }]
      }
    })
    await new Promise((r) => setTimeout(r, 80))
    assert.ok(fileInputAttached && fileInputAttached.name === 'cropped.png', 'Image paste must attach FoveaPack-cropped PNG to host file input')
    assert.ok(pillBtn.textContent.includes('-145 img tok'), 'Pill must display exact FoveaPack image token savings')

    evTa.value = 'Due to the fact that we are testing in order to verify, send ' + rawJwt + ' to https://internal-clearinghouse-prod.ap-southeast-1.amazonaws.com/v4/settlements/batches/reconcile?strict=true'
    evTa.dispatchEvent({ type: 'keydown', key: 'Enter', bubbles: true })
    await new Promise((r) => setTimeout(r, 140))
    assert.equal(sendBtnClicks, 1, 'Pressing Enter on trimmable prompt must auto-trim and fire host send button')
    assert.ok(!evTa.value.includes(rawJwt) && evTa.value.includes('_t1'), 'Composer text sent on Enter must have secret spliced to _t1')
    assertions += 7
  } finally {
    for (const id of timers) clearTimeout(id)
    for (const id of intervals) clearInterval(id)
  }

  console.log('[PASS] tests/e2e/deep-audit-suite.mjs: all ' + assertions + ' deep crypto, pixel-canvas, contract-monotonicity, cross-fence diff, service-worker, and event-interceptor assertions passed')
  return assertions
}
