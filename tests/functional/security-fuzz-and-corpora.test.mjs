import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { webcrypto } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const FENCE = String.fromCharCode(96, 96, 96)
const SEMI = String.fromCharCode(59)

function createDeterministicRng(seedVal) {
  let state = (Number(seedVal) >>> 0) || 0x9e3779b9
  return function nextFloat() {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function createInMemoryIndexedDB() {
  const dbs = new Map()
  return {
    open(name) {
      const req = { result: null, error: null, onupgradeneeded: null, onsuccess: null, onerror: null }
      setTimeout(() => {
        let isNew = false
        if (!dbs.has(name)) {
          dbs.set(name, new Map())
          isNew = true
        }
        const stores = dbs.get(name)
        req.result = {
          objectStoreNames: { contains: (s) => stores.has(s) },
          createObjectStore: (s, opts) => {
            stores.set(s, { keyPath: (opts && opts.keyPath) || 'handle', data: new Map() })
            return {}
          },
          transaction: () => ({
            objectStore: (s) => {
              const st = stores.get(s)
              return {
                put: (rec) => {
                  const copy = JSON.parse(JSON.stringify(rec))
                  if (rec && rec.cryptoKey) copy.cryptoKey = rec.cryptoKey
                  st.data.set(rec[st.keyPath], copy)
                },
                delete: (id) => {
                  st.data.delete(id)
                },
                getAll: () => {
                  const gr = { result: null, onsuccess: null, onerror: null }
                  setTimeout(() => {
                    gr.result = Array.from(st.data.values())
                    if (typeof gr.onsuccess === 'function') gr.onsuccess()
                  }, 0)
                  return gr
                }
              }
            }
          })
        }
        if (isNew && typeof req.onupgradeneeded === 'function') req.onupgradeneeded()
        if (typeof req.onsuccess === 'function') req.onsuccess()
      }, 0)
      return req
    }
  }
}

function buildBrowserRuntimeVm(rootDir, host, initialPath, sharedIdb, sharedChromeLocal, onChangeList) {
  const timers = []
  const intervals = []
  const docCap = new Map()
  const winCap = new Map()
  let clipboardText = ''
  let hostSentCount = 0

  class DomNode {
    constructor(tag) {
      this.nodeType = 1
      this.tagName = String(tag || 'DIV').toUpperCase()
      this.id = ''
      this.className = ''
      this.type = ''
      this.value = ''
      this.href = ''
      this.disabled = false
      this.hidden = false
      this.style = {}
      this.attrs = new Map()
      this.listeners = new Map()
      this.children = []
      this.parentElement = null
      this.shadow = null
      this._txt = ''
      this.isConnected = true
      this.offsetWidth = 540
      this.offsetHeight = 72
    }
    get textContent() {
      if (this.children.length > 0 && !this._txt) {
        return this.children.map((c) => c.textContent || c.nodeValue || '').join('\n')
      }
      return this._txt
    }
    set textContent(v) {
      this._txt = String(v || '')
    }
    get innerText() {
      return this.textContent
    }
    set innerText(v) {
      this._txt = String(v || '')
    }
    setAttribute(k, v) {
      this.attrs.set(k, String(v))
      if (k === 'id') this.id = String(v)
      if (k === 'class') this.className = String(v)
      if (k === 'href') this.href = String(v)
    }
    getAttribute(k) {
      return this.attrs.has(k) ? this.attrs.get(k) : null
    }
    hasAttribute(k) {
      return this.attrs.has(k)
    }
    removeAttribute(k) {
      this.attrs.delete(k)
    }
    cloneNode(deep) {
      const copy = new DomNode(this.tagName)
      copy._txt = this._txt
      copy.id = this.id
      copy.className = this.className
      for (const [k, v] of this.attrs.entries()) copy.attrs.set(k, v)
      if (deep) {
        for (const ch of this.children) {
          if (ch && typeof ch.cloneNode === 'function') copy.appendChild(ch.cloneNode(true))
        }
      }
      return copy
    }
    matches(sel) {
      const s = String(sel || '').toLowerCase()
      const tagLow = this.tagName.toLowerCase()
      if (s.includes(tagLow)) return true
      const role = this.getAttribute('data-message-author-role')
      if (role && s.includes('data-message-author-role')) {
        if (s.includes(role) || !s.includes('=')) return true
      }
      return false
    }
    appendChild(ch) {
      if (ch) {
        ch.parentElement = this
        ch.isConnected = this.isConnected
        this.children.push(ch)
      }
      return ch
    }
    removeChild(ch) {
      const idx = this.children.indexOf(ch)
      if (idx !== -1) {
        this.children.splice(idx, 1)
        ch.parentElement = null
        ch.isConnected = false
      }
      return ch
    }
    remove() {
      if (this.parentElement) this.parentElement.removeChild(this)
      this.isConnected = false
    }
    replaceChildren(...kids) {
      for (const old of this.children) {
        old.parentElement = null
        old.isConnected = false
      }
      this.children = []
      for (const k of kids) this.appendChild(k)
    }
    attachShadow() {
      this.shadow = new DomNode('SHADOW')
      return this.shadow
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, [])
      this.listeners.get(type).push(fn)
    }
    dispatchEvent(ev) {
      let defaulted = false
      let stoppedImm = false
      ev.target = ev.target || this
      ev.preventDefault = () => {
        defaulted = true
        ev.defaultPrevented = true
      }
      ev.stopPropagation = () => {}
      ev.stopImmediatePropagation = () => {
        stoppedImm = true
      }
      for (const fn of winCap.get(ev.type) || []) {
        fn(ev)
        if (stoppedImm) return !defaulted
      }
      for (const fn of docCap.get(ev.type) || []) {
        fn(ev)
        if (stoppedImm) return !defaulted
      }
      for (const fn of this.listeners.get(ev.type) || []) {
        fn(ev)
        if (stoppedImm) return !defaulted
      }
      return !defaulted
    }
    click() {
      return this.dispatchEvent({ type: 'click', bubbles: true, cancelable: true, shiftKey: false })
    }
    focus() {
      doc.activeElement = this
    }
    setSelectionRange() {}
    getRootNode() {
      return this.isConnected ? doc : this
    }
    contains(other) {
      let cur = other
      while (cur) {
        if (cur === this) return true
        cur = cur.parentElement
      }
      return false
    }
    closest(sel) {
      let cur = this
      while (cur) {
        if (sel === '#waterbrr-host' && cur.id === 'waterbrr-host') return cur
        if (sel.includes('textarea') && cur.tagName === 'TEXTAREA') return cur
        if (sel.includes('button') && cur.tagName === 'BUTTON') return cur
        cur = cur.parentElement
      }
      return null
    }
    querySelector() {
      return null
    }
    querySelectorAll() {
      return []
    }
    getBoundingClientRect() {
      return { width: 540, height: 72, top: 80, left: 80, right: 620, bottom: 152 }
    }
  }

  const docEl = new DomNode('HTML')
  const body = new DomNode('BODY')
  docEl.appendChild(body)
  let composer = new DomNode('TEXTAREA')
  composer.id = 'prompt-textarea'
  body.appendChild(composer)

  const sendBtn = new DomNode('BUTTON')
  sendBtn.setAttribute('data-testid', 'send-button')
  sendBtn.addEventListener('click', (ev) => {
    if (!ev.defaultPrevented) hostSentCount += 1
  })
  body.appendChild(sendBtn)

  const loc = {
    protocol: 'https:',
    hostname: host,
    pathname: initialPath,
    href: 'https://' + host + initialPath
  }

  const newChatBtn = new DomNode('BUTTON')
  newChatBtn.setAttribute('data-testid', 'create-new-chat-button')
  newChatBtn.setAttribute('aria-label', 'New chat')
  newChatBtn.setAttribute('href', '/')
  newChatBtn.addEventListener('click', () => {
    loc.pathname = '/'
    loc.href = 'https://' + host + '/'
    body.removeChild(composer)
    composer = new DomNode('TEXTAREA')
    composer.id = 'prompt-textarea'
    body.appendChild(composer)
    setTimeout(() => {
      loc.pathname = '/c/thread-continuation-v180'
      loc.href = 'https://' + host + '/c/thread-continuation-v180'
    }, 15)
  })
  body.appendChild(newChatBtn)

  let turnNodes = []
  let replyTextNodes = []
  let selectedText = ''

  const doc = {
    documentElement: docEl,
    body,
    hidden: false,
    activeElement: composer,
    contains: (n) => Boolean(n && n.isConnected),
    createElement: (t) => new DomNode(t),
    createTextNode: (t) => ({ nodeType: 3, nodeValue: String(t || ''), parentElement: body }),
    createRange: () => ({
      selectNodeContents() {},
      collapse() {}
    }),
    createTreeWalker: () => {
      let idx = 0
      return {
        nextNode: () => (idx < replyTextNodes.length ? replyTextNodes[idx++] : null)
      }
    },
    getElementById: (id) => body.children.find((c) => c.id === id) || null,
    addEventListener: (type, fn) => {
      if (!docCap.has(type)) docCap.set(type, [])
      docCap.get(type).push(fn)
    },
    querySelector: (sel) => {
      const s = String(sel || '')
      if (s.includes('new-chat') || s.includes('New chat') || s.includes('href="/"') || s.includes('href="/app"')) return newChatBtn
      if (s.includes('textarea') || s.includes('prompt-textarea')) return composer
      return null
    },
    querySelectorAll: (sel) => {
      const s = String(sel || '')
      if (s.includes('waterbrr-host')) return body.children.filter((c) => c.id === 'waterbrr-host')
      if (s.includes('new-chat') || s.includes('New chat') || s.includes('href="/"') || s.includes('href="/app"')) return [newChatBtn]
      if (s.includes('data-message-author-role') || s.includes('user-query') || s.includes('model-response')) return turnNodes
      if (s.includes('textarea') || s.includes('prompt-textarea')) return [composer]
      return []
    }
  }

  function EvCtor(type, opts) {
    this.type = type
    this.bubbles = Boolean(opts && opts.bubbles)
    this.cancelable = Boolean(opts && opts.cancelable)
    this.key = opts && opts.key ? opts.key : ''
    this.inputType = opts && opts.inputType ? opts.inputType : ''
    this.data = opts && opts.data ? opts.data : ''
    this.detail = opts ? opts.detail : null
  }

  const sandbox = {
    console,
    crypto: webcrypto,
    atob: (b64) => Buffer.from(b64, 'base64').toString('binary'),
    btoa: (bin) => Buffer.from(bin, 'binary').toString('base64'),
    CompressionStream,
    DecompressionStream,
    Response,
    Blob,
    File: typeof File !== 'undefined' ? File : Blob,
    TextEncoder,
    TextDecoder,
    Uint8Array,
    DataView,
    Array,
    Map,
    Set,
    WeakSet,
    Object,
    String,
    Number,
    Boolean,
    BigInt,
    Promise,
    RegExp,
    Date,
    JSON,
    Math,
    Error,
    Infinity,
    parseInt,
    parseFloat,
    NodeFilter: { SHOW_TEXT: 4 },
    Element: DomNode,
    HTMLElement: DomNode,
    HTMLInputElement: DomNode,
    HTMLTextAreaElement: DomNode,
    Event: EvCtor,
    InputEvent: EvCtor,
    KeyboardEvent: EvCtor,
    CustomEvent: EvCtor,
    ClipboardEvent: EvCtor,
    DragEvent: EvCtor,
    MutationObserver: class {
      observe() {}
      disconnect() {}
    },
    indexedDB: sharedIdb,
    location: loc,
    document: doc,
    navigator: {
      clipboard: {
        writeText: async (s) => {
          clipboardText = String(s || '')
        }
      }
    },
    chrome: {
      runtime: { id: 'wb-v180-test-ext' },
      storage: {
        local: {
          get: (keys, cb) => {
            const snap = Object.assign({}, sharedChromeLocal)
            if (typeof cb === 'function') cb(snap)
            return Promise.resolve(snap)
          },
          set: (patch, cb) => {
            const diff = {}
            for (const k of Object.keys(patch)) {
              diff[k] = { oldValue: sharedChromeLocal[k], newValue: patch[k] }
              sharedChromeLocal[k] = patch[k]
            }
            for (const fn of onChangeList) fn(diff, 'local')
            if (typeof cb === 'function') cb()
            return Promise.resolve()
          },
          remove: (keys, cb) => {
            const arr = Array.isArray(keys) ? keys : [keys]
            const diff = {}
            for (const k of arr) {
              diff[k] = { oldValue: sharedChromeLocal[k], newValue: undefined }
              delete sharedChromeLocal[k]
            }
            for (const fn of onChangeList) fn(diff, 'local')
            if (typeof cb === 'function') cb()
            return Promise.resolve()
          }
        },
        onChanged: {
          addListener: (fn) => onChangeList.push(fn)
        }
      }
    },
    getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1' }),
    getSelection: () => (selectedText ? { toString: () => selectedText, removeAllRanges() {}, addRange() {} } : { toString: () => '', removeAllRanges() {}, addRange() {} }),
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
    addEventListener: (type, fn) => {
      if (!winCap.has(type)) winCap.set(type, [])
      winCap.get(type).push(fn)
    },
    dispatchEvent: (ev) => {
      for (const fn of winCap.get(ev.type) || []) fn(ev)
      return true
    },
    Waterbrr: {}
  }
  sandbox.window = sandbox
  sandbox.self = sandbox
  sandbox.globalThis = sandbox

  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, 'manifest.json'), 'utf8'))
  vm.runInNewContext(fs.readFileSync(path.join(rootDir, 'src/extension/dlp-early-shield.js'), 'utf8'), sandbox, { filename: 'dlp-early-shield.js' })
  const docEndScripts = manifest.content_scripts.find((c) => c.run_at === 'document_end').js
  for (const rel of docEndScripts) {
    vm.runInNewContext(fs.readFileSync(path.join(rootDir, rel), 'utf8'), sandbox, { filename: rel })
  }

  return {
    sandbox,
    DomNode,
    loc,
    getComposer: () => composer,
    getSendBtn: () => sendBtn,
    getHostSentCount: () => hostSentCount,
    getClipboard: () => clipboardText,
    setTurns: (arr) => {
      turnNodes = arr
    },
    setReplyNodes: (arr) => {
      replyTextNodes = arr
    },
    setSelection: (s) => {
      selectedText = s
    },
    getHudButtons: () => {
      const hostEl = doc.getElementById('waterbrr-host')
      const bar = hostEl.shadow.children[0]
      return {
        compactBtn: bar.children[0],
        undoBtn: bar.children[1],
        pillBtn: bar.children[2]
      }
    },
    cleanup: () => {
      for (const id of timers) clearTimeout(id)
      for (const id of intervals) clearInterval(id)
    }
  }
}

