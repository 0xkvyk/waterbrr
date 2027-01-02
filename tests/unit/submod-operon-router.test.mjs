// 4-gate adversarial suite for SubMod-Operon, IES excision, operon factoring, and typed block routing
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import { performance } from 'node:perf_hooks'

globalThis.Waterbrr = {}
const bootFiles = [
  'src/core/tokenizer.js',
  'src/core/router.js',
  'src/engines/chromamorph.js',
  'src/engines/pruner.js',
  'src/core/submod-operon.js'
]
for (const f of bootFiles) {
  vm.runInThisContext(fs.readFileSync(f, 'utf8'), { filename: f })
}

const { tokenizer, router, pruner, submodOperon } = globalThis.Waterbrr
const SEMI = String.fromCharCode(59)

// Gate 1: CAP Short-Circuit on crisp short prompts
const crisp = 'How do I configure mTLS v1.3 client certificates in Python uvicorn?'
const crispRes = pruner.pruneText(crisp)
assert.equal(crispRes.savedTokens, 0, 'CAP gate must bypass crisp short prompts')
assert.equal(crispRes.text, crisp)

// Gate 2: Disinhibition Guard (negations retained even with zero noun overlap with broad query)
const broadSpec = [
  'Welcome everyone to the spring engineering planning document for coastal offices.',
  'Hallway potted plants were watered twice weekly by building facilities.',
  'Summer picnic T-shirts were distributed at the reception desk in July.',
  'Mutation calls to the settlement ledger must never exceed 25 requests per second unless holding a signed waiver.',
  'Payload compression is strictly forbidden whenever p99 latency exceeds 120ms.',
  'What are the launch rules?'
].join(' ')
const broadRes = pruner.pruneText(broadSpec)
assert.ok(broadRes.savedTokens > 15, 'Should prune off-topic sentences')
assert.ok(broadRes.text.includes('25'), 'Must retain numeric limit 25')
assert.ok(broadRes.text.includes('unless holding a signed waiver'), 'Must retain conditional exception')
assert.ok(broadRes.text.includes('120ms'), 'Must retain zero-overlap forbidden constraint')
assert.ok(!broadRes.text.includes('potted plants'), 'Must drop off-topic filler')

// Gate 3: Oxytricha IES Excision + Restrictive Clause Safety
const iesSample = 'Please note that the settlement gateway, which was migrated by platform ops in March, must never exceed 25 requests per second (initially proposed during autumn review) unless holding a signed waiver.'
const iesInv = submodOperon.analyzeInvariants(iesSample)
const iesClean = submodOperon.exciseInternalIES(iesSample, iesInv, true, [])
assert.ok(!iesClean.includes('migrated by platform ops'), 'Should excise non-restrictive which clause')
assert.ok(!iesClean.includes('autumn review'), 'Should excise non-invariant parenthetical')
assert.ok(iesClean.includes('never exceed 25'), 'Must keep core inhibitory bound')
assert.ok(iesClean.includes('unless holding a signed waiver'), 'Must keep conditional exception')

const restrictiveSample = 'Merchants, who lack valid mTLS certificates, must never call internal webhook endpoints (unless retry count <= 3).'
const restInv = submodOperon.analyzeInvariants(restrictiveSample)
const restClean = submodOperon.exciseInternalIES(restrictiveSample, restInv, true, [])
assert.ok(restClean.includes('retry count <= 3'), 'Must protect parenthetical containing numbers or unless')

// Gate 4: Duplicate Constraint Clone + Polycistronic Operon Factoring
const operonSpec = [
  'Hi team, hope everyone had a wonderful weekend!',
  'Please note that the ap-southeast-1 settlement gateway, which was migrated by platform ops in March, must never exceed 25 requests per second unless holding a signed waiver.',
  'Furthermore, it is worth noting that the ap-southeast-1 settlement gateway strictly forbids payload compression whenever p99 latency exceeds 120ms.',
  'As mentioned earlier, the ap-southeast-1 settlement gateway cannot exceed 25 req/s without a waiver.',
  'Finally, in accordance with our security audit, the ap-southeast-1 settlement gateway requires mTLS v1.3 certificates on all webhook endpoints.',
  'What are the gateway limits?'
].join(' ')
const opRes = pruner.pruneText(operonSpec)
const opPct = (opRes.savedTokens / tokenizer.estimateTokens(operonSpec)) * 100
assert.ok(opPct >= 45, 'SubMod-Operon should cut >= 45% on dense repeated-subject spec, got ' + opPct.toFixed(1) + '%')
assert.ok(opRes.text.includes('ap-southeast-1 settlement gateway:'), 'Should factor shared subject into operon header')
assert.ok(opRes.text.includes(SEMI), 'Operon predicates should use semicolon separator')
assert.ok(opRes.text.includes('25') && opRes.text.includes('120ms') && opRes.text.includes('v1.3'), 'All numeric and version invariants must survive')
assert.ok(!opRes.text.includes('cannot exceed 25 req/s'), 'Redundant constraint clone must be dropped')

// Gate 5: Quantifier Polarity Guard (never factor negative quantifiers)
const negQuantLines = [
  'No settlement gateway permits unauthenticated admin mutations.',
  'No settlement gateway skips cryptographic signature checks.'
]
const unfactored = submodOperon.factorPolycistronicOperons(negQuantLines)
assert.equal(unfactored.length, 2, 'Must never merge sentences starting with negative quantifier No')

// Gate 6: Typed Block Router Code & Decimal Protection
const mixedCode = [
  'Hi there, could you please help me due to the fact that our model training loop diverged after hallway renovations in June?',
  'Attendees received free coffee mugs at the Tuesday town hall meeting.',
  'Benches in the lobby were repainted blue last Thursday afternoon.',
  'def update_weights(weights, grad):',
  '    lr = 0.045',
  '    weights.append(grad * lr)',
  '    return weights',
  'Why does weights.append fail when grad is a list?'
].join('\n')
const blocks = router.partitionPrompt(mixedCode)
assert.ok(blocks.some((b) => b.type === 'code'), 'Router must isolate unfenced Python code block')
const mixedRes = pruner.pruneText(mixedCode)
assert.ok(mixedRes.text.includes('0.045'), 'Decimal 0.045 must remain intact')
assert.ok(mixedRes.text.includes('weights.append(grad * lr)'), 'Method call must remain intact')

// Gate 7: Transformative Intent Bypass
const translatePrompt = 'Translate the following paragraph verbatim into German:\n\n' + broadSpec
const transRes = pruner.pruneText(translatePrompt)
assert.equal(transRes.savedTokens, 0, 'Translation intent must bypass lossy pruning')

// Gate 8: Mode Monotonicity & Latency Budget (<50ms)
const fillerSents = Array.from({ length: 24 }, (_, idx) =>
  idx % 4 === 0
    ? `Subsystem node-${idx} processes regional settlement telemetry batches with ${idx + 10}ms median latency.`
    : `Volunteer archivists cataloged vintage botanical drawings in gallery room ${idx} during autumn.`
).concat(['Summarize the regional settlement telemetry subsystem performance.']).join(' ')

const tStart = performance.now()
const safeOut = pruner.pruneText(fillerSents, { mode: 'safe' })
const balOut = pruner.pruneText(fillerSents, { mode: 'balanced' })
const maxOut = pruner.pruneText(fillerSents, { mode: 'max' })
const elapsed = performance.now() - tStart

const safeTok = tokenizer.estimateTokens(safeOut.text)
const balTok = tokenizer.estimateTokens(balOut.text)
const maxTok = tokenizer.estimateTokens(maxOut.text)
assert.ok(maxTok <= balTok && balTok <= safeTok, `Expected max(${maxTok}) <= balanced(${balTok}) <= safe(${safeTok})`)
assert.ok(elapsed < 50, `Expected 3-mode run under 50ms, took ${elapsed.toFixed(2)}ms`)

console.log('PASS: All 20 SubMod-Operon & Router assertions verified in ' + elapsed.toFixed(2) + 'ms')
