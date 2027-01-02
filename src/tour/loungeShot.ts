import { ease } from './progress.ts'

// These bounds are the midpoints between Guest, Living, Kitchen and Study.
// Only the two middle chapters use this shot. All positions are reversible.
export function loungeCamera(progress: number, width: number, height: number) {
  const pan = ease(.409, .464, progress)
  const travel = ease(.395, .485, progress)
  // Let a narrow crop follow the centre of the island as the window comes in.
  const portrait = 1 - ease(.46, 1, width / height)
  const yaw = -91 + 16 * travel + (56 + 4 * portrait) * pan
  // Keep architectural verticals upright. Change lens and shift instead of
  // pitching the camera down, which would make the walls lean outwards.
  const focal = Math.max(width * (.565 + .05 * pan), height * (.84 - .12 * portrait))
  const horizon = height * (.39 - .018 * travel)
  return { yaw, focal, horizon }
}

export function createLoungeShot(layer: HTMLElement, onReady: () => void) {
  const angles = [-107, -47, 13] // optical axes from pack-tour-lounge.mjs
  const radius = 640 * Math.sqrt(3)
  let loading = false, ready = false, disposed = false
  let shown = false
  let current = 0, width = 0, height = 0
  const faces = angles.map(() => {
    const tile = new Image()
    tile.alt = ''
    tile.decoding = 'async'
    tile.draggable = false
    return tile
  })

  function paint() {
    const visible = current >= .395 && current < .485
    if (visible !== shown) {
      shown = visible
      layer.classList.toggle('is-visible', visible)
      if (visible) onReady()
    }
    if (!visible) return
    const {yaw, focal, horizon} = loungeCamera(current, width, height)
    for (let i = 0; i < faces.length; i++) {
      const turn = yaw - angles[i]
      const style = faces[i].style
      // Cull planes that would cross the eye plane behind the camera.
      style.visibility = Math.abs(turn) < 73 ? 'visible' : 'hidden'
      style.transform = 'translateY(' + horizon + 'px) perspective(' + focal +
        'px) translateZ(' + focal + 'px) rotateY(' + turn + 'deg) translateZ(' + -radius + 'px)'
    }
  }

  async function prepare() {
    loading = true
    try {
      await Promise.all(faces.map((face,i) => {
        face.src = '/tour/lounge/' + i + '.webp'
        return face.decode()
      }))
      if (disposed) return
      layer.replaceChildren(...faces)
      ready = true
      paint()
    } catch {
      // Keep the existing 3D walkthrough on failed or unsupported decodes.
      ready = false
    }
  }

  return {
    render(progress: number, w: number, h: number) {
      current = progress
      width = w
      height = h
      if (!loading && progress > .28 && progress < .59) void prepare()
      if (!ready) return false
      paint()
      // Let the normal camera catch up underneath before either exit.
      return progress > .405 && progress < .47
    },
    dispose() {
      disposed = true
      layer.classList.remove('is-visible')
      layer.replaceChildren()
    },
  }
}
