// src/lib/tickerEdgeGlass.js
//
// Curved Liquid-Glass Edge Shader (WebGL1, Safari-safe).
// - Draws visible ticker cards onto a subdivided 24x8 mesh so cards curve
//   smoothly around a virtual cylinder ONLY as they cross the edge boundary.
// - Center cards stay 100% flat and pixel-crisp; captions never tilt.
// - C2 quintic bend + spectral dispersion + grazing sheen eliminate any hard seam.

export const TICKER_EDGE_GLASS = {
  edgeWidthDesktop: 0.11,  // width of curved glass zone (fraction of ticker width)
  edgeWidthMobile: 0.14,
  bendAngle: 0.62,         // max cylindrical wrap angle (radians) at outer edge
  bendRadius: 100,         // virtual cylinder radius in CSS px
  persp: 1100,             // perspective focal length in CSS px
  baseRefraction: 0.018,   // internal glass UV pull
  boostRefraction: 0.014,  // extra pull when flicking fast
  dispersion: 0.32,        // subtle R/G/B wavelength spread
  sheen: 0.09,             // soft glass rim sheen
  saturation: 0.18,        // colour vibrancy inside the glass
  lift: 0.05,              // subtle luminance lift
  dimMatch: 0.2,           // matches DOM bg-black/20
  maxUploadsPerFrame: 2,
  maxDpr: 2,
}

const SEG_X = 24
const SEG_Y = 8

const VERT = `
attribute vec2 aPos;
uniform vec4 uRect;      // x, y, w, h in CSS px relative to canvas
uniform vec2 uRes;       // canvas CSS width, height
uniform float uEdgePx;   // edge zone width in CSS px
uniform float uAngle;    // max cylindrical bend angle (rad)
uniform float uRadius;   // cylinder radius in CSS px
uniform float uPersp;    // focal distance in CSS px

varying vec2 vLocal;
varying float vEdgeT;    // 0 in flat center, 1 at outer screen edge
varying float vSide;     // -1 left, +1 right

float quintic(float x) {
  x = clamp(x, 0.0, 1.0);
  return x * x * x * (x * (x * 6.0 - 15.0) + 10.0);
}

void main() {
  vec2 px = uRect.xy + aPos * uRect.zw;

  float tL = clamp(1.0 - px.x / max(1.0, uEdgePx), 0.0, 1.0);
  float tR = clamp(1.0 - (uRes.x - px.x) / max(1.0, uEdgePx), 0.0, 1.0);
  float t = max(tL, tR);
  float side = tR > tL ? 1.0 : -1.0;

  // C2-continuous bend: zero slope and zero curvature where the glass begins
  float s = quintic(t);
  float theta = s * uAngle;

  // Wrap vertex smoothly onto a vertical cylinder receding away from viewer
  float pullIn = (1.0 - cos(theta)) * uRadius;
  float zRecess = sin(theta) * uRadius;
  px.x -= side * pullIn;

  // Perspective foreshortening around vertical center of the ticker
  vec2 center = uRes * 0.5;
  float scale = uPersp / (uPersp + zRecess);
  vec2 proj = center + (px - center) * scale;

  gl_Position = vec4(
    (proj.x / uRes.x) * 2.0 - 1.0,
    1.0 - (proj.y / uRes.y) * 2.0,
    0.0,
    1.0
  );

  vLocal = aPos;
  vEdgeT = t;
  vSide = side;
}
`

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uTex;
uniform vec4 uUv;          // scaleX, scaleY, offsetU, offsetV
uniform float uAlpha;
uniform float uDim;
uniform float uRefraction;
uniform float uDispersion;
uniform float uSheen;
uniform float uSaturation;
uniform float uLift;

varying vec2 vLocal;
varying float vEdgeT;
varying float vSide;

float quintic(float x) {
  x = clamp(x, 0.0, 1.0);
  return x * x * x * (x * (x * 6.0 - 15.0) + 10.0);
}

