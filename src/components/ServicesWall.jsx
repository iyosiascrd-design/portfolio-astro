import React, { useEffect, useMemo, useRef, useState } from "react"
import * as THREE from "three"
import gsap from "gsap"
import MaskRevealText from "./MaskRevealText"

// Globe cluster
const MAX_CARDS = 28 // safety cap on the globe size (the count normally follows your photos)
const CARD_ASPECT = 3 / 4 // width / height
const REV_SECONDS = 90 // seconds per full turn
const TILT_DEG = -16 // axis tilt, so it reads as a globe rather than a carousel
const PERSPECTIVE = 2.6 // camera distance in sphere radii (lower = stronger depth)
const BACK_OPACITY = 0.5 // opacity of cards on the far side
const PHONE_BACK_OPACITY = 0.8 // phones: the cluster is small, so far cards stay more solid
const BACK_DESATURATE = 0.45 // how much colour is lost at the very back (cards stay sharp)

// Sphere shape: points are spread evenly (Fibonacci lattice), then nudged a touch
const POINT_JITTER = 0.1 // how far each card strays from its lattice spot
const SURFACE_JITTER = [0.95, 1.05] // radius range, so the ball reads as a solid shape
const SIZE_JITTER = [0.94, 1.14] // per-card size range

// Direct manipulation
const DRAG_PITCH_LIMIT = 22 // deg, how far vertical drag may tip the globe
const CURSOR_TILT = 4 // deg, subtle lean toward the cursor
const RESUME_RATE = 0.8 // 1/s, how quickly auto-spin eases back after a release

// Hover interaction
const PHONE_CLUSTER_SCALE = 1 // phones only: scales the cluster radius and card size together (the cluster is width-limited now, so 1 keeps it clear of the edges)
const PHONE_STEP_SVH = 45 // phones: scroll distance (in screen heights) per service while the cluster is pinned
const FLOAT_HEIGHT = 0.6 // featured card height as a share of the panel height
const FLOAT_WIDTH = 0.58 // ...capped so its width never exceeds this share of the panel width
const IDLE_TEXT = 1 // opacity of the right-hand caption/keywords when nothing is hovered (1 = fully visible)
const INTRO_DIM = 0.5 // opacity the intro paragraph settles to while a service is hovered, so the caption leads
const SLOW_SPIN = 0.2 // spin speed multiplier while a card is featured
const DIM_OTHERS = 0.7 // how much the rest of the cluster fades
const INTENT_DELAY = 0.04 // s, avoids flicker when sweeping across rows

const SPRING = {
  lift: { k: 70, z: 0.85 }, // card travelling to / from the center
  spin: { k: 30, z: 1 }, // spin speed easing
  dim: { k: 40, z: 1 }, // lens clear-out / fade
  pitch: { k: 25, z: 0.9 }, // globe tipping back to rest
  paper: { k: 55, z: 0.95 }, // how the sheet flexes: lags the pull, then springs back with a small flutter
}

// Paper: while a card travels it (1) bows like a cylinder, the whole sheet curving
// evenly around an axis across its direction of travel (center leading, ends
// trailing), and (2) rotates in 3D as it scales up: it tips like a turning page,
// rolls and twists a little, then comes out of it perfectly flat and square to
// the screen when it lands. Both are zero on the idle globe.
const BOW_MAX = 1.7 // rad, total angle the cylinder spans across the sheet at full pull (bigger = tighter bow)
const BOW_SKEW_DEG = 16 // the cylinder axis is turned this far off the travel direction, so it bows on a slight diagonal
const CURL_SPEED_REF = 2.2 // card heights per second at which the bow is full; faster pulls bow more, slow ones barely
const CURL_FLUTTER = 0.06 // how far the sheet may rebound the other way as it settles (share of full bow)
const ROT_TILT = 0.85 // rad, how far the card tips mid-flight (like turning a page; trailing edge toward you)
const ROT_ROLL = 0.35 // rad, roll about its direction of travel mid-flight
const ROT_TWIST = 0.22 // rad, twist in the plane of the screen mid-flight
const LIFT_Z = 70 // px the card rises toward the viewer mid-flight
const SHADOW_OPACITY = 0.55
const SHADOW_DROP = 24 // px, shadow offset under the landed card

// Extra photos for the globe, served from /public. The globe sizes itself to
// fit: one card per photo here, plus SERVICE_CARDS_EACH cards per service.
// Duplicates in this list are ignored, and any file that fails to load is
// skipped, so no two cards ever show the same extra photo.
export const WALL_IMAGES = [
  "/origen-wax.webp",
  "/weyra-clothing.webp",
  "/yimaj-envelop.webp",
  "/weyra-pin.webp",
  "/yimaj-wood.webp",
  "/zhongshan-brass.webp",
]
const SERVICE_CARDS_EACH = 2 // cards per service. These twins are the only repeats on the globe, and sit on opposite sides.
// Set to 1 for strictly one-of-each (the featured card then flies in from wherever it is).

// Idle drift: every card wanders on its own slow loop
const DRIFT_AMP = 0.05 // in sphere radii, how far a card roams from its spot
const WANDER_AMP = 0.07 // in sphere radii, how far the whole cluster floats
const DRIFT_SPEED = [0.12, 0.34] // rad/s range, so loops are 18-50 s

// Lens clear-out while a card is featured
const LENS_GAP = 36 // px of breathing room around the featured card
const LENS_EDGE = 22 // px kept between pushed cards and the panel edge
const LENS_SHRINK = 0.45 // how much cards shrink at full lens
const LENS_SQUASH = 0.42 // extra radial squeeze toward the rim (barrel distortion)
const LENS_SOFTEN = 1.4 // mip-level softening at full lens (0 = always sharp)

// ---------------------------------------------------------------------------
// Card shader. Square corners, hairline edge, cover-fit image, and the paper
// curl: everything past the fold line wraps around a cylinder whose curvature
// is set per frame, with matching lighting so the bend reads as real paper.
// ---------------------------------------------------------------------------
const VERT = `
uniform vec2 uSize;   // card size in px at its largest
uniform vec3 uBend;   // xy: unit direction the sheet bows along; z: total bend angle across the sheet (rad, signed), 0 = flat
uniform vec3 uLight;  // light direction in the card's own space
uniform vec4 uSq;     // 2x2 lens squash matrix
varying vec2 vUv;
varying float vNdl;

void main() {
  vUv = uv;
  vec2 p = position.xy * uSize;
  vec2 xy = p;
  float z = 0.0;
  vec3 n = vec3(0.0, 0.0, 1.0);

  // Cylinder bend: the sheet wraps evenly around an axis perpendicular to uBend.xy,
  // so arc length is kept (x' = sin(phi)/k, z = (1 - cos(phi))/k with phi = k * t).
  float th = uBend.z;
  if (abs(th) > 0.0005) {
    vec2 d = uBend.xy;
    float ext = abs(d.x) * uSize.x + abs(d.y) * uSize.y; // sheet length along d
    float k = th / ext;
    float t = dot(p, d);
    vec2 perp = p - t * d;
    float phi = k * t;
    xy = perp + d * (sin(phi) / k);
    z = (1.0 - cos(phi)) / k;
    n = vec3(-sin(phi) * d, cos(phi));
  }

  xy = vec2(uSq.x * xy.x + uSq.y * xy.y, uSq.z * xy.x + uSq.w * xy.y);
  vNdl = dot(n, normalize(uLight));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(xy, z, 1.0);
}
`

