import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const manifest = JSON.parse(fs.readFileSync('manifest.json', 'utf8'))
const expected = ['src/core/tokenizer.js', 'src/engines/pruner.js', 'src/engines/chromamorph.js', 'src/core/release-json.js', 'src/extension/release-content.js']
assert.deepEqual(manifest.content_scripts[0].js, expected)
assert.equal(manifest.content_scripts.length, 1)
assert.equal(manifest.background, undefined)
assert.equal(manifest.permissions, undefined)
const sb = vm.createContext({})
for (const file of expected) {
  const code = fs.readFileSync(file, 'utf8')
  const script = new vm.Script(code, { filename: file })
  if (!file.includes('extension/')) script.runInContext(sb)
}
const { plan } = sb.Waterbrr.releaseJson
const prefix = 'JSON table [columns, rows]. Values follow column order: '
const rows = Array.from({ length: 10 }, (_, i) => ({ row: i + 1, status: 'ok' }))
const small = plan(JSON.stringify(rows, null, 2), { pack: true })
assert.ok(small.after < small.before)
const [cols, values] = JSON.parse(small.text.slice(prefix.length))
assert.deepEqual(values.map(row => Object.fromEntries(cols.map((k, i) => [k, row[i]]))), rows)
const literals = ['9007199254740993121', '-0', '1e-20', '"001"', '""', 'null', 'true', '"a  b\\n\\t\\\""', '{"x":[1,2],"y":null}']
const raw = '[' + literals.map(v => '{ "long_repeated_column_name" : ' + v + ', "other_repeated_column_name" : 1 }').join(',\n') + ']'
const result = plan(raw, { pack: true })
assert.ok(result.text.startsWith(prefix))
assert.equal(result.text.slice(prefix.length), '[["long_repeated_column_name","other_repeated_column_name"],[' + literals.map(v => '[' + v + ',1]').join(',') + ']]')
for (const text of ['{"x":1}', '[{"x":1},{"y":2}]', '[{"x":1,"\\u0078":2},{"x":3,"\\u0078":4}]', '[{"x":1}]\nSummarize this.', '[{"x":', '<div>code</div>', 'x'.repeat(250001)]) assert.equal(plan(text), null)
assert.equal(plan(small.text), null)
console.log('PASS: release manifest, JSON round-trip, exact literals, unsupported inputs, and repeat application')

const pretty = JSON.stringify(rows, null, 2)
const keep = plan(pretty)
assert.equal(keep.text, JSON.stringify(rows))
assert.equal(keep.changesFormat, false)
const fence = String.fromCharCode(96).repeat(3)
const head = '  Keep this  exactly.\n' + fence + 'python\n    print("x")\n' + fence + '\n'
const tail = '\nDo not change this  instruction.  '
const mixed = head + fence + 'json\n' + pretty + '\n' + fence + tail
assert.equal(plan(mixed).text, head + fence + 'json\n' + JSON.stringify(rows) + '\n' + fence + tail)
assert.equal(plan(fence + 'json\n' + pretty), null)
assert.equal(plan(fence + fence + 'text\n' + mixed + '\n' + fence + fence), null)
const nd = rows.map(r => JSON.stringify(r).replace(':', ': ')).join('\n')
assert.equal(plan(nd).text, rows.map(r => JSON.stringify(r)).join('\n'))
const ndPack = plan(nd, { pack: true })
assert.equal(ndPack.format, 'NDJSON table')
const [nk, nv] = JSON.parse(ndPack.text.split(': ')[1])
assert.deepEqual(nv.map(row => Object.fromEntries(nk.map((k, i) => [k, row[i]]))), rows)
const line = 'INFO worker heartbeat healthy'
const logs = Array(30).fill(line).concat('ERROR unique event', line, line).join('\n')
assert.equal(plan(logs), null)
const lp = plan(logs, { pack: true })
assert.deepEqual(JSON.parse(lp.text.split(': ')[1]), [[30, line], 'ERROR unique event', [2, line]])
assert.equal(plan(logs + '\nWhat happened?', { pack: true }), null)
console.log(`PASS: JSON table ${small.before} to ${small.after}, NDJSON ${ndPack.before} to ${ndPack.after}, repeated logs ${lp.before} to ${lp.after} estimated tokens`)
const redactScript = new vm.Script(fs.readFileSync('src/core/private-redact.js', 'utf8'))
redactScript.runInContext(sb)
const { redact } = sb.WaterbrrPrivate
const dummy = 'sk-proj-' + 'AbC9'.repeat(7)
const input = JSON.stringify({ password: dummy + ' trailing words', api_key: 'other dummy', note: 'keep' })
const red = redact(input)
assert.equal(red.count, 2)
assert.ok(!red.text.includes(dummy) && !red.text.includes('trailing words') && !red.text.includes('other dummy'))
assert.equal(JSON.parse(red.text).note, 'keep')
assert.equal(redact(red.text).count, 0)
assert.equal(redact('Authorization: Bearer abc1234').count, 1)
assert.equal(redact('-----BEGIN PRIVATE KEY-----\nDUMMY\n-----END PRIVATE KEY-----').count, 1)
assert.equal(redact('nothing to redact').count, 0)
assert.equal(redact('x'.repeat(100001)), null)
console.log('PASS: Private Paste redaction, JSON validity, idempotency, and input cap')