void main() {
  vec2 baseUv = (vLocal - 0.5) * uUv.xy + 0.5 + uUv.zw;

  // Center of ticker: zero optical distortion, 1:1 sharp image
  if (vEdgeT <= 0.0001) {
    vec3 sharp = texture2D(uTex, clamp(baseUv, 0.001, 0.999)).rgb * uDim;
    gl_FragColor = vec4(sharp * uAlpha, uAlpha);
    return;
  }

  float s = quintic(vEdgeT);
  float bend = s * sqrt(s);
  float reach = uRefraction * bend;
  float liftY = (vLocal.y - 0.5) * 4.0 * s * (1.0 - s) * 0.012;

  // 6-tap spectral dispersion along the curved surface normal
  vec3 acc = vec3(0.0);
  vec3 wsum = vec3(0.0);
  for (int j = 0; j < 6; j++) {
    float k = float(j) / 5.0;
    float spread = 1.0 + uDispersion * (k - 0.5) * 2.0;
    vec2 uv = baseUv + vec2(-vSide * reach * spread, liftY);
    vec3 c = texture2D(uTex, clamp(uv, 0.001, 0.999)).rgb * uDim;

    vec3 d = (vec3(k) - vec3(0.15, 0.5, 0.85)) / 0.28;
    vec3 w = exp(-d * d);
    acc += c * w;
    wsum += w;
  }
  vec3 col = acc / wsum;

  // Liquid glass grading: subtle saturation + luminance lift + soft grazing sheen
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(lum), col, 1.0 + uSaturation * s);
  col *= 1.0 + uLift * s;

  float veil = pow(s, 2.2) * uSheen;
  col = 1.0 - (1.0 - col) * (1.0 - vec3(0.93, 0.96, 1.0) * veil);

  // Smooth fade into dark background right at the extreme screen border
  float edgeFade = 1.0 - smoothstep(0.72, 1.0, vEdgeT) * 0.45;
  float a = uAlpha * edgeFade;
  col = clamp(col, 0.0, 1.0);

  gl_FragColor = vec4(col * a, a);
}
`

export function createTickerEdgeGlass(canvas, wrap, track, isMobile) {
  const cfg = TICKER_EDGE_GLASS
  const reduceMotion = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

  let gl = null
  let prog = null
  let buf = null
  let vs = null
  let fs = null
  let uRect = null
  let uRes = null
  let uEdgePx = null
  let uAngle = null
  let uRadius = null
  let uPersp = null
  let uUv = null
  let uAlpha = null
  let uDim = null
  let uRefraction = null

  const edgeFrac = isMobile ? cfg.edgeWidthMobile : cfg.edgeWidthDesktop
  const textures = new Map()
  const failed = new Set()
  const slideCache = new WeakMap()

  // Build 24x8 grid mesh
  const grid = new Float32Array(SEG_X * SEG_Y * 12)
  let ptr = 0
  for (let y = 0; y < SEG_Y; y++) {
    const v0 = y / SEG_Y
    const v1 = (y + 1) / SEG_Y
    for (let x = 0; x < SEG_X; x++) {
      const u0 = x / SEG_X
      const u1 = (x + 1) / SEG_X
      grid[ptr++] = u0; grid[ptr++] = v0
      grid[ptr++] = u1; grid[ptr++] = v0
      grid[ptr++] = u0; grid[ptr++] = v1
      grid[ptr++] = u0; grid[ptr++] = v1
      grid[ptr++] = u1; grid[ptr++] = v0
      grid[ptr++] = u1; grid[ptr++] = v1
    }
  }
  const VERT_COUNT = grid.length / 2

  let cssW = 0
  let cssH = 0
  let pxW = 0
  let pxH = 0
  let lost = false
  let uploads = 0

  const initGl = () => {
    try {
      gl = canvas.getContext("webgl", {
        alpha: true,
        antialias: true,
        depth: false,
        stencil: false,
        premultipliedAlpha: true,
      })
    } catch {
      gl = null
    }
    if (!gl) return false

    const compile = (type, src) => {
      const sh = gl.createShader(type)
      gl.shaderSource(sh, src)
      gl.compileShader(sh)
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh)
        return null
      }
      return sh
    }

    vs = compile(gl.VERTEX_SHADER, VERT)
    fs = compile(gl.FRAGMENT_SHADER, FRAG)
    prog = vs && fs ? gl.createProgram() : null
    if (!prog) return false
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null
    gl.useProgram(prog)

    buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, grid, gl.STATIC_DRAW)
    const aPos = gl.getAttribLocation(prog, "aPos")
    gl.enableVertexAttribArray(aPos)
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

    const loc = (n) => gl.getUniformLocation(prog, n)
    uRect = loc("uRect")
    uRes = loc("uRes")
    uEdgePx = loc("uEdgePx")
    uAngle = loc("uAngle")
    uRadius = loc("uRadius")
    uPersp = loc("uPersp")
    uUv = loc("uUv")
    uAlpha = loc("uAlpha")
    uDim = loc("uDim")
    uRefraction = loc("uRefraction")

    gl.uniform1i(loc("uTex"), 0)
    gl.uniform1f(loc("uDispersion"), cfg.dispersion)
    gl.uniform1f(loc("uSheen"), cfg.sheen)
    gl.uniform1f(loc("uSaturation"), cfg.saturation)
    gl.uniform1f(loc("uLift"), cfg.lift)

    pxW = 0
    pxH = 0
    return true
  }

  if (!initGl()) return null

  const clearTextures = () => {
    textures.forEach(({ tex }) => gl?.deleteTexture(tex))
    textures.clear()
    failed.clear()
  }

  const onLost = (e) => {
    e.preventDefault()
    lost = true
    wrap.removeAttribute("data-gl")
    Array.from(track.children).forEach((s) => s.removeAttribute("data-gl-slide"))
  }
  const onRestored = () => {
    lost = false
    clearTextures()
    if (initGl()) resize()
  }
  canvas.addEventListener("webglcontextlost", onLost)
  canvas.addEventListener("webglcontextrestored", onRestored)

  const getTexture = (img) => {
    if (!img || !img.complete || !img.naturalWidth) return null
    const key = img.currentSrc || img.src
    const hit = textures.get(key)
    if (hit) return hit
    if (failed.has(key) || uploads >= cfg.maxUploadsPerFrame) return null
    uploads++
    try {
      const tex = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      if (gl.getError() !== gl.NO_ERROR) throw new Error("tex error")
      const entry = { tex, aspect: img.naturalWidth / img.naturalHeight }
      textures.set(key, entry)
      return entry
    } catch {
      failed.add(key)
      return null
    }
  }

  const resize = (rect) => {
    if (!gl || lost) return false
    const r = rect || wrap.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, cfg.maxDpr)
    const nextW = Math.max(2, Math.round(r.width * dpr))
    const nextH = Math.max(2, Math.round(r.height * dpr))
    if (nextW === pxW && nextH === pxH) return false
    cssW = r.width
    cssH = r.height
    pxW = nextW
    pxH = nextH
    canvas.width = pxW
    canvas.height = pxH
    gl.viewport(0, 0, pxW, pxH)
    return true
  }

  resize()

  const render = (intensity = 0) => {
    if (lost || !gl) return
    const wr = wrap.getBoundingClientRect()
    if (wr.width <= 0 || wr.height <= 0) return
    if (wr.bottom < 0 || wr.top > (window.innerHeight || 900)) return

    resize(wr)
    uploads = 0

    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)

    gl.useProgram(prog)
    gl.activeTexture(gl.TEXTURE0)
    gl.uniform2f(uRes, cssW, cssH)
    gl.uniform1f(uEdgePx, cssW * edgeFrac)
    gl.uniform1f(uAngle, reduceMotion ? 0 : cfg.bendAngle * (1 + intensity * 0.25))
    gl.uniform1f(uRadius, reduceMotion ? 0 : cfg.bendRadius)
    gl.uniform1f(uPersp, cfg.persp)
    gl.uniform1f(uDim, 1 - cfg.dimMatch)
    gl.uniform1f(uRefraction, cfg.baseRefraction + intensity * cfg.boostRefraction)

    const slides = track.children
    for (let i = 0; i < slides.length; i++) {
      const slide = slides[i]
      let info = slideCache.get(slide)
      if (!info) {
        const card = slide.querySelector("[data-zoom-card]")
        info = {
          card,
          img: card?.querySelector("img") || null,
          par: card?.querySelector("[data-parallax]") || null,
          opaque: false,
          ready: false,
        }
        slideCache.set(slide, info)
      }
      if (!info.card || !info.img) continue

      const cr = info.card.getBoundingClientRect()
      if (cr.width <= 0 || cr.height <= 0) continue
      if (cr.right < wr.left - 24 || cr.left > wr.right + 24) continue

      let alpha = 1
      if (!info.opaque) {
        const o = parseFloat(getComputedStyle(info.card).opacity)
        alpha = Number.isFinite(o) ? o : 1
        if (alpha >= 0.999) info.opaque = true
      }
      if (alpha <= 0.01) continue

      const texEntry = getTexture(info.img)
      if (!texEntry) continue

      // Match DOM object-cover + scale(1.12) + parallax shift
      const ra = cr.width / cr.height
      let sx = 1
      let sy = 1
      if (ra > texEntry.aspect) sy = texEntry.aspect / ra
      else sx = ra / texEntry.aspect
      sx /= 1.12
      sy /= 1.12

      let offU = 0
      if (info.par) {
        const pr = info.par.getBoundingClientRect()
        const shiftPx = pr.left + pr.width * 0.5 - (cr.left + cr.width * 0.5)
        offU = -(shiftPx / Math.max(1, cr.width)) * sx
      }

      gl.bindTexture(gl.TEXTURE_2D, texEntry.tex)
      gl.uniform4f(uRect, cr.left - wr.left, cr.top - wr.top, cr.width, cr.height)
      gl.uniform4f(uUv, sx, sy, offU, 0)
      gl.uniform1f(uAlpha, alpha)
      gl.drawArrays(gl.TRIANGLES, 0, VERT_COUNT)

      if (!info.ready) {
        info.ready = true
        slide.setAttribute("data-gl-slide", "ready")
      }
    }
  }

  return {
    render,
    resize: () => resize(),
    destroy() {
      canvas.removeEventListener("webglcontextlost", onLost)
      canvas.removeEventListener("webglcontextrestored", onRestored)
      wrap.removeAttribute("data-gl")
      Array.from(track.children).forEach((s) => s.removeAttribute("data-gl-slide"))
      clearTextures()
      if (gl) {
        gl.deleteBuffer(buf)
        gl.deleteProgram(prog)
        gl.deleteShader(vs)
        gl.deleteShader(fs)
      }
    },
  }
}