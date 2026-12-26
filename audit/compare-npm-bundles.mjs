import { execa } from 'execa'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { build, version as vite } from 'vite'

const registry = '--registry=https://registry.npmjs.org'
const output = await fs.mkdtemp(
  fileURLToPath(new URL('prod-perf-npm-bundles-', import.meta.url)),
)
console.log(output)
const temp = path.join(output, 'tmp')
await fs.mkdir(temp)
const env = {
  TEMP: temp,
  TMP: temp,
  TMPDIR: temp,
  npm_config_cache: path.join(output, 'npm-cache'),
}

async function measure(directory, name, version) {
  const root = path.join(output, directory)
  await fs.mkdir(root)
  const manifest = {
    private: true,
    type: 'module',
    dependencies: { [name]: version },
  }
  await fs.writeFile(path.join(root, 'package.json'), JSON.stringify(manifest))
  await execa(
    'npm',
    [
      'install',
      registry,
      '--package-lock=true',
      '--lockfile-version=3',
      '--ignore-scripts',
      '--no-audit',
      '--no-fund',
    ],
    { cwd: root, env },
  )
  const spec = `${name}@${version}`
  const { stdout } = await execa(
    'npm',
    ['view', registry, spec, 'dist', '--json'],
    {
      cwd: root,
      env,
    },
  )
  const { unpackedSize, fileCount } = JSON.parse(stdout)
  const lock = JSON.parse(
    await fs.readFile(path.join(root, 'package-lock.json'), 'utf8'),
  )
  assert.equal(lock.packages[`node_modules/${name}`].version, version)
  const input = path.join(root, 'entry.js')
  await fs.writeFile(
    input,
    `import { Editor } from '${name}'
import '${name}/dist/index.css'
const editor = new Editor({ target: document.body, props: { value: '' } })
editor.$on('change', event => editor.$set({ value: event.detail.value }))
`,
  )
  const result = await build({
    root,
    configFile: false,
    envFile: false,
    logLevel: 'error',
    build: {
      target: 'es2020',
      minify: 'esbuild',
      rollupOptions: { input },
    },
  })
  const files = result.output.map((item) => {
    const content = item.type === 'chunk' ? item.code : item.source
    return {
      file: item.fileName,
      bytes: Buffer.byteLength(content),
      gzip: gzipSync(content, { level: 9 }).length,
    }
  })
  assert.deepEqual(files.map(({ file }) => path.extname(file)).sort(), [
    '.css',
    '.js',
  ])
  return {
    spec,
    unpackedSize,
    fileCount,
    files,
    gzipTotal: files[0].gzip + files[1].gzip,
  }
}

const results = {
  node: process.version,
  npm: (await execa('npm', ['--version'], { env })).stdout,
  vite,
  upstream: await measure('upstream', 'bytemd', '1.22.0'),
  fork: await measure('fork', '@jihua/bytemd', '1.22.4'),
  forkLatest: await measure('fork-latest', '@jihua/bytemd', '1.22.6'),
}
const report = JSON.stringify(results, null, 2)
await fs.writeFile(path.join(output, 'sizes.json'), report)
console.log(report)
