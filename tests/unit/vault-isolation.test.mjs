// Stage 2 verification: Conversation isolation, Turn-1 SPA session promotion, Two-Tier secrets, and Manifest v0.8.0 order
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import { webcrypto } from 'node:crypto'

const sandbox = {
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
  Promise,
  RegExp,
  Date,
  JSON,
  Math,
  parseInt,
  setTimeout,
  clearTimeout,
  location: { hostname: 'gemini.google.com', pathname: '/app', href: 'https://gemini.google.com/app' },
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
sandbox.window = sandbox
sandbox.globalThis = sandbox

vm.runInNewContext(fs.readFileSync('src/core/tokenizer.js', 'utf8'), sandbox, { filename: 'src/core/tokenizer.js' })
vm.runInNewContext(fs.readFileSync('src/core/vault.js', 'utf8'), sandbox, { filename: 'src/core/vault.js' })
vm.runInNewContext(fs.readFileSync('src/engines/splicer.js', 'utf8'), sandbox, { filename: 'src/engines/splicer.js' })

const { vault, splicer } = sandbox.Waterbrr

// 1. Turn-1 SPA Session Promotion (/app -> /app/chat-alpha)
assert.equal(vault.getActiveScopeKey(), 'pending::gemini.google.com', 'Turn 1 on /app must start in pending host scope')

const turn1Url = 'https://internal-settlement-api.ap-southeast-1.amazonaws.com/v4/batches/reconcile?mode=strict'
const turn1Jwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzk5OCIsInJvbGUiOiJhZG1pbiJ9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'
const spliced1 = splicer.splicePrompt('POST ' + turn1Url + ' Bearer ' + turn1Jwt)
assert.ok(spliced1.savedTokens > 20, 'Turn 1 prompt must splice URL and JWT')

// Simulate SPA URL transition mid-stream before promotion fires
sandbox.location.pathname = '/app/chat-alpha'
sandbox.location.href = 'https://gemini.google.com/app/chat-alpha'
assert.equal(vault.lookupSync('_u1'), turn1Url, 'Pending Turn-1 handle must still resolve mid-stream right after SPA pushState')

const promoted = vault.promotePendingScope()
assert.equal(promoted, 2, 'promotePendingScope must bind both Turn-1 handles to /app/chat-alpha')
assert.equal(vault.lookupSync('_u1'), turn1Url, 'Promoted handle must resolve inside /app/chat-alpha')

// 2. Cross-Conversation & Cross-Host Isolation
sandbox.location.pathname = '/app/chat-beta'
sandbox.location.href = 'https://gemini.google.com/app/chat-beta'
assert.equal(vault.lookupSync('_u1'), null, 'Handle from chat-alpha must NEVER leak into chat-beta')
assert.equal(vault.lookupSync('_t1'), null, 'Secret handle from chat-alpha must NEVER leak into chat-beta')

sandbox.location.hostname = 'chatgpt.com'
sandbox.location.pathname = '/c/other-session'
assert.equal(vault.lookupSync('_u1'), null, 'Handle from Gemini must NEVER leak into ChatGPT')

// 3. Two-Tier Secret Masking vs Identifier Restoration
sandbox.location.hostname = 'gemini.google.com'
sandbox.location.pathname = '/app/chat-alpha'
const aiReply = 'Use endpoint _u1 with token _t1'
const domSafe = splicer.restoreHandlesInString(aiReply, { maskSecrets: true })
assert.ok(domSafe.includes(turn1Url), 'Identifier _u1 must auto-restore in DOM')
assert.ok(domSafe.includes('_t1') && !domSafe.includes(turn1Jwt), 'Secret _t1 must remain masked when maskSecrets=true')

const clipFull = splicer.restoreHandlesInString(aiReply)
assert.ok(clipFull.includes(turn1Url) && clipFull.includes(turn1Jwt), 'Explicit copy without maskSecrets restores full working command')

// 4. Manifest v1.2 Load Order Check
const manifest = JSON.parse(fs.readFileSync('manifest.json', 'utf8'))
assert.ok(manifest.version.startsWith('1.2') || manifest.version.startsWith('1.3'), 'Manifest version must be 1.2.x or 1.3.x')
const csBlock = manifest.content_scripts.find((b) => Array.isArray(b.js) && b.js.includes('src/engines/pruner.js'))
const cs = csBlock ? csBlock.js : new Array()
const rIdx = cs.indexOf('src/core/router.js')
const sIdx = cs.indexOf('src/core/submod-operon.js')
const pIdx = cs.indexOf('src/engines/pruner.js')
assert.ok(rIdx !== -1 && sIdx !== -1 && rIdx < pIdx && sIdx < pIdx, 'router.js and submod-operon.js must load before pruner.js in Chrome')

console.log('PASS: All 12 Stage-2 Vault Isolation, Turn-1 SPA Promotion, Two-Tier Secret, and Manifest v0.8.0 assertions verified')
