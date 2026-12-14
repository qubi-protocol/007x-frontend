import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const repository = 'https://github.com/qubi-protocol/protocol.git'
const revision = '1dfb060e777ef41011745008b9a9222dc17c20a6'
const snapshot = new URL('../public/v14.json', import.meta.url)
const usage = 'Usage: node scripts/replay-proof.mjs [--write] [--offline] [path/to/qubi-checkout]'
const { values, positionals } = parseArgs({
  options: { write: { type: 'boolean' }, offline: { type: 'boolean' }, help: { type: 'boolean' } },
  allowPositionals: true,
})
if (values.help) {
  console.log(usage)
  process.exit(0)
}
assert(positionals.length <= 1, usage)
assert(!values.offline || positionals.length, '--offline requires a local qubi checkout and cached Cargo dependencies')
assert(Number(process.versions.node.split('.')[0]) >= 26, 'Use Node.js 26 or newer for the upstream TypeScript verifier')

function run(cwd, program, args, env = process.env) {
  return execFileSync(program, args, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()
}

// Export only the pinned tree. Even a local checkout can contain untracked files
// or live under another Cargo workspace, both of which could affect the build.
function exportReplay(work) {
  const checkout = positionals.length ? resolve(positionals[0]) : join(work, 'repo')
  const git = (...args) => run(checkout, 'git', ['--no-replace-objects', '--no-optional-locks', ...args])
  if (positionals.length) {
    assert.equal(git('rev-parse', '--verify', 'HEAD'), revision, 'Unexpected qubi checkout revision')
    assert.equal(git('status', '--porcelain', '--untracked-files=no'), '', 'The qubi checkout has tracked changes')
  } else {
    mkdirSync(checkout)
    git('init', '--quiet')
    git('fetch', '--quiet', '--no-tags', '--depth=1', repository, revision)
    assert.equal(git('rev-parse', '--verify', 'FETCH_HEAD'), revision, 'Unexpected fetched revision')
  }
  const archive = join(work, 'v14.tar')
  git('archive', '--format=tar', '--output=' + archive, revision + ':research/v14')
  run(work, 'tar', ['-xf', archive])
}

function verifyFiles(directory) {
  const expected = new Set([
    'public.json', 'guest.elf', 'generic-receipt.json', 'grouped-receipt.json', 'report.json', 'receipt-shapes.json',
  ])
  const checksums = new Map()
  const manifest = readFileSync(join(directory, 'SHA256SUMS'), 'utf8')
  for (const line of manifest.trimEnd().split(/\r?\n/)) {
    const entry = /^([a-f0-9]{64})  ([\w.-]+)$/.exec(line)
    assert(entry && expected.delete(entry[2]), 'Malformed, duplicate or unexpected SHA256SUMS entry')
    const [, hash, name] = entry
    const actual = createHash('sha256').update(readFileSync(join(directory, name))).digest('hex')
    assert.equal(actual, hash, 'Checksum mismatch for ' + name)
    checksums.set(name, actual)
  }
  assert.equal(expected.size, 0, 'Incomplete SHA256SUMS')
  return checksums
}

function replay(work) {
  exportReplay(work)
  const results = join(work, 'results')
  const read = (name) => JSON.parse(readFileSync(join(results, name), 'utf8'))
  const checksums = verifyFiles(results)
  // The pinned upstream runner builds with cargo --locked, then invokes replay.ts.
  const args = ['replay/run.sh']
  if (values.offline) args.push('--offline')
  const verified = JSON.parse(run(work, 'sh', args, {
    ...process.env,
    PATH: dirname(process.execPath) + delimiter + process.env.PATH,
    CARGO_TARGET_DIR: process.env.CARGO_TARGET_DIR ? resolve(process.env.CARGO_TARGET_DIR) : join(work, 'target'),
  }))
  const { image_id: imageId, parameters } = read('public.json').profile
  function receipt(arm) {
    const { accepted_primary, rejected_alternate } = verified[arm]
    assert.equal(accepted_primary, true, arm + ' primary was not accepted')
    assert.equal(rejected_alternate, true, arm + ' alternate was not rejected')
    const name = arm + '-receipt.json'
    const record = read(name)
    assert.equal(record.image_id, imageId)
    const proofBytes = Buffer.from(record.proof, 'base64').length
    assert.equal(proofBytes, 3_051_165, 'Unexpected proof length for ' + arm)
    return { accepted_primary, rejected_alternate, proofBytes, sha256: checksums.get(name) }
  }
  // Wall-clock timings vary. Only retain facts that another verifier can reproduce.
  return { revision, imageId, parameters, generic: receipt('generic'), grouped: receipt('grouped') }
}

const work = mkdtempSync(join(tmpdir(), 'qubi-v14-'))
try {
  const output = JSON.stringify(replay(work), null, 2) + '\n'
  if (values.write) {
    writeFileSync(snapshot, output)
    console.log('Verified both receipts and wrote public/v14.json')
  } else {
    assert.equal(readFileSync(snapshot, 'utf8'), output, 'Public V14 snapshot differs from the verified replay')
    console.log('Both receipts verified. The replay matches public/v14.json byte for byte.')
  }
} finally {
  rmSync(work, { recursive: true, force: true })
}
