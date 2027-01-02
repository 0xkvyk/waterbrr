import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import { webcrypto } from 'node:crypto'

export async function runV180UpgradeTests() {
  const FileCtor = typeof File !== 'undefined' ? File : Blob
  function MockEv(t, o) {
    this.type = t
    this.bubbles = Boolean(o && o.bubbles)
  }
  const sb = {
    crypto: webcrypto,
    atob: (b64) => Buffer.from(b64, 'base64').toString('binary'),
    btoa: (bin) => Buffer.from(bin, 'binary').toString('base64'),
    CompressionStream,
    DecompressionStream,
    Response,
    Blob,
    File: FileCtor,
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
    DOMException: typeof DOMException !== 'undefined' ? DOMException : Error,
    Infinity,
    parseInt,
    parseFloat,
    setTimeout,
    clearTimeout,
    Element: class MockEl {},
    Event: MockEv,
    InputEvent: MockEv,
    window: null,
    document: {
      activeElement: null,
      querySelectorAll: () => [],
      createElement: (tag) => ({
        tagName: String(tag || 'P').toUpperCase(),
        textContent: '',
        appendChild: () => {}
      })
    },
    getComputedStyle: () => ({ display: 'block', visibility: 'visible' }),
    location: { protocol: 'https:', hostname: 'chatgpt.com', pathname: '/c/v180-thread-a', href: 'https://chatgpt.com/c/v180-thread-a' },
    Waterbrr: {}
  }
  sb.window = sb
  sb.globalThis = sb

  const bootFiles = [
    'src/core/license-meter.js',
    'src/core/tokenizer.js',
    'src/core/pdf-dlp-engine.js',
    'src/core/enterprise-dlp.js',
    'src/core/private-redact.js',
    'src/core/vault.js',
    'src/core/router.js',
    'src/core/submod-operon.js',
    'src/engines/xylem.js',
    'src/engines/chromamorph.js',
    'src/core/lossless-pack.js',
    'src/engines/pruner.js',
    'src/engines/splicer.js',
    'src/engines/differ.js',
    'src/engines/chrysalis.js',
    'src/extension/adapters.js',
    'src/extension/bench-cache-local/o200k-ranks.js',
    'src/extension/bench-cache-local/real-corpora.js',
    'src/extension/bench-cache-local/real-corpora-v16-clean.js'
  ]
  for (const rel of bootFiles) {
    vm.runInNewContext(fs.readFileSync(rel, 'utf8'), sb, { filename: rel })
  }

  const wb = sb.Waterbrr
  let checks = 0

  // === SUITE A: Offline ECDSA P-256 CTRP-PASS Security & Quota Torture ===
  const psMintedKey = process.env.WB_MINTED_KEY_TEST || 'CTRP1.eyJzdWIiOiJjaS1maXh0dXJlQGNvbnRyYXBvaXNlLmNvbSIsInBsYW4iOiJDVFJQLVBBU1MiLCJpYXQiOjE3OTg4MjQ3NTg3OTYsImV4cCI6MjExNDE4NDc1ODc5Nn0.kZIPTfbnCKjDHJHfg726hNvBxzmnDqr1x2gYAzYVW-JmTKVE0vou2ReLulvIGxd2jzV99b908Bi_GMQafuNYzw'
  assert.ok(psMintedKey.startsWith('CTRP1.'), 'PowerShell in-memory CNG key minter must supply live key')
  const livePsVerify = await wb.licenseMeter.verifyLicenseKey(psMintedKey)
  assert.equal(livePsVerify.valid, true, 'Win32 CNG ECDSA P-256 signature must verify offline against hardcoded CTRP_ROOT_PUB_JWK')
  assert.equal(livePsVerify.payload.plan, 'CTRP-PASS')

  const badCases = [
    '',
    'CTRP2.eyJwbGFuIjoiQ1RSUC1QQVNTIiwiZXhwIjoyNTI0NjA4MDAwMDAwfQ.ZHVtbXk',
    'CTRP1.not_json.AAAA',
    'CTRP1.eyJwbGFuIjoiQ1RSUC1QQVNTIiwiZXhwIjoyNTI0NjA4MDAwMDAwfQ.ZHVtbXlfc2ln',
    psMintedKey.slice(0, -4) + (psMintedKey.endsWith('AAAA') ? 'BBBB' : 'AAAA')
  ]
  for (const bad of badCases) {
    const res = await wb.licenseMeter.verifyLicenseKey(bad)
    assert.equal(res.valid, false, 'Adversarial license input must FAIL CLOSED: ' + bad.slice(0, 24))
    checks += 1
  }

  const kp = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  const pubJwk = await webcrypto.subtle.exportKey('jwk', kp.publicKey)
  const expPayload = Buffer.from(JSON.stringify({ sub: 'old@contrapoise.com', plan: 'CTRP-PASS', exp: Date.now() - 10000 }), 'utf8').toString('base64url')
  const expSig = await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, kp.privateKey, new TextEncoder().encode('CTRP1.' + expPayload))
  const expRes = await wb.licenseMeter.verifyLicenseKey('CTRP1.' + expPayload + '.' + Buffer.from(expSig).toString('base64url'), pubJwk)
  assert.equal(expRes.valid, false, 'Expired CTRP1 key must FAIL CLOSED')

  assert.equal(wb.licenseMeter.isCompressionQuotaExhaustedSync(249999, {}), false, '249,999 saved tokens stays inside Free Tier')
  assert.equal(wb.licenseMeter.isCompressionQuotaExhaustedSync(250000, {}), true, '250,000 saved tokens triggers Free Tier compression cap')
  assert.equal(wb.licenseMeter.isCompressionQuotaExhaustedSync(900000, { enterpriseForceDlp: true }), false, 'Enterprise MDM policy bypasses free cap')

  const actOk = await wb.licenseMeter.activateLicenseKey(psMintedKey)
  assert.equal(actOk.valid, true, 'activateLicenseKey must accept valid CTRP-PASS key')
  assert.equal(wb.licenseMeter.isCompressionQuotaExhaustedSync(900000, {}), false, 'Activated CTRP-PASS unlocks unlimited tokens')
  await wb.licenseMeter.activateLicenseKey('')
  assert.equal(wb.licenseMeter.isCompressionQuotaExhaustedSync(300000, {}), true, 'Clearing license restores 250k free cap')
  checks += 10

  // === SUITE B: Custom Codenames (_c1) + Sliding 3/2/1-Gram ThymusDLP + 0/80 Dev FPR ===
  wb.enterpriseDlp.setCustomCodenames(['Project Nightfall', 'Nightfall', 'sg-vault-core', '$OMEGA_SEED', 'ark', 'c1'])
  const boundaryPrompt = 'Markdown remark spark ark_loader: deploy Project Nightfall and $OMEGA_SEED onto sg-vault-core for ark'
  const cScan = wb.enterpriseDlp.scanFullEnterpriseText(boundaryPrompt, { commit: true, redactLabels: false })
  assert.ok(cScan.text.includes('Markdown remark spark ark_loader:'), 'Boundary guard must NOT corrupt markdown, remark, spark, or ark_loader')
  assert.ok(!cScan.text.includes('Project Nightfall') && !cScan.text.includes('sg-vault-core'), 'Multi-word and hyphenated codenames must vault')
  assert.ok(!cScan.text.includes('$OMEGA_SEED'), 'Dollar-prefixed codenames must vault cleanly')
  assert.ok(cScan.text.includes('_c1') && !cScan.text.includes('__c'), 'Codename "c1" must never re-vault _c1 handles')

  const maskedReply = wb.splicer.restoreHandlesInString('Status of _c1 on _c2 with _c3', { maskSecrets: true })
  assert.ok(maskedReply.includes('_c1') && !maskedReply.includes('Project Nightfall'), '_c1 stays masked in DOM when maskSecrets=true')
  const copiedReply = wb.splicer.restoreHandlesInString('Status of _c1 on _c2 with _c3', { maskSecrets: false })
  assert.ok(copiedReply.includes('Project Nightfall') && copiedReply.includes('sg-vault-core') && copiedReply.includes(''), '_c handles restore verbatim on Copy')

  const staged = wb.vault.stageHandlesForNewChat('Move _c1 only', { fromScope: 'chatgpt.com::/c/v180-thread-a', host: 'chatgpt.com' })
  assert.equal(staged, 1, 'stageHandlesForNewChat stages _c1 across New Chat')
  sb.location.pathname = '/c/foreign-thread-99'
  assert.equal(wb.vault.lookupSync('_c2'), null, 'Unstaged _c2 never leaks to foreign thread')
  sb.location.pathname = '/c/v180-thread-a'

  const privRed = sb.WaterbrrPrivate.redact('Internal memo: Project Nightfall active')
  assert.ok(privRed.count >= 1 && privRed.text.includes('[REDACTED_CODENAME]'), 'Private Paste scrubs custom codenames')
  wb.enterpriseDlp.setCustomCodenames([])

  const thymusPol = wb.enterpriseDlp.compileThymusPolicy(['Operation Sunburst', 'Project Chimera'], 'astar-salt-99')
  assert.ok(!JSON.stringify(thymusPol).toLowerCase().includes('sunburst'), 'Compiled ThymusDLP policy contains zero plaintext secrets')
  wb.enterpriseDlp.setThymusPolicy(thymusPol)

  const greedyTrap = wb.enterpriseDlp.scanFullEnterpriseText('When Operation Sunburst Launches and Deploy Project Chimera Now', { commit: false, redactLabels: true })
  assert.equal(greedyTrap.text, 'When [REDACTED_CODENAME] Launches and Deploy [REDACTED_CODENAME] Now', 'Sliding 3/2/1-gram ThymusDLP must catch secret phrases even after capitalized lead words')

  const decodeB64 = (b) => new TextDecoder('utf-8').decode(Buffer.from(b, 'base64'))
  const rawCommits = JSON.parse(decodeB64(sb.__WB_REAL_REACT_B64))
  const sweJson = JSON.parse(decodeB64(sb.__WB_V16_SWE_B64))
  const sweRows = (sweJson.rows || []).map((x) => x.row || x).slice(0, 50)
  let devTotal = 0
  let devFp = 0
  for (const cm of rawCommits.slice(0, 30)) {
    const cleanMsg = String((cm.commit && cm.commit.message) || '')
      .split(/\r?\n/)
      .filter((ln) => !/^(?:Co-authored-by|Signed-off-by|Reviewed-by|Acked-by|Tested-by):/i.test(ln.trim()))
      .filter((ln) => !/@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(ln))
      .join('\n')
      .trim()
    if (!cleanMsg) continue
    const art = cleanMsg + '\nSHA: ' + (cm.sha || '')
    devTotal += 1
    if (wb.enterpriseDlp.scanFullEnterpriseText(art, { commit: false }).text !== art) devFp += 1
  }
  for (const sw of sweRows) {
    const diffTxt = String(sw.patch || '')
      .split(/\r?\n/)
      .filter((ln) => !/@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(ln))
      .join('\n')
      .trim()
    if (diffTxt.length < 40) continue
    devTotal += 1
    if (wb.enterpriseDlp.scanFullEnterpriseText(diffTxt, { commit: false }).text !== diffTxt) devFp += 1
  }
  wb.enterpriseDlp.setThymusPolicy(null)
  assert.equal(devTotal, 80)
  assert.equal(devFp, 0, 'Developer code FPR must stay 0 / 80 (0.0%) with ThymusDLP active')
  checks += 13

  // === SUITE C: SWE-bench Lift, Recursive Stack Fold, MCQ Shield & Safe Mode ===
  const recTrace = [
    'Description (last modified by Carlton Gibson)',
    'Hi team, thanks in advance! It seems that due to the fact that query_Node recurses, it fails:',
    'Traceback (most recent call last):',
    ...Array.from({ length: 12 }, () => '  File "/testbed/django/db/models/sql/query.py", line 412, in build_filter\n    return self.build_filter(arg)'),
    'RecursionError: maximum recursion depth exceeded'
  ].join('\n')
  const recOut = wb.pruner.pruneText(recTrace, { mode: 'balanced' }).text
  assert.ok(recOut.includes('recursive frames omitted') && recOut.includes('django/db/models/sql/query.py') && recOut.includes('RecursionError'), '2-line recursive Python stack frames and /testbed/ prefix must fold cleanly')
  assert.equal(wb.pruner.pruneText(recTrace, { mode: 'safe' }).text, recTrace, 'Safe tier must leave non-JSON bug report 100% untouched')

  const codingMcq = [
    'Q1. Which method in `views.py` prevents CSRF bypass?',
    'A) csrf_exempt()',
    'B) csrf_protect()',
    'C) ensure_csrf_cookie()',
    'D) None of the above',
    'Q2. What does `bulk_create()` return on SQLite?',
    'A) Primary keys',
    'B) Empty list',
    'C) None of the above'
  ].join('\n')
  const mcqOut = wb.pruner.pruneText(codingMcq, { mode: 'max' }).text
  assert.ok(mcqOut.includes('D) None of the above') && mcqOut.includes('C) None of the above') && mcqOut.includes('csrf_protect()'), 'QuizGuardLossless must protect coding MCQs even in Max Cut')

  const rankMap = new Map()
  for (const line of Buffer.from(sb.__WB_O200K_TIKTOKEN_B64, 'base64').toString('binary').split('\n')) {
    const t = line.trim()
    if (!t) continue
    const sp = t.indexOf(' ')
    if (sp > 0) rankMap.set(Buffer.from(t.slice(0, sp), 'base64').toString('binary'), Number(t.slice(sp + 1)))
  }
  const pieceRe = new RegExp(
    "[^\\r\\n\\p{L}\\p{N}]?[\\p{Lu}\\p{Lt}\\p{Lm}\\p{Lo}\\p{M}]*[\\p{Ll}\\p{Lm}\\p{Lo}\\p{M}]+(?:'[sStTmMdD]|'[rR][eE]|'[vV][eE]|'[lL][lL])?|" +
    "[^\\r\\n\\p{L}\\p{N}]?[\\p{Lu}\\p{Lt}\\p{Lm}\\p{Lo}\\p{M}]+[\\p{Ll}\\p{Lm}\\p{Lo}\\p{M}]*(?:'[sStTmMdD]|'[rR][eE]|'[vV][eE]|'[lL][lL])?|" +
    "\\p{N}{1,3}| ?[^\\s\\p{L}\\p{N}]+[\\r\\n/]*|\\s*[\\r\\n]+|\\s+(?!\\S)|\\s+",
    'gu'
  )
  const pCache = new Map()
  const o200kCount = (txt) => {
    const pcs = String(txt || '').match(pieceRe) || []
    let tot = 0
    for (const pc of pcs) {
      if (pCache.has(pc)) {
        tot += pCache.get(pc)
        continue
      }
      const u8 = new TextEncoder().encode(pc)
      let full = ''
      let idx = 0
      while (idx < u8.length) {
        full += String.fromCharCode(u8[idx])
        idx += 1
      }
      if (rankMap.has(full)) {
        pCache.set(pc, 1)
        tot += 1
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
      pCache.set(pc, parts.length)
      tot += parts.length
    }
    return tot
  }

  // === SUITE D: o200k_base Drift Calibration & Monotonicity ===
  const rawIssues = JSON.parse(decodeB64(sb.__WB_REAL_VSCODE_B64))
  const rawNpm = JSON.parse(decodeB64(sb.__WB_REAL_NPM_B64))
  const r1Tables = [
    JSON.stringify(rawIssues.slice(0, 25).map((it) => ({
      number: it.number, state: it.state, comments: it.comments, author_assoc: it.author_association,
      milestone: it.milestone ? it.milestone.title : null, html_url: it.html_url, events_url: it.events_url, repo_api: it.repository_url
    })), null, 2) + '\n\nQuestion: What is the state for issue 1?',
    JSON.stringify(rawCommits.slice(0, 25).map((cm) => ({
      sha: cm.sha, author_name: cm.commit && cm.commit.author ? cm.commit.author.name : null,
      comment_count: cm.commit ? cm.commit.comment_count : 0, verified: false, html_url: cm.html_url, comments_url: cm.comments_url, statuses_url: cm.url
    })), null, 2) + '\n\nQuestion: What is comment_count?',
    JSON.stringify((rawNpm.objects || []).slice(0, 25).map((o) => ({
      pkg_name: o.package ? o.package.name : '', version: o.package ? o.package.version : '',
      license: o.package ? (o.package.license || null) : null, npm_url: o.package && o.package.links ? o.package.links.npm : '',
      registry_scope: o.package ? (o.package.scope || 'unscoped') : 'unscoped', downloads_monthly: o.downloads ? o.downloads.monthly : 0
    })), null, 2) + '\n\nQuestion: What version?'
  ]
  let r1O2Raw = 0
  let r1O2Bal = 0
  let r1EstRaw = 0
  let r1EstBal = 0
  for (const tbl of r1Tables) {
    const jsonOnly = tbl.split('\n\nQuestion:')[0]
    const minJson = wb.losslessPack.minifyJSONLexically(jsonOnly)
    assert.ok(wb.tokenizer.estimateTokens(minJson) < wb.tokenizer.estimateTokens(jsonOnly), 'Safe-mode JSON minification must stay strictly monotonic')
    const packed = wb.losslessPack.optimizeStructuredOrLogs(tbl, { mode: 'balanced' }).text
    r1O2Raw += o200kCount(tbl)
    r1O2Bal += o200kCount(packed)
    r1EstRaw += wb.tokenizer.estimateTokens(tbl)
    r1EstBal += wb.tokenizer.estimateTokens(packed)
  }
  const r1DriftPp = Math.abs((((r1EstRaw - r1EstBal) / r1EstRaw) * 100) - (((r1O2Raw - r1O2Bal) / r1O2Raw) * 100))
  assert.ok(r1DriftPp <= 2.0, 'R1 flat-table token estimator drift (' + r1DriftPp.toFixed(2) + ' pp) must be <= 2.0 pp')

  let sweRawTok = 0
  let sweBalTok = 0
  let sweMaxTok = 0
  let symTotal = 0
  let symBalHit = 0
  let symMaxHit = 0
  for (const sw of sweRows) {
    const prob = String(sw.problem_statement || '').trim()
    const patch = String(sw.patch || '')
    if (prob.length < 180) continue
    const balOut = wb.pruner.pruneText(prob, { mode: 'balanced' }).text
    const maxOut = wb.pruner.pruneText(prob, { mode: 'max' }).text
    sweRawTok += o200kCount(prob)
    sweBalTok += o200kCount(balOut)
    sweMaxTok += o200kCount(maxOut)
    const gt = new Set()
    for (const fm of patch.matchAll(/^\+\+\+ b\/([^\s\n]+)/gm)) {
      const fp = fm[1]
      const base = fp.split('/').pop()
      if (prob.includes(fp)) gt.add(fp)
      else if (base && base.length >= 5 && prob.includes(base)) gt.add(base)
    }
    for (const dm of patch.matchAll(/(?:def|class)\s+([A-Za-z_][A-Za-z0-9_]{3,})/g)) {
      if (prob.includes(dm[1])) gt.add(dm[1])
    }
    for (const s of gt) {
      symTotal += 1
      if (balOut.includes(s)) symBalHit += 1
      if (maxOut.includes(s)) symMaxHit += 1
    }
  }
  const sweBalCutPct = ((sweRawTok - sweBalTok) / sweRawTok) * 100
  const sweMaxCutPct = ((sweRawTok - sweMaxTok) / sweRawTok) * 100
  const sweBalRecall = (symBalHit / Math.max(1, symTotal)) * 100
  const sweMaxRecall = (symMaxHit / Math.max(1, symTotal)) * 100
  assert.ok(sweBalCutPct >= 10.0, 'SWE-bench Balanced cut (' + sweBalCutPct.toFixed(1) + '%) must meet >=10.0% target')
  assert.ok(sweMaxCutPct > sweBalCutPct, 'SWE-bench Max Cut (' + sweMaxCutPct.toFixed(1) + '%) must strictly beat Balanced')
  assert.ok(sweBalRecall >= 95 && sweMaxRecall >= 95, 'SWE-bench Gold-Patch symbol recall must stay >= 95%')
  checks += 10

  // === SUITE E: 11-Platform DOM Composer Read/Write + MAIN-World Wire Firewall ===
  const hostMatrix = [
    { host: 'aistudio.google.com', path: '/prompts/new_chat', tag: 'TEXTAREA' },
    { host: 'perplexity.ai', path: '/', tag: 'DIV' },
    { host: 'chat.deepseek.com', path: '/', tag: 'TEXTAREA' },
    { host: 'grok.com', path: '/', tag: 'DIV' },
    { host: 'copilot.microsoft.com', path: '/', tag: 'TEXTAREA' },
    { host: 'v0.dev', path: '/chat', tag: 'TEXTAREA' },
    { host: 'bolt.new', path: '/', tag: 'TEXTAREA' },
    { host: 'lovable.dev', path: '/', tag: 'TEXTAREA' }
  ]
  for (const hm of hostMatrix) {
    sb.location.hostname = hm.host
    sb.location.pathname = hm.path
    assert.equal(wb.vault.getActiveScopeKey(), 'pending::' + hm.host, hm.host + ' fresh route must start in pending::<host>')
    const mockComp = Object.assign(new sb.Element(), {
      tagName: hm.tag,
      isConnected: true,
      value: '',
      textContent: '',
      innerText: '',
      children: [],
      focus: () => {},
      closest: (s) => (s.includes('#waterbrr-host') ? null : mockComp),
      getBoundingClientRect: () => ({ width: 420, height: 48 }),
      dispatchEvent: () => true,
      replaceChildren: (...kids) => {
        mockComp.textContent = kids.map((k) => k.textContent || '').join('\n')
        mockComp.innerText = mockComp.textContent
      }
    })
    sb.document.querySelectorAll = () => [mockComp]
    wb.adapters.resetComposerCache()
    const found = wb.adapters.findComposer()
    assert.equal(found, mockComp, 'findComposer must resolve composer on ' + hm.host)
    const wrote = await wb.adapters.writeComposerText(found, 'Hello ' + hm.host)
    assert.equal(wrote, true, 'writeComposerText must succeed on ' + hm.host)
    assert.equal(wb.adapters.readComposerText(found), 'Hello ' + hm.host)
    checks += 2
  }

  let fetchPassthroughCalls = 0
  const fwSandbox = {
    Date,
    String,
    Number,
    Boolean,
    Array,
    Promise,
    CustomEvent: function MockCE(t) { this.type = t },
    DOMException: sb.DOMException,
    document: { documentElement: { getAttribute: () => null } },
    addEventListener: () => {},
    dispatchEvent: () => {},
    fetch: async () => {
      fetchPassthroughCalls += 1
      return { ok: true }
    }
  }
  fwSandbox.window = fwSandbox
  fwSandbox.globalThis = fwSandbox
  vm.runInNewContext(fs.readFileSync('src/extension/file-hook-main.js', 'utf8'), fwSandbox, { filename: 'src/extension/file-hook-main.js' })

  let pplxBlocked = false
  await fwSandbox.fetch('https://www.perplexity.ai/rest/sse/perplexity_ask', {
    method: 'POST',
    body: '{"query":"key is sk-' + 'proj-1234567890abcdefghij123456"}'
  }).catch(() => {
    pplxBlocked = true
  })
  assert.equal(pplxBlocked, true, 'MAIN-world firewall must block unvaulted secret POST on Perplexity')
  await fwSandbox.fetch('https://www.perplexity.ai/rest/sse/perplexity_ask', {
    method: 'POST',
    body: '{"query":"clean architectural question"}'
  })
  assert.equal(fetchPassthroughCalls, 1, 'Clean POST on Perplexity must pass through untouched')
  checks += 2

  // === SUITE G: Smoke-Test Regressions (Popup->Gemini Storage Sync + Perplexity Lexical Multiline Undo) ===
  const sharedChromeStore = { customCodenames: ['Project Nightfall', 'sg-vault-core', 'ark'] }
  const storageListeners = []
  const geminiSandbox = {
    crypto: webcrypto,
    TextEncoder,
    TextDecoder,
    Uint8Array,
    Array,
    Map,
    Set,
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
    parseInt,
    parseFloat,
    setTimeout,
    clearTimeout,
    chrome: {
      storage: {
        local: {
          get: (keys, cb) => {
            if (cb) cb(Object.assign({}, sharedChromeStore))
            return Promise.resolve(Object.assign({}, sharedChromeStore))
          },
          set: (patch, cb) => {
            const changes = {}
            for (const k of Object.keys(patch)) {
              changes[k] = { oldValue: sharedChromeStore[k], newValue: patch[k] }
              sharedChromeStore[k] = patch[k]
            }
            for (const fn of storageListeners) fn(changes)
            if (cb) cb()
            return Promise.resolve()
          }
        },
        onChanged: {
          addListener: (fn) => storageListeners.push(fn)
        }
      }
    },
    location: { protocol: 'https:', hostname: 'gemini.google.com', pathname: '/app/ee69745c1c6c9eec', href: 'https://gemini.google.com/app/ee69745c1c6c9eec' },
    Waterbrr: {}
  }
  geminiSandbox.window = geminiSandbox
  geminiSandbox.globalThis = geminiSandbox
  for (const rel of ['src/core/tokenizer.js', 'src/core/enterprise-dlp.js', 'src/core/private-redact.js', 'src/core/vault.js']) {
    vm.runInNewContext(fs.readFileSync(rel, 'utf8'), geminiSandbox, { filename: rel })
  }
  const gemPrompt = 'Check our remark parser before deploying Project Nightfall onto sg-vault-core for team ark.'
  const gemBootScan = geminiSandbox.Waterbrr.enterpriseDlp.scanFullEnterpriseText(gemPrompt, { commit: true, redactLabels: false })
  assert.equal(gemBootScan.totalFindings, 3, 'Fresh Gemini tab must auto-hydrate 3 saved custom codenames from chrome.storage.local on boot')
  assert.ok(gemBootScan.text.includes('_c1') && gemBootScan.text.includes('_c2') && gemBootScan.text.includes('_c3'), 'Gemini scan must vault Project Nightfall, sg-vault-core, and ark to _c1.._c3')
  assert.ok(gemBootScan.text.includes('remark parser'), 'Word-boundary guard must keep remark untouched')

  const gemPrivateOut = geminiSandbox.WaterbrrPrivate.redact('Review remark and spark before moving Project Nightfall to ark')
  assert.equal(gemPrivateOut.text, 'Review remark and spark before moving [REDACTED_CODENAME] to [REDACTED_CODENAME]', 'Private Paste in reopened popup must scrub hydrated codenames')

  await geminiSandbox.chrome.storage.local.set({ customCodenames: ['Operation Chimera'] })
  const liveChangedScan = geminiSandbox.Waterbrr.enterpriseDlp.scanFullEnterpriseText('Launch Operation Chimera now', { commit: false, redactLabels: true })
  assert.ok(liveChangedScan.text.includes('[REDACTED_CODENAME]'), 'chrome.storage.onChanged must update open tabs live without reload')

  // Perplexity Lexical Editor Simulation (execCommand insertText strips \n, insertLineBreak preserves \n)
  let lexBuf = ''
  const lexEl = Object.assign(new sb.Element(), {
    tagName: 'DIV',
    isConnected: true,
    children: [],
    focus: () => {},
    getAttribute: (k) => (k === 'data-lexical-editor' ? 'true' : null),
    hasAttribute: (k) => k === 'data-lexical-editor',
    closest: (s) => (s.includes('#waterbrr-host') ? null : lexEl),
    querySelector: () => null,
    getBoundingClientRect: () => ({ width: 520, height: 110 }),
    dispatchEvent: () => true
  })
  Object.defineProperty(lexEl, 'innerText', { get: () => lexBuf })
  Object.defineProperty(lexEl, 'textContent', { get: () => lexBuf })

  sb.location.hostname = 'www.perplexity.ai'
  sb.location.pathname = '/'
  sb.document.querySelectorAll = () => [lexEl]
  sb.document.execCommand = (cmd, _ui, val) => {
    if (cmd === 'delete') {
      lexBuf = ''
      return true
    }
    if (cmd === 'insertText') {
      lexBuf += String(val || '').replace(/[\r\n]+/g, '')
      return true
    }
    if (cmd === 'insertLineBreak') {
      lexBuf += '\n'
      return true
    }
    return true
  }
  wb.adapters.resetComposerCache()
  const multiLineTarget = [
    '[Handles _u1/_k1/_t1/_e1/_c1: keep exact]',
    'Build_filter recurses on empty Node, fails with Authorization: Bearer _t1:',
    'Traceback (most recent call last):',
    '  File "django/db/models/sql/query.py", line 412, in build_filter',
    '    return self.build_filter(arg)',
    '  [... 3x recursive frames omitted ...]',
    'RecursionError: maximum recursion depth exceeded'
  ].join('\n')
  const lexOk = await wb.adapters.writeComposerText(lexEl, multiLineTarget)
  delete sb.document.execCommand
  assert.equal(lexOk, true, 'Perplexity Lexical multiline write must recover from newline-stripping insertText via insertLineBreak')
  assert.equal(wb.adapters.readComposerText(lexEl), multiLineTarget, 'Perplexity Lexical composer must preserve all 7 lines so commitVerifiedWrite enables Undo')
  checks += 7

  // Blink DOMSelection::addRange detached-node warning regression (Perplexity React remount mid-write)
  let blinkRangeWarnings = 0
  let remountBuf = 'Old draft'
  const makeLexNode = () => {
    const node = Object.assign(new sb.Element(), {
      tagName: 'DIV',
      isConnected: true,
      children: [],
      focus: () => {},
      getAttribute: (k) => (k === 'data-lexical-editor' ? 'true' : null),
      closest: (s) => (s.includes('#waterbrr-host') ? null : node),
      querySelector: () => null,
      getBoundingClientRect: () => ({ width: 520, height: 110 }),
      dispatchEvent: () => true
    })
    Object.defineProperty(node, 'innerText', { get: () => (node.isConnected ? remountBuf : '') })
    Object.defineProperty(node, 'textContent', { get: () => (node.isConnected ? remountBuf : '') })
    return node
  }
  const staleLexEl = makeLexNode()
  const freshLexEl = makeLexNode()
  let currentMountedLex = staleLexEl
  sb.document.contains = (n) => Boolean(n && n.isConnected)
  sb.document.createRange = () => ({
    targetNode: null,
    selectNodeContents(n) { this.targetNode = n },
    collapse() {}
  })
  sb.getSelection = () => ({
    removeAllRanges() {},
    addRange(r) {
      if (!r || !r.targetNode || !r.targetNode.isConnected) {
        blinkRangeWarnings += 1
      }
    }
  })
  sb.document.querySelectorAll = () => [currentMountedLex]
  sb.document.execCommand = (cmd, _u, val) => {
    if (cmd === 'delete') {
      remountBuf = ''
      staleLexEl.isConnected = false
      currentMountedLex = freshLexEl
      return true
    }
    if (cmd === 'insertText') {
      remountBuf += String(val || '').replace(/[\r\n]+/g, '')
      return true
    }
    if (cmd === 'insertLineBreak') {
      remountBuf += '\n'
      return true
    }
    return true
  }
  wb.adapters.resetComposerCache()
  const remountOk = await wb.adapters.writeComposerText(staleLexEl, 'Line A\nLine B\nLine C')
  staleLexEl.isConnected = false
  wb.adapters.resetComposerCache()
  delete sb.document.execCommand
  delete sb.document.contains
  delete sb.document.createRange
  delete sb.getSelection
  assert.equal(remountOk, true, 'writeComposerText must succeed across Perplexity React DOM remount')
  assert.equal(remountBuf, 'Line A\nLine B\nLine C', 'Remounted Lexical node must receive all lines cleanly')
  assert.equal(blinkRangeWarnings, 0, 'sel.addRange must NEVER be called on a detached DOM node (0 Chrome extension warnings)')
  checks += 3

  // === SUITE F: Manifest CSP Literal Gate & Repo-Wide Zero-Semicolon / Zero-Em-Dash Gate ===
  const rawManifestText = fs.readFileSync('manifest.json', 'utf8')
  assert.ok(rawManifestText.includes("connect-src 'none'"), "Raw manifest.json must literally preserve connect-src 'none'")
  const manifest = JSON.parse(rawManifestText)
  assert.equal(manifest.version, '1.8.0')
  assert.equal(manifest.host_permissions.length, 13)
  assert.equal(wb.adapters.getSupportedHosts().length, 13)

  const hygieneFiles = [
    'src/core/license-meter.js',
    'src/core/tokenizer.js',
    'src/core/lossless-pack.js',
    'src/core/enterprise-dlp.js',
    'src/core/vault.js',
    'src/engines/pruner.js',
    'src/engines/splicer.js',
    'src/engines/chrysalis.js',
    'src/extension/adapters.js',
    'src/extension/content.js',
    'src/extension/private.js',
    'tests/run-tests.mjs',
    'tests/unit/licensing-codenames-calibration.test.mjs'
  ]
  for (const hf of hygieneFiles) {
    const src = fs.readFileSync(hf, 'utf8')
    assert.equal(src.includes(String.fromCharCode(59)), false, 'Zero semicolons allowed in ' + hf)
    assert.equal(src.includes('\u2014'), false, 'Zero U+2014 em-dashes allowed in ' + hf)
  }
  checks += 17

  console.log(
    '[PASS] tests/unit/licensing-codenames-calibration.test.mjs: all ' + checks + ' v1.8.0 assertions green | ' +
    'R1 drift=' + r1DriftPp.toFixed(2) + ' pp | ' +
    'SWE-bench=' + sweBalCutPct.toFixed(1) + '%/' + sweMaxCutPct.toFixed(1) + '% (' +
    sweBalRecall.toFixed(0) + '%/' + sweMaxRecall.toFixed(0) + '% syms) | Dev FPR=0/80'
  )
  return checks
}

if (typeof process !== 'undefined' && process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('unit/licensing-codenames-calibration.test.mjs')) {
  runV180UpgradeTests()
}