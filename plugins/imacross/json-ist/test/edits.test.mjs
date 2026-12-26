// An edit changes its own part of the file and nothing else.
import assert from 'node:assert/strict'
import path from 'node:path'
import { test } from 'node:test'
import { build } from 'esbuild'

const names = ['source', 'merge3', 'edit', 'json', 'numbers', 'convert']
const { outputFiles } = await build({
  stdin: {
    contents: names.map((name) => `export * from './${name}'`).join('\n'),
    resolveDir: path.join(import.meta.dirname, '..', 'src', 'utils'),
    loader: 'ts'
  },
  bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'error'
})
const json = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`)

const FILE = `{
    "id": 12345678901234567890,
    "10": 1.0, "2" : [ 1,2,
      {"a": "x\\"}", "b": null} ],
    "e": {}
}
`

test('a value is replaced where it stands', () => {
  assert.equal(json.setValues(FILE, [['2', 2, 'a']], '9'), FILE.replace('"x\\"}"', '9'))
  assert.equal(json.setValues(FILE, [['id']], '1'), FILE.replace('12345678901234567890', '1'))
  assert.equal(json.setValues(FILE, [[]], '1'), '1\n')
  assert.equal(json.setValues(FILE, [['none'], ['2', 9], ['id', 'x']], '1'), FILE)
  assert.equal(json.setValues('[[1],2]', [[0], [0, 0], [1]], '3'), '[3,3]')
})

test('removing takes one comma along', () => {
  const list = '[1, 2, 3]'
  for (const [gone, left] of [[[0], '[2, 3]'], [[1], '[1, 3]'], [[2], '[1, 2]'], [[0, 1], '[3]'], [[1, 2], '[1]'], [[0, 2], '[2]'], [[0, 1, 2], '[]']]) {
    assert.equal(json.removeValues(list, gone.map((i) => [i])), left)
  }
  assert.equal(json.removeValues('{"a":1,"b":{"c":2},"a":3}', [['a']]), '{"b":{"c":2}}')
  assert.equal(json.removeValues('{"a":{"b":1,"c":2},"d":3}', [['a', 'c'], ['a']]), '{"d":3}')
  assert.equal(json.removeValues(FILE, [[]]), FILE)
})

test('every removal leaves what JSON.parse would', () => {
  const value = JSON.parse(FILE)
  delete value['2'][2].b
  assert.deepEqual(JSON.parse(json.removeValues(FILE, [['2', 2, 'b']])), value)
})

test('a key is renamed in place, unless the name is taken', () => {
  assert.equal(json.renameMember(FILE, ['2', 2, 'b'], 'say "c"'), FILE.replace('"b"', '"say \\"c\\""'))
  assert.equal(json.renameMember(FILE, ['id'], 'e'), null)
  assert.equal(json.renameMember(FILE, ['2', 0], 'x'), null)
})

test('laying out keeps numbers and the order of keys', () => {
  const minified = '{"id":12345678901234567890,"10":1.0,"2":[1,2,{"a":"x\\"}","b":null}],"e":{}}'
  assert.equal(json.layOut(FILE, ''), `${minified}\n`)
  assert.equal(json.layOut(minified, ''), minified)
  const plain = { b: [1, { c: [] }], a: { d: 'x' } }
  assert.equal(json.layOut(JSON.stringify(plain), '  '), JSON.stringify(plain, null, 2))
  assert.equal(json.layOut('{"b":1,"a":{"d":1,"c":2}}', '', true), '{"a":{"c":2,"d":1},"b":1}')
  assert.equal(json.indentOf(FILE), '    ')
  assert.equal(json.indentOf('{\n\t"a": 1\n}'), '\t')
  assert.equal(json.indentOf('{"a": 1}'), '')
})

test('what is typed becomes JSON as it is written', () => {
  for (const [typed, text] of [['42', '42'], [' 12345678901234567890 ', '12345678901234567890'], ['true', 'true'], ['hi "you"', '"hi \\"you\\""'], ['', '""'], ['{"a":1}', '{"a":1}']]) {
    assert.equal(json.typedValue(typed), text)
  }
})

test('two changes to different keys both survive, exactly', () => {
  const at = (id, name, more = '') => `{\n  "id": ${id},\n  "name": "${name}"${more}\n}\n`
  const long = '12345678901234567890'
  assert.equal(json.mergeJsonText(at(long, 'a'), at(long, 'a', ',\n  "n": 98765432109876543210'), at(long, 'b')), at(long, 'b', ',\n  "n": 98765432109876543210'))
  assert.equal(json.mergeJsonText(at(1, 'a'), at(2, 'a'), at(3, 'b')), at(3, 'b'))
  assert.equal(json.mergeJsonText('{"a":1}', '{"a":2}', '{"a":'), '{"a":')
  assert.equal(json.mergeJsonText('{"a":1,"b":1}', '{"a":1}', '{"a":2,"b":1}'), '{"a":2}')
})

test('numbers a double cannot hold are shown and copied as written', () => {
  const { value } = json.parseJson('{"id":12345678901234567890,"n":[1e400],"small":5}')
  assert.equal(json.writtenNumber(value, 'id'), '12345678901234567890')
  assert.equal(json.writtenNumber(value.n, 0), '1e400')
  assert.equal(json.writtenNumber(value, 'small'), undefined)
  assert.equal(json.stringifyExact(value), '{"id":12345678901234567890,"n":[1e400],"small":5}')
  assert.equal(json.toCsv([value]), 'id,n,small\n12345678901234567890,[1e400],5')
})
