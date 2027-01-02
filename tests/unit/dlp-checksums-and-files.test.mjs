import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import { webcrypto } from 'node:crypto'

async function compressZlib(u8) {
  const cs = new CompressionStream('deflate')
  const w = cs.writable.getWriter()
  w.write(u8)
  w.close()
  const ab = await new Response(cs.readable).arrayBuffer()
  return new Uint8Array(ab)
}

export async function runEnterpriseV120Tests() {
  const sb = {
    crypto: webcrypto,
    CompressionStream,
    DecompressionStream,
    Response,
    Blob,
    File,
    TextEncoder,
    TextDecoder,
    Uint8Array,
    DataView,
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
    location: { protocol: 'https:', hostname: 'gemini.google.com', pathname: '/app/chat-ent-1', href: 'https://gemini.google.com/app/chat-ent-1' },
    Waterbrr: {}
  }
  sb.window = sb
  sb.globalThis = sb

  const files = Array.of(
    'src/core/tokenizer.js',
    'src/core/pdf-dlp-engine.js',
    'src/core/enterprise-dlp.js',
    'src/core/private-redact.js',
    'src/core/vault.js',
    'src/core/router.js',
    'src/core/submod-operon.js',
    'src/engines/chromamorph.js',
    'src/core/lossless-pack.js',
    'src/engines/pruner.js',
    'src/engines/splicer.js'
  )
  for (const rel of files) {
    vm.runInNewContext(fs.readFileSync(rel, 'utf8'), sb, { filename: rel })
  }

  const wb = sb.Waterbrr
  let assertions = 0

  const nric = 's9311833b'
  const hiEntropy = '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b'
  const piiPass = wb.enterpriseDlp.scanFullEnterpriseText('Patient ID ' + nric + ' tok ' + hiEntropy, { commit: true, redactLabels: false })
  const splicePass = wb.splicer.splicePrompt(piiPass.text)
  assert.ok(splicePass.text.includes('_e1') && (splicePass.text.includes('_h1') || splicePass.text.includes('_e2')), 'NRIC and hex/high-entropy token must receive distinct _e1 and _h1/_e2 handles')
  const restored = wb.splicer.restoreHandlesInString(splicePass.text, { maskSecrets: false })
  assert.ok(restored.includes(nric) && restored.includes(hiEntropy), 'Both _e1 and _e2 must restore without collision')

  sb.location.pathname = '/app/chat-ent-foreign'
  assert.equal(wb.vault.lookupSync('_e1'), null, 'Scoped PII handle _e1 must never leak across conversation paths')
  sb.location.pathname = '/app/chat-ent-1'
  assert.equal(wb.vault.lookupSync('_e1'), nric, 'Scoped PII handle _e1 must still resolve in original conversation')
  assertions += 4

  assert.equal(wb.enterpriseDlp.isValidSgNric('S', '9311833', 'B'), true)
  assert.equal(wb.enterpriseDlp.isValidSgNric('S', '9311833', 'A'), false)
  assert.equal(wb.enterpriseDlp.isValidCardNetworkAndLuhn('4532-0151-1283-0366'), true)
  assert.equal(wb.enterpriseDlp.isValidCardNetworkAndLuhn('4532-0151-1283-0367'), false)
  assert.equal(wb.enterpriseDlp.isValidIbanMod97('GB82WEST12345698765432'), true)
  assert.equal(wb.enterpriseDlp.isValidIbanMod97('GB00WEST12345698765432'), false)
  assertions += 6

  const enc = new TextEncoder()
  const btStream = 'BT /F1 12 Tf 72 720 Td [(ID:)-200(S931)-18(1833B)] TJ ET'
  const comp = await compressZlib(enc.encode(btStream))
  const head = enc.encode('%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n4 0 obj << /Filter /FlateDecode /Length ' + comp.length + ' >>\nstream\n')
  const foot = enc.encode('\nendstream\nendobj\n%%EOF\n')
  const pdfFile = new File(Array.of(head, comp, foot), 'clinical.pdf', { type: 'application/pdf' })
  const pdfAudit = await wb.enterpriseDlp.inspectUploadedFile(pdfFile, { mode: 'balanced', reviewImages: false })
  assert.equal(pdfAudit.blocked, true, 'Flate+TJ PDF containing split NRIC must be held')
  assert.ok(!pdfAudit.sanitizedPromptText.includes('S9311833B'), 'Sanitized PDF text must vault split NRIC')

  const encPdf = new File(Array.of(enc.encode('%PDF-1.4\n1 0 obj << /Encrypt 2 0 R >> endobj\n%%EOF')), 'locked.pdf', { type: 'application/pdf' })
  const encAudit = await wb.enterpriseDlp.inspectUploadedFile(encPdf, { mode: 'balanced', reviewImages: false })
  assert.equal(encAudit.blocked, true)
  assert.equal(encAudit.unscannable, true)

  const zipBlob = new File(Array.of(new Uint8Array(64)), 'bundle.zip', { type: 'application/zip' })
  const zipAudit = await wb.enterpriseDlp.inspectUploadedFile(zipBlob, { mode: 'balanced', reviewImages: false })
  assert.equal(zipAudit.blocked, true, 'Opaque .zip archive must trigger fail-closed Zero-Trust hold')
  assert.equal(zipAudit.unscannable, true)

  // Magic-byte spoofing regressions: zip->txt, zip->docx, zip->pdf, pdf->txt, port-range, MDM policy & Private Paste >100k
  const pkHeader = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00, 0x08, 0x00, 0x00, 0x00])
  const zipAsTxt = new File(Array.of(pkHeader, enc.encode('secret payload')), 'notes.txt', { type: 'text/plain' })
  const zipTxtAud = await wb.enterpriseDlp.inspectUploadedFile(zipAsTxt, { mode: 'balanced', reviewImages: false })
  assert.equal(zipTxtAud.blocked, true, 'ZIP archive disguised as .txt must be held fail-closed')
  assert.equal(zipTxtAud.unscannable, true)

  const zipAsDocx = new File(Array.of(pkHeader, enc.encode('no word xml here')), 'spoofed.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })
  const zipDocxAud = await wb.enterpriseDlp.inspectUploadedFile(zipAsDocx, { mode: 'balanced', reviewImages: false })
  assert.equal(zipDocxAud.blocked, true, 'ZIP archive disguised as .docx without OOXML parts must be held fail-closed')
  assert.equal(zipDocxAud.unscannable, true)

  const zipAsPdf = new File(Array.of(pkHeader, enc.encode('not a pdf')), 'invoice.pdf', { type: 'application/pdf' })
  const zipPdfAud = await wb.enterpriseDlp.inspectUploadedFile(zipAsPdf, { mode: 'balanced', reviewImages: false })
  assert.equal(zipPdfAud.blocked, true, 'Non-PDF disguised as .pdf (<18KB) must be held fail-closed')
  assert.equal(zipPdfAud.unscannable, true)

  const pdfAsTxt = new File(Array.of(head, comp, foot), 'disguised_clinical.txt', { type: 'text/plain' })
  const pdfTxtAud = await wb.enterpriseDlp.inspectUploadedFile(pdfAsTxt, { mode: 'balanced', reviewImages: false })
  assert.equal(pdfTxtAud.blocked, true, 'PDF disguised as .txt must route to PDF Flate+TJ scanner and hold split NRIC')
  assert.ok(!pdfTxtAud.sanitizedPromptText.includes('S9311833B'), 'Disguised PDF must still vault split NRIC')

  const cleanBmiTxt = new File(Array.of(enc.encode('BMI: 24.5\nAll vitals normal on port 8080-8089.')), 'vitals.txt', { type: 'text/plain' })
  const cleanBmiAud = await wb.enterpriseDlp.inspectUploadedFile(cleanBmiTxt, { mode: 'balanced', reviewImages: false })
  assert.equal(cleanBmiAud.blocked, false, 'Clean BMI text and port range 8080-8089 must not false-positive as BMP or Phone')

  sb.chrome = {
    runtime: {},
    storage: {
      managed: {
        get: (_keys, cb) => cb({ enterpriseForceDlp: true, disallowBypass: true, forcedCompressionMode: 'safe' })
      }
    }
  }
  await new Promise((res) => wb.enterpriseDlp.syncManagedPolicy(res))
  const syncedPol = wb.enterpriseDlp.getPolicyState()
  assert.equal(syncedPol.enterpriseForceDlp, true, 'MDM enterpriseForceDlp must sync')
  assert.equal(syncedPol.disallowBypass, true, 'MDM disallowBypass must sync')
  assert.equal(syncedPol.forcedCompressionMode, 'safe', 'MDM forcedCompressionMode must sync')

  assert.equal(sb.WaterbrrPrivate.redact('x'.repeat(100005)), null, 'Private Paste >100,000-char ReDoS guard must return null')
  assert.equal(sb.WaterbrrPrivate.redact('HTTP 401 password: expired').count, 0, 'Private Paste must skip placeholder word expired')

  // NestedDecommute v1.4 + Apache Log + React Commit "12 ms." & Allosteric R-state checks
  const nestedApi = JSON.stringify([
    { id: 1, user: { login: 'alice', type: 'User', url: 'https://api.github.com/users/alice' }, labels: ['bug'] },
    { id: 2, user: { login: 'bob', type: 'User', url: 'https://api.github.com/users/bob' }, labels: [] },
    { id: 3, user: { login: 'carol', type: 'User', url: 'https://api.github.com/users/carol' }, labels: ['ui'] },
    { id: 4, user: { login: 'dave', type: 'User', url: 'https://api.github.com/users/dave' }, labels: [] },
    { id: 5, user: { login: 'erin', type: 'User', url: 'https://api.github.com/users/erin' }, labels: [] },
    { id: 6, user: { login: 'frank', type: 'User', url: 'https://api.github.com/users/frank' }, labels: [] }
  ], null, 2)
  const decOut = wb.losslessPack.optimizeStructuredOrLogs(nestedApi, { mode: 'balanced' })
  assert.ok(decOut && decOut.text.includes('user.login') && decOut.text.includes('meta: '), 'NestedDecommute must dot-flatten nested REST objects into TOON')

  const reactCommitClean = wb.enterpriseDlp.scanFullEnterpriseText('Render took 12 ms. Fixed reconciler key: react-portal-inline', { commit: false })
  assert.equal(reactCommitClean.totalFindings, 0, 'Lowercase 12 ms. and kebab-case key must produce 0 false positives')

  // v1.4.1 Apache-2.0 SPDX guard + package version guard when email is present
  const pkgJsonSample = '{"author":"maintainer@example.org","license":"Apache-2.0","dep":"Newtonsoft.Json@13.0.3.1"}'
  const pkgScan = wb.enterpriseDlp.scanFullEnterpriseText(pkgJsonSample, { commit: false })
  assert.ok(pkgScan.text.includes('Apache-2.0') && pkgScan.text.includes('13.0.3.1'), 'SPDX Apache-2.0 and package version 13.0.3.1 must never be redacted as PII')
  const ibanRState = wb.enterpriseDlp.scanFullEnterpriseText('Email user@example.org wire to GB11FAKE00001234567890 ref TX9900001111222233', { commit: false })
  assert.ok(!ibanRState.text.includes('GB11FAKE00001234567890') && ibanRState.text.includes('TX9900001111222233'), 'R-state IBAN must vault valid ISO country prefix and ignore TX99 non-country prefix')

  // v1.4.1 Multi-section user prompt constraints must never be dropped by HabitatBridge
  const multiConstraintPrompt = [
    'Context: Building a payment webhook handler in Node.js.',
    'Constraint 1: You must enforce idempotency keys on every POST request.',
    'Constraint 2: Do not log raw headers or payloads to stdout.',
    'Constraint 3: Retries must cap at 3 attempts with exponential backoff.',
    'Question: How should we structure the retry timer?'
  ].join('\n\n')
  const prunedPrompt = wb.pruner.pruneText(multiConstraintPrompt, { mode: 'balanced' })
  const prunedStr = typeof prunedPrompt === 'string' ? prunedPrompt : prunedPrompt.text
  assert.ok(prunedStr.includes('Do not log raw headers') && prunedStr.includes('idempotency keys'), 'Multi-section prompt constraints must never be dropped')
  assertions += 19

  const wbHtml = fs.readFileSync('src/extension/workbench.html', 'utf8')
  for (const m of wbHtml.matchAll(/<script src="([^"]+)"/g)) {
    const relScript = m.at(1).startsWith('../') ? ('src/' + m.at(1).slice(3)) : ('src/extension/' + m.at(1))
    assert.ok(fs.existsSync(relScript), 'Missing workbench script: ' + relScript)
    assertions += 1
  }

  // 5. CircumfixSchema v1.3 + Leading-Zero Postal & Vault Handle Safety Guards
  const cfRows = []
  let rIdx = -1
  while ((rIdx += 1) < 8) {
    cfRows.push({
      host_id: 'edge-node-' + (10 + rIdx),
      postal: '01895' + rIdx,
      pii_ref: '_e' + (10 + rIdx),
      vpc_cidr: '10.188.' + (20 + rIdx) + '.0/24',
      pod_uid: 'k8s-ap-se1-worker-pool-' + (400 + rIdx),
      owner_squad: 'platform-reliability-apac',
      ami_build: 'al2023-x86_64-kernel-6.1'
    })
  }
  const cfRaw = JSON.stringify(cfRows, null, 2)
  const cfOut = wb.losslessPack.optimizeStructuredOrLogs(cfRaw, { mode: 'balanced' })
  assert.ok(cfOut && cfOut.text.includes('meta: ') && cfOut.text.includes('vpc_cidr(10.188.*.0/24)'), 'CircumfixSchema must factor constant cols and CIDR circumfixes')
  assert.ok(cfOut.text.includes('018950') && cfOut.text.includes('_e10'), 'Leading-zero postal codes and _e vault handles must stay untouched')
  assert.ok(cfOut.text.includes(',400') && !cfOut.text.includes('"400"'), 'JSON CircumfixSchema numeric remainders must stay unquoted')
  const avifHead = new Uint8Array([0x00, 0x00, 0x00, 0x1c, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66, 0x00, 0x00, 0x00, 0x00])
  const avifFile = new File(Array.of(avifHead), 'screen.avif', { type: 'image/avif' })
  const avifAud = await wb.enterpriseDlp.inspectUploadedFile(avifFile, { mode: 'balanced', reviewImages: false })
  assert.equal(Boolean(avifAud.unscannable), false, 'AVIF image with NUL header bytes must route to Image Studio rather than opaque binary hold')
  assertions += 2

  console.log('[PASS] tests/unit/dlp-checksums-and-files.test.mjs: ' + assertions + ' unified vault, PII checksum, PDF Flate+TJ, and fail-closed archive assertions passed')
  return assertions
}

if (typeof process !== 'undefined' && process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('unit/dlp-checksums-and-files.test.mjs')) {
  runEnterpriseV120Tests()
}
