import { runStressV060Suite } from './stress-v060.mjs'
import { runTriadV060Tests } from './triad-v060.mjs'
// Automated unit tests for all biomimetic engines and anti-rebound fidelity
import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'

globalThis.location = { hostname: 'chatgpt.com', pathname: '/c/session-1' }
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

for (const file of ['src/tokenizer.js', 'src/pruner.js', 'src/splicer.js', 'src/differ.js']) {
  const code = fs.readFileSync(file, 'utf8')
  vm.runInThisContext(code, { filename: file })
}

const { tokenizer, pruner, splicer, differ } = globalThis.Waterbrr

assert.equal(tokenizer.isHighEntropyMachineToken('compute_combined_trimmable_tokens'), false)
const tracePrompt = 'Crash at C:\\Users\\dev\\AppData\\Local\\Programs\\Python\\site-packages\\torch\\linear.py:114 key sk-proj-9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c'
const spliced = splicer.splicePrompt(tracePrompt)
assert.ok(spliced.savedTokens >= 30)
assert.equal(splicer.restoreHandlesInString(spliced.text), tracePrompt)

const wikiSample = [
  'From Wikipedia, the free encyclopedia',
  'The studio renovated its Burbank cafeteria in 2021[1][2].',
  'Visitors parked near the west gate during autumn screenings[3].',
  'Merchandise T-shirts were printed in three colors for staff[4][5].',
  'Lobby carpets were steam cleaned every Thursday night[6].',
  'The distributed consensus protocol processes quorum writes across replica nodes[7].',
  'Leader election latency spikes when heartbeat intervals exceed network jitter bounds[8].',
  'Follower nodes must never commit unverified log entries without quorum majority.',
  'How does quorum consensus prevent split-brain writes during leader election?'
].join(' ')
const wikiPruned = pruner.pruneText(wikiSample)
assert.ok(wikiPruned.savedTokens >= 40)
assert.ok(!wikiPruned.text.includes('[1]'))
assert.ok(wikiPruned.text.includes('must never commit unverified log entries'))

const bigArray = JSON.stringify(
  Array.from({ length: 40 }, (_, i) => (i === 22 ? { id: i, status: 502, error: 'bad gateway' } : { id: i, status: 200, ok: true })),
  null,
  2
)
const habJson = pruner.pruneText(bigArray)
assert.ok(habJson.savedTokens >= 250)
assert.ok(habJson.text.includes('bad gateway'))

const largeLines = Array.from({ length: 1200 }, (_, i) => (i === 600 ? 'function calculateRisk(limit) {' : `  const v${i} = step(${i})`))
const largeCode = largeLines.join('\n')
differ.recordSentPrompt(largeCode)
const editedLarge = largeCode.replace('const v605 = step(605)', 'const v605 = step(9999)')
const largeDiff = differ.previewDiff(editedLarge)
assert.ok(largeDiff.savedTokens >= 4000)
assert.ok(largeDiff.text.includes('[SUPERSEDES #c1'))
assert.ok(largeDiff.text.includes('(calculateRisk)'))

console.log('ALL BIOMIMETIC ENGINE UNIT TESTS PASSED')

runTriadV060Tests()
runStressV060Suite()
