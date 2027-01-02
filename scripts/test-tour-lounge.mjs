import test from 'node:test'
import assert from 'node:assert/strict'
import { createLoungeShot, loungeCamera } from '../src/tour/loungeShot.ts'

test('the full lens stays inside the Cycles render throughout the pan', () => {
  for (const [w, h] of [[390,844], [768,1024], [1280,720], [3440,1440]]) {
    let previous = -Infinity
    for (let i = 0; i <= 900; i++) {
      const { yaw, focal, horizon } = loungeCamera(.395 + i / 10000, w, h)
      const halfView = Math.atan(w / (2 * focal)) * 180 / Math.PI
      assert.ok(yaw >= previous)
      assert.ok(yaw - halfView >= -137 && yaw + halfView <= 43)
      assert.ok(Math.atan(horizon / focal) <= 41 * Math.PI / 180)
      assert.ok(Math.atan((h - horizon) / focal) <= 49 * Math.PI / 180)
      previous = yaw
    }
  }
})

test('both stops are reversible, with the original tour outside them and during loading', async t => {
  const original = globalThis.Image
  globalThis.Image = class {
    style = {}
    async decode() {}
  }
  t.after(() => {
    if (original) globalThis.Image = original
    else delete globalThis.Image
  })
  let tiles = [], visible = false
  const shot = createLoungeShot({
    replaceChildren(...faces) { tiles = faces },
    classList: {
      toggle(_, state) { visible = state },
      remove() { visible = false },
    },
  }, () => {})
  const render = p => shot.render(p, 1280, 720)
  assert.equal(render(.45), false)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(tiles.length, 3)
  const kitchen = tiles.map(tile => tile.style.transform)
  assert.equal(render(.42), true)
  assert.notDeepEqual(tiles.map(tile => tile.style.transform), kitchen)
  assert.equal(render(.45), true)
  assert.deepEqual(tiles.map(tile => tile.style.transform), kitchen)
  for (const p of [.485, .52, 1, .3949, .37, 0]) {
    assert.equal(render(p), false)
    assert.equal(visible, false)
  }
  shot.dispose()
  assert.equal(tiles.length, 0)
  globalThis.Image = class { async decode() { throw new Error('Unavailable tile') } }
  const failed = createLoungeShot({}, () => {})
  failed.render(.37, 1280, 720)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(failed.render(.42, 1280, 720), false)
})
