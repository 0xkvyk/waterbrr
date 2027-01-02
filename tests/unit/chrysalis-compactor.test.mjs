import assert from 'node:assert/strict'
import { loadWaterbrrCore } from '../helpers/env.mjs'

const FENCE = String.fromCharCode(96, 96, 96)

export async function runChrysalisV070UnitTests() {
  const wb = await loadWaterbrrCore()
  let passed = 0

  // Test 1: Multi-turn code superseding keeps ONLY latest function revision + distinct SQL schema
  const codeTurns = [
    {
      role: 'user',
      text: 'Build a batch settlement helper settle_batch(items) and ledger SQL table.\n' + FENCE + 'python\ndef settle_batch(items):\n    limit = 10\n    out = []\n    for x in items:\n        if x < limit:\n            out.append(x)\n    return out\n' + FENCE
    },
    {
      role: 'assistant',
      text: 'Certainly! I would be delighted to help you set that up today.\n' + FENCE + 'sql\nCREATE TABLE ledger (\n    id TEXT PRIMARY KEY,\n    amount_usd NUMERIC NOT NULL\n)\n' + FENCE + '\n' + FENCE + 'python\ndef settle_batch(items):\n    limit = 20\n    out = []\n    for x in items:\n        if x <= limit:\n            out.append(x)\n    return out\n' + FENCE + '\nLet me know if you need any further modifications!'
    },
    {
      role: 'user',
      text: 'Raise the cap to 25 and never allow negative values unless waived.'
    },
    {
      role: 'assistant',
      text: 'Great catch! Apologies for missing the negative guard earlier. Here is the updated code:\n' + FENCE + 'python\ndef settle_batch(items):\n    limit = 25\n    out = []\n    for x in items:\n        if 0 <= x <= limit:\n            out.append(x)\n    return out\n' + FENCE + '\nHope this helps with your deployment!'
    },
    {
      role: 'user',
      text: 'Also round each retained item to 4 decimal places.'
    },
    {
      role: 'assistant',
      text: 'Of course! Here is the revised implementation:\n' + FENCE + 'python\ndef settle_batch(items):\n    limit = 25\n    out = []\n    for x in items:\n        if 0 <= x <= limit:\n            out.append(round(x, 4))\n    return out\n' + FENCE + '\nFeel free to ask if anything else comes up!'
    }
  ]

  const res1 = wb.chrysalis.consolidateTurns(codeTurns)
  assert.equal(res1.changed, true, 'Chrysalis must compress 6-turn coding thread')
  assert.ok(res1.capsule.includes('round(x, 4)'), 'Must retain final v4 settle_batch implementation')
  assert.ok(!res1.capsule.includes('limit = 10') && !res1.capsule.includes('limit = 20'), 'Must drop superseded v1 and v2 function bodies')
  assert.ok(res1.capsule.includes('CREATE TABLE ledger'), 'Must preserve distinct SQL table block')
  assert.ok(!res1.capsule.includes('delighted to help'), 'Must strip assistant pleasantry filler')
  assert.ok(res1.reductionRatio >= 0.35, 'Expected >=35% reduction on 6-turn code chat, got ' + res1.reductionRatio)
  passed += 1

  // Test 2: Negation, numeric threshold & vault handle (_k1, _u1) preservation across 8 turns
  const specTurns = [
    { role: 'user', text: 'We are designing the ap-southeast gateway proxy for merchant settlement streams.' },
    { role: 'assistant', text: 'Certainly! I would be delighted to walk through the architecture options in detail. Gateway proxies typically terminate TLS at the edge and forward gRPC frames.' },
    { role: 'user', text: 'Rule A: Mutation calls must never exceed 25 req/s unless holding a signed clearinghouse waiver.' },
    { role: 'assistant', text: 'Sure! We will enforce a per-merchant token bucket capped at 25 rps with waiver bypass.' },
    { role: 'user', text: 'Rule B: Payload compression is strictly forbidden above 120ms p99 latency, and auth must forward _k1 to _u1.' },
    { role: 'assistant', text: 'Great question! Disabling compression above 120ms avoids CPU queueing spikes while forwarding _k1 to _u1.' },
    { role: 'user', text: 'Summarize our readiness before writing the Go middleware.' },
    { role: 'assistant', text: 'Everything is aligned and ready for Go middleware implementation. Let me know if you would like the starter file!' }
  ]
  const res2 = wb.chrysalis.consolidateTurns(specTurns)
  assert.equal(res2.changed, true)
  assert.ok(res2.capsule.includes('must never exceed 25'), 'Must lock negation constraint Rule A')
  assert.ok(res2.capsule.includes('strictly forbidden') && res2.capsule.includes('120ms'), 'Must lock latency constraint Rule B')
  assert.ok(res2.capsule.includes('_k1') && res2.capsule.includes('_u1'), 'Must preserve SpliceBPE vault handles')
  passed += 1

  // Test 3: Embedded pretty JSON array inside multi-turn chat auto-compacts via ChromaMorph
  const rows = []
  let idx = 1
  while (idx <= 10) {
    rows.push({ inv_id: 'INV-' + idx, region: 'SG', usd: idx * 100, status: idx === 7 ? 'overdue' : 'paid' })
    idx += 1
  }
  const jsonTurns = [
    { role: 'user', text: 'Audit this invoice payload:\n' + FENCE + 'json\n' + JSON.stringify(rows, null, 2) + '\n' + FENCE },
    { role: 'assistant', text: 'Certainly! Invoice INV-7 is overdue while the other nine invoices are marked paid.' },
    { role: 'user', text: 'Keep all 10 invoice records in context so we can draft reminder notices.' },
    { role: 'assistant', text: 'Of course! Ready to draft the overdue notice for INV-7 whenever you say go.' }
  ]
  const res3 = wb.chrysalis.consolidateTurns(jsonTurns)
  assert.equal(res3.changed, true)
  assert.ok(res3.capsule.includes('rows[10]{inv_id,region,usd,status}:'), 'Embedded JSON must compact into TOON inside capsule')
  passed += 1

  // Test 4: Platform HTML Turn Extraction (ChatGPT, Claude, Gemini)
  const gptHtml = '<div data-message-author-role="user">Hello GPT</div><div data-message-author-role="assistant">Hi user</div>'
  const gptTurns = wb.chrysalis.extractTurnsFromHtml(gptHtml)
  assert.equal(gptTurns.length, 2)
  assert.equal(gptTurns.at(0).role, 'user')
  assert.equal(gptTurns.at(1).role, 'assistant')

  const gemHtml = '<user-query>Check budget</user-query><model-response>Budget is $400M</model-response>'
  const gemTurns = wb.chrysalis.extractTurnsFromHtml(gemHtml)
  assert.equal(gemTurns.length, 2)
  assert.equal(gemTurns.at(0).text, 'Check budget')
  passed += 1

  // Test 5: 1-Click UndoManager state lifecycle
  const um = wb.createUndoManager()
  const rawOrig = 'Original 513-token prompt with 0.045 decimal and 018956 zip'
  const trimmed = 'Trimmed 86-token prompt'
  assert.equal(um.canUndo(rawOrig), false)
  um.armPreTrim(rawOrig)
  assert.equal(um.canUndo(rawOrig), false, 'Must not enable Undo if text did not change')
  assert.equal(um.commitPostTrim(trimmed), true, 'Must commit Undo once text shrinks/changes')
  assert.equal(um.canUndo(trimmed), true)
  assert.equal(um.popUndo(), rawOrig, '1-Click Undo must restore exact original string')
  assert.equal(um.canUndo(rawOrig), false, 'Undo stack must clear after pop')
  passed += 1

  // Test 6: Short 2-turn chat must NOT prematurely trigger Chrysalis
  const tinyTurns = [
    { role: 'user', text: 'Hi there' },
    { role: 'assistant', text: 'Hello!' }
  ]
  assert.equal(wb.chrysalis.consolidateTurns(tinyTurns).changed, false)
  passed += 1

  // Test 7: Short 4-message Gemini Weather Q&A must qualify for Chrysalis compaction
  const weatherTurns = [
    { role: 'user', text: 'Will it rain in Woodlands Singapore today?' },
    { role: 'assistant', text: 'Yes, rain is likely today in Woodlands, with a 75% chance of rain overall and scattered afternoon showers expected across northern Singapore.' },
    { role: 'user', text: 'What time has the highest rain chance this afternoon?' },
    { role: 'assistant', text: 'Currently, there is a 53% chance of rain. The highest chances are early this afternoon:\n12:00: Thunderstorm (68% chance)\n13:00: Light to moderate rain (68% chance)\n14:00: Light rain (60% chance)\n15:00: Scattered thunderstorms (54% chance)\n16:00: Scattered thunderstorms (46% chance)\n17:00: Light showers rain (32% chance)\nConditions are forecast to clear up to cloudy from 18:00 onward, with a 10% chance of rain at 23:00.' }
  ]
  const weatherRes = wb.chrysalis.consolidateTurns(weatherTurns)
  assert.equal(weatherRes.changed, true, '4-turn Woodlands weather chat must be eligible for compaction')
  assert.ok(weatherRes.savedTokens >= 12, 'Must save >=12 tokens on 4-turn weather chat')
  passed += 1

  // Live 2-message Gemini Woodlands Weather DOM check
  const twoTurnWeatherDom = {
    querySelector: () => null,
    querySelectorAll: (sel) => {
      if (sel.includes('user-query')) {
        return [
          { tagName: 'USER-QUERY', className: '', getAttribute: () => null, textContent: 'Will it rain in Woodlands Singapore today?' },
          { tagName: 'MODEL-RESPONSE', className: '', getAttribute: () => null, textContent: 'Yes, rain is likely today in Woodlands, with a 75% chance of rain overall.\nCurrently, there is a 53% chance of rain. The highest chances are early this afternoon:\n- 12:00: Thunderstorm (68% chance)\n- 13:00: Light to moderate rain (68% chance)\n- 14:00: Light rain (60% chance)\n- 15:00: Scattered thunderstorms (54% chance)\n- 16:00: Scattered thunderstorms (46% chance)\n- 17:00: Light showers rain (32% chance)\nConditions are forecast to clear up to cloudy from 18:00 onward, with a 10% chance of rain at 23:00.' }
        ]
      }
      return []
    }
  }
  const liveAudit = wb.chrysalis.inspectCurrentThread(twoTurnWeatherDom, 'gemini.google.com')
  assert.equal(liveAudit.eligible, true, '2-message Woodlands Weather screen must show Compact button')
  assert.ok(liveAudit.savedTokens >= 20, '2-message weather forecast should save >=20 tokens')
  passed += 1

  console.log('[PASS] tests/unit/chrysalis-compactor.test.mjs: ' + passed + ' v0.7.0 unit test groups passed')
  return passed
}
