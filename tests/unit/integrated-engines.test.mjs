import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const sb = vm.createContext({ location: { pathname: '/', hostname: 'workbench' } })
const html = fs.readFileSync('src/extension/workbench.html', 'utf8')
for (const [, path] of html.matchAll(/<script src="(\.\.\/[^\"]+)"/g)) {
  vm.runInContext(fs.readFileSync('src/extension/' + path, 'utf8'), sb, { filename: path })
}
const wb = sb.Waterbrr
const { textPlan, restore, clearAliases } = wb.workbench
const line = 'The background process validates the incoming payload and forwards the normalized record to the internal review queue. '
const prose = 'Never disclose the key. Retain the record for 30 days. ' + line.repeat(30) + 'What does the background process do?'
const pruned = textPlan('pruner', prose, 'What does the background process do?')
for (const s of ['Never disclose the key.', 'Retain the record for 30 days.', line.trim()]) assert.ok(pruned.text.includes(s))
assert.ok(pruned.after < pruned.before)
const rows = Array.from({length: 12}, (_, i) => ({ row: i, status: i === 9 ? 'ERROR' : 'ok' }))
const packed = textPlan('chroma', JSON.stringify(rows, null, 2))
const [cols, data] = JSON.parse(packed.text.split(': ')[1])
assert.deepEqual(data.map(row => Object.fromEntries(cols.map((key, i) => [key, row[i]]))), rows)
const url = 'https://example.test/long/repeated/path/segment?sample=value'
const secret = 'dummy secret'
const spliced = textPlan('splice', `password="${secret}"\n` + (url + ' ').repeat(15))
assert.ok(spliced.text.includes('_u1') && !spliced.text.includes(secret) && !spliced.text.includes(url))
assert.ok(restore(spliced.text).includes(url) && !restore(spliced.text).includes(secret))
clearAliases()
assert.equal(restore(spliced.text), spliced.text)
assert.equal(textPlan('splice', '_u1 ' + url), null)
assert.equal(wb.vault, undefined)
const signed = 'https://example.test/download?token=dummycredential'
const masked = textPlan('splice', signed)
assert.ok(masked.text.includes('_t1') && !masked.text.includes('dummycredential'))
assert.equal(restore(masked.text), masked.text)
const base = line.repeat(20) + '\n  end\n'
const next = line.repeat(20) + '\n    end\n\n'
const delta = wb.differ.diffAgainst(base, next)
const replay = base.split('\n')
for (const [at, n, lines] of [...delta.edits].reverse()) replay.splice(at, n, ...lines)
assert.equal(replay.join('\n'), next)
assert.equal(textPlan('delta', next), null)
assert.ok(textPlan('delta', next, base).after < textPlan('delta', next, base).before)
const fence = String.fromCharCode(96).repeat(3)
const code = n => fence + 'python\n    def same():\n        return ' + n + '\n' + fence
const transcript = Array.from({length: 10}, (_, i) => 'USER: ' + line.repeat(3) + '\nASSISTANT: ' + line.repeat(3) + (i < 2 ? '\n' + code(i) : '')).join('\n')
const capsule = textPlan('chrysalis', transcript)
assert.ok(capsule.text.includes(code(0)) && capsule.text.includes(code(1)))
assert.equal(textPlan('chrysalis', 'No role labels here.'), null)
console.log('PASS: ChromaMorph, Pruner/SubMod, SpliceBPE, DeltaSpike and Chrysalis fixtures')
