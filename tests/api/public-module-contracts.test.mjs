import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { webcrypto } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const SEMI = String.fromCharCode(59)
const FENCE = String.fromCharCode(96, 96, 96)

function buildSecretToken(tag) {
  return 'sk-' + 'proj-' + String(tag || 'api') + '99887766554433221100abcdefgh'
}

function createContractSandbox(hostStr, pathStr) {
  const timers = []
  const intervals = []
  class StubElement {
    constructor(tag) {
      this.nodeType = 1
      this.tagName = String(tag || 'DIV').toUpperCase()
      this.id = ''
      this.className = ''
      this.value = ''
      this.style = {}
      this.attrs = new Map()
      this.children = []
      this.parentElement = null
      this.isConnected = true
      this._txt = ''
    }
    get textContent() {
      if (this.children.length > 0 && !this._txt) {
        return this.children.map((c) => c.textContent || '').join('\n')
      }
      return this._txt
    }
    set textContent(v) { this._txt = String(v || '') }
    get innerText() { return this.textContent }
    set innerText(v) { this._txt = String(v || '') }
    setAttribute(k, v) {
      this.attrs.set(k, String(v))
      if (k === 'id') this.id = String(v)
    }
    getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null }
    hasAttribute(k) { return this.attrs.has(k) }
    removeAttribute(k) { this.attrs.delete(k) }
    appendChild(c) {
      c.parentElement = this
      c.isConnected = this.isConnected
      this.children.push(c)
      return c
    }
    replaceChildren(...kids) {
      this.children = []
      for (const k of kids) this.appendChild(k)
    }
    getRootNode() { return this.isConnected ? doc : this }
    closest(sel) {
      const s = String(sel || '')
      let cur = this
      while (cur) {
        if (s === '#waterbrr-host' && cur.id === 'waterbrr-host') return cur
        if (s.includes('textarea') && cur.tagName === 'TEXTAREA') return cur
        if (s.includes('contenteditable') && cur.getAttribute('contenteditable') === 'true') return cur
        cur = cur.parentElement
      }
      return null
    }
    querySelector() { return null }
    querySelectorAll() { return [] }
    dispatchEvent() { return true }
    focus() {}
    getBoundingClientRect() { return { width: 520, height: 90 } }
  }

  const docEl = new StubElement('HTML')
  const body = new StubElement('BODY')
  docEl.appendChild(body)

  const doc = {
    documentElement: docEl,
    body,
    activeElement: null,
    contains: (n) => Boolean(n && n.isConnected),
    createElement: (t) => new StubElement(t),
    createTextNode: (t) => ({ nodeType: 3, nodeValue: String(t || '') }),
    createRange: () => ({ selectNodeContents() {}, collapse() {} }),
    querySelectorAll: () => [],
    addEventListener: () => {}
  }

  const store = {}
  const sb = {
    console,
    crypto: webcrypto,
    atob: (b64) => Buffer.from(b64, 'base64').toString('binary'),
    btoa: (bin) => Buffer.from(bin, 'binary').toString('base64'),
    CompressionStream,
    DecompressionStream,
    Response,
    Blob,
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
    URLSearchParams,
    Element: StubElement,
    HTMLElement: StubElement,
    HTMLInputElement: StubElement,
    HTMLTextAreaElement: StubElement,
    Event: class { constructor(t) { this.type = t } },
    InputEvent: class { constructor(t) { this.type = t } },
    CustomEvent: class { constructor(t) { this.type = t } },
    DOMException: class extends Error { constructor(m) { super(m) } },
    MutationObserver: class { observe() {} disconnect() {} },
    location: {
      protocol: 'https:',
      hostname: hostStr || 'chatgpt.com',
      pathname: pathStr || '/c/api-contract-1',
      href: 'https://' + (hostStr || 'chatgpt.com') + (pathStr || '/c/api-contract-1')
    },
    document: doc,
    chrome: {
      runtime: { id: 'wb-api-contract' },
      storage: {
        local: {
          get: (_k, cb) => {
            const cp = Object.assign({}, store)
            if (typeof cb === 'function') cb(cp)
            return Promise.resolve(cp)
          },
          set: (p, cb) => {
            Object.assign(store, p)
            if (typeof cb === 'function') cb()
            return Promise.resolve()
          },
          remove: (_k, cb) => {
            if (typeof cb === 'function') cb()
            return Promise.resolve()
          }
        },
        onChanged: { addListener: () => {} }
      }
    },
    getComputedStyle: () => ({ display: 'block', visibility: 'visible' }),
    getSelection: () => ({ removeAllRanges() {}, addRange() {} }),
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
    addEventListener: () => {},
    dispatchEvent: () => true,
    Waterbrr: {}
  }
  sb.window = sb
  sb.self = sb
  sb.globalThis = sb

  return {
    sb,
    StubElement,
    doc,
    cleanup: () => {
      for (const id of timers) clearTimeout(id)
      for (const id of intervals) clearInterval(id)
    }
  }
}