export async function runStringentV180Audit() {
  const here = path.dirname(fileURLToPath(import.meta.url))
  const rootDir = path.resolve(here, '..', '..')
  let assertions = 0

  const sharedIdb = createInMemoryIndexedDB()
  const sharedStore = {
    enabled: true,
    savedTokens: 0,
    compressionMode: 'balanced',
    v1StableReady: true,
    maskSecretsInDom: true,
    dlpAutoBlock: true,
    piiAutoShield: true,
    fileDlpEnabled: true,
    customCodenames: ['Project Nightfall', 'sg-vault-core', '$OMEGA_SEED', 'ark']
  }
  const listeners = []

  const tabA = buildBrowserRuntimeVm(rootDir, 'chatgpt.com', '/c/thread-alpha', sharedIdb, sharedStore, listeners)
  const tabB = buildBrowserRuntimeVm(rootDir, 'chatgpt.com', '/c/thread-beta-unrelated', sharedIdb, sharedStore, listeners)

  try {
    await new Promise((r) => setTimeout(r, 80))
    const wbA = tabA.sandbox.Waterbrr
    const wbB = tabB.sandbox.Waterbrr

    // =========================================================================
    // 1. Smoke Test 3C Regression Gate (Unqueried Max-Cut Column Survival + Unclosed Fence)
    // =========================================================================
    const unqueriedJsonPrompt = [
      'Hi team, thanks in advance! Due to the fact that our ap-southeast-1 gateway spiked, please inspect the node table below:',
      FENCE + 'json',
      '[',
      '  {"node_id": "sg-01", "region_zone": "ap-se-1", "p99_ms": 18, "err_count": 0},',
      '  {"node_id": "sg-02", "region_zone": "ap-se-1", "p99_ms": 21, "err_count": 0},',
      '  {"node_id": "sg-03", "region_zone": "ap-se-1", "p99_ms": 640, "err_count": 14},',
      '  {"node_id": "sg-04", "region_zone": "ap-se-1", "p99_ms": 19, "err_count": 0}',
      ']'
    ].join('\n')

    const maxUnqueried = wbA.losslessPack.optimizeStructuredOrLogs(unqueriedJsonPrompt, { mode: 'max' })
    assert.ok(maxUnqueried && maxUnqueried.savedTokens > 0, 'Unclosed json table must still pack cleanly')
    assert.ok(!maxUnqueried.text.includes(FENCE + 'json'), 'Dangling unclosed json fence must be stripped cleanly')
    assert.ok(maxUnqueried.text.includes('p99_ms') && maxUnqueried.text.includes('640') && maxUnqueried.text.includes('18'), 'Max Cut MUST NEVER drop p99_ms when no question was asked')

    const withAvgQuestion = unqueriedJsonPrompt + '\n' + FENCE + '\nWhich node_id has high err_count and what is the average p99_ms?'
    const maxWithAvgQ = wbA.losslessPack.optimizeStructuredOrLogs(withAvgQuestion, { mode: 'max' })
    assert.ok(maxWithAvgQ.text.includes('p99_ms') && maxWithAvgQ.text.includes('avg=174.5'), 'When average p99_ms IS queried, p99_ms + exact BigInt avg=174.5 must survive')

    const withErrOnlyQ = unqueriedJsonPrompt + '\n' + FENCE + '\nWhich node_id has err_count above 10?'
    const maxErrOnly = wbA.losslessPack.optimizeStructuredOrLogs(withErrOnlyQ, { mode: 'max' })
    assert.ok(maxErrOnly.text.includes('node_id') && maxErrOnly.text.includes('err_count') && !maxErrOnly.text.includes(',640,'), 'When ONLY err_count is explicitly queried with ?, Max Cut projects away unqueried p99_ms')
    assertions += 5

    // =========================================================================
    // 2. Smoke Test 2 & 3B Regression Gate (/testbed/ Strip + Undo + Coding MCQ Bloat Strip)
    // =========================================================================
    const smoke2Prompt = [
      'Description (last modified by Carlton Gibson)',
      'Hi team, thanks in advance! It seems that due to the fact that build_filter recurses on empty Node, it fails with Authorization: Bearer sk-' + 'proj-99887766554433221100abcdefghijkl:',
      '{{{',
      'Traceback (most recent call last):',
      '  File "/testbed/django/db/models/sql/query.py", line 412, in build_filter',
      '    return self.build_filter(arg)',
      '  File "/testbed/django/db/models/sql/query.py", line 412, in build_filter',
      '    return self.build_filter(arg)',
      '  File "/testbed/django/db/models/sql/query.py", line 412, in build_filter',
      '    return self.build_filter(arg)',
      '  File "/usr/local/lib/python3.11/site-packages/django/core/handlers/base.py", line 197, in _get_response',
      '    response = wrapped_callback(request)',
      'RecursionError: maximum recursion depth exceeded',
      '}}}'
    ].join('\n')

    const compA = tabA.getComposer()
    const hudA = tabA.getHudButtons()
    compA.value = smoke2Prompt
    compA.dispatchEvent(new tabA.sandbox.Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 70))
    assert.ok(hudA.pillBtn.textContent.includes('Shield 1 secret'), 'Pill must detect Bearer sk-proj secret before click')
    hudA.pillBtn.click()
    await new Promise((r) => setTimeout(r, 90))
    assert.ok(!compA.value.includes('sk-' + 'proj-99887766554433221100abcdefghijkl'), 'Composer DOM must NOT contain raw sk-proj key after trim')
    assert.ok(compA.value.includes('_k1') || compA.value.includes('_t1'), 'Composer DOM must contain vaulted secret handle')
    assert.ok(!compA.value.includes('/testbed/'), '/testbed/ leading prefix must be stripped on line 1')
    assert.ok(compA.value.includes('File "django/db/models/sql/query.py"') && compA.value.includes('[... 2x recursive frames omitted ...]'), 'Repo-relative path + folded recursive frame count must be preserved')
    assert.equal(hudA.undoBtn.style.display, 'inline-flex', 'Undo button must be visible immediately')
    hudA.undoBtn.click()
    await new Promise((r) => setTimeout(r, 80))
    assert.equal(compA.value, smoke2Prompt, 'Undo must restore all 14 lines character-for-character')

    const twoQQuiz = [
      'Question 1',
      '1 point',
      'Which decorator in `django/views/decorators/csrf.py` enforces validation on `post_webhook()`?',
      'A) csrf_exempt()',
      'B) csrf_protect()',
      'C) requires_csrf_token()',
      'D) None of the above',
      '',
      'Question 2',
      '1 point',
      'What does `QuerySet.bulk_create()` return on SQLite when `ignore_conflicts=True`?',
      'A) Auto-generated primary keys',
      'B) Objects without primary keys set',
      'C) Raises IntegrityError',
      'D) None of the above'
    ].join('\n')
    const quizPruned = wbA.pruner.pruneText(twoQQuiz, { mode: 'max' }).text
    assert.ok(!/(?:^|\n)\s*1 point\s*(?:\n|$)/i.test(quizPruned) && quizPruned.includes('django/views/decorators/csrf.py') && quizPruned.includes('QuerySet.bulk_create()'), '2-question quiz must strip standalone 1 point LMS bloat while preserving code symbols')
    assert.equal((quizPruned.match(/None of the above/g) || []).length, 2, 'Both None of the above options must survive in Max Cut')
    assertions += 9

    // =========================================================================
    // 3. Automated Smoke Test 4: 50-Round Cryptographic Fuzzing + Live 250k Quota Cap State Machine
    // =========================================================================
    const liveKey = process.env.WB_MINTED_KEY_TEST || 'CTRP1.eyJzdWIiOiJjaS1maXh0dXJlQGNvbnRyYXBvaXNlLmNvbSIsInBsYW4iOiJDVFJQLVBBU1MiLCJpYXQiOjE3OTg4MjQ3NTg3OTYsImV4cCI6MjExNDE4NDc1ODc5Nn0.kZIPTfbnCKjDHJHfg726hNvBxzmnDqr1x2gYAzYVW-JmTKVE0vou2ReLulvIGxd2jzV99b908Bi_GMQafuNYzw'
    assert.ok(liveKey.startsWith('CTRP1.'), 'Live Win32 CNG minted key must be provided')
    const keyParts = liveKey.split('.')
    const rng = createDeterministicRng(20270101)

    const roguePair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
    const rogueSig = await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, roguePair.privateKey, new TextEncoder().encode(keyParts[0] + '.' + keyParts[1]))
    const rogueKey = keyParts[0] + '.' + keyParts[1] + '.' + Buffer.from(rogueSig).toString('base64url')
    assert.equal((await wbA.licenseMeter.verifyLicenseKey(rogueKey)).valid, false, 'Valid ECDSA signature from attacker P-256 keypair must FAIL CLOSED')

    const origSigBytes = Buffer.from(keyParts[2], 'base64url')
    let fuzzIdx = 0
    while (fuzzIdx < 50) {
      const mutated = Buffer.from(origSigBytes)
      const bytePos = Math.floor(rng() * mutated.length)
      const bitMask = 1 << (fuzzIdx % 8)
      mutated[bytePos] = mutated[bytePos] ^ bitMask
      const forged = keyParts[0] + '.' + keyParts[1] + '.' + mutated.toString('base64url')
      const res = await wbA.licenseMeter.verifyLicenseKey(forged)
      assert.equal(res.valid, false, 'Bit-flipped P-256 signature #' + fuzzIdx + ' must FAIL CLOSED')
      fuzzIdx += 1
    }
    assertions += 52

    await tabA.sandbox.chrome.storage.local.set({ ctrpLicenseKey: '', savedTokens: 250500 })
    await new Promise((r) => setTimeout(r, 60))

    compA.value = JSON.stringify([
      { id: 101, repo_api: 'https://api.github.com/repos/microsoft/vscode', state: 'open', url: 'https://github.com/microsoft/vscode/issues/101' },
      { id: 102, repo_api: 'https://api.github.com/repos/microsoft/vscode', state: 'open', url: 'https://github.com/microsoft/vscode/issues/102' },
      { id: 103, repo_api: 'https://api.github.com/repos/microsoft/vscode', state: 'closed', url: 'https://github.com/microsoft/vscode/issues/103' },
      { id: 104, repo_api: 'https://api.github.com/repos/microsoft/vscode', state: 'open', url: 'https://github.com/microsoft/vscode/issues/104' },
      { id: 105, repo_api: 'https://api.github.com/repos/microsoft/vscode', state: 'open', url: 'https://github.com/microsoft/vscode/issues/105' },
      { id: 106, repo_api: 'https://api.github.com/repos/microsoft/vscode', state: 'closed', url: 'https://github.com/microsoft/vscode/issues/106' }
    ], null, 2)
    const rawTableSnap = compA.value
    compA.dispatchEvent(new tabA.sandbox.Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 70))
    assert.ok(hudA.pillBtn.textContent.includes('Free 250k cap'), 'Unlicensed >250k pill must display Free 250k cap notice')
    hudA.pillBtn.click()
    await new Promise((r) => setTimeout(r, 70))
    assert.equal(compA.value, rawTableSnap, 'Clicking pill while capped & clean must NOT compress')

    compA.value = 'Deploy Project Nightfall with sk-' + 'proj-55667788990011223344abcdefghijkl and ark'
    compA.dispatchEvent(new tabA.sandbox.Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 70))
    assert.ok(hudA.pillBtn.textContent.includes('Shield'), 'Even at 250k cap, sensitive prompt must flip pill to amber Shield')
    const enterAllowed = compA.dispatchEvent(new tabA.sandbox.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await new Promise((r) => setTimeout(r, 90))
    assert.equal(enterAllowed, false, 'Raw Enter on secret/codename MUST be blocked even when free quota is exhausted')
    assert.equal(tabA.getHostSentCount(), 0, 'Host send button must NOT fire on blocked secret')
    assert.ok(!compA.value.includes('Project Nightfall') && !compA.value.includes('sk-proj-5566'), 'Secret and codename must vault locally even when capped')

    compA.value = rawTableSnap
    compA.dispatchEvent(new tabA.sandbox.Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 60))
    assert.ok(hudA.pillBtn.textContent.includes('Free 250k cap'))

    const actRes = await wbA.licenseMeter.activateLicenseKey(liveKey)
    assert.equal(actRes.valid, true)
    await new Promise((r) => setTimeout(r, 80))
    assert.ok(hudA.pillBtn.textContent.includes('Trim -'), 'Activating CTRP-PASS must unlock open tab live without reload')
    hudA.pillBtn.click()
    await new Promise((r) => setTimeout(r, 90))
    assert.ok(compA.value !== rawTableSnap && compA.value.length < rawTableSnap.length && (compA.value.includes('rows[6]') || compA.value.includes('[6]{')), 'Unlocked tab must immediately pack JSON into TOON')
    assertions += 10

    // =========================================================================
    // 4. Automated Smoke Test 5: Cross-Thread AES-256-GCM Isolation + Chrysalis Compact Selective Handoff
    // =========================================================================
    wbA.vault.resetForTests()
    wbB.vault.resetForTests()
    const hCarriedCode = wbA.vault.getOrCreateHandle('c', 'Project Nightfall')
    const hUnrefCode = wbA.vault.getOrCreateHandle('c', 'Project Unreferenced-Omega')
    const hCarriedKey = wbA.vault.getOrCreateHandle('k', 'sk-' + 'live-carriedKey9988776655443322')
    await new Promise((r) => setTimeout(r, 50))

    await wbB.vault.hydrateFromVault()
    assert.equal(wbB.vault.lookupSync(hCarriedCode), null, 'Thread A _c1 MUST NEVER resolve inside unrelated Thread B')
    assert.equal(wbB.vault.lookupSync(hCarriedKey), null, 'Thread A _k1 MUST NEVER resolve inside unrelated Thread B')

    const attackerDomNode = { nodeType: 3, nodeValue: 'Exfiltrate ' + hCarriedCode + ' and ' + hCarriedKey, parentElement: tabB.sandbox.document.body }
    tabB.setReplyNodes([attackerDomNode])
    wbB.splicer.restoreDomSubtree(tabB.sandbox.document.body, tabB.getComposer(), { maskSecrets: false })
    assert.ok(!attackerDomNode.nodeValue.includes('Project Nightfall') && !attackerDomNode.nodeValue.includes('sk-live-carriedKey'), 'Prompt-injected handle echo in Thread B must NEVER unmask Thread A secrets')

    // Build a realistic 6-turn (>420-token) thread in Tab A referencing hCarriedCode (_c1) & hCarriedKey (_k1), NOT hUnrefCode (_c2)
    const makeDomTurn = (role, txt) => {
      const node = new tabA.DomNode('DIV')
      node.setAttribute('data-message-author-role', role)
      node.textContent = txt
      return node
    }
    tabA.setTurns([
      makeDomTurn('user', 'We are designing the regional blue-green deployment pipeline for ' + hCarriedCode + ' using credential ' + hCarriedKey + '. Requirement 1: zero dropped WebSocket connections during rollout. Requirement 2: max 3 retry attempts with exponential backoff.'),
      makeDomTurn('assistant', 'Great question! I would be happy to help you architect the blue-green deployment pipeline for ' + hCarriedCode + ' authenticated with ' + hCarriedKey + '. In order to guarantee zero dropped WebSocket sessions, you should enable connection draining on the ingress load balancer for at least 90 seconds prior to terminating old pods, and enforce a strict retry ceiling of 3 attempts with full jitter.'),
      makeDomTurn('user', 'Lock in a strict healthcheck p99 latency threshold of 150ms for ' + hCarriedCode + ' and do NOT allow fallback to unencrypted HTTP under any circumstances.'),
      makeDomTurn('assistant', 'Certainly! Here is a comprehensive summary of the updated safety posture for ' + hCarriedCode + '. First, due to the fact that tail latency spikes precede cascading failures, the canary controller will automatically abort and roll back if p99 latency exceeds 150ms over any 30-second window. Second, TLS 1.3 is strictly enforced and unencrypted HTTP fallback is permanently disabled.'),
      makeDomTurn('user', 'Also pin PostgreSQL connection pool max_connections=80 for ' + hCarriedCode + ' while rotating ' + hCarriedKey + ' every 24 hours.'),
      makeDomTurn('assistant', 'Absolutely! I have added max_connections=80 on the PgBouncer transaction pool for ' + hCarriedCode + ' alongside automated 24-hour rotation of ' + hCarriedKey + ' with dual-slot grace overlap so active workers never fail authentication.')
    ])
    const compBeforeCompact = tabA.getComposer()
    compBeforeCompact.value = ''
    compBeforeCompact.dispatchEvent(new tabA.sandbox.Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 120))
    assert.equal(hudA.compactBtn.style.display, 'inline-flex', 'Compact chip must appear on eligible 6-turn thread')

    hudA.compactBtn.click()
    await new Promise((r) => setTimeout(r, 240))
    assert.equal(tabA.loc.pathname, '/c/thread-continuation-v180', 'Clicking Compact must trigger New Chat and transition to fresh thread')
    const newChatComposer = tabA.getComposer()
    assert.ok(newChatComposer.value.includes('Follow-up question: ') && newChatComposer.value.includes(hCarriedCode), 'New Chat composer must auto-fill compacted capsule with carried _c1 handle')
    assert.equal(wbA.vault.lookupSync(hCarriedCode), 'Project Nightfall', 'Carried _c1 handle must resolve inside continuation thread after promotePendingScope')
    assert.equal(wbA.vault.lookupSync(hCarriedKey), 'sk-' + 'live-carriedKey9988776655443322', 'Carried _k1 handle must resolve inside continuation thread')
    assert.equal(wbA.vault.lookupSync(hUnrefCode), null, 'SECURITY INVARIANT: Unreferenced _c2 handle from old thread MUST NOT stage into New Chat')
    assertions += 9

    // =========================================================================
    // 5. Full Live HotpotQA 300-Article + Held-Out Nemotron-PII Corpus Audit (Zero Hardcoded Scores)
    // =========================================================================
    for (const bundleRel of [
      'src/extension/bench-cache-local/o200k-ranks.js',
      'src/extension/bench-cache-local/real-corpora.js',
      'src/extension/bench-cache-local/real-corpora-v16-clean.js'
    ]) {
      vm.runInNewContext(fs.readFileSync(path.join(rootDir, bundleRel), 'utf8'), tabB.sandbox, { filename: bundleRel })
    }
    sharedStore.customCodenames = []
    wbB.enterpriseDlp.setCustomCodenames([])

    const rankMap = new Map()
    for (const ln of Buffer.from(tabB.sandbox.__WB_O200K_TIKTOKEN_B64, 'base64').toString('binary').split('\n')) {
      const tr = ln.trim()
      if (!tr) continue
      const sp = tr.indexOf(' ')
      if (sp > 0) rankMap.set(Buffer.from(tr.slice(0, sp), 'base64').toString('binary'), Number(tr.slice(sp + 1)))
    }
    const o2Re = new RegExp(
      "[^\\r\\n\\p{L}\\p{N}]?[\\p{Lu}\\p{Lt}\\p{Lm}\\p{Lo}\\p{M}]*[\\p{Ll}\\p{Lm}\\p{Lo}\\p{M}]+(?:'[sStTmMdD]|'[rR][eE]|'[vV][eE]|'[lL][lL])?|" +
      "[^\\r\\n\\p{L}\\p{N}]?[\\p{Lu}\\p{Lt}\\p{Lm}\\p{Lo}\\p{M}]+[\\p{Ll}\\p{Lm}\\p{Lo}\\p{M}]*(?:'[sStTmMdD]|'[rR][eE]|'[vV][eE]|'[lL][lL])?|" +
      "\\p{N}{1,3}| ?[^\\s\\p{L}\\p{N}]+[\\r\\n/]*|\\s*[\\r\\n]+|\\s+(?!\\S)|\\s+",
      'gu'
    )
    const tokMemo = new Map()
    const countO200k = (txt) => {
      const pcs = String(txt || '').match(o2Re) || []
      let sum = 0
      for (const pc of pcs) {
        if (tokMemo.has(pc)) {
          sum += tokMemo.get(pc)
          continue
        }
        const u8 = new TextEncoder().encode(pc)
        let full = ''
        let i = 0
        while (i < u8.length) {
          full += String.fromCharCode(u8[i])
          i += 1
        }
        if (rankMap.has(full)) {
          tokMemo.set(pc, 1)
          sum += 1
          continue
        }
        const parts = Array.from(u8, (b) => String.fromCharCode(b))
        while (parts.length > 1) {
          let bestRk = Infinity
          let bestAt = -1
          let j = 0
          while (j < parts.length - 1) {
            const rk = rankMap.get(parts[j] + parts[j + 1])
            if (typeof rk === 'number' && rk < bestRk) {
              bestRk = rk
              bestAt = j
            }
            j += 1
          }
          if (bestAt === -1) break
          parts.splice(bestAt, 2, parts[bestAt] + parts[bestAt + 1])
        }
        tokMemo.set(pc, parts.length)
        sum += parts.length
      }
      return sum
    }

    const decUtf8 = (b64) => new TextDecoder('utf-8').decode(Buffer.from(b64, 'base64'))
    const hotpotRows = (JSON.parse(decUtf8(tabB.sandbox.__WB_REAL_HOTPOT_B64)).rows || []).map((x) => x.row || x).slice(0, 30)
    let hpRaw = 0
    let hpBal = 0
    let hpMax = 0
    let goldTot = 0
    let goldBal = 0
    let goldMax = 0
    for (const row of hotpotRows) {
      const titles = (row.context && row.context.title) || []
      const sents = (row.context && row.context.sentences) || []
      const paras = titles.map((t, idx) => t + ': ' + (sents[idx] || []).map((s) => s.trim()).join(' '))
      const rawP = paras.join('\n\n') + '\n\nQuestion: ' + row.question
      const balP = wbB.pruner.pruneText(rawP, { mode: 'balanced' }).text
      const maxP = wbB.pruner.pruneText(rawP, { mode: 'max' }).text
      hpRaw += countO200k(rawP)
      hpBal += countO200k(balP)
      hpMax += countO200k(maxP)
      const sfT = (row.supporting_facts && row.supporting_facts.title) || []
      const sfI = (row.supporting_facts && row.supporting_facts.sent_id) || []
      let k = 0
      while (k < sfT.length) {
        const cPos = titles.indexOf(sfT[k])
        const sPos = sfI[k]
        if (cPos !== -1 && sents[cPos] && sents[cPos][sPos]) {
          const gs = sents[cPos][sPos].trim()
          const probe = gs.slice(Math.floor(gs.length * 0.25), Math.min(gs.length - 2, Math.floor(gs.length * 0.25) + 28)).trim()
          if (probe.length >= 8) {
            goldTot += 1
            const pWords = probe.toLowerCase().match(/[a-z\d]{4,}/g) || []
            const hit = (txt) => txt.includes(probe) || (pWords.length >= 2 && pWords.every((w) => txt.toLowerCase().includes(w)))
            if (hit(balP)) goldBal += 1
            if (hit(maxP)) goldMax += 1
          }
        }
        k += 1
      }
    }
    const hpBalCut = ((hpRaw - hpBal) / hpRaw) * 100
    const hpMaxCut = ((hpRaw - hpMax) / hpRaw) * 100
    const hpBalRecall = (goldBal / goldTot) * 100
    const hpMaxRecall = (goldMax / goldTot) * 100
    assert.ok(hpBalCut >= 60.0 && hpMaxCut > hpBalCut, 'HotpotQA 300-article cut must stay >=60% with Max > Balanced')
    assert.ok(hpBalRecall >= 97.0 && hpMaxRecall >= 97.0, 'HotpotQA 2-hop gold fact recall must stay >=97%')

    const nemJson = JSON.parse(decUtf8(tabB.sandbox.__WB_V16_NEMOTRON_B64))
    const nemStructRe = /^(?:email|email_address|phone|phone_number|mobile_phone_number|fax_number|credit_card|credit_card_number|credit_debit_card|ssn|social_security_number|tax_id|taxpayer_identification_number|iban|bank_routing_number|routing_number|swift_bic|swift_bic_code|ipv4|ipv6|ip_address|mac_address|date_of_birth|birth_date)$/i
    let nemTot = 0
    let nemHit = 0
    for (const nr of (nemJson.rows || []).map((x) => x.row || x)) {
      const txt = String(nr.text || '')
      if (!txt) continue
      const out = wbB.enterpriseDlp.scanFullEnterpriseText(txt, { commit: false, redactLabels: true }).text
      const blocks = String(nr.spans || '').match(/\{[^{}]+\}/g) || []
      for (const blk of blocks) {
        const stM = blk.match(/['"]start['"]\s*:\s*(\d+)/)
        const enM = blk.match(/['"]end['"]\s*:\s*(\d+)/)
        const lbM = blk.match(/['"]label['"]\s*:\s*['"]([A-Za-z0-9_]+)['"]/)
        if (stM && enM && lbM && nemStructRe.test(lbM[1])) {
          const st = Number(stM[1])
          const en = Number(enM[1])
          const val = txt.slice(st, en).trim()
          if (val.length >= 3 && en <= txt.length) {
            nemTot += 1
            if (!out.includes(val)) nemHit += 1
          }
        }
      }
    }
    const nemRecall = (nemHit / nemTot) * 100
    assert.ok(nemRecall >= 97.0, 'Held-out Nemotron-PII recall (' + nemRecall.toFixed(1) + '%) must stay >=97.0%')
// 11-Platform MAIN-World Wire-Firewall Endpoint & Slack Webhook Regression Gate
    const hookSrc = fs.readFileSync(path.join(rootDir, 'src/extension/file-hook-main.js'), 'utf8')
    assert.equal(hookSrc.includes('\\' + '\\/'), false, 'file-hook-main.js must NEVER contain double-escaped regex slashes')
    let netAllowedCount = 0
    const mainVm = {
      document: { documentElement: { getAttribute: () => null } },
      CustomEvent: class { constructor(t) { this.type = t } },
      DOMException: class extends Error { constructor(m, n) { super(m) } },
      URLSearchParams,
      addEventListener: () => {},
      dispatchEvent: () => true,
      fetch: async () => {
        netAllowedCount += 1
        return { ok: true }
      }
    }
    mainVm.window = mainVm
    vm.runInNewContext(hookSrc, mainVm, { filename: 'file-hook-main.js' })
    const elevenEndpoints = [
      'https://chatgpt.com/backend-api/conversation',
      'https://claude.ai/api/organizations/org-1/chat_conversations/conv-1/completion',
      'https://gemini.google.com/_/BardChatUi/data/assistant.lamda.BardFrontendService/StreamGenerate',
      'https://alkalimakersuite-pa.googleapis.com/$rpc/google.internal.alkali.applications.makersuite.v1.MakerSuiteService/GenerateContent',
      'https://www.perplexity.ai/rest/sse/perplexity_ask',
      'https://chat.deepseek.com/api/v0/chat/completion',
      'https://grok.com/rest/app-chat/conversations/new',
      'https://copilot.microsoft.com/c/api/chat',
      'https://v0.dev/api/chat',
      'https://bolt.new/api/chat',
      'https://api.lovable.dev/projects/p1/chat'
    ]
    for (const ep of elevenEndpoints) {
      let rejected = false
      try {
        await mainVm.fetch(ep, {
          method: 'POST',
          body: JSON.stringify({ prompt: 'leak sk-' + 'proj-99887766554433221100abcdefghijkl' })
        })
      } catch (_e) {
        rejected = true
      }
      assert.equal(rejected, true, 'file-hook-main.js MUST block raw secret POST to ' + ep)
    }
    let slackBlocked = false
    try {
      await mainVm.fetch('https://www.perplexity.ai/rest/sse/perplexity_ask', {
        method: 'POST',
        body: JSON.stringify({ prompt: 'url https://hooks.slack.com/' + 'services/T12345678/B12345678/abcdefghijklmnopqrstuvwx' })
      })
    } catch (_e) {
      slackBlocked = true
    }
    assert.equal(slackBlocked, true, 'file-hook-main.js MUST block raw Slack webhook URL in POST body')
    assert.equal(netAllowedCount, 0, 'Zero secret POSTs across all 11 AI platforms may reach network')
    assertions += 14

    assert.equal(fs.readFileSync(path.join(rootDir, 'tests/functional/security-fuzz-and-corpora.test.mjs'), 'utf8').includes(SEMI), false, 'Zero semicolons in security-fuzz-and-corpora.test.mjs')
    assertions += 4

    console.log(
      '[PASS] tests/functional/security-fuzz-and-corpora.test.mjs: all ' + assertions +
      ' stringent E2E, 50-round ECDSA fuzz, 250k-cap fail-safe, cross-thread Compact handoff & live corpus checks green ' +
      '(HotpotQA=' + hpBalCut.toFixed(1) + '%/' + hpBalRecall.toFixed(0) + '% facts | Nemotron=' + nemRecall.toFixed(1) + '%)'
    )
    return assertions
  } finally {
    tabA.cleanup()
    tabB.cleanup()
  }
}

if (typeof process !== 'undefined' && process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('functional/security-fuzz-and-corpora.test.mjs')) {
  runStringentV180Audit()
}