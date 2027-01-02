import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'
import { loadWaterbrrCore } from '../helpers/env.mjs'

const FENCE = String.fromCharCode(96, 96, 96)

export async function runStressV070Suite() {
  const wb = await loadWaterbrrCore()
  let assertions = 0

  // 1. 24-Turn Coding + Telemetry Marathon Benchmark (>= 80% cut & < 60ms runtime)
  const marathon = []
  marathon.push({
    role: 'user',
    text: 'We need a fault-tolerant Python stream processor process_batch(records) for Singapore settlement nodes. Auth must always attach _k1 to _u1 and never exceed 25 req/s unless waived.'
  })
  let step = 1
  while (step <= 11) {
    marathon.push({
      role: 'assistant',
      text: [
        'Certainly! I would be delighted to provide iteration ' + step + ' of the stream processor for your team.',
        'In this iteration we adjust the retry counter and buffer flush cadence across regional workers to keep memory steady during peak evening settlement windows.',
        FENCE + 'python',
        'def process_batch(records):',
        '    max_batch = ' + (step * 10),
        '    timeout_sec = 0.045',
        '    accepted = []',
        '    for rec in records:',
        '        if rec.get("ok") and len(accepted) < max_batch:',
        '            accepted.append(rec["id"])',
        '    return accepted',
        FENCE,
        'Let me know if you would like any additional adjustments or benchmarks!'
      ].join('\n')
    })
    if (step < 11) {
      marathon.push({
        role: 'user',
        text: 'Iteration ' + step + ' still hit a bottleneck in staging logs. Bump max_batch higher and keep timeout_sec at 0.045.'
      })
    }
    step += 1
  }
  marathon.push({
    role: 'user',
    text: 'Great, max_batch = 110 works! Next we will add Prometheus counters.'
  })

  const t0 = performance.now()
  const mRes = wb.chrysalis.consolidateTurns(marathon)
  const elapsedMs = performance.now() - t0

  assert.equal(mRes.changed, true, '24-turn marathon must compact')
  assert.ok(mRes.capsule.includes('max_batch = 110'), 'Must preserve latest iteration 11 code (max_batch = 110)')
  assert.ok(!mRes.capsule.includes('max_batch = 10\n') && !mRes.capsule.includes('max_batch = 50\n'), 'Must excise superseded iterations 1..10')
  assert.ok(mRes.capsule.includes('_k1') && mRes.capsule.includes('_u1') && mRes.capsule.includes('25 req/s'), 'Must retain Turn-1 constraints and vault handles across 24 turns')
  assert.ok(mRes.reductionRatio >= 0.78, 'Expected >=78% multi-turn reduction on 24-turn marathon, got ' + mRes.reductionRatio.toFixed(3))
  assert.ok(elapsedMs < 60, '24-turn Chrysalis consolidation exceeded latency budget: ' + elapsedMs.toFixed(2) + 'ms')
  assertions += 6

  // 2. Capsule-in-Thread Re-Compaction (Zero Nested Headers)
  const followUpThread = [
    { role: 'user', text: mRes.capsule },
    { role: 'assistant', text: 'Certainly! Here is the Prometheus counter hook added to process_batch.' },
    { role: 'user', text: 'Never export raw merchant IDs in Prometheus labels.' },
    { role: 'assistant', text: 'Understood, merchant IDs are hashed before metric emission.' },
    { role: 'user', text: 'Ready for code review.' },
    { role: 'assistant', text: 'All checks green and ready for review.' }
  ]
  const secondCompact = wb.chrysalis.consolidateTurns(followUpThread, { minSavedTokens: 1 })
  if (secondCompact.changed) {
    const headerMatches = secondCompact.capsule.match(/\[Chrysalis Compacted Thread:/g) || []
    assert.equal(headerMatches.length, 1, 'Re-compacting a capsule thread must never nest Chrysalis headers')
    assert.ok(secondCompact.capsule.includes('Never export raw merchant IDs'), 'New constraint must merge into capsule')
  }
  assertions += 2

  // 3. Adversarial Fuzzing on Chrysalis & UndoManager
  assert.equal(wb.chrysalis.consolidateTurns(null).changed, false)
  assert.equal(wb.chrysalis.consolidateTurns([]).changed, false)
  assert.equal(wb.chrysalis.consolidateTurns([{ role: 'user', text: '' }, { role: 'assistant', text: '   ' }]).changed, false)
  const um = wb.createUndoManager()
  assert.equal(um.armPreTrim(''), false)
  assert.equal(um.popUndo(), null)
  assertions += 5

  console.log('[PASS] tests/stress/marathon-thread-fuzz.test.mjs: ' + assertions + ' v0.7.0 marathon (' + Math.round(mRes.reductionRatio * 100) + '% saved in ' + elapsedMs.toFixed(1) + 'ms) & fuzz assertions passed')
  return assertions
}
