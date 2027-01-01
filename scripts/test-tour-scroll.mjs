import test from 'node:test'
import assert from 'node:assert/strict'
import { startTour } from '../src/tour/startTour.ts'

test('render the newest scroll position and refine once motion stops', t => {
  const sent = []
  const document = new EventTarget()
  document.createElement = () => ({ style: {}, transferControlToOffscreen: () => ({}) })
  let worker, observer, timer
  const browser = {
    document, devicePixelRatio: 1, matchMedia: () => ({ matches: false }),
    window: { setTimeout: callback => { timer = callback; return 0 } },
    Worker: class {
      constructor() { worker = this }
      postMessage(data) { sent.push(structuredClone(data)) }
      terminate() { this.terminated = true }
    },
    IntersectionObserver: class {
      constructor(callback) { observer = callback }
      observe() {}
      disconnect() { observer = null }
    },
  }
  for (const [key, value] of Object.entries(browser)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key])
  }

  let ready = 0
  const tour = startTour({ replaceChildren() {} }, () => ready++)
  const render = progress => tour.render(progress, 1280, 720)
  render(0)
  assert.equal(sent[0].view.progress, 0)
  worker.onmessage()
  assert.equal(ready, 1)
  render(.1)
  render(.17)
  render(.235)
  assert.equal(sent.length, 2)
  worker.onmessage()
  assert.equal(sent[2].view.progress, .235)
  assert.equal(sent[2].view.moving, true)
  timer()
  assert.equal(sent.length, 3)
  worker.onmessage()
  assert.equal(sent[3].view.progress, .235)
  assert.equal(sent[3].view.moving, false)
  worker.onmessage()

  observer([{ isIntersecting: false }])
  assert.deepEqual(sent[4], { pause: true })
  render(.45)
  render(.42)
  assert.equal(sent.length, 5)
  observer([{ isIntersecting: true }])
  assert.equal(sent[5].view.progress, .42)
  worker.onmessage()
  render(0)
  assert.equal(sent[6].view.progress, 0)
  assert.equal(sent[6].view.moving, false)
  assert.equal(ready, 1)
  tour.dispose()
  assert.equal(worker.terminated, true)
  assert.equal(observer, null)
})
