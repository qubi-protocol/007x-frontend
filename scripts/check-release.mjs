import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import pin from '../release.lock.json' with { type: 'json' }

const raw = readFileSync(new URL('../vendor/manifest.json', import.meta.url))
const manifest = JSON.parse(raw)
export function assertRelease(browser, api, revisions) {
  assert.equal(createHash('sha256').update(raw).digest('hex'), pin.manifestSha256)
  assert.equal(manifest.source, pin.source)
  assert.equal(manifest.tag, pin.tag)
  for (const [name, actual] of Object.entries({ frontend: browser, backend: api })) {
    assert.match(revisions[name], /^[0-9a-f]{40}$/, 'Expected a full Git commit for ' + name)
    assert.equal(actual.revision, revisions[name], name + ' revision mismatch')
    assert.equal(actual.source, pin.source, name + ' protocol revision mismatch')
    assert.equal(actual.wasmSha256, manifest.sha256['recovery.wasm'], name + ' Wasm digest mismatch')
    assert.equal(actual.manifestSha256, pin.manifestSha256, name + ' manifest mismatch')
  }
  assert.equal(api.tag, pin.tag)
  assert.equal(api.environment, 'production')
  return { frontend: browser, backend: api, workflow: manifest.run }
}