const FRAG = `
uniform sampler2D uMap;
uniform float uTexAspect;
uniform vec2 uSize;
uniform float uOpacity;
uniform float uSat;
uniform float uBias;
uniform float uHair;
varying vec2 vUv;
varying float vNdl;

void main() {
  float ca = uSize.x / uSize.y;
  vec2 uv = vUv;
  if (uTexAspect > ca) uv.x = (uv.x - 0.5) * ca / uTexAspect + 0.5;
  else uv.y = (uv.y - 0.5) * uTexAspect / ca + 0.5;

  vec3 c = texture2D(uMap, uv, uBias).rgb;
  float g = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(g), c, uSat);

  float ndl = gl_FrontFacing ? vNdl : -vNdl;
  float shade = (0.5 + 0.5 * clamp(ndl, 0.0, 1.0)) / 0.925;
  if (!gl_FrontFacing) c = mix(vec3(0.86), c, 0.3) * 0.92; // the paper's back
  c *= shade;

  vec2 p = vUv * uSize;
  float d = min(min(p.x, uSize.x - p.x), min(p.y, uSize.y - p.y));
  float edge = 1.0 - smoothstep(uHair * 0.7, uHair * 1.3, d);
  c = mix(c, vec3(1.0), 0.1 * edge);

  gl_FragColor = vec4(c, uOpacity);
}
`

const RAD = Math.PI / 180

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

function shuffle(list) {
  const a = list.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Points spread evenly over a sphere (Fibonacci lattice), each nudged a little
// and given its own radius and size, so the cluster reads as a ball without
// looking gridded. Re-rolled on every page load.
function buildPoints(n) {
  const pts = []
  const golden = Math.PI * (3 - Math.sqrt(5))
  const spin = Math.random() * Math.PI * 2
  const rand = (lo, hi) => lo + Math.random() * (hi - lo)
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) * 2) / n
    const r = Math.sqrt(1 - y * y)
    const a = i * golden + spin
    let x = Math.cos(a) * r + (Math.random() - 0.5) * POINT_JITTER * 2
    let yy = y + (Math.random() - 0.5) * POINT_JITTER * 2
    let z = Math.sin(a) * r + (Math.random() - 0.5) * POINT_JITTER * 2
    const len = Math.hypot(x, yy, z) || 1
    const radius = rand(SURFACE_JITTER[0], SURFACE_JITTER[1])
    pts.push({
      x: (x / len) * radius,
      y: (yy / len) * radius,
      z: (z / len) * radius,
      size: rand(SIZE_JITTER[0], SIZE_JITTER[1]),
      corner: Math.random() < 0.5 ? -1 : 1, // which corner the peel starts from
      drift: {
        fx: rand(DRIFT_SPEED[0], DRIFT_SPEED[1]),
        fy: rand(DRIFT_SPEED[0], DRIFT_SPEED[1]),
        fz: rand(DRIFT_SPEED[0], DRIFT_SPEED[1]),
        px: Math.random() * Math.PI * 2,
        py: Math.random() * Math.PI * 2,
        pz: Math.random() * Math.PI * 2,
      },
    })
  }
  return pts
}

// Decide which image each globe card shows. Every service gets its twin cards
// (placed as far apart as possible, so they are never both in view), and every
// remaining card gets a different photo: the pool is used exactly once, so no
// two extras are ever the same.
function buildCards(services, pool, points) {
  const n = points.length
  const cards = new Array(n).fill(null)
  const free = new Set(Array.from({ length: n }, (_, i) => i))
  const dist = (a, b) =>
    Math.hypot(points[a].x - points[b].x, points[a].y - points[b].y, points[a].z - points[b].z)

  services.forEach((svc) => {
    if (!svc.image) return
    const taken = []
    for (let k = 0; k < SERVICE_CARDS_EACH && free.size; k++) {
      let pick = -1
      if (!taken.length) {
        const arr = [...free]
        pick = arr[Math.floor(Math.random() * arr.length)]
      } else {
        let best = -1
        free.forEach((i) => {
          const d = Math.min(...taken.map((t) => dist(i, t)))
          if (d > best) {
            best = d
            pick = i
          }
        })
      }
      free.delete(pick)
      taken.push(pick)
      cards[pick] = { src: svc.image, svc: svc.id }
    }
  })

  const order = shuffle(pool)
  ;[...free].forEach((i, k) => {
    cards[i] = order[k] ? { src: order[k], svc: null } : null
  })
  return cards
}

// One damped-spring step for obj[key] toward target (semi-implicit Euler).
function step(obj, key, vkey, target, { k, z }, dt) {
  const c = 2 * z * Math.sqrt(k)
  obj[vkey] += (k * (target - obj[key]) - c * obj[vkey]) * dt
  obj[key] += obj[vkey] * dt
}

