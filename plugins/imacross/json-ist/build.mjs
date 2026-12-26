// Builds editor/ from src/, writes THIRD_PARTY_NOTICES.txt, then runs the tests.
// Usage: npm ci --ignore-scripts && npm run build
import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { copyFileSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { COMPONENTS } from './website-only.mjs'

const HERE = import.meta.dirname
const EDITOR = path.join(HERE, 'editor')

const websiteOnly = {
  name: 'website-only',
  setup(build) {
    build.onResolve({ filter: new RegExp(`/(${COMPONENTS.join('|')})$`) }, ({ path }) => ({ path, namespace: 'website-only' }))
    build.onLoad({ filter: /.*/, namespace: 'website-only' }, ({ path: name }) => ({
      contents: `export const ${path.basename(name)} = () => null`
    }))
  }
}

rmSync(EDITOR, { recursive: true, force: true })
const { metafile } = await build({
  absWorkingDir: HERE,
  entryPoints: { app: 'src/main.tsx' },
  outdir: EDITOR,
  bundle: true,
  splitting: true,
  format: 'esm',
  platform: 'browser',
  target: 'chrome120',
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  minify: true,
  legalComments: 'none',
  metafile: true,
  plugins: [websiteOnly],
  logLevel: 'warning'
})
copyFileSync(path.join(HERE, 'page.html'), path.join(EDITOR, 'index.html'))

for (const file of readdirSync(EDITOR)) {
  // The page's content policy refuses code made from strings.
  if (file.endsWith('.js') && /\bnew Function\b|\beval\(/.test(readFileSync(path.join(EDITOR, file), 'utf8'))) {
    throw new Error(`${file} evaluates strings as code`)
  }
}

const packages = new Set(Object.keys(metafile.inputs).flatMap((file) => /node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(file)?.[1] ?? []))
const notices = [...packages].sort().map((name) => {
  const folder = path.join(HERE, 'node_modules', name)
  const { version, license } = JSON.parse(readFileSync(path.join(folder, 'package.json'), 'utf8'))
  const file = readdirSync(folder).find((entry) => /^licen[cs]e/i.test(entry))
  // The packages of @uiw leave their repository's licence out.
  if (!file && !name.startsWith('@uiw/')) throw new Error(`${name} has no licence file`)
  const text = file ? readFileSync(path.join(folder, file), 'utf8') : readFileSync(path.join(HERE, 'licenses', 'uiw.txt'), 'utf8')
  return `${name} ${version} (${license})\n\n${text.trim()}`
})
writeFileSync(path.join(HERE, 'THIRD_PARTY_NOTICES.txt'), `The editor bundles this software.\n\n${notices.join(`\n\n${'-'.repeat(78)}\n\n`)}\n`)

execFileSync(process.execPath, ['--test', 'test/*.test.mjs'], { cwd: HERE, stdio: 'inherit' })
