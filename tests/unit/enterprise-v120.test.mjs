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
    'src/core/lossless-pack.js',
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
  assert.ok(splicePass.text.includes('_e1') && splicePass.text.includes('_e2'), 'NRIC and high-entropy token must receive distinct _e1 and _e2 handles')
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
  assertions += 6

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
  assertions += 2

  console.log('[PASS] tests/unit/enterprise-v120.test.mjs: ' + assertions + ' unified vault, PII checksum, PDF Flate+TJ, and fail-closed archive assertions passed')
  return assertions
}

if (import.meta.url.endsWith('enterprise-v120.test.mjs')) {
  runEnterpriseV120Tests()
}