export default function ServicesWall({ services = [], images = WALL_IMAGES }) {
  const rootRef = useRef(null)
  const wallRef = useRef(null)
  const hostRef = useRef(null) // the WebGL canvas lives in here
  const glRef = useRef(null) // renderer, scene, camera, meshes, textures
  const introRef = useRef(null)
  const keywordsRef = useRef(null)
  const capTitleRef = useRef(null)
  const capTextRef = useRef(null)
  const prevActiveRef = useRef(null)
  const listRef = useRef(null)
  const pinnedRef = useRef(null) // desktop: the clicked service, held until a click elsewhere
  const [openId, setOpenId] = useState(null) // phones: whose text stays open under its row
  const [activeId, setActiveId] = useState(null) // hovered service (null = none)
  const [shownId, setShownId] = useState(services[0]?.id ?? null) // whose copy is on the right
  const titleRefs = useRef([])
  const lastScrollIdRef = useRef() // phones: the service the scroll last made active
  const trackRef = useRef(null) // phones: the tall scroll track that pins the cluster
  const intentRef = useRef(null)
  const visibleRef = useRef(true)
  const sizeRef = useRef({ w: 1, h: 1, R: 1, baseW: 1, finalW: 1, finalH: 1 })
  const [introIn, setIntroIn] = useState(false) // the intro paragraph reveals once, when the section scrolls into view
  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    if (typeof IntersectionObserver === "undefined") {
      setIntroIn(true)
      return
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIntroIn(true)
          io.disconnect()
        }
      },
      { threshold: 0.25 }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const [bad, setBad] = useState(() => new Set()) // extra photos that failed to load
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window === "undefined" || !!window.matchMedia?.("(min-width: 1024px)").matches
  )
  useEffect(() => {
    const mq = window.matchMedia?.("(min-width: 1024px)")
    if (!mq) return
    const on = () => setIsDesktop(mq.matches)
    on()
    mq.addEventListener("change", on)
    return () => mq.removeEventListener("change", on)
  }, [])

  // Per-frame state lives in refs so hovering never re-renders the globe.
  const sim = useRef({
    yaw: Math.random() * Math.PI * 2, // random starting angle
    yawVel: 0, // rad/s, carries inertia after a drag
    pitch: 0, vpitch: 0, cursorPitch: 0, // deg, offset from the resting tilt
    dragging: false,
    lastX: 0, lastY: 0, lastT: 0,
    speed: 1, vspeed: 0, speedTarget: 1,
    dim: 0, vdim: 0, dimTarget: 0,
    time: 0, // seconds, drives the idle drift
    selected: -1,
    cards: [], // { w, vw } lift weight per card: 0 = on the globe, 1 = at center
    wTarget: [],
    depth: [], // last computed depth per card (1 = front)
  })

  const count = services.length
  const imagesKey = images.join("|")

  // The globe fits its photos: unique extras (no duplicates, no failed loads,
  // none that are also a service image) plus the service cards.
  const serviceCards = services.filter((x) => x.image).length * SERVICE_CARDS_EACH
  const pool = useMemo(() => {
    const own = new Set(services.map((x) => x.image))
    return [...new Set(images)]
      .filter((src) => src && !bad.has(src) && !own.has(src))
      .slice(0, Math.max(0, MAX_CARDS - serviceCards))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [services, imagesKey, bad, serviceCards])
  const total = serviceCards + pool.length

  const points = useMemo(() => buildPoints(total), [total])
  const cards = useMemo(() => buildCards(services, pool, points), [services, pool, points])
  const reduced =
    typeof window !== "undefined" &&
    !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

  // Detect photos that 404 so no card is left blank (the globe re-fits itself).
  useEffect(() => {
    images.forEach((src) => {
      const img = new Image()
      img.onerror = () => setBad((prev) => new Set(prev).add(src))
      img.src = src
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imagesKey])

  // ---- WebGL: renderer, camera, shared geometry, shadow ---------------------
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true, // also on phones: without it card edges crawl and shimmer as the globe spins
        powerPreference: "high-performance",
      })
    } catch (e) {
      return // no WebGL: the section simply shows its text
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setClearColor(0x000000, 0)
    renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block"
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const FOV = 30
    const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 10000)

    // 1 unit = 1 CSS px at the card plane, so layout maths stays in pixels
    const small = window.innerWidth < 1024
    const geo = new THREE.PlaneGeometry(1, 1, small ? 18 : 36, small ? 24 : 48)

    // soft shadow under the featured card
    const sc = document.createElement("canvas")
    sc.width = sc.height = 128
    const sctx = sc.getContext("2d")
    sctx.shadowColor = "rgba(0,0,0,1)"
    sctx.shadowBlur = 18
    sctx.shadowOffsetX = 400
    sctx.fillStyle = "#000"
    sctx.fillRect(32 - 400, 32, 64, 64)
    const shadowTex = new THREE.CanvasTexture(sc)
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: shadowTex, transparent: true, depthWrite: false, opacity: 0,
      })
    )
    shadow.visible = false
    shadow.frustumCulled = false
    scene.add(shadow)

    // placeholder until a photo has loaded
    const blank = new THREE.DataTexture(new Uint8Array([23, 23, 23, 255]), 1, 1)
    blank.needsUpdate = true

    const gl = {
      renderer, scene, camera, geo, shadow, blank, FOV,
      meshes: [],
      textures: new Map(), // src -> { tex, aspect, ready, listeners }
      uSize: new THREE.Vector2(1, 1), // shared by every card
      loader: new THREE.TextureLoader(),
      maxAniso: Math.min(8, renderer.capabilities.getMaxAnisotropy()),
      resize(w, h) {
        renderer.setSize(w, h, false)
        camera.aspect = w / h
        const D = h / 2 / Math.tan((FOV * Math.PI) / 360)
        camera.position.set(0, 0, D)
        camera.near = D * 0.2
        camera.far = D * 4
        camera.updateProjectionMatrix()
      },
    }
    glRef.current = gl

    return () => {
      glRef.current = null
      gl.meshes.forEach((m) => {
        scene.remove(m)
        m.material.dispose()
      })
      gl.textures.forEach((t) => t.tex?.dispose())
      geo.dispose()
      shadow.geometry.dispose()
      shadow.material.dispose()
      shadowTex.dispose()
      blank.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  // ---- WebGL: one mesh per card, textures shared between twins ---------------
  useEffect(() => {
    const gl = glRef.current
    if (!gl) return

    const textureFor = (src, apply) => {
      let entry = gl.textures.get(src)
      if (!entry) {
        entry = { tex: null, aspect: 1, ready: false, listeners: [] }
        gl.textures.set(src, entry)
        gl.loader.load(
          src,
          (tex) => {
            tex.generateMipmaps = true
            tex.minFilter = THREE.LinearMipmapLinearFilter
            tex.magFilter = THREE.LinearFilter
            tex.anisotropy = gl.maxAniso
            tex.needsUpdate = true
            entry.tex = tex
            entry.aspect = tex.image.width / tex.image.height
            entry.ready = true
            entry.listeners.forEach((fn) => fn(entry))
            entry.listeners = []
          },
          undefined,
          () => {}
        )
      }
      if (entry.ready) apply(entry)
      else entry.listeners.push(apply)
    }

    gl.meshes.forEach((m) => {
      gl.scene.remove(m)
      m.material.dispose()
    })
    gl.meshes = cards.map((card) => {
      if (!card) return null
      const mat = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        side: THREE.DoubleSide,
        depthTest: true,
        depthWrite: true,
        uniforms: {
          uMap: { value: gl.blank },
          uTexAspect: { value: 1 },
          uSize: { value: gl.uSize },
          uOpacity: { value: 1 },
          uSat: { value: 1 },
          uBias: { value: 0 },
          uHair: { value: 1 },
          uBend: { value: new THREE.Vector3(1, 0, 0) },
          uLight: { value: new THREE.Vector3(-0.35, 0.55, 0.85) },
          uSq: { value: new THREE.Vector4(1, 0, 0, 1) },
        },
      })
      const mesh = new THREE.Mesh(gl.geo, mat)
      mesh.frustumCulled = false
      mesh.visible = false
      // Cards stack by renderOrder only. Each gets a fresh depth buffer, so a tilted or
      // bent card in flight can't slice through its neighbours, yet still hides its own folds.
      mesh.onBeforeRender = (renderer) => {
        renderer.state.buffers.depth.setMask(true)
        renderer.clearDepth()
      }
      gl.scene.add(mesh)
      textureFor(card.src, (entry) => {
        mat.uniforms.uMap.value = entry.tex
        mat.uniforms.uTexAspect.value = entry.aspect
      })
      return mesh
    })
  }, [cards])

  // Measure the panel; every card is laid out at its largest (featured) size
  // and scaled down on the globe, so the lifted card stays crisp.
  useEffect(() => {
    const wall = wallRef.current
    if (!wall) return
    const measure = () => {
      const r = wall.getBoundingClientRect()
      const w = Math.max(1, r.width)
      const h = Math.max(1, r.height)
      const k = w < 768 ? PHONE_CLUSTER_SCALE : 1 // phones: bigger cluster, cards and spacing scaled together
      const finalH = Math.min(h * FLOAT_HEIGHT, (w * FLOAT_WIDTH) / CARD_ASPECT)
      const finalW = finalH * CARD_ASPECT
      sizeRef.current = {
        w,
        h,
        R: Math.min(w * 0.34, h * 0.34) * k,
        baseW: Math.min(w * 0.105, h * 0.115) * k,
        finalW,
        finalH,
      }
      const gl = glRef.current
      if (gl) {
        gl.uSize.set(finalW, finalH)
        gl.resize(w, h)
      }
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(wall)
    const io = new IntersectionObserver(
      ([entry]) => (visibleRef.current = entry.isIntersecting),
      { threshold: 0 }
    )
    io.observe(wall)
    return () => {
      ro.disconnect()
      io.disconnect()
    }
  }, [count, total])

  // The globe: rotate every point, project with perspective, and finish each
  // card by depth (size, opacity, colour), lens and lift (the paper curl).
  useEffect(() => {
    const S = sim.current
    // a new set of cards starts at rest (only happens if a photo fails to load)
    S.cards = []
    S.wTarget = []
    S.depth = []
    S.selected = -1

    const skewRad = BOW_SKEW_DEG * RAD
    const axTip = new THREE.Vector3()
    const axRoll = new THREE.Vector3()
    const axZ = new THREE.Vector3(0, 0, 1)
    const qTip = new THREE.Quaternion()
    const qRoll = new THREE.Quaternion()
    const qTwist = new THREE.Quaternion()
    const qCard = new THREE.Quaternion()
    const qInv = new THREE.Quaternion()
    const worldLight = new THREE.Vector3(-0.35, 0.55, 0.85).normalize()

    const tick = (_, deltaMs) => {
      if (!visibleRef.current) return
      const gl = glRef.current
      if (!gl) return
      const dt = Math.min(deltaMs / 1000, 1 / 20)
      const { w: W, h: H, R, baseW, finalW, finalH } = sizeRef.current

      step(S, "speed", "vspeed", S.speedTarget, SPRING.spin, dt)
      step(S, "dim", "vdim", S.dimTarget, SPRING.dim, dt)

      // Spin: while dragging the hand owns the angle; on release the velocity
      // glides out (inertia) and eases back to the slow auto-rotation.
      if (!S.dragging) {
        const pace = reduced ? 0.35 : 1
        const auto = ((Math.PI * 2) / REV_SECONDS) * S.speed * pace
        S.yawVel += (auto - S.yawVel) * (1 - Math.exp(-dt * RESUME_RATE))
        S.yaw += S.yawVel * dt
        step(S, "pitch", "vpitch", reduced ? 0 : S.cursorPitch, SPRING.pitch, dt)
      }

      const tilt = (TILT_DEG + S.pitch) * RAD
      const ct = Math.cos(tilt)
      const st = Math.sin(tilt)
      const cy = Math.cos(S.yaw)
      const sy = Math.sin(S.yaw)
      const lift = reduced ? { k: 200, z: 1 } : SPRING.lift

      // idle drift: each card loops on its own, and the whole cluster floats
      S.time += dt
      const tm = S.time
      const drift = reduced ? 0 : 1
      const lens = clamp(S.dim, 0, 1) // 0 = resting globe, 1 = cleared for the featured card
      const wanderX = (Math.sin(tm * 0.11) * 0.7 + Math.sin(tm * 0.047 + 1.3) * 0.3) * WANDER_AMP * R * drift * (1 - lens)
      const wanderY = (Math.cos(tm * 0.083) * 0.7 + Math.sin(tm * 0.061 + 0.6) * 0.3) * WANDER_AMP * R * drift * (1 - lens)

      // the featured card, for its shadow
      let topW = 0
      let topRO = 0
      let topX = 0
      let topY = 0
      let topS = 1

      points.forEach((pt, i) => {
        const mesh = gl.meshes[i]
        if (!mesh) return
        const u = mesh.material.uniforms

        const d = pt.drift
        const px = pt.x + Math.sin(tm * d.fx + d.px) * DRIFT_AMP * drift
        const py = pt.y + Math.sin(tm * d.fy + d.py) * DRIFT_AMP * drift
        const pz = pt.z + Math.sin(tm * d.fz + d.pz) * DRIFT_AMP * drift

        // spin around Y, then tilt the axis
        const x1 = px * cy + pz * sy
        const z1 = -px * sy + pz * cy
        const y2 = py * ct - z1 * st
        const z2 = py * st + z1 * ct

        const f = PERSPECTIVE / (PERSPECTIVE - z2)
        const sx = x1 * R * f
        const sY = -y2 * R * f
        const sScale = (baseW * pt.size * f) / finalW
        const depth = clamp((z2 + 1) / 2, 0, 1) // 0 = back, 1 = front
        S.depth[i] = z2

        // lift weight: the featured card travels to the center and flattens out
        const c = (S.cards[i] = S.cards[i] || { w: 0, vw: 0, k: 0, vk: 0, vx: 0, vy: 0, px: null, py: 0, zs: 1, cs: 1, dx: 1, dy: 0 })
        const outbound = S.wTarget[i] === 1
        // the return is critically damped: no overshoot, so it can't bump on landing
        step(c, "w", "vw", outbound ? 1 : 0, outbound ? lift : { k: lift.k, z: 1 }, dt)
        // eases the paper effects in on the way out and away on the way back
        c.o = (c.o ?? 0) + ((outbound ? 1 : 0) - (c.o ?? 0)) * (1 - Math.exp(-dt * 10))
        const w = clamp(c.w, 0, 1)

        // lens: push every other card radially out of the way, into the ring
        // between the featured card and the panel edge, shrinking and
        // squeezing it toward the rim like a barrel-distorted wide lens
        const L = lens * (1 - w)
        const r0 = Math.hypot(sx, sY) || 0.001
        const dx = sx / r0
        const dy = sY / r0 // screen direction from the center to this card (y down)
        let lx = sx
        let ly = sY
        let tt = 0
        if (L > 0.001) {
          const ax = Math.abs(dx) || 1e-4
          const ay = Math.abs(dy) || 1e-4
          const inner = Math.min((finalW / 2 + LENS_GAP) / ax, (finalH / 2 + LENS_GAP) / ay)
          const edge = Math.min((W / 2 - LENS_EDGE) / ax, (H / 2 - LENS_EDGE) / ay)
          const outer = Math.max(inner, edge)
          tt = clamp(r0 / (R * 1.5), 0, 1)
          const rr = inner + (outer - inner) * Math.pow(tt, 0.8)
          lx = sx + (dx * rr - sx) * L
          ly = sY + (dy * rr - sY) * L
        }
        const squash = 1 - LENS_SQUASH * L * (0.35 + 0.65 * tt)
        const phi = Math.atan2(-dy, dx) // same direction in WebGL's y-up space
        const cp = Math.cos(phi)
        const sp = Math.sin(phi)
        u.uSq.value.set(
          cp * cp * squash + sp * sp,
          cp * sp * (squash - 1),
          cp * sp * (squash - 1),
          sp * sp * squash + cp * cp
        )

        const backOp = W < 768 ? PHONE_BACK_OPACITY : BACK_OPACITY
        const base = backOp + (1 - backOp) * Math.pow(depth, 1.1)
        const others = base * (1 - DIM_OTHERS * lens)
        const opacity = others * (1 - w) + w

        const x = (lx + wanderX) * (1 - w)
        const y = (ly + wanderY) * (1 - w)
        const s = sScale * (1 - LENS_SHRINK * L) * (1 - w) + w

        // Paper physics. The sheet is pulled by its middle, so it bows like a
        // cylinder across the direction it is pulled in, and it turns in 3D as
        // it scales up.
        //  - direction: comes from the card's own screen velocity (which includes
        //    the sideways carry of the spinning globe), not a fixed direction
        //  - strength: follows the speed, so a long, fast pull bows more than a
        //    short one; the bow is a spring, so it lags, then settles
        //  - side: a card pulled up from behind the globe is dragged by the air
        //    in front of it, so its ends bow away from you (center leads); one
        //    from the front cups toward you
        //  - skew: the card is gripped on the side it started from, so the
        //    cylinder sits slightly diagonal
        //  - 3D: tips, rolls and twists with the flight, back to flat on landing
        if (c.px == null) {
          c.px = x
          c.py = y
        }
        const vxNow = (x - c.px) / Math.max(dt, 1e-3)
        const vyNow = (y - c.py) / Math.max(dt, 1e-3)
        c.px = x
        c.py = y
        const sm = 1 - Math.exp(-dt * 14)
        c.vx += (vxNow - c.vx) * sm
        c.vy += (vyNow - c.vy) * sm
        const speed = Math.hypot(c.vx, c.vy)
        if (w < 0.01 && Math.abs(c.k) < 0.01) {
          // still on the globe: it will be pulled toward the center, from this side
          c.zs = z2 < -0.1 ? -1 : 1
          c.cs = sx >= 0 ? 1 : -1
          c.dx = -dx
          c.dy = dy
        } else if (outbound && speed > finalH * 0.2) {
          // in flight: the travel direction follows the real velocity (y up)
          c.dx += (c.vx / speed - c.dx) * sm
          c.dy += (-c.vy / speed - c.dy) * sm
          const dl = Math.hypot(c.dx, c.dy) || 1
          c.dx /= dl
          c.dy /= dl
        }

        const flying = (w > 0.001 && w < 0.999) || Math.abs(c.vw) > 0.01
        const pull = reduced || !flying ? 0 : clamp(speed / (finalH * CURL_SPEED_REF), 0, 1) * c.o
        step(c, "k", "vk", pull, SPRING.paper, dt)
        if (!flying && Math.abs(c.k) < 0.003 && Math.abs(c.vk) < 0.05) {
          c.k = 0
          c.vk = 0
        }
        const amt = clamp(c.k, -CURL_FLUTTER, 1.1) // signed: below zero is the rebound

        // cylinder bow
        if (Math.abs(amt) > 0.002) {
          const a0 = Math.atan2(c.dy, c.dx) + c.cs * skewRad
          u.uBend.value.set(Math.cos(a0), Math.sin(a0), BOW_MAX * amt * c.zs)
        } else {
          u.uBend.value.set(1, 0, 0)
        }

        // 3D turn while it scales: tip about the axis across the travel
        // direction, roll about the travel direction, twist in the screen plane
        const rotW = reduced ? 0 : Math.pow(Math.sin(Math.PI * clamp(w, 0, 1)), 0.85) * c.o
        axTip.set(-c.dy, c.dx, 0)
        axRoll.set(c.dx, c.dy, 0)
        qTip.setFromAxisAngle(axTip, ROT_TILT * rotW)
        qRoll.setFromAxisAngle(axRoll, ROT_ROLL * rotW * c.cs)
        qTwist.setFromAxisAngle(axZ, -ROT_TWIST * rotW * c.cs)
        qCard.copy(qTwist).multiply(qRoll).multiply(qTip)

        // keep the lighting fixed in the world, so the tilt shades the paper
        qInv.copy(qCard).invert()
        u.uLight.value.copy(worldLight).applyQuaternion(qInv)

        // the sheet rises toward the viewer while it travels, then settles
        const zLift = reduced ? 0 : Math.sin(Math.PI * w) * LIFT_Z * c.o

        // depth of field is colour only now: the far side is drained, never blurred
        const far = (1 - depth) * (1 - w)
        u.uSat.value = 1 - BACK_DESATURATE * far
        u.uBias.value = LENS_SOFTEN * L
        u.uHair.value = 1 / s
        u.uOpacity.value = opacity

        const ro = Math.round(depth * 100) + Math.round(w * 500)
        mesh.renderOrder = ro
        mesh.visible = opacity > 0.01
        mesh.position.set(x, -y, zLift)
        mesh.quaternion.copy(qCard)
        mesh.scale.set(s, s, s)

        if (w > topW) {
          topW = w
          topRO = ro
          topX = x
          topY = -y
          topS = s
        }
      })

      // soft shadow tracks the featured card and sits just under it in draw order
      const sh = gl.shadow
      sh.visible = topW > 0.01
      if (sh.visible) {
        sh.material.opacity = SHADOW_OPACITY * topW
        sh.renderOrder = topRO - 0.5
        sh.position.set(topX, topY - SHADOW_DROP * topW, 0)
        sh.scale.set(finalW * 2 * topS, finalH * 2 * topS, 1)
      }

      gl.renderer.render(gl.scene, gl.camera)
    }

    gsap.ticker.add(tick)
    return () => gsap.ticker.remove(tick)
  }, [points, reduced])

  useEffect(() => {
    return () => {
      intentRef.current?.kill()
      gsap.killTweensOf(titleRefs.current.filter(Boolean))
    }
  }, [])

  // Right-hand copy. Idle: the caption sits quietly (dimmed). Hover: the intro
  // eases back, the old copy slips out, the new copy swaps in and rises line by
  // line (title, text, keywords). Leaving: everything settles back to idle.
  useEffect(() => {
    const els = [capTitleRef.current, capTextRef.current, keywordsRef.current].filter(Boolean)
    const intro = introRef.current
    if (!els.length) return
    const d = reduced ? 0 : 1
    gsap.killTweensOf(els)
    if (intro) gsap.killTweensOf(intro)

    if (activeId == null) {
      gsap.to(els, { opacity: IDLE_TEXT, y: 0, duration: 0.6 * d, ease: "power2.out", stagger: 0.03 * d })
      if (intro) gsap.to(intro, { opacity: 1, duration: 0.6 * d, ease: "power2.out" })
      return
    }

    // on phones the intro stays fully readable (the copy opens under the tapped row instead)
    const wide = !!window.matchMedia?.("(min-width: 1024px)").matches
    if (intro && wide) gsap.to(intro, { opacity: INTRO_DIM, duration: 0.5 * d, ease: "power2.out" })
    const tl = gsap.timeline()
    if (activeId !== shownId) {
      tl.to(els, { opacity: 0, y: -6 * d, duration: 0.16 * d, ease: "power2.in" })
      tl.call(() => setShownId(activeId))
      tl.set({}, {}, ">+0.03")
    }
    tl.fromTo(
      els,
      { opacity: activeId !== shownId ? 0 : IDLE_TEXT, y: 12 * d },
      { opacity: 1, y: 0, duration: 0.65 * d, stagger: 0.07 * d, ease: "power3.out" }
    )
    return () => tl.kill()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, reduced])

  const applyActive = (id) => {
    const S = sim.current
    const d = reduced ? 0 : 1

    services.forEach((service, index) => {
      gsap.to(titleRefs.current[index], {
        x: service.id === id ? 4 : 0,
        duration: 0.35 * d,
        ease: "power3.out",
        overwrite: "auto",
      })
    })

    // pick the matching card closest to the front of the globe
    let pick = -1
    if (id != null && cards[S.selected]?.svc === id) {
      pick = S.selected // already lifted: keep the same card
    } else if (id != null) {
      let best = -Infinity
      cards.forEach((card, i) => {
        if (card?.svc !== id) return
        const z = S.depth[i] ?? -1
        if (z > best) {
          best = z
          pick = i
        }
      })
    }

    S.selected = pick
    S.wTarget = points.map((_, i) => (i === pick ? 1 : 0))
    S.speedTarget = pick >= 0 ? SLOW_SPIN : 1
    S.dimTarget = pick >= 0 ? 1 : 0

    setActiveId(id ?? null)
  }

  const setTarget = (id) => {
    intentRef.current?.kill()
    intentRef.current = gsap.delayedCall(INTENT_DELAY, () => applyActive(id))
  }

  // A tap or click anywhere outside the service list sends the card back to the cluster.
  // Scrolls and globe drags move the pointer, so they don't count as taps.
  const setTargetRef = useRef(setTarget)
  setTargetRef.current = setTarget
  useEffect(() => {
    let start = null
    const down = (e) => {
      start = listRef.current?.contains(e.target) ? null : { x: e.clientX, y: e.clientY }
    }
    const up = (e) => {
      if (!start) return
      const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y)
      start = null
      if (moved > 10) return
      pinnedRef.current = null
      // drop focus too, so the same row can be picked again
      if (listRef.current?.contains(document.activeElement)) document.activeElement.blur()
      setTargetRef.current(null)
      setOpenId(null) // phones: the open text closes with it
    }
    const cancel = () => (start = null)
    // capture phase, so nothing on the page can swallow the tap first
    document.addEventListener("pointerdown", down, true)
    document.addEventListener("pointerup", up, true)
    document.addEventListener("pointercancel", cancel, true)
    return () => {
      document.removeEventListener("pointerdown", down, true)
      document.removeEventListener("pointerup", up, true)
      document.removeEventListener("pointercancel", cancel, true)
    }
  }, [])

  // Phones/tablets: tapping a row toggles its card, and its text opens and stays open.
  // Phones: tapping a row scrolls to that service's step; the scroll then makes it active.
  const onRowTap = (id) => {
    const track = trackRef.current
    const i = services.findIndex((sv) => sv.id === id)
    if (!track || i < 0) return
    // activate right away (also re-picks a service the user just dismissed), then glide there
    lastScrollIdRef.current = id
    setOpenId(id)
    setTarget(id)
    const total = track.offsetHeight - window.innerHeight
    const top = track.getBoundingClientRect().top + window.scrollY
    window.scrollTo({
      top: top + ((i + 0.5) / services.length) * total,
      behavior: reduced ? "auto" : "smooth",
    })
  }

  // Phones: the cluster is pinned while the page scrolls through the track, and the
  // service whose step is in view becomes the active one (card lifted, text open).
  useEffect(() => {
    if (isDesktop) return
    const track = trackRef.current
    if (!track) return
    const n = services.length
    let raf = 0
    const update = () => {
      raf = 0
      const r = track.getBoundingClientRect()
      const total = r.height - window.innerHeight
      if (total <= 0 || !n) return
      let id = null
      if (r.top <= 0 && r.bottom > 0) {
        const p = clamp(-r.top / total, 0, 0.9999)
        id = services[Math.floor(p * n)]?.id ?? null
      }
      if (id === lastScrollIdRef.current) return
      lastScrollIdRef.current = id
      setOpenId(id)
      setTargetRef.current(id)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    update()
    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [isDesktop, services])

  // Phones: while the track is on screen, scrolling gently settles on a service
  // (proximity snap, so it never fights a fast swipe). Off with reduced motion.
  useEffect(() => {
    if (isDesktop || reduced) return
    const track = trackRef.current
    if (!track || typeof IntersectionObserver === "undefined") return
    const root = document.documentElement
    const io = new IntersectionObserver(([e]) => {
      root.style.scrollSnapType = e.isIntersecting ? "y proximity" : ""
    })
    io.observe(track)
    return () => {
      io.disconnect()
      root.style.scrollSnapType = ""
    }
  }, [isDesktop])

  // Desktop: hovering previews; clicking pins until a click outside the list.
  const onRowClick = (id) => {
    pinnedRef.current = id
    setTarget(id)
  }

  // Mouse/pen only: touch taps shouldn't leave a stuck hover state.
  const onRowPointerEnter = (e, id) => {
    if (e.pointerType === "touch") return
    setTarget(id)
  }

  // Drag to spin; release to let it glide, then the auto-rotation eases back.
  const onWallPointerDown = (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return
    const S = sim.current
    S.dragging = true
    S.yawVel = 0
    S.lastX = e.clientX
    S.lastY = e.clientY
    S.lastT = e.timeStamp
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }

  const onWallPointerMove = (e) => {
    const S = sim.current
    const { R, h } = sizeRef.current
    if (S.dragging) {
      const dx = e.clientX - S.lastX
      const dy = e.clientY - S.lastY
      const dt = Math.max((e.timeStamp - S.lastT) / 1000, 0.001)
      // the surface under the finger follows the finger: angle = distance / radius
      const dyaw = dx / (R * 0.9)
      S.yaw += dyaw
      S.yawVel = clamp(S.yawVel * 0.6 + (dyaw / dt) * 0.4, -12, 12)
      if (e.pointerType !== "touch") {
        S.pitch = clamp(S.pitch + dy * 0.1, -DRAG_PITCH_LIMIT, DRAG_PITCH_LIMIT)
        S.vpitch = 0
      }
      S.lastX = e.clientX
      S.lastY = e.clientY
      S.lastT = e.timeStamp
    } else if (e.pointerType === "mouse") {
      // a subtle lean toward the cursor
      const r = e.currentTarget.getBoundingClientRect()
      const ny = clamp((e.clientY - (r.top + h / 2)) / (h / 2), -1, 1)
      S.cursorPitch = -ny * CURSOR_TILT
    }
  }

  const endDrag = (e) => {
    const S = sim.current
    if (!S.dragging) return
    S.dragging = false
    // a held-still release shouldn't fling
    if (e.timeStamp - S.lastT > 80) S.yawVel = 0
    e.currentTarget.releasePointerCapture?.(e.pointerId)
  }

  const shown = services.find((x) => x.id === shownId) ?? services[0]
  const flat = (str = "") => str.replace(/\n/g, " ")
  const copyClass =
    "svc-keywords !text-[length:var(--type-body-size)] !leading-[var(--type-body-line-height)] !tracking-[var(--type-body-letter-spacing)] !text-[#cfcfcf] m-0"
  // Phones: size the cluster so it and the list (with its tallest text open) share one screen.
  useEffect(() => {
    const list = listRef.current
    const root = rootRef.current
    if (!list || !root || isDesktop) return
    const measure = () => {
      let rows = 0
      let tallest = 0
      Array.from(list.children).forEach((li) => {
        rows += li.firstElementChild.offsetHeight + 1
        tallest = Math.max(tallest, li.children[1]?.firstElementChild?.firstElementChild?.offsetHeight ?? 0)
      })
      root.style.setProperty("--svc-list-h", `${rows + tallest}px`)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(list)
    document.fonts?.ready.then(measure)
    return () => ro.disconnect()
  }, [isDesktop, services])

  const topPad = "lg:pt-[clamp(72px,13svh,150px)]"

  return (
    <>
    <section
      ref={rootRef}
      style={{ "--svc-row-h": "clamp(52px, 5.9svh, 86px)" }}
      className="relative grid grid-cols-1 lg:grid-cols-[33%_minmax(0,1fr)_24%] lg:grid-rows-[1fr_auto] w-full min-h-[100svh] lg:h-[100svh] lg:min-h-[680px] p-5 pb-[max(52px,calc(env(safe-area-inset-bottom)+24px))] max-md:pb-[max(16px,env(safe-area-inset-bottom))] lg:pb-5 bg-black text-[#cfcfcf] overflow-clip"
    >
      {/* Left, top: title */}
      <h2
        className={`order-1 lg:col-start-1 lg:row-start-1 ${topPad} px-0 lg:pr-4 pt-8 H1 !normal-case !text-[clamp(52px,5.4vw,82px)] !leading-none m-0 lg:!-mt-[0.14em] z-10`}
      >
        Services
      </h2>

      {/* Right, top: intro */}
      <div
        ref={introRef}
        className={`order-2 lg:col-start-3 lg:row-start-1 ${topPad} pt-[72px] max-md:mb-6 lg:pl-4 z-10`}
      >
        <MaskRevealText
          as="p"
          mode="words"
          active={introIn}
          delay={0.25}
          stagger={0.03}
          className={copyClass}
        >
          {"Good brands don’t happen because everything looks nice. They happen when the strategy, identity and experience all point in the same direction. I work across four disciplines to make that happen."}
        </MaskRevealText>
      </div>

      {/* Phones: a tall track holds a pinned stage (globe on top, service list under it).
          On desktop both wrappers vanish (display: contents) and the grid works as before. */}
      <div
        ref={trackRef}
        className="order-3 lg:contents max-lg:relative"
        style={isDesktop ? undefined : { height: `calc(100svh + ${Math.max(0, services.length - 1) * PHONE_STEP_SVH}svh)` }}
      >
      {/* scroll-snap targets, one per service, at the middle of its step */}
      {!isDesktop &&
        services.map((sv, i) => (
          <span
            key={sv.id}
            aria-hidden="true"
            className="absolute left-0 h-px w-px pointer-events-none"
            style={{ top: `${((i + 0.5) / services.length) * (services.length - 1) * PHONE_STEP_SVH}svh`, scrollSnapAlign: "start" }}
          />
        ))}
      <div className="lg:contents max-lg:sticky max-lg:top-0 max-lg:h-[100svh] max-lg:flex max-lg:flex-col max-lg:pb-[max(12px,env(safe-area-inset-bottom))]">

      {/* Middle: the globe */}
      <div
        ref={wallRef}
        onPointerDown={onWallPointerDown}
        onPointerMove={onWallPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={() => (sim.current.cursorPitch = 0)}
        style={{ touchAction: "pan-y" }}
        className="order-3 lg:order-none lg:col-start-1 lg:col-span-3 lg:justify-self-center lg:w-[43%] lg:row-start-1 lg:row-span-2 relative min-h-0 max-lg:h-[62svh] max-lg:mt-[3svh] max-lg:shrink-0 select-none overflow-hidden cursor-grab active:cursor-grabbing"
      >
        <div ref={hostRef} aria-hidden="true" className="absolute inset-0 pointer-events-none" />
      </div>

      {/* Left, bottom: service list. On phones the cluster is pinned above it and
          the service in view (set by scroll) is large with its text open, the others
          shrink to small names. Tapping a name scrolls to that service; tapping
          anywhere outside the list drops the card back into the cluster. */}
      <ul
        ref={listRef}
        className="order-4 lg:col-start-1 lg:row-start-2 list-none m-0 max-lg:mt-2 lg:mt-0 p-0 z-10 max-lg:self-stretch max-lg:flex-1 max-lg:min-h-0 max-lg:overflow-hidden lg:self-end"
        onPointerLeave={(e) => {
          if (isDesktop && e.pointerType !== "touch") setTarget(pinnedRef.current)
        }}
      >
        {services.map((service, index) => {
          const isActive = activeId === service.id
          const isDim = activeId != null && !isActive
          const tone = isActive ? "!text-[#f2f2f2]" : isDim ? (isDesktop ? "!text-[#575757]" : "!text-[#8c8c8c]") : "!text-[#cfcfcf]"
          // Faint hairlines, identical in every state (idle, hover, dim) so they never distract
          const line = "border-white/[0.16]"
          const open = !isDesktop && openId === service.id
          return (
            <li
              key={service.id}
              tabIndex={0}
              onPointerEnter={isDesktop ? (e) => onRowPointerEnter(e, service.id) : undefined}
              onFocus={isDesktop ? () => setTarget(service.id) : undefined}
              onBlur={isDesktop ? () => setTarget(pinnedRef.current) : undefined}
              onClick={isDesktop ? () => onRowClick(service.id) : () => onRowTap(service.id)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" && e.key !== " ") return
                e.preventDefault()
                if (isDesktop) onRowClick(service.id)
                else onRowTap(service.id)
              }}
              aria-expanded={!isDesktop ? open : undefined}
              className={`group border-b ${line} transition-colors duration-300 outline-none focus-visible:border-white cursor-pointer`}
            >
              <div
                style={{ height: isDesktop ? "var(--svc-row-h)" : open ? 46 : 28 }}
                className="grid grid-cols-[28%_1fr] lg:grid-cols-[29%_1fr] items-center"
              >
                <span
                  className={`self-start pt-3 max-lg:self-center max-lg:pt-0 text-[clamp(15px,1.5vw,22px)] max-lg:!text-[12px] leading-none transition-colors duration-300 ${isActive ? "text-[#f2f2f2]" : isDim ? "text-[#575757]" : "text-[#cfcfcf]"}`}
                >
                  ({service.id})
                </span>
                <span
                  ref={(el) => (titleRefs.current[index] = el)}
                  style={{ display: "inline-block", transformOrigin: "0% 50%" }}
                  className={`H2 !font-[family-name:'BDO_Grotesk',sans-serif] !normal-case ${isDesktop ? "!text-[clamp(26px,2.7vw,40px)]" : open ? "!text-[28px]" : "!text-[16px]"} !leading-none ${tone} whitespace-nowrap will-change-transform transition-[color,font-size] duration-300`}
                >
                  {service.title}
                </span>
              </div>

              {/* phones only: the same copy the desktop shows on the right */}
              {!isDesktop && (
                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-500 ease-out ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
                >
                  <div className="overflow-hidden">
                    <div className="pl-[28%] pb-2 pr-1">
                      <p className="svc-keywords m-0 !text-[length:var(--type-body-size)] !leading-[var(--type-body-line-height)] !tracking-[var(--type-body-letter-spacing)] !text-[#cfcfcf] max-lg:line-clamp-5">
                        {service.captionText}
                      </p>
                      <p className="svc-keywords m-0 mt-2 !text-[length:var(--type-body-size)] !leading-[var(--type-body-line-height)] !tracking-[var(--type-body-letter-spacing)] !text-[#8c8c8c]">
                        {flat(service.keywords)}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>

      </div>
      </div>

      {/* Right, bottom: caption title, caption text, then keywords (same size as the text, muted) */}
      <div
        className="hidden lg:flex order-5 lg:col-start-3 lg:row-start-2 lg:pl-4 lg:mt-0 z-10 flex-col justify-between gap-6 lg:gap-0 self-end"
        style={{ minHeight: `calc(var(--svc-row-h) * ${count || 1})` }}
      >
        <div>
          <p
            ref={capTitleRef}
            style={{ opacity: IDLE_TEXT }}
            className="svc-keywords m-0 font-medium !text-[clamp(20px,1.7vw,26px)] !leading-[1.12] !tracking-[-0.015em] !text-white will-change-[transform,opacity]"
          >
            {flat(shown?.captionTitle)}
          </p>
          <p
            ref={capTextRef}
            style={{ opacity: IDLE_TEXT }}
            className="svc-keywords m-0 mt-4 !text-[length:var(--type-body-size)] !leading-[var(--type-body-line-height)] !tracking-[var(--type-body-letter-spacing)] !text-[#cfcfcf] will-change-[transform,opacity]"
          >
            {shown?.captionText}
          </p>
        </div>
        <p
          ref={keywordsRef}
          style={{ opacity: IDLE_TEXT }}
          className="svc-keywords m-0 !text-[length:var(--type-body-size)] !leading-[var(--type-body-line-height)] !tracking-[var(--type-body-letter-spacing)] !text-[#8c8c8c] will-change-[transform,opacity]"
        >
          {flat(shown?.keywords)}
        </p>
      </div>

    </section>

      {/* Black fades into whatever sits below (the orange sunrise). It is a sibling
          of the section, not a child, because the section clips its overflow. Zero
          height, so it never moves the layout. ~20% of the screen, eased stops
          so there is no visible band. */}
      <div aria-hidden="true" className="relative z-10 h-0 pointer-events-none">
        <div
          className="absolute inset-x-0 top-0 h-[20svh]"
          style={{
            background:
              "linear-gradient(to bottom, #000 0%, rgba(0,0,0,0.9) 14%, rgba(0,0,0,0.7) 32%, rgba(0,0,0,0.44) 52%, rgba(0,0,0,0.2) 74%, rgba(0,0,0,0.06) 90%, rgba(0,0,0,0) 100%)",
          }}
        />
      </div>
    </>
  )
}