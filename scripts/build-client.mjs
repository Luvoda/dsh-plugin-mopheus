import { mkdir, writeFile } from 'node:fs/promises'
import { build } from 'esbuild'

const result = await build({
  entryPoints: ['src/client/index.ts'],
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'browser',
  target: 'es2020',
  external: ['react', 'react-dom', 'react/jsx-runtime'],
  logLevel: 'silent',
})

const code = result.outputFiles[0].text
const wrapped = [
  'window.__ModuleLoader__.load({id:`dsh-plugin-mopheus`,factory:require=>{',
  'var module={exports:{}};var exports=module.exports;',
  code,
  '\nreturn module.exports}})',
].join('\n')

await mkdir('lib', { recursive: true })
await writeFile('lib/client.js', wrapped)
console.log('built lib/client.js')
