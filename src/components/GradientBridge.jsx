import { useEffect, useRef } from "react"

/**
 * Black → ember → amber → white bridge between the dark Services wall and the
 * light About section.
 *
 * Why a canvas and not CSS gradients + masked caps:
 * the previous version laid translucent white and black caps over a linear
 * gradient. Alpha-blending orange with white produces pastel,
 * desaturated mid-tones. Here the dome is baked into the gradient itself, so
 * every pixel is a true sampled colour. Nothing is ever blended toward white.
 *
 * The colour ramp is sampled from the design reference. The "shape" is a
 * parabolic dome: a given colour sits lower in the centre than at the edges.
 * Each edge of the band bends while it enters the viewport and flattens as it
 * settles, driven by scroll with critically-damped smoothing.
 *
 * Cost model: a 64×512 canvas (≈33k pixels) is repainted only while the bend
 * is moving. At rest, the component does no work at all.
 */

const COLS = 64
const ROWS = 512
const LUT_SIZE = 1024

/** Dome depth as a share of band height. Higher = rounder curve. */
const BEND_MAX = 0.34
/** Desktop and landscape tablet get a rounder horizon. */
const BEND_MAX_WIDE = 0.34
const WIDE = "(min-width: 1000px) and (orientation: landscape)"
/** Bend is full when an edge is at this fraction of the viewport height… */
const BEND_FROM = 1
/** …and gone when it reaches this fraction. */
const BEND_TO = 0.35
/** Higher = snappier follow. */
const DAMPING = 9
/** Static curvature for people who prefer reduced motion. */
const REDUCED_MOTION_BEND = 0.5

// Reference ramp with richer mid-tones.
const STOPS = [
  [0.0, "#000000"],
  [0.05, "#040403"],
  [0.11, "#0b0704"],
  [0.17, "#1a0c05"],
  [0.23, "#381305"],
  [0.3, "#661f06"],
  [0.37, "#97300a"],
  [0.44, "#c5430d"],
  [0.5, "#ed6411"],
  [0.542, "#f67914"],
  [0.583, "#f78a1a"],
  [0.625, "#f89a26"],
  [0.667, "#f9ab38"],
  [0.708, "#fabb51"],
  [0.75, "#fccb6e"],
  [0.792, "#fcd98e"],
  [0.833, "#fde6af"],
  [0.875, "#fef0ce"],
  [0.917, "#fff8e8"],
  [0.958, "#fffdf9"],
  [1.0, "#ffffff"],
]

const clamp01 = (v) => Math.min(1, Math.max(0, v))
const smoothstep = (t) => t * t * (3 - 2 * t)

const parseHex = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** Reads a CSS custom property holding #rgb, #rrggbb or rgb(). Falls back to black. */
function readCssColor(name) {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  if (/^#[0-9a-f]{3}$/i.test(raw)) {
    return [...raw.slice(1)].map((c) => parseInt(c + c, 16))
  }
  if (/^#[0-9a-f]{6}$/i.test(raw)) return parseHex(raw)
  const m = raw.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i)
  return m ? [+m[1], +m[2], +m[3]] : [0, 0, 0]
}

/**
 * Three box blurs (close to a Gaussian) round off any sharp change of pace in
 * the ramp. The window narrows at the ends, so black and white stay exact.
 */
function soften(lut, radius = 48) {
  let src = lut
  for (let pass = 0; pass < 3; pass++) {
    const out = new Float32Array(src.length)
    for (let i = 0; i < LUT_SIZE; i++) {
      const r = Math.min(radius, i, LUT_SIZE - 1 - i)
      for (let k = 0; k < 3; k++) {
        let sum = 0
        for (let j = i - r; j <= i + r; j++) sum += src[j * 3 + k]
        out[i * 3 + k] = sum / (2 * r + 1)
      }
    }
    src = out
  }
  return src
}

/**
 * Monotone cubic (Fritsch–Butland) through the stops. Linear segments change
 * slope abruptly at every stop, which the eye reads as stripes.
 */
function buildLut(top) {
  const pos = STOPS.map(([p]) => p)
  const colors = STOPS.map(([, hex], i) => (i === 0 ? top : parseHex(hex)))
  const lut = new Float32Array(LUT_SIZE * 3)

  for (let k = 0; k < 3; k++) {
    const y = colors.map((c) => c[k])
    const d = pos.slice(1).map((p, i) => (y[i + 1] - y[i]) / (p - pos[i]))
    const m = y.map((_, i) => {
      const a = d[i - 1]
      const b = d[i]
      return a * b > 0 ? (2 * a * b) / (a + b) : 0
    })

    let s = 0
    for (let i = 0; i < LUT_SIZE; i++) {
      const p = i / (LUT_SIZE - 1)
      while (s < pos.length - 2 && p > pos[s + 1]) s++
      const h = pos[s + 1] - pos[s]
      const t = clamp01((p - pos[s]) / h)
      const t2 = t * t
      const t3 = t2 * t
      lut[i * 3 + k] =
        (2 * t3 - 3 * t2 + 1) * y[s] +
        (t3 - 2 * t2 + t) * h * m[s] +
        (3 * t2 - 2 * t3) * y[s + 1] +
        (t3 - t2) * h * m[s + 1]
    }
  }
  return soften(lut)
}

