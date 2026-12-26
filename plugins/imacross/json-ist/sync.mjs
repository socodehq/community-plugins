// Copies json.ist's sources into src/. They are changed there, not here, so the website and the
// plugin stay the same editor.
// Usage: node sync.mjs <json.ist checkout>
import { cpSync, rmSync } from 'node:fs'
import path from 'node:path'
import { FILES } from './website-only.mjs'

const from = path.resolve(process.argv[2] ?? '', 'src')
const to = path.join(import.meta.dirname, 'src')
const skip = new Set(FILES.map((name) => path.join(from, name)))
if (!process.argv[2]) throw new Error('usage: node sync.mjs <json.ist checkout>')
rmSync(to, { recursive: true, force: true })
cpSync(from, to, { recursive: true, filter: (file) => !skip.has(file) && path.basename(file) !== '.DS_Store' })