export async function runPublicModuleContractTests() {
  const here = path.dirname(fileURLToPath(import.meta.url))
  const rootDir = path.resolve(here, '..', '..')
  let checks = 0

  // 1. Manifest V3, Asset Integrity & Enterprise Managed Schema Contracts
  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, 'manifest.json'), 'utf8'))
  assert.equal(manifest.manifest_version, 3, 'Contract: Manifest V3 required')
  const csp = String((manifest.content_security_policy && manifest.content_security_policy.extension_pages) || '')
  assert.ok(csp.includes("connect-src 'none'") && csp.includes("object-src 'none'") && !csp.includes('unsafe-eval'), 'Contract: Strict zero-egress CSP required')
  assert.equal(manifest.host_permissions.length, 13, 'Contract: Exactly 13 host permission patterns covering 11 AI platforms')
  for (const csBlock of manifest.content_scripts) {
    assert.deepEqual(csBlock.matches, manifest.host_permissions, 'Contract: Every content_scripts block must match all 13 host patterns')
    for (const jsRel of csBlock.js) {
      assert.equal(fs.existsSync(path.join(rootDir, jsRel)), true, 'Contract: Missing content_script file ' + jsRel)
    }
  }
  const docEndList = manifest.content_scripts.find((b) => b.run_at === 'document_end').js
  assert.ok(docEndList.indexOf('src/core/vault.js') < docEndList.indexOf('src/core/router.js'), 'Contract: vault.js must load before router.js')
  assert.ok(docEndList.indexOf('src/extension/adapters.js') < docEndList.indexOf('src/extension/content.js'), 'Contract: adapters.js must load before content.js')

  const managedSchemaPath = path.join(rootDir, manifest.storage.managed_schema)
  assert.equal(fs.existsSync(managedSchemaPath), true, 'Contract: managed-schema.json must exist')
  const managedSchema = JSON.parse(fs.readFileSync(managedSchemaPath, 'utf8'))
  assert.equal(managedSchema.type, 'object', 'Contract: managed-schema.json root type must be object')
  const schemaProps = Object.keys(managedSchema.properties || {})
  assert.ok(schemaProps.length >= 3, 'Contract: managed-schema.json must expose enterprise policy properties')
  const validJsonTypes = new Set(['string', 'boolean', 'integer', 'number', 'array', 'object'])
  for (const propKey of schemaProps) {
    assert.equal(validJsonTypes.has(managedSchema.properties[propKey].type), true, 'Contract: Schema property ' + propKey + ' must declare valid JSON Schema type')
  }
  checks += 12 + schemaProps.length

  // 2. Hot-Reload IIFE Idempotency Contract Across All 19 Non-HUD Browser Scripts (Execute Twice in Same Context)
  const envA = createContractSandbox('chatgpt.com', '/c/contract-alpha')
  const envB = createContractSandbox('claude.ai', '/chat/contract-beta')
  try {
    const nonUiScripts = [
      'src/extension/file-hook-main.js',
      'src/extension/dlp-early-shield.js'
    ]
      .concat(docEndList.filter((p) => !p.endsWith('/content.js')))
      .concat(['src/core/private-redact.js'])

    for (const rel of nonUiScripts) {
      vm.runInNewContext(fs.readFileSync(path.join(rootDir, rel), 'utf8'), envA.sb, { filename: rel })
    }
    const objKeysPass1 = Object.keys(envA.sb.Waterbrr).filter((k) => envA.sb.Waterbrr[k] && typeof envA.sb.Waterbrr[k] === 'object').sort()
    assert.ok(objKeysPass1.length >= 12, 'Contract: Waterbrr namespace must register >=12 module objects, got ' + objKeysPass1.length)

    // Execute every script a SECOND time in the exact same V8 context (must throw 0 SyntaxError redeclarations)
    for (const rel of nonUiScripts) {
      vm.runInNewContext(fs.readFileSync(path.join(rootDir, rel), 'utf8'), envA.sb, { filename: rel })
    }
    const objKeysPass2 = Object.keys(envA.sb.Waterbrr).filter((k) => envA.sb.Waterbrr[k] && typeof envA.sb.Waterbrr[k] === 'object').sort()
    assert.deepEqual(objKeysPass2, objKeysPass1, 'Contract: Hot-reloading scripts must preserve identical Waterbrr module registry')

    const requiredNamespaces = [
      'licenseMeter', 'tokenizer', 'enterpriseDlp', 'vault', 'router',
      'xylem', 'losslessPack', 'pruner', 'splicer', 'differ', 'chrysalis', 'adapters'
    ]
    for (const reqNs of requiredNamespaces) {
      assert.equal(typeof envA.sb.Waterbrr[reqNs], 'object', 'Contract: Missing core/engine namespace Waterbrr.' + reqNs)
      const fnCount = Object.keys(envA.sb.Waterbrr[reqNs]).filter((k) => typeof envA.sb.Waterbrr[reqNs][k] === 'function').length
      assert.ok(fnCount >= 1, 'Contract: Waterbrr.' + reqNs + ' must export >=1 callable API function')
    }
    checks += 2 + requiredNamespaces.length * 2

    for (const rel of nonUiScripts) {
      vm.runInNewContext(fs.readFileSync(path.join(rootDir, rel), 'utf8'), envB.sb, { filename: rel })
    }

    const wb = envA.sb.Waterbrr

    // 3. Waterbrr.tokenizer API Contracts (Null-Safety, Determinism, Monotonic Scaling, Multilingual)
    assert.equal(wb.tokenizer.estimateTokens(''), 0)
    assert.equal(wb.tokenizer.estimateTokens(null), 0)
    assert.equal(wb.tokenizer.estimateTokens(undefined), 0)
    const t10 = wb.tokenizer.estimateTokens('alpha beta gamma delta epsilon zeta eta theta iota kappa')
    const t10Repeat = wb.tokenizer.estimateTokens('alpha beta gamma delta epsilon zeta eta theta iota kappa')
    const t100 = wb.tokenizer.estimateTokens('alpha beta gamma delta epsilon zeta eta theta iota kappa '.repeat(10))
    const t500 = wb.tokenizer.estimateTokens('alpha beta gamma delta epsilon zeta eta theta iota kappa '.repeat(50))
    assert.equal(t10, t10Repeat, 'Tokenizer: deterministic across calls')
    assert.ok(t10 > 0 && t10 < t100 && t100 < t500, 'Tokenizer: strictly monotonic with input length')
    for (const intlSample of ['\u4F60\u597D\u4E16\u754C\u6D4B\u8BD5', '\u0645\u0631\u062D\u0628\u0627 \u0628\u0627\u0644\u0639\u0627\u0644\u0645', '\u041F\u0440\u0438\u0432\u0435\u0442 \u043C\u0438\u0440', '\uD83D\uDE80\uD83D\uDD12\u26A1']) {
      const n = wb.tokenizer.estimateTokens(intlSample)
      assert.ok(Number.isInteger(n) && n > 0, 'Tokenizer: non-Latin/emoji sample must yield positive integer')
    }
    checks += 9

    // 4. Waterbrr.vault API Contracts (Prefix Regex, Deduplication, 100-Item Collision Resistance, Origin Isolation)
    wb.vault.resetForTests()
    const hk1 = wb.vault.getOrCreateHandle('k', buildSecretToken('v1'))
    const hk1Dup = wb.vault.getOrCreateHandle('k', buildSecretToken('v1'))
    const ht1 = wb.vault.getOrCreateHandle('t', 'tok-ephemeral-998877665544')
    const he1 = wb.vault.getOrCreateHandle('e', 'cto@contrapoise.com')
    const hc1 = wb.vault.getOrCreateHandle('c', 'Project Nightfall')
    assert.match(hk1, /^_k\d+$/)
    assert.equal(hk1, hk1Dup, 'Vault: identical secret in same thread must return identical handle')
    assert.match(ht1, /^_t\d+$/)
    assert.match(he1, /^_e\d+$/)
    assert.match(hc1, /^_c\d+$/)
    assert.equal(wb.vault.lookupSync('_k999999'), null)
    assert.equal(wb.vault.lookupSync(''), null)
    assert.equal(wb.vault.lookupSync(null), null)
    assert.equal(envB.sb.Waterbrr.vault.lookupSync(hk1), null, 'Vault: handle from chatgpt.com must not resolve in claude.ai context')

    wb.vault.resetForTests()
    const batchHandles = new Set()
    let bIdx = 0
    while (bIdx < 100) {
      batchHandles.add(wb.vault.getOrCreateHandle('k', buildSecretToken('bulk' + bIdx)))
      bIdx += 1
    }
    assert.equal(batchHandles.size, 100, 'Vault: 100 distinct secrets must produce 100 collision-free handles')
    checks += 10

    // 5. Waterbrr.enterpriseDlp API Contracts (Dry-Run Purity vs Commit + Codename Normalization)
    wb.vault.resetForTests()
    wb.enterpriseDlp.setCustomCodenames('  ark , Project Nightfall , ark , Project Nightfall Alpha ')
    const normCodes = wb.enterpriseDlp.getCustomCodenames()
    assert.equal(normCodes[0], 'Project Nightfall Alpha', 'DLP API: getCustomCodenames must sort longest-first')
    assert.equal(normCodes.length, 3, 'DLP API: duplicate ark must be deduplicated')

    const dryProbe = 'Contact dpo@contrapoise.com regarding Project Nightfall Alpha and NRIC S1234567D'
    const fullDry = wb.enterpriseDlp.scanFullEnterpriseText(dryProbe, { commit: false, redactLabels: true })
    assert.ok(!fullDry.text.includes('dpo@contrapoise.com') && !fullDry.text.includes('Project Nightfall Alpha') && !fullDry.text.includes('S1234567D'), 'DLP API: preview scan must detect email, codename & NRIC')
    wb.enterpriseDlp.scanAndProtectPii(dryProbe, { commit: false, vault: wb.vault })
    assert.equal(wb.vault.lookupSync('_e1'), null, 'DLP API: commit=false MUST NOT mutate vault state')
    assert.equal(wb.vault.lookupSync('_c1'), null, 'DLP API: commit=false MUST NOT store codename handle')

    const commitRes = wb.enterpriseDlp.scanAndProtectPii(dryProbe, { commit: true, vault: wb.vault })
    const committedHandles = commitRes.text.match(/_[a-z]\d+/g) || []
    assert.ok(committedHandles.length >= 3 && !commitRes.text.includes('dpo@contrapoise.com') && !commitRes.text.includes('S1234567D'), 'DLP API: commit=true must mint >=3 handles')
    assert.equal(wb.vault.lookupSync(committedHandles[0]) !== null, true, 'DLP API: commit=true must populate vault')
    wb.enterpriseDlp.setCustomCodenames([])
    assert.equal(wb.enterpriseDlp.getCustomCodenames().length, 0)
    checks += 7

    // 6. Waterbrr.licenseMeter API Contracts (Malformed Input Resilience & Parallel Determinism)
    const malformedInputs = [null, undefined, '', '   ', 'CTRP1', 'CTRP1.onlytwo', 'CTRP1.a.b.c', 'CTRP1.!!!.@@@', 'CTRP1.e30.AAAA']
    for (const bad of malformedInputs) {
      const r = await wb.licenseMeter.verifyLicenseKey(bad)
      assert.equal(Boolean(r && r.valid === false), true, 'License API: malformed input must resolve valid=false without throwing')
    }
    const validKey = process.env.WB_MINTED_KEY_TEST || ''
    if (validKey) {
      const parValid = await Promise.all(Array.from({ length: 10 }, () => wb.licenseMeter.verifyLicenseKey(validKey)))
      assert.equal(parValid.every((x) => x.valid === true), true, 'License API: 10 parallel WebCrypto verifications must all succeed')
      checks += 1
    }
    checks += malformedInputs.length

    // 7. Engine Boundary & Adversarial Input Contracts (losslessPack, pruner, differ, xylem)
    const boundaryStrings = ['', '   ', '\n\n\n', 'x', '\uD83D\uDE80', 'a'.repeat(8000)]
    for (const bStr of boundaryStrings) {
      for (const tier of ['safe', 'balanced', 'max']) {
        const lp = wb.losslessPack.optimizeStructuredOrLogs(bStr, { mode: tier })
        assert.ok(lp === null || typeof lp === 'object')
        const pr = wb.pruner.pruneText(bStr, { mode: tier })
        assert.equal(typeof (pr && pr.text), 'string')
      }
      const df = wb.differ.diffAgainst(bStr, bStr, { mode: 'max' })
      assert.ok(df === null || typeof df === 'string' || (df && typeof df.text === 'string'))
      const xy = wb.xylem.sanitizeHtml(bStr)
      assert.equal(typeof xy, 'string')
    }

    const codeA = FENCE + 'js\nfunction alpha() { return 1 }\n' + FENCE
    const codeB = FENCE + 'python\ndef completely_different_beta(x, y):\n    return x * y + 42\n' + FENCE
    const disjointDiff = wb.differ.diffAgainst(codeA, codeB, { mode: 'max' })
    const disjointTxt = disjointDiff === null ? codeB : (typeof disjointDiff === 'string' ? disjointDiff : disjointDiff.text)
    assert.ok(disjointTxt.includes('completely_different_beta') && disjointTxt.includes('x * y + 42'), 'Differ API: unrelated code blocks must remain intact')
    checks += boundaryStrings.length * 8 + 1

    // 8. Waterbrr.adapters 13-Host Registry & Connected-Node Contract
    const expectedHosts = [
      'chatgpt.com', 'chat.openai.com', 'claude.ai', 'gemini.google.com', 'aistudio.google.com',
      'perplexity.ai', 'www.perplexity.ai', 'chat.deepseek.com', 'grok.com',
      'copilot.microsoft.com', 'v0.dev', 'bolt.new', 'lovable.dev'
    ]
    assert.deepEqual(wb.adapters.getSupportedHosts().sort(), expectedHosts.sort(), 'Adapters API: must support all 13 AI hostnames')
    assert.equal(wb.adapters.isDocumentConnectedNode(null), false)
    const detachedNode = new envA.StubElement('DIV')
    detachedNode.isConnected = false
    assert.equal(wb.adapters.isDocumentConnectedNode(detachedNode), false)
    const liveNode = new envA.StubElement('DIV')
    envA.doc.body.appendChild(liveNode)
    assert.equal(wb.adapters.isDocumentConnectedNode(liveNode), true)
    assert.equal(fs.readFileSync(path.join(rootDir, 'tests/api/public-module-contracts.test.mjs'), 'utf8').includes(SEMI), false)
    checks += 5

    console.log('[PASS] tests/api/public-module-contracts.test.mjs: all ' + checks + ' Module API, Manifest/MDM Schema, Hot-Reload Idempotency & Boundary contracts green!')
    return checks
  } finally {
    envA.cleanup()
    envB.cleanup()
  }
}

if (typeof process !== 'undefined' && process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('api/public-module-contracts.test.mjs')) {
  runPublicModuleContractTests()
}