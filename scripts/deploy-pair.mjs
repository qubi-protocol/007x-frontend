// Run in the frontend checkout with the clean matching backend checkout beside it.
// Deploy only the revisions that will be tested. No cloud tokens are written here.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import assert from 'node:assert/strict'
import api from '../release-api.json' with { type: 'json' }
import pin from '../release.lock.json' with { type: 'json' }

const backend = resolve(process.argv[2] ?? '../backend')
const frontend = process.cwd()
const repo = 'qubi-protocol/007x-frontend'
function run(cwd, program, args) {
  return execFileSync(program, args, { cwd, encoding: 'utf8', stdio: ['ignore','pipe','inherit'] }).trim()
}
function check(dir, name, releaseFile) {
  const read = name => JSON.parse(readFileSync(join(dir,name), 'utf8'))
  const git = (...args) => run(dir, 'git', args)
  const revision = git('rev-parse','HEAD')
  assert.equal(git('status','--porcelain'), '', 'Commit or remove untracked changes before releasing')
  assert.equal(git('branch','--show-current'), 'main')
  assert.equal(read('.vercel/project.json').projectName, name)
  assert.deepEqual(read(releaseFile), pin)
  assert.equal(run(dir,'gh',['api','repos/qubi-protocol/' + name + '/commits/main','--jq','.sha']), revision)
  run(dir, 'node', ['scripts/verify-release.mjs', 'vendor', releaseFile, '--installed'])
  return revision
}
const be = check(backend,'007x-backend','src/release.lock.json')
assert.equal(be, api.revision)
const fe = check(frontend,'007x-frontend','release.lock.json')
for (const [dir, rev, slug] of [[backend, be, '007x-backend'], [frontend, fe, '007x-frontend']]) {
  const project = JSON.parse(readFileSync(join(dir,'.vercel/project.json'), 'utf8'))
  const commit = 'RELEASE_COMMIT=' + rev
  const out = run(dir,'npx',['--yes','vercel@68.6.0','deploy','--prod','--yes','--scope', project.orgId,
    '--env', commit, '--build-env', commit, '--json'])
  const res = JSON.parse(out).deployment
  assert.equal(res.readyState, 'READY')
  assert.equal(res.productionUrl, 'https://' + slug + '.vercel.app')
  console.log(slug, rev, res.id, res.productionUrl)
}
const response = run(frontend, 'gh', ['workflow','run','deployed.yml','--repo',repo,'--ref','main'])
console.log('Checking the deployed pair', response)
const id = response.match(/\/runs\/(\d+)/)?.[1]
assert(id, 'Check the deployed workflow in GitHub Actions with a current version of gh')
execFileSync('gh', ['run','watch',id,'--repo',repo,'--exit-status','--interval','10'], { stdio:'inherit' })
