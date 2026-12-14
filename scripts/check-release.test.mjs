import assert from 'node:assert/strict'
import test from 'node:test'
import { assertRelease } from './check-release.mjs'
import manifest from '../vendor/manifest.json' with { type: 'json' }
import pin from '../release.lock.json' with { type: 'json' }

test('reject browser or API drift even when their wallet responses agree', () => {
  const revisions = { frontend: 'a'.repeat(40), backend: 'b'.repeat(40) }
  const version = { ...pin, environment: 'production', wasmSha256: manifest.sha256['recovery.wasm'] }
  const front = { ...version, revision: revisions.frontend }
  const back = { ...version, revision: revisions.backend }
  assertRelease(front, back, revisions)
  for (const field of ['revision','source','manifestSha256','wasmSha256']) {
    assert.throws(() => assertRelease({...front, [field]: '0'.repeat(front[field].length)}, back, revisions))
    assert.throws(() => assertRelease(front, {...back, [field]: '0'.repeat(back[field].length)}, revisions))
  }
  assert.throws(() => assertRelease(front, {...back, environment: 'preview'}, revisions))
})
