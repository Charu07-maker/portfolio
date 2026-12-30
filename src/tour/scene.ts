// Coordinates are in facade units. The eye starts 920 units out from the
// glazing, then crosses z=0 and turns towards the adjoining kitchen.
const eye = 920
const center = 836
const horizon = 518
const width = 1672
const height = 941

export function clamp(t: number) {
  return Math.max(0, Math.min(1, t))
}
export function ease(from: number, to: number, t: number) {
  const v = clamp((t - from) / (to - from))
  return v * v * (3 - 2 * v)
}

function panel(parent: HTMLElement, name: string, w: number, h: number, pose: string) {
  const el = document.createElement('div')
  el.className = 'surface ' + name
  el.style.width = w + 'px'
  el.style.height = h + 'px'
  el.style.transform = pose ? 'var(--view) ' + pose : 'none'
  parent.append(el)
  return el
}

export function buildScene(world: HTMLElement) {
  world.replaceChildren()
  const rooms = document.createElement('div')
  const facade = document.createElement('div')
  world.append(rooms, facade)
  const depth = 398
  const scale = depth / center
  const face = 'translate3d(-398px,' + (-height * scale / 2) + 'px,-398px) scale(' + scale + ')'
  // Return the walls to the entry. The kitchen continues the right wall
  // beyond the plane of the glazing, revealed once the camera is inside.
  const hall = document.createElement('div')
  rooms.append(hall)
  panel(hall, 'return', 399, 450, 'translate3d(-398px,-225px,0) rotateY(90deg)')
  panel(hall, 'return', 399, 450, 'translate3d(398px,-225px,-398px) rotateY(-90deg)')
  panel(hall, 'floor', 798, 400, 'translate3d(-399px,223px,-398px) rotateX(90deg)')
  panel(hall, 'ceiling', 798, 400, 'translate3d(-399px,-223px,-398px) rotateX(90deg)')
  panel(rooms, 'living', width + 5, height, face)
  const kitchen = panel(rooms, 'kitchen', width, height, 'rotateY(-90deg) ' + face)

  // Project each strip of the original elevation onto a plane with independent
  // near and far edges. Inverse depth varies linearly in image space. This
  // keeps the paving level and the risers upright as the camera goes upstairs.
  const exterior: { el: HTMLElement, minX: number, minY: number, minZ: number }[] = []
  function surface(x: number, y: number, w: number, h: number, zTop = 0, zBottom = zTop) {
    const a = eye / (eye - zTop)
    const b = (eye / (eye - zBottom) - a) / h
    const matrix = [1,0,0,0, 0,1,eye*b,b, 0,0,1,0, x-center,y-horizon,eye*(a-1),a]
    const el = panel(facade, 'exterior', w + .45, h + .45, 'matrix3d(' + matrix + ')')
    const nearest = Math.min(zTop,zBottom)
    const unit = 1 - nearest / eye
    exterior.push({
      el,
      minX: Math.max(0, x - center, center - (x + w)) * unit,
      minY: Math.max(0, y - horizon, horizon - (y + h)) * unit,
      minZ: nearest,
    })
    el.style.backgroundPosition = '-' + x + 'px -' + y + 'px'
  }
  surface(0, 0, width, 362, 87)
  surface(0, 362, width, 48, 87, 0)
  surface(0, 410, width, 7)
  surface(0, 417, 567, 208)
  surface(1105, 417, width - 1105, 208)
  const steps = [[625,0],[644,85],[657,85],[665,126],[677,126],[688,177],[703,177],[941,595]]
  for (let i = 1; i < steps.length; i++) {
    const [y, z] = steps[i - 1]
    const [bottom, far] = steps[i]
    surface(0, y, width, bottom - y, z, far)
  }

  // Glazed sliding panels overlap the fixed sidelights as the visitor approaches.
  const doors = [-1, 1].map(side => {
    const door = panel(facade, 'glazing', 134, 209, '')
    const handle = panel(door, 'door-pull', 3, 40, '')
    handle.style.left = side < 0 ? '113px' : '6px'
    return door
  })


  return (t: number, w: number, h: number) => {
    const entry = ease(0, .72, t)
    const pan = ease(.69, .965, t)
    const finish = ease(.93, 1, t)
    const yaw = pan * 90
    const z = eye * (1 - entry) - 8 * pan
    const x = -58 * Math.sin(entry * Math.PI * 2) * (1-entry) + 38 * finish
    const initial = eye * Math.max(w / width, h / height)
    const indoor = Math.max(w * .62, h * 1.48)
    const endLens = Math.max(w * .54, h * 1.08)
    const f = initial + (indoor - initial) * ease(.16, .68, t)
      + w * .12 * Math.sin(entry * Math.PI) - (indoor - endLens) * ease(.87, 1, t)
    const offset = (horizon - height / 2) * initial / eye * (1 - entry)
    const view = 'translateY(' + offset + 'px) perspective(' + f +
      'px) translateZ(' + f + 'px) rotateY(' + yaw + 'deg) translate3d(' +
      (-x) + 'px,0,' + (-z) + 'px)'
    // Keep the transform on each face, in painter's order. Once a surface
    // leaves the frustum, stop submitting it to the compositor. In particular
    // this avoids projecting the garden to infinity at the threshold.
    const entered = z < 36
    world.style.setProperty('--view',view)
    kitchen.style.visibility = entered ? 'visible' : 'hidden'
    hall.style.visibility = entered ? 'hidden' : 'visible'
    facade.style.visibility = entered ? 'hidden' : 'visible'
    if (entered) return
    for (const {el, minX, minY, minZ} of exterior) {
      const distance = (z - minZ) / f
      const outside = distance <= 0 || minY > (h / 2 + offset + 2) * distance ||
        minX > (w / 2 + 2) * distance + Math.abs(x)
      el.style.visibility = outside ? 'hidden' : ''
    }
    const split = 136 * ease(.32, .49, t)
    doors.forEach((door, i) => {
      const left = i === 0 ? -134 - split : split
      door.style.transform = 'var(--view) translate3d(' + left + 'px,-101px,2px)'
    })
  }
}