/**
 * For each pixel: shift its position along the ramp by a parabola across the
 * width. `top` and `bottom` (0–1) set the bend at each edge; rows in between
 * interpolate. The ramp is compressed by BEND_MAX so that even the most
 * lagging centre pixel reaches pure white at the bottom: no seam against the
 * About section.
 */
function paint(ctx, image, lut, top, bottom, bendMax) {
  const px = image.data
  const span = 1 - bendMax
  let i = 0
  for (let y = 0; y < ROWS; y++) {
    const v = y / (ROWS - 1)
    const depth = bendMax * (top + (bottom - top) * v)
    for (let x = 0; x < COLS; x++) {
      const u = (2 * x) / (COLS - 1) - 1
      const p = clamp01((v - depth * (1 - u * u)) / span)
      const k = ((p * (LUT_SIZE - 1)) | 0) * 3
      px[i++] = lut[k]
      px[i++] = lut[k + 1]
      px[i++] = lut[k + 2]
      px[i++] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
}

const bendFor = (edgeY, vh) =>
  smoothstep(clamp01((edgeY - vh * BEND_TO) / (vh * (BEND_FROM - BEND_TO))))

// Flat first-paint fallback (prerender / no-JS). Canvas takes over on mount.
const FALLBACK = `linear-gradient(to bottom, ${STOPS.map(
  ([p, c]) => `${c} ${(p * (1 - BEND_MAX) * 100).toFixed(1)}%`
).join(", ")}, #ffffff 100%)`

const bandStyle = {
  position: "relative",
  marginTop: -1,
  marginBottom: -1,
  background: FALLBACK,
  overflow: "hidden",
  contain: "paint",
  pointerEvents: "none",
}

const canvasStyle = { position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }

export default function GradientBridge() {
  const bandRef = useRef(null)
  const canvasRef = useRef(null)

  useEffect(() => {
    const band = bandRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d", { alpha: false })
    if (!band || !ctx) return

    canvas.width = COLS
    canvas.height = ROWS
    const image = ctx.createImageData(COLS, ROWS)
    const lut = buildLut(readCssColor("--bg-dark"))

    const wide = window.matchMedia?.(WIDE)
    const bendMax = () => (wide?.matches ? BEND_MAX_WIDE : BEND_MAX)

    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      paint(ctx, image, lut, REDUCED_MOTION_BEND, REDUCED_MOTION_BEND, bendMax())
      return
    }

    const current = { top: 1, bottom: 1 }
    const target = { top: 1, bottom: 1 }
    let raf = 0
    let last = 0
    let near = false

    const measure = () => {
      // clientHeight holds still while Safari's toolbar collapses; innerHeight does not.
      const vh = document.documentElement.clientHeight || 800
      const { top, bottom } = band.getBoundingClientRect()
      target.top = bendFor(top, vh)
      target.bottom = bendFor(bottom, vh)
    }

    const frame = (now) => {
      raf = 0
      const dt = Math.min(64, now - last) / 1000
      last = now
      const k = 1 - Math.exp(-dt * DAMPING)

      current.top += (target.top - current.top) * k
      current.bottom += (target.bottom - current.bottom) * k

      const settled =
        Math.abs(target.top - current.top) < 0.0005 &&
        Math.abs(target.bottom - current.bottom) < 0.0005
      if (settled) {
        current.top = target.top
        current.bottom = target.bottom
      }

      paint(ctx, image, lut, current.top, current.bottom, bendMax())
      if (!settled) raf = requestAnimationFrame(frame)
    }

    const wake = () => {
      if (!near) return
      measure()
      if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(frame)
      }
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting
        wake()
      },
      { rootMargin: "80% 0px 80% 0px" }
    )
    io.observe(band)

    measure()
    paint(ctx, image, lut, target.top, target.bottom, bendMax())

    window.addEventListener("scroll", wake, { passive: true })
    window.addEventListener("resize", wake)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      window.removeEventListener("scroll", wake)
      window.removeEventListener("resize", wake)
    }
  }, [])

  return (
    <div
      ref={bandRef}
      style={bandStyle}
      className="h-[clamp(360px,70vh,700px)] [@media(min-width:1000px)_and_(orientation:landscape)]:h-[90vh]"
      aria-hidden="true"
    >
      <canvas ref={canvasRef} style={canvasStyle} />
    </div>
  )
}