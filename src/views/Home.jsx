import React, {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useContext,
  memo,
} from "react"
import {
  motion,
  useScroll,
  useSpring,
  useMotionValue,
  useTransform,
  useInView,
} from "framer-motion"
import { useNavigate, useOutletContext } from "react-router-dom"
import gsap from "gsap"

import { ViewportContext } from "../lib/viewport"
import {
  TICKER_HEIGHT,
  TICKER_REVEAL,
  TICKER_MOTION,
  TICKER_MOTION_MOBILE,
  createTicker,
} from "../lib/motion"

import { WORK_PROJECTS, LOOPING_IMAGES } from "../lib/projects"
import { FETCH_PRIORITY_KEY, whenIdle } from "../lib/loadingHints"
import { prefetchHero, heroSlugFor, warmAllHeroes } from "../lib/heroPrefetch.js"

import MaskRevealText from "../components/MaskRevealText"
import ServicesWall from "../components/ServicesWallLazy"
import { usePageReady, usePageTransition } from "../components/PageTransitionOverlay"

function smoothDamp(current, target, st, smoothTime, dt) {
  const omega = 2 / Math.max(0.0001, smoothTime)
  const x = omega * dt
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
  const change = current - target
  const temp = (st.v + omega * change) * dt
  st.v = (st.v - omega * temp) * decay
  return target + (change + temp) * decay
}

const SMOOTH_SLIDE_EASE = [0.22, 1, 0.36, 1]
const LIST_REVEAL_EASE = [0.16, 1, 0.3, 1]

const listContainerVariants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.22,
      delayChildren: 0.2,
    },
  },
}

const listRowVariants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.14,
      delayChildren: 0.2,
    },
  },
}

const listDividerVariants = {
  hidden: { scaleX: 0, opacity: 0 },
  show: {
    scaleX: 1,
    opacity: 1,
    transition: {
      duration: 1.2,
      ease: LIST_REVEAL_EASE,
    },
  },
}

const glueLastWords = (str) => {
  const i = str.lastIndexOf(" ")
  if (i === -1) return str
  return str.slice(0, i) + "\u00A0" + str.slice(i + 1)
}

const TICKER_PRIORITY_COUNT = 4
const TICKER_MOBILE_PRIORITY_COUNT = 2
const TICKER_START_DELAY = 1200
const TICKER_CARD_RADIUS = "0px"
const HOVER_INTENT_MS = 110

const TICKER_ZOOM = {
  minScale: 0.95,
  fullSpeed: 2000,
  driftMargin: 1.25,
  velSmoothing: 8,
  spread: 0.04,
  tiltMax: 0,
  perspective: 1400,
  settle: 0.7,
  parallax: 0.04,
}

const TICKER_ZOOM_TOUCH = {
  minScale: 0.97,
  fullSpeed: 3000,
  spread: 0.024,
  tiltMax: 0,
  parallax: 0.06,
}

const TICKER_MOBILE = {
  restDip: 0,
  flickDip: 0,
}

const TICKER_IMG_SIZES = "(max-width: 767px) 72vw, (max-width: 1023px) 42vw, 352px"

const SERVICES_DATA = [
  {
    id: "01",
    title: "Brand Identity",
    keywords: "Strategy, positioning, identity\nsystems and guidelines",
    image: "/brand-identity.webp",
    captionTitle: "Make your\nDifference Visible",
    captionText:
      "Every business has an edge. I sharpen yours into a brand people recognize",
  },
  {
    id: "02",
    title: "Digital Design",
    keywords: "Websites, landing pages and\ndigital experiences",
    image: "/digital-design.webp",
    captionTitle: "Make your website\nwork harder",
    captionText:
      "Create digital experiences people enjoy, turning curious visitors into customers",
  },
  {
    id: "03",
    title: "Marketing Assets",
    keywords: "Pitch decks, presentations\nand campaign design",
    image: "/communication.webp",
    captionTitle: "Turn information\ninto influence",
    captionText:
      "From pitch decks to campaigns, turn complex ideas into clear visuals that get people to act",
  },
  {
    id: "04",
    title: "3D Visuals",
    keywords: "Product visualization,\narch visualization and motion",
    image: "/3d-visuals.webp",
    captionTitle: "Make products feel\npremium before launch",
    captionText:
      "High-fidelity renders that build desire and make the future instantly tangible",
  },
]

const SERVICE_IMAGES = SERVICES_DATA.map((s) => s.image)

const EXPERTISE_DATA = [
  {
    title: "Brand Identity",
    description: "Complete positioning, visual systems,\nand brand guideline",
    tools: ["Adobe Illustrator", "Adobe Photoshop", "Adobe InDesign"],
    image: "/expertise-brand.webp",
    tilt: -2,
    scale: 1,
    mobileBoost: 1.4,
    mobileOffset: { x: 12, y: 16 },
  },
  {
    title: "Web & UI Design",
    titleClass: "max-md:!max-w-[4.4em]",
    description: "High-converting landing pages and responsive Framer sites",
    tools: ["Figma", "Framer", "Webflow"],
    image: "/expertise-web.webp",
    tilt: 1.5,
    scale: 1.25,
  },
  {
    title: "Pitch & Presentation",
    titleClass: "max-md:!max-w-[6.6em]",
    description: "Decks that win clients,\nfunding, and board approval",
    tools: ["Canva", "PowerPoint", "Keynote"],
    image: "/expertise-pitch.webp",
    tilt: -1.5,
    scale: 1,
    desktopOffset: { x: 0, y: 40 },
    mobileOffset: { x: 0, y: 16 },
  },
  {
    title: "3D & Motion",
    description: "High-impact 3D visuals,\nproduct renders, and video motion",
    tools: ["Blender", "After Effects", "DaVinci"],
    image: "/expertise-3d.webp",
    tilt: 2,
    scale: 1,
  },
]

const EXPERTISE_SIZE = {
  desktop: { area: 38000, maxSide: 290 },
  tablet: { area: 20000, maxSide: 210 },
  mobile: { area: 14000, maxSide: 160 },
}

const fitByArea = (ratio, { area, maxSide }) => {
  let w = Math.sqrt(area * ratio)
  let h = w / ratio
  const longest = Math.max(w, h)
  if (longest > maxSide) {
    const k = maxSide / longest
    w *= k
    h *= k
  }
  return { w: Math.round(w), h: Math.round(h) }
}

const EXPERTISE_IMAGE_CACHE = new Map()

const readRatio = (img) =>
  img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : null

function useExpertiseRatios(isMobile) {
  const [ratios, setRatios] = useState(() => {
    const initial = {}
    EXPERTISE_IMAGE_CACHE.forEach((img, src) => {
      const r = readRatio(img)
      if (r) initial[src] = r
    })
    return initial
  })

  useEffect(() => {
    if (isMobile) return
    let cancelled = false

    const settle = (src, img) => {
      const r = readRatio(img)
      if (cancelled || !r) return
      setRatios((prev) => (prev[src] === r ? prev : { ...prev, [src]: r }))
    }

    const cancelIdle = whenIdle(() => {
      EXPERTISE_DATA.forEach(({ image: src }) => {
        let img = EXPERTISE_IMAGE_CACHE.get(src)
        if (!img) {
          img = new Image()
          img.decoding = "async"
          EXPERTISE_IMAGE_CACHE.set(src, img)
          img.src = src
          img.decode?.().catch(() => {})
        }
        if (img.complete) settle(src, img)
        else img.addEventListener("load", () => settle(src, img), { once: true })
      })
    }, 1500)

    return () => {
      cancelled = true
      cancelIdle()
    }
  }, [isMobile])

  return ratios
}

const EXPERTISE_CURSOR = {
  width: 240,
  height: 240,
  offsetX: 0,
  offsetY: 0,
  stiffness: 120,
  damping: 26,
  mass: 0.3,
}
const EXPERTISE_SHIFT = 0
const SITE_DIVIDER = "rgba(0, 0, 0, 0.09)"
const SITE_SECONDARY_GREY = "#8a8a8a"
// Expertise list type ramp: #1d1d1f title and copy, #6e6e73 tools.
// How far the non-active rows fall back, and how little the images turn when they arrive.
// Non-active rows get one solid grey (set in CSS below), so title, copy and tools match exactly
// on any background. Opacity stays at 1.
const EXP_DIM_TITLE = 1
const EXP_DIM_COPY = 1
const EXP_DIM_TOOLS = 1
const TILT_ENTER = -3
const CLIP_HIDDEN = "inset(100% 0% 0% 0%)"
const CLIP_SHOWN = "inset(0% 0% 0% 0%)"

const ExpertiseCursorImage = ({ x, y, hoveredIndex, ratios }) => {
  const c = EXPERTISE_CURSOR
  const sx = useSpring(x, { stiffness: c.stiffness, damping: c.damping, mass: c.mass })
  const sy = useSpring(y, { stiffness: c.stiffness, damping: c.damping, mass: c.mass })

  const wrapRef = useRef(null)
  const imgRefs = useRef([])
  const touchedRef = useRef(false)

  useEffect(() => {
    wrapRef.current?.querySelectorAll("img").forEach((img) => {
      img.decode?.().catch(() => {})
    })
  }, [])

  const visible = hoveredIndex !== null
  useLayoutEffect(() => {
    if (!visible) return
    if (typeof sx.jump === "function") {
      sx.jump(x.get())
      sy.jump(y.get())
    }
  }, [visible, sx, sy, x, y])

  useEffect(() => {
    if (hoveredIndex === null && !touchedRef.current) return
    touchedRef.current = true
    const reduce = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    EXPERTISE_DATA.forEach((item, i) => {
      const el = imgRefs.current[i]
      if (!el) return
      const active = hoveredIndex === i
      gsap.to(el, {
        ...(active
          ? { clipPath: CLIP_SHOWN }
          : { onComplete: () => gsap.set(el, { clipPath: CLIP_HIDDEN }) }),
        opacity: active ? 1 : 0,
        scale: active ? item.scale * 1.08 : item.scale * 0.82,
        rotation: active ? item.tilt : item.tilt + TILT_ENTER,
        duration: reduce ? 0 : active ? 0.65 : 0.45,
        ease: active ? "expo.out" : "power3.out",
        overwrite: "auto",
      })
    })
  }, [hoveredIndex])

  return (
    <motion.div
      ref={wrapRef}
      aria-hidden="true"
      style={{
        x: sx,
        y: sy,
        translateX: c.offsetX,
        translateY: c.offsetY,
        width: c.width,
        height: c.height,
        marginLeft: -c.width / 2,
        marginTop: -c.height / 2,
      }}
      className="fixed top-0 left-0 z-40 hidden pointer-events-none lg:block"
    >
      {EXPERTISE_DATA.map((item, i) => {
        const { w, h } = fitByArea(ratios[item.image] || 1, EXPERTISE_SIZE.desktop)
        return (
          <img
            key={item.title}
            ref={(el) => {
              imgRefs.current[i] = el
            }}
            src={item.image}
            alt=""
            draggable={false}
            style={{
              left: "50%",
              top: "50%",
              width: w,
              height: h,
              marginLeft: -w / 2 + (item.desktopOffset?.x || 0),
              marginTop: -h / 2 - (item.desktopOffset?.y || 0),
              opacity: 0,
              clipPath: CLIP_HIDDEN,
              transform: `scale(${item.scale * 0.82}) rotate(${item.tilt + TILT_ENTER}deg)`,
            }}
            className="absolute object-contain select-none pointer-events-none will-change-[transform,opacity]"
          />
        )
      })}
    </motion.div>
  )
}


const RollingText = ({ text, active }) => (
  <span aria-label={text} className="relative inline-flex overflow-hidden align-top whitespace-pre">
    {Array.from(text).map((ch, i) => {
      const glyph = ch === " " ? "\u00A0" : ch
      return (
        <span
          key={i}
          aria-hidden="true"
          className="relative inline-block"
          style={{
            transform: active ? "translateY(-100%)" : "translateY(0)",
            transition: "transform 550ms cubic-bezier(0.25, 0.8, 0.25, 1)",
            transitionDelay: `${i * 18}ms`,
          }}
        >
          <span className="block">{glyph}</span>
          <span className="absolute left-0 top-full block">{glyph}</span>
        </span>
      )
    })}
  </span>
)

const TickerSlideBase = ({ src, project, ready, onClick, fetchPriority, isClone }) => {
  const slideRef = useRef(null)
  const cardRef = useRef(null)
  const captionRef = useRef(null)
  const liftRef = useRef(null)
  const [reveal, setReveal] = useState(null)
  const [hovered, setHovered] = useState(false)
  const hoverTimer = useRef(0)
  const hoverTouched = useRef(false)

  useEffect(() => () => clearTimeout(hoverTimer.current), [])

  useEffect(() => {
    const el = liftRef.current
    if (!el) return
    if (!hovered && !hoverTouched.current) return
    hoverTouched.current = true
    const reduce = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    gsap.to(el, {
      y: hovered ? -8 : 0,
      scale: hovered ? 1.03 : 1,
      duration: reduce ? 0 : hovered ? 0.6 : 0.45,
      ease: hovered ? "expo.out" : "power3.out",
      overwrite: "auto",
    })
  }, [hovered])

  useEffect(() => {
    if (!ready || reveal) return
    const frame = requestAnimationFrame(() => {
      const el = slideRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const cardH = cardRef.current ? cardRef.current.offsetHeight : 0
      const vw = window.innerWidth || 1280
      const onScreen = rect.right > 0 && rect.left < vw
      if (!onScreen) {
        setReveal({ delay: 0, instant: true })
        return
      }
      const column = Math.max(0, Math.round(rect.left / (rect.width || 1)))
      setReveal({
        delay: TICKER_REVEAL.delay + column * TICKER_REVEAL.stagger,
        instant: false,
        cardH,
      })
    })
    return () => cancelAnimationFrame(frame)
  }, [ready, reveal])

  useLayoutEffect(() => {
    const card = cardRef.current
    const caption = captionRef.current
    if (!reveal || reveal.instant || !card || typeof card.animate !== "function") return
    const delay = reveal.delay * 1000
    const dur = TICKER_REVEAL.duration * 1000

    const from = String(TICKER_REVEAL.from)
    const cardFrom = `translateY(${from})`
    const captionFrom = from.trim().endsWith("%")
      ? `translateY(${((reveal.cardH || 0) * parseFloat(from)) / 100}px)`
      : cardFrom

    const targets = [{ el: card, from: cardFrom }]
    if (caption) targets.push({ el: caption, from: captionFrom })

    const anims = []
    targets.forEach(({ el, from: f }) => {
      el.style.willChange = "transform, opacity"
      anims.push(
        el.animate([{ transform: f }, { transform: "translateY(0%)" }], {
          duration: dur,
          delay,
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
          fill: "both",
        }),
        el.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: dur * 0.5,
          delay,
          easing: "ease-out",
          fill: "both",
        })
      )
    })
    const cleanup = () => {
      anims.forEach((a) => a.cancel())
      targets.forEach(({ el }) => {
        el.style.willChange = ""
      })
    }
    Promise.all(anims.map((a) => a.finished)).then(cleanup, () => {})
    return cleanup
  }, [reveal])

  const getSubtitle = (name) => {
    if (!name) return ""
    const lower = name.toLowerCase()
    if (lower.includes("yimaj")) return "Branding / 3D"
    if (lower.includes("weyra")) return "Branding"
    if (lower.includes("origen")) return "Branding"
    return project.category || "Branding"
  }

  const interactive = !!project && !isClone
  const a11y = interactive
    ? {
        role: "link",
        tabIndex: 0,
        "aria-label": `${project.name}, ${getSubtitle(project.name)}`,
        onKeyDown: (e) => {
          if (e.key === "Enter") {
            e.preventDefault()
            onClick?.(e)
          }
        },
      }
    : { "aria-hidden": true }

  return (
    <div
      ref={slideRef}
      onClick={onClick}
      onPointerEnter={(e) => {
        if (project) prefetchHero(heroSlugFor(project.name))
        if (e.pointerType !== "mouse") return
        const slide = e.currentTarget
        const dragging = () => !!slide.closest('[data-dragging="true"]')
        if (dragging()) return
        clearTimeout(hoverTimer.current)
        hoverTimer.current = setTimeout(() => {
          if (!dragging()) setHovered(true)
        }, HOVER_INTENT_MS)
      }}
      onPointerDown={() => {
        clearTimeout(hoverTimer.current)
        setHovered(false)
        if (project) prefetchHero(heroSlugFor(project.name))
      }}
      onPointerLeave={() => {
        clearTimeout(hoverTimer.current)
        setHovered(false)
      }}
      className="relative flex-[0_0_72vw] md:flex-[0_0_42vw] lg:flex-[0_0_352px] min-w-0 pt-[8px] md:pt-[clamp(16px,6svh,95px)] pr-[12px] cursor-pointer group outline-none [--ticker-card-w:calc(72vw-12px)] md:[--ticker-card-w:calc(42vw-12px)] lg:[--ticker-card-w:340px]"
      {...a11y}
    >
      <div className="w-full">
        <div ref={liftRef} className="will-change-transform">
          <div data-zoom-group className="relative ticker-zoom-group">
            {project && (
              <div
                ref={captionRef}
                style={reveal ? undefined : { opacity: 0 }}
                className="flex items-end justify-between gap-[16px] pb-[14px] pointer-events-none"
              >
                <span className="ticker-caption Caption !text-[12px] uppercase !font-medium !text-[var(--text-dark-muted)] leading-[1.2]">
                  <RollingText text={project.name} active={hovered} />
                </span>
              </div>
            )}
            <div
              ref={cardRef}
              data-zoom-card
              style={{
                height: TICKER_HEIGHT,
                borderRadius: TICKER_CARD_RADIUS,
                ...(reveal ? null : { opacity: 0, transform: `translateY(${TICKER_REVEAL.from})` }),
              }}
              className="relative isolate w-full overflow-hidden bg-[var(--bg-surface-dark)]"
            >
              <div data-parallax className="absolute inset-0 w-full h-full">
                <img
                  src={src}
                  alt={project ? project.name : "Portfolio Work"}
                  draggable={false}
                  decoding="async"
                  loading={isClone ? "lazy" : "eager"}
                  sizes={TICKER_IMG_SIZES}
                  {...(project?.srcSet ? { srcSet: project.srcSet } : null)}
                  {...(fetchPriority ? { [FETCH_PRIORITY_KEY]: fetchPriority } : null)}
                  className="object-cover w-full h-full scale-[1.12] pointer-events-none select-none"
                />
              </div>
              <div className="ticker-dim absolute inset-0 bg-black/20 pointer-events-none" />
              <div className="absolute inset-0 rounded-[inherit] pointer-events-none ring-2 ring-inset ring-white opacity-0 group-focus-visible:opacity-100" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

const TickerSlide = memo(
  TickerSlideBase,
  (a, b) =>
    a.src === b.src &&
    a.project === b.project &&
    a.ready === b.ready &&
    a.fetchPriority === b.fetchPriority &&
    a.isClone === b.isClone
)

const BASE_SHIFT = -1.0
const SPEED = 2.65
// Arc depth as a fraction of screen height. Change BEND only (up to about 0.16).
// TOP_BEND must equal BEND, otherwise the colour bands get squeezed and distorted.
const BEND = 0.16
const TOP_BEND = BEND
const STOPS = [
  [0.0, 5, 5, 5], [0.56, 5, 5, 5], [0.64, 8, 6, 5], [0.72, 17, 8, 4], [0.81, 48, 17, 5],
  [0.86, 92, 29, 8], [0.91, 140, 42, 12], [0.97, 205, 82, 34],
  [1.04, 228, 96, 42], [1.1, 240, 130, 48], [1.15, 243, 152, 60],
  [1.2, 245, 176, 74], [1.26, 248, 210, 146], [1.32, 252, 234, 207],
  [1.38, 254, 247, 237], [1.46, 255, 255, 255], [1.6, 255, 255, 255],
]
const V_MAX = 1.6
// Switch the backing in one compositor step. A fractional opacity blends white with the
// dark stage and creates the visible grey band during the scroll handoff.
const BACKING_SWITCH_AT = 0.60
const LUT_SIZE = 2048
const HEADER_TONE_THRESHOLD = 0.55
const MAX_PIXELS = 6e6
// iPhone/iPad draw the gradient with plain CSS (no bend, no dither): a WebGL canvas inside a
// sticky layer can't keep up with Safari's momentum scrolling and flashes on fast scrolls,
// while a CSS transform stays in step. Set to false to go back to the WebGL gradient.
const CSS_GRADIENT_ON_IOS = true
// A ViewTimeline measures its range against the live scrollport, and on iOS that height changes
// every time Safari's toolbar expands or collapses, which happens in the middle of a scroll
// gesture. The gradient then sits off by the toolbar delta (up to ~160px) until scrolling stops
// and the timeline is rebuilt, which shows up as a seam / flash. A ScrollTimeline with absolute
// pixel offsets doesn't depend on the viewport height at all, so it stays in step. Leave this
// false unless a ViewTimeline is known to stay stable with the toolbar changing.
const USE_VIEW_TIMELINE = false
const IS_IOS =
  typeof navigator !== "undefined" &&
  (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1))
const PHONE_MAX_PIXELS = 2.2e6 // phones: keeps the full-screen gradient shader cheap enough to hold 60fps

// Float (0..1) colour ramp, smoothed. Kept as float all the way to the GPU so there is no 8-bit
// quantisation before dithering - that quantisation is what creates visible bands.
function buildLut() {
  // Blend in OKLab (perceptual) along a monotone cubic, so there are no kinks at the stops
  // and no overshoot past black or white.
  const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  const toSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)
  const labs = STOPS.map(([, R8, G8, B8]) => {
    const r = toLin(R8 / 255), g = toLin(G8 / 255), b = toLin(B8 / 255)
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
    const q = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * q,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * q,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * q,
    ]
  })
  const x = STOPS.map((s) => s[0])
  const n = x.length
  const tangents = [0, 1, 2].map((c) => {
    const d = x.slice(1).map((v, i) => (labs[i + 1][c] - labs[i][c]) / (v - x[i]))
    return x.map((_, i) => {
      if (i === 0 || i === n - 1 || d[i - 1] * d[i] <= 0) return 0
      const h0 = x[i] - x[i - 1]
      const h1 = x[i + 1] - x[i]
      const w0 = 2 * h1 + h0
      const w1 = h1 + 2 * h0
      return (w0 + w1) / (w0 / d[i - 1] + w1 / d[i])
    })
  })

  const raw = new Float32Array(LUT_SIZE * 3)
  for (let i = 0; i < LUT_SIZE; i++) {
    const v = (i / (LUT_SIZE - 1)) * V_MAX
    let s = 0
    while (s < n - 2 && v > x[s + 1]) s++
    const h = x[s + 1] - x[s]
    const u = Math.min(1, Math.max(0, (v - x[s]) / h))
    const u2 = u * u
    const u3 = u2 * u
    const [L, A, B] = [0, 1, 2].map(
      (c) =>
        (2 * u3 - 3 * u2 + 1) * labs[s][c] +
        (u3 - 2 * u2 + u) * h * tangents[c][s] +
        (3 * u2 - 2 * u3) * labs[s + 1][c] +
        (u3 - u2) * h * tangents[c][s + 1]
    )
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
    const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
    const q = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
    const rgb = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * q,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * q,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * q,
    ]
    for (let c = 0; c < 3; c++) raw[i * 3 + c] = toSrgb(Math.min(1, Math.max(0, rgb[c])))
  }
  let src = raw
  const R = 40
  for (let pass = 0; pass < 3; pass++) {
    const dst = new Float32Array(LUT_SIZE * 3)
    for (let i = 0; i < LUT_SIZE; i++) {
      for (let c = 0; c < 3; c++) {
        let sum = 0
        for (let k = -R; k <= R; k++) {
          const j = Math.min(LUT_SIZE - 1, Math.max(0, i + k))
          sum += src[j * 3 + c]
        }
        dst[i * 3 + c] = sum / (2 * R + 1)
      }
    }
    src = dst
  }
  return src
}

const VERT_SHADER = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`

const FRAG_SHADER = `#version 300 es
precision highp float;
uniform sampler2D uLut;
uniform vec2 uRes;
uniform float uShift;
uniform float uTopDepth;
uniform float uBottomDepth;
out vec4 outColor;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  float nx = gl_FragCoord.x / uRes.x;
  float t = 1.0 - gl_FragCoord.y / uRes.y;
  float dx = nx - 0.5;
  float arc = 1.0 - 4.0 * dx * dx;
  float vb = t + uShift;

  float w = clamp((1.0 - vb) / 0.6, 0.0, 1.0);
  float m = w * w * (3.0 - 2.0 * w);
  float depth = mix(uBottomDepth, uTopDepth, m);

  float vv = clamp((vb - depth * arc) / 1.6, 0.0, 1.0);
  vec3 col = texture(uLut, vec2((vv * 2047.0 + 0.5) / 2048.0, 0.5)).rgb;

  // Independent triangular-PDF dither per channel (+-1 LSB), at physical pixel resolution.
  // Independent channels matter: R, G and B step at different positions in the dark ramp, so a
  // shared luminance-only noise leaves visible hue-shifted bands.
  vec2 p = gl_FragCoord.xy;
  vec3 n = vec3(
    hash12(p) + hash12(p + vec2(19.7, 43.1)),
    hash12(p + vec2(71.3, 11.9)) + hash12(p + vec2(5.1, 97.7)),
    hash12(p + vec2(53.9, 29.3)) + hash12(p + vec2(83.3, 61.7))
  ) - 1.0;
  float fade = smoothstep(0.06, 0.11, vv) * (1.0 - smoothstep(0.95, 0.985, vv));
  col += (n / 255.0) * fade;

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`

const FALLBACK_GRADIENT = `linear-gradient(to bottom, ${STOPS.map(
  (s) => `rgb(${s[1]},${s[2]},${s[3]}) ${((s[0] / V_MAX) * 100).toFixed(2)}%`
).join(", ")})`

function SunriseTransition({ children, anchorRef, onHeaderTone }) {
  // iOS Safari shows page content below 100lvh, behind its floating toolbar. Let the sticky
  // stage bleed past it so the dark base never peeks out there. Gradient maths ignores the bleed.
  // Applied after mount: the server (and the first client render) use bleed = 0, so hydration
  // matches; an iPhone then switches to 160 before the first paint.
  const [mounted, setMounted] = useState(false)
  useLayoutEffect(() => { setMounted(true) }, [])
  const isIos = mounted && IS_IOS
  const bleed = CSS_GRADIENT_ON_IOS && isIos ? 160 : 0
  const stageRef = useRef(null)
  const canvasRef = useRef(null)
  const fallbackRef = useRef(null)
  const backingRef = useRef(null)
  const toneRef = useRef(onHeaderTone)
  toneRef.current = onHeaderTone
  const [epoch, setEpoch] = useState(0)
  const { scrollY } = useScroll()
  const travel = useMotionValue(0)
  // The backing is controlled by exactly one scroll driver: ScrollTimeline when available,
  // otherwise the same render pass that updates the fallback/WebGL gradient.

  useEffect(() => {
    if (!mounted) return
    let anchorTop = 0
    let vh = 0

    const measure = () => {
      const el = anchorRef?.current
      vh = (stageRef.current?.clientHeight || 0) - bleed
      if (vh <= 0) vh = window.innerHeight || 800
      if (el) anchorTop = el.getBoundingClientRect().top + window.scrollY
    }
    const update = (y) => {
      if (!vh) return
      const progress = (vh - (anchorTop - y)) / (vh * 1.5)
      travel.set(Math.max(0, Math.min(1, progress)))
    }
    const remeasure = () => {
      measure()
      update(window.scrollY)
    }

    // Layout changes (images, fonts, the document growing) arrive in bursts, so re-measure once
    // the burst settles. On iOS, resize events that only change height are the toolbar
    // collapsing/expanding; they don't move the anchor, so they are ignored.
    let timer = 0
    let lastW = window.innerWidth
    const scheduleRemeasure = () => {
      clearTimeout(timer)
      timer = setTimeout(remeasure, 120)
    }
    const onResize = () => {
      if (isIos && window.innerWidth === lastW) return
      lastW = window.innerWidth
      scheduleRemeasure()
    }

    remeasure()
    const unsubscribe = scrollY.on("change", update)
    const ro = new ResizeObserver(scheduleRemeasure)
    ro.observe(document.documentElement)
    window.addEventListener("resize", onResize)
    window.addEventListener("load", remeasure)
    return () => {
      clearTimeout(timer)
      unsubscribe()
      ro.disconnect()
      window.removeEventListener("resize", onResize)
      window.removeEventListener("load", remeasure)
    }
  }, [anchorRef, scrollY, travel, mounted, isIos, bleed])

  useEffect(() => {
    if (!mounted) return
    const stage = stageRef.current
    const canvas = canvasRef.current
    const fallback = fallbackRef.current
    const backing = backingRef.current
    if (!stage || !canvas) return

    const lut = buildLut()
    const lutScale = (LUT_SIZE - 1) / V_MAX
    let disposed = false
    let lastLight = null
    let viewH = 0

    const measureView = () => {
      viewH = stage.clientHeight - bleed
      if (viewH <= 0) viewH = window.innerHeight || 800
    }
    measureView()

    const syncHeaderTone = (shift) => {
      const notify = toneRef.current
      if (typeof notify !== "function") return
      const headerCenter = window.innerWidth < 768 ? 36 : 47
      const vv = headerCenter / viewH + shift
      const k = vv <= 0 ? 0 : vv >= V_MAX ? LUT_SIZE - 1 : (vv * lutScale) | 0
      const lum = 0.2126 * lut[k * 3] + 0.7152 * lut[k * 3 + 1] + 0.0722 * lut[k * 3 + 2]
      const light = lum > HEADER_TONE_THRESHOLD
      if (light !== lastLight) {
        lastLight = light
        notify(light)
      }
    }

    const computeParams = (sv) => {
      // Full arc on landscape screens, flatter on narrow ones so it never looks steep.
      const fit = Math.min(1, Math.max(0.45, window.innerWidth / viewH / 1.6))
      return {
        shift: BASE_SHIFT + SPEED * sv,
        bottomDepth: BEND * fit,
        topDepth: TOP_BEND * fit,
      }
    }

    const createGlLayer = () => {
      let gl = null
      try {
        gl = canvas.getContext("webgl2", {
          alpha: false,
          antialias: false,
          depth: false,
          stencil: false,
          // Safari clears the canvas after each composite; if a scroll frame is composited
          // before the next draw, the gradient flashes. Keeping the buffer avoids that.
          preserveDrawingBuffer: true,
        })
      } catch {
        gl = null
      }
      if (!gl) return null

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
      const vs = compile(gl.VERTEX_SHADER, VERT_SHADER)
      const fs = compile(gl.FRAGMENT_SHADER, FRAG_SHADER)
      const prog = vs && fs ? gl.createProgram() : null
      if (!prog) return null
      gl.attachShader(prog, vs)
      gl.attachShader(prog, fs)
      gl.linkProgram(prog)
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null
      gl.useProgram(prog)

      const buf = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      )
      const aPos = gl.getAttribLocation(prog, "aPos")
      gl.enableVertexAttribArray(aPos)
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)

      const rgba = new Float32Array(LUT_SIZE * 4)
      for (let i = 0; i < LUT_SIZE; i++) {
        rgba[i * 4] = lut[i * 3]
        rgba[i * 4 + 1] = lut[i * 3 + 1]
        rgba[i * 4 + 2] = lut[i * 3 + 2]
        rgba[i * 4 + 3] = 1
      }
      const lutTex = gl.createTexture()
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, lutTex)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, LUT_SIZE, 1, 0, gl.RGBA, gl.FLOAT, rgba)

      const uRes = gl.getUniformLocation(prog, "uRes")
      const uShift = gl.getUniformLocation(prog, "uShift")
      const uTopDepth = gl.getUniformLocation(prog, "uTopDepth")
      const uBottomDepth = gl.getUniformLocation(prog, "uBottomDepth")
      gl.uniform1i(gl.getUniformLocation(prog, "uLut"), 0)

      const dims = gl.getParameter(gl.MAX_VIEWPORT_DIMS)
      const limit = Math.min(dims[0], dims[1], 4096)
      let W = 0
      let lastW = 0
      let lastH = 0

      // 1 canvas pixel == 1 physical pixel, so the dither grain is never resampled/blurred.
      const resize = (force) => {
        const vw = window.innerWidth || 1280
        if (!force && W > 0 && Math.abs(vw - lastW) < 2 && Math.abs(viewH - lastH) < 2) return false
        lastW = vw
        lastH = viewH
        let dpr = window.devicePixelRatio || 1
        dpr = Math.min(dpr, Math.sqrt((vw < 768 ? PHONE_MAX_PIXELS : MAX_PIXELS) / (vw * viewH)))
        const k = Math.min(1, limit / (Math.max(vw, viewH) * dpr))
        W = Math.max(2, Math.round(vw * dpr * k))
        const H = Math.max(2, Math.round(viewH * dpr * k))
        canvas.width = W
        canvas.height = H
        gl.viewport(0, 0, W, H)
        gl.uniform2f(uRes, W, H)
        return true
      }

      const onLost = (e) => e.preventDefault()
      const onRestored = () => {
        if (!disposed) setEpoch((n) => n + 1)
      }
      canvas.addEventListener("webglcontextlost", onLost)
      canvas.addEventListener("webglcontextrestored", onRestored)

      return {
        resize,
        paint(shift, topDepth, bottomDepth) {
          gl.uniform1f(uShift, shift)
          gl.uniform1f(uTopDepth, topDepth)
          gl.uniform1f(uBottomDepth, bottomDepth)
          gl.drawArrays(gl.TRIANGLES, 0, 6)
        },
        destroy() {
          canvas.removeEventListener("webglcontextlost", onLost)
          canvas.removeEventListener("webglcontextrestored", onRestored)
          gl.deleteTexture(lutTex)
          gl.deleteBuffer(buf)
          gl.deleteProgram(prog)
          gl.deleteShader(vs)
          gl.deleteShader(fs)
        },
      }
    }

    // The arc (BEND) is constant while scrolling (TOP_BEND === BEND), so the whole bent gradient
    // is one static image that only needs to slide. Bake it once into a 2D canvas using the same
    // maths as the WebGL shader (same LUT, same arc, same dither) and move it with a transform.
    const BITMAP_MAX_PIXELS = 2.4e6
    const mountBentBitmap = () => {
      if (!fallback) return null
      const own = document.createElement("canvas")
      const ctx = own.getContext("2d")
      if (!ctx) return null
      own.setAttribute("aria-hidden", "true")
      own.style.cssText = "position:absolute;left:0;top:0;width:100%;display:block;pointer-events:none"
      fallback.insertBefore(own, fallback.firstChild)
      fallback.style.background = "none"

      let lastVw = 0
      let lastVh = 0
      const smooth = (a, b, x) => {
        const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
        return t * t * (3 - 2 * t)
      }

      const update = (force) => {
        const vw = window.innerWidth || 390
        if (!force && Math.abs(vw - lastVw) < 2 && Math.abs(viewH - lastVh) < 2) return false
        lastVw = vw
        lastVh = viewH

        const fit = Math.min(1, Math.max(0.45, vw / viewH / 1.6))
        const depth = BEND * fit
        const rows = V_MAX + depth // gradient rows, in screen heights
        const hCss = Math.ceil(rows * viewH)
        const dpr = window.devicePixelRatio || 1
        const sc = Math.min(dpr, Math.sqrt(BITMAP_MAX_PIXELS / (vw * hCss)))
        const W = Math.max(2, Math.round(vw * sc))
        const H = Math.max(2, Math.round(hCss * sc))

        own.width = W
        own.height = H
        own.style.height = `${hCss}px`
        fallback.style.height = `${hCss}px`

        const img = ctx.createImageData(W, H)
        const d = img.data
        const arcT = new Float32Array(W)
        for (let x = 0; x < W; x++) {
          const dx = (x + 0.5) / W - 0.5
          arcT[x] = depth * (1 - 4 * dx * dx)
        }
        let seed = 0x9e3779b9 | 0
        const rnd = () => {
          seed ^= seed << 13
          seed ^= seed >>> 17
          seed ^= seed << 5
          return (seed >>> 0) / 4294967296
        }
        const uScale = hCss / viewH / H
        const lutMax = LUT_SIZE - 1
        let o = 0
        for (let y = 0; y < H; y++) {
          const u = (y + 0.5) * uScale
          for (let x = 0; x < W; x++, o += 4) {
            let vv = (u - arcT[x]) / V_MAX
            vv = vv < 0 ? 0 : vv > 1 ? 1 : vv
            const k = ((vv * lutMax + 0.5) | 0) * 3
            let r = lut[k] * 255
            let g = lut[k + 1] * 255
            let b = lut[k + 2] * 255
            if (vv > 0.06 && vv < 0.985) {
              const fade = smooth(0.06, 0.11, vv) * (1 - smooth(0.95, 0.985, vv))
              r += (rnd() + rnd() - 1) * fade
              g += (rnd() + rnd() - 1) * fade
              b += (rnd() + rnd() - 1) * fade
            }
            d[o] = r
            d[o + 1] = g
            d[o + 2] = b
            d[o + 3] = 255
          }
        }
        ctx.putImageData(img, 0, 0)
        return true
      }

      return {
        update,
        destroy() {
          own.remove()
          fallback.style.background = FALLBACK_GRADIENT
          fallback.style.height = `${V_MAX * 100}lvh`
        },
      }
    }

    // Scroll-linked on the compositor (Safari 26+, Chrome 115+). The gradient's transform is
    // bound to the scroll offset by the browser itself, so it can never lag behind or jump
    // during momentum scrolling, which a JS-written transform cannot guarantee on iOS.
    const createScrollLayer = () => {
      if (!fallback || !anchorRef?.current) return null
      if (typeof ScrollTimeline === "undefined" || typeof fallback.animate !== "function") return null
      if (typeof CSS === "undefined" || typeof CSS.px !== "function") return null

      const root = document.scrollingElement || document.documentElement
      let anim = null
      let backAnim = null
      if (backing) backing.style.opacity = "0"
      let builtAnchor = NaN
      let builtH = 0

      const yAt = (sv) => (-(BASE_SHIFT + SPEED * sv) * viewH).toFixed(2)

      let builtView = false
      let builtPort = 0

      // Preferred: bind the gradient to the anchor element itself with a view timeline. The
      // browser keeps it in step with layout changes (a list expanding or collapsing moves the
      // anchor), so nothing is rebuilt when the page reflows. Returns null when unsupported, or
      // when the timeline's scrollport can't be made to match viewH; the scroll-timeline path
      // below is then used as before.
      const makeViewTimeline = (el) => {
        if (!USE_VIEW_TIMELINE || typeof ViewTimeline === "undefined") return null
        try {
          const subjH = el.getBoundingClientRect().height
          // The cover range spans (scrollport height + subject height) of scrolling.
          const coverLen = (t) => t.endOffset.value - t.startOffset.value
          const probe = new ViewTimeline({ subject: el, axis: "block" })
          const port = coverLen(probe) - subjH
          if (!(port > 0)) return null
          // Stretch or shrink the scrollport's bottom edge so it equals viewH (100lvh), which is
          // the height the gradient maths assume.
          const delta = viewH - port
          const timeline =
            Math.abs(delta) < 0.5
              ? probe
              : new ViewTimeline({ subject: el, axis: "block", inset: [0, `${-delta}px`] })
          if (!(Math.abs(coverLen(timeline) - subjH - viewH) < 1.5)) return null
          return timeline
        } catch {
          return null
        }
      }

      const applyAnimations = (el, viewTl) => {
        const anchorTop = el.getBoundingClientRect().top + window.scrollY
        const span = viewH * 1.5
        let svStart = 0
        let rangeStart
        let rangeEnd
        let makeTimeline
        if (viewTl) {
          // progress 0 = anchor top at the bottom of viewH, progress 1 = span (1.5 * viewH) later
          makeTimeline = () => viewTl
          rangeStart = { rangeName: "cover", offset: CSS.px(0) }
          rangeEnd = { rangeName: "cover", offset: CSS.px(span) }
        } else {
          const startY = anchorTop - viewH
          const rs = Math.max(0, startY)
          svStart = Math.min(1, Math.max(0, (rs - startY) / span))
          makeTimeline = () => new ScrollTimeline({ source: root, axis: "block" })
          // Strings, not CSS.px(): some engines ignore a CSSNumericValue range on a ScrollTimeline
          // and silently stretch it over the whole page; "123px" is honoured everywhere.
          rangeStart = `${rs}px`
          rangeEnd = `${startY + span}px`
        }
        try {
          const next = fallback.animate(
            [
              { transform: `translate3d(0, ${yAt(svStart)}px, 0)` },
              { transform: `translate3d(0, ${yAt(1)}px, 0)` },
            ],
            { timeline: makeTimeline(), rangeStart, rangeEnd, fill: "both", easing: "linear" }
          )
          // The white backing is switched on by the same compositor-driven timeline, so it can
          // never lag behind the gradient layer during fast momentum scrolling (a JS-driven
          // opacity does, and that lag is what showed the dark base for a frame).
          let nextBack = null
          if (backing) {
            try {
              const off = (v) => Math.min(1, Math.max(0, (v - svStart) / (1 - svStart)))
              nextBack = backing.animate(
                [
                  { opacity: 0, offset: 0, easing: "steps(1, end)" },
                  { opacity: 1, offset: off(BACKING_SWITCH_AT) },
                  { opacity: 1, offset: 1 },
                ],
                { timeline: makeTimeline(), rangeStart, rangeEnd, fill: "both", easing: "linear" }
              )
            } catch {
              nextBack = null
            }
          }
          // Cancelling the old animations before the new ones are ready drops the layer back to
          // its base styles for a frame (gradient top = black, backing opacity 0). Keep them
          // running underneath (the newer animation wins) and retire them once the new ones are
          // live.
          const prevAnim = anim
          const prevBack = backAnim
          anim = next
          backAnim = nextBack
          if (prevAnim || prevBack) {
            Promise.allSettled([next.ready, nextBack ? nextBack.ready : null]).then(() => {
              if (prevAnim) prevAnim.cancel()
              if (prevBack) prevBack.cancel()
            })
          }
        } catch {
          return false
        }
        builtAnchor = anchorTop
        builtH = viewH
        builtView = !!viewTl
        builtPort = document.documentElement.clientHeight
        window.__sunriseTimeline = builtView ? "view" : "scroll" // debug: read in Web Inspector
        return true
      }

      const build = () => {
        const el = anchorRef.current
        if (!el || !viewH) return false
        const viewTl = makeViewTimeline(el)
        if (viewTl && applyAnimations(el, viewTl)) return true
        return applyAnimations(el, null)
      }

      const bmp = mountBentBitmap()
      if (!bmp) return null
      bmp.update(true)
      if (!build()) {
        bmp.destroy()
        return null
      }
      canvas.style.display = "none"
      fallback.style.display = "block"

      // Safari can report document/viewport resize observations while momentum scrolling.
      // Rebuilding a ScrollTimeline during that motion cancels and replaces its compositor
      // animation mid-scroll, which can flash the gradient for a frame. Wait until scrollY has
      // been still for two frames before measuring and rebuilding the timeline.
      let rebuildRaf = 0
      const scheduleStableRebuild = () => {
        if (rebuildRaf) return
        let previousY = window.scrollY
        let stillFrames = 0
        const check = () => {
          const currentY = window.scrollY
          // Only scrolling is waited out. Layout-only changes (a list expanding or collapsing)
          // rebuild promptly, so the gradient follows the anchor continuously instead of
          // snapping to its new position once the animation ends. The old animation stays live
          // until the new one is ready, so these frequent rebuilds don't flash.
          if (Math.abs(currentY - previousY) > 0.5) {
            previousY = currentY
            stillFrames = 0
          } else {
            stillFrames += 1
          }
          if (stillFrames < 2) {
            rebuildRaf = requestAnimationFrame(check)
            return
          }
          rebuildRaf = 0
          measureView()
          const el = anchorRef.current
          if (!el) return
          const top = el.getBoundingClientRect().top + window.scrollY
          const redrawn = bmp.update(false)
          // With a view timeline the anchor's position is tracked by the browser, so only a change of
          // viewport size (e.g. the toolbar collapsing) needs a rebuild.
          // A scroll timeline uses absolute offsets, so a viewport-height change needs no rebuild.
          const portMoved = builtView && Math.abs(document.documentElement.clientHeight - builtPort) > 1
          const anchorMoved = !builtView && Math.abs(top - builtAnchor) > 1
          if (redrawn || anchorMoved || portMoved || Math.abs(viewH - builtH) > 1) build()
        }
        rebuildRaf = requestAnimationFrame(check)
      }

      const ro = new ResizeObserver(scheduleStableRebuild)
      ro.observe(document.documentElement)

      return {
        sync: true,
        get controlsBacking() { return !!backAnim },
        resize: () => {
          scheduleStableRebuild()
          return false
        },
        paint() {}, // the browser moves the layer; JS only keeps the header tone in step
        destroy() {
          ro.disconnect()
          if (rebuildRaf) cancelAnimationFrame(rebuildRaf)
          if (anim) anim.cancel()
          if (backAnim) backAnim.cancel()
          bmp.destroy()
        },
      }
    }

    // No WebGL2: plain CSS gradient (no bend), still scrolls identically.
    const createFallbackLayer = () => {
      if (!fallback) return null
      canvas.style.display = "none"
      fallback.style.display = "block"
      const bmp = mountBentBitmap()
      if (bmp) bmp.update(true)
      return {
        resize: () => (bmp ? bmp.update(false) : false),
        sync: true,
        paint(shift) {
          // Snap to whole device pixels: fractional translates make Safari re-rasterise the
          // big gradient layer while scrolling, which shows up as shimmer/flicker.
          const dpr = window.devicePixelRatio || 1
          const y = Math.round(-shift * viewH * dpr) / dpr
          fallback.style.transform = `translate3d(0, ${y}px, 0)`
        },
        destroy() {
          if (bmp) bmp.destroy()
        },
      }
    }

    const useCssGradient = CSS_GRADIENT_ON_IOS && isIos
    const layer =
      (useCssGradient ? createScrollLayer() : null) ||
      (useCssGradient ? null : createGlLayer()) ||
      createFallbackLayer()
    if (!layer) return

    const render = (sv) => {
      const { shift, bottomDepth, topDepth } = computeParams(sv)
      layer.paint(shift, topDepth, bottomDepth)
      // Do not let Framer Motion and WAAPI write the same opacity property. The compositor
      // timeline owns it when present; otherwise update it alongside the gradient frame.
      if (backing && !layer.controlsBacking) {
        backing.style.opacity = sv >= BACKING_SWITCH_AT ? "1" : "0"
      }
      syncHeaderTone(shift)
    }

    layer.resize(true)
    render(travel.get())

    // One draw per frame, in the same frame as the scroll that caused it. Drawing straight
    // from every scroll event queues extra GL work on phones and the gradient stutters.
    let raf = 0
    const schedule = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        if (!disposed) render(travel.get())
      })
    }
    // The CSS layer is just one transform write, so do it immediately: going through rAF
    // makes it land a frame behind Safari's compositor-driven scroll, which reads as flicker.
    const unsubscribe = travel.on("change", () => {
      if (layer.sync) {
        if (!disposed) render(travel.get())
      } else {
        schedule()
      }
    })

    const onResize = () => {
      measureView()
      layer.resize(false)
      render(travel.get())
    }
    window.addEventListener("resize", onResize)

    return () => {
      disposed = true
      if (raf) cancelAnimationFrame(raf)
      unsubscribe()
      window.removeEventListener("resize", onResize)
      layer.destroy()
    }
  }, [travel, epoch, anchorRef, mounted, isIos, bleed])

  return (
    <div className="relative w-full">
      <div
        ref={stageRef}
        aria-hidden="true"
        className="sticky top-0 z-0 w-full overflow-hidden pointer-events-none bg-[var(--bg-dark)]"
        style={{
          height: `calc(100lvh + ${bleed}px)`,
          isolation: "isolate",
        }}
      >
        <div ref={backingRef} aria-hidden="true" className="absolute inset-0 bg-white" style={{ opacity: 0 }} />
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />
        <div
          ref={fallbackRef}
          style={{ display: "none", position: "absolute", left: 0, top: 0, width: "100%", height: `${V_MAX * 100}lvh`, background: FALLBACK_GRADIENT, willChange: "transform", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}
        >
          <div style={{ position: "absolute", left: 0, top: "calc(100% - 1px)", width: "100%", height: "120lvh", background: "#fff" }} />
        </div>
      </div>
      <div className="relative z-10" style={{ marginTop: `calc(-100lvh - ${bleed}px)` }}>{children}</div>
    </div>
  )
}

// The portrait starts fully clipped, so watching the clipped element itself is fragile: if the
// browser treats a fully clipped box as "not intersecting", the reveal never fires and the
// photo stays invisible. Watch the plain, unclipped wrapper instead, and load the image eagerly
// (lazy-loading can skip an image inside a fully clipped parent).
function AboutPortrait() {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, amount: 0.3 })
  return (
    <div ref={ref} className="w-[160px] h-[211px] md:w-[217px] md:h-[286px] lg:sticky lg:top-[120px]">
      <motion.div
        initial={false}
        animate={{ clipPath: inView ? "inset(0% 0% 0% 0%)" : "inset(0% 0% 100% 0%)" }}
        transition={{ duration: 1.2, ease: SMOOTH_SLIDE_EASE }}
        className="relative w-full h-full bg-[var(--bg-surface-light)] isolate overflow-hidden"
      >
        <motion.img
          src="/portrait.webp"
          alt="Iyosias Portrait"
          loading="eager"
          decoding="async"
          initial={false}
          animate={{ scale: inView ? 1 : 1.25 }}
          transition={{ duration: 1.6, ease: SMOOTH_SLIDE_EASE }}
          className="object-cover w-full h-full grayscale will-change-transform"
        />
      </motion.div>
    </div>
  )
}

const FILL_FROM_OPACITY = 0.18

const FillWord = ({ word, progress, range }) => {
  const opacity = useTransform(progress, range, [FILL_FROM_OPACITY, 1])
  return <motion.span style={{ opacity }}>{word}</motion.span>
}

// Words turn from light grey to black as you scroll, as one sequence across all paragraphs.
function ScrollWords({ blocks }) {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.5"] })
  const words = blocks.map((b) => b.text.split(" "))
  const total = words.reduce((sum, w) => sum + w.length, 0)
  let index = 0

  return (
    <div ref={ref}>
      {blocks.map((block, b) => (
        <p key={b} className={block.className}>
          {words[b].map((word, w) => {
            const i = index++
            return (
              <React.Fragment key={w}>
                <FillWord word={word} progress={scrollYProgress} range={[i / total, (i + 1) / total]} />{" "}
              </React.Fragment>
            )
          })}
        </p>
      ))}
    </div>
  )
}

export default function Home() {
  const vp = useContext(ViewportContext)
  const navigate = useNavigate()
  const pageTransition = usePageTransition()
  const pageReady = usePageReady()

  const outletCtx = useOutletContext()
  const setHeaderLight = outletCtx?.setHeaderLight || (() => {})

  const transitionRef = useRef(null)
  const workSectionRef = useRef(null)

  useEffect(() => {
    if (window.location.hash) return
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    if (vp.isMobile) return
    return whenIdle(() => {
      SERVICE_IMAGES.forEach((src) => {
        const img = new Image()
        img.decoding = "async"
        img.src = src
        img.decode?.().catch(() => {})
      })
    }, 1500)
  }, [vp.isMobile])

  const [fontsReady, setFontsReady] = useState(
    () => typeof document === "undefined" || document.fonts?.status === "loaded"
  )

  useEffect(() => {
    if (fontsReady) return
    let active = true
    const done = () => active && setFontsReady(true)
    if (document.fonts?.ready) {
      document.fonts.ready.then(done)
    } else {
      done()
    }
    return () => {
      active = false
    }
  }, [fontsReady])

  useLayoutEffect(() => {
    const section = workSectionRef.current
    if (!section || !vp.isDesktop) return
    let raf = 0

    const align = () => {
      raf = 0
      const about = document.querySelector("header nav a:nth-child(3)")
      const main = section.querySelector("main")
      if (!about || !main) return
      const target = about.getBoundingClientRect().left
      const mainRight = main.getBoundingClientRect().right
      if (!target) return
      const width = Math.round(mainRight - target)
      if (width > 200) section.style.setProperty("--hero-copy-w", `${width}px`)
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(align)
    }

    schedule()
    const ro = new ResizeObserver(schedule)
    ro.observe(document.documentElement)
    window.addEventListener("resize", schedule)
    document.fonts?.ready?.then(schedule)

    return () => {
      if (raf) cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener("resize", schedule)
      section.style.removeProperty("--hero-copy-w")
    }
  }, [vp.isDesktop, pageReady])

  useLayoutEffect(() => {
    if (!vp.isDesktop) return
    let raf = 0

    const align = () => {
      raf = 0
      const about = document.querySelector("header nav a:nth-child(3)")
      const blocks = Array.from(document.querySelectorAll("[data-exp-copy]"))
      if (!about || !blocks.length) return
      const target = about.getBoundingClientRect().left
      if (!target) return
      const colW = window.matchMedia("(min-width: 1280px)").matches ? 380 : 300
      const updates = blocks.map((b) => {
        const row = b.closest("li")
        const pad = row ? Math.max(0, Math.round(target - (row.getBoundingClientRect().right - colW))) : 0
        return { el: b, pad }
      })
      updates.forEach(({ el, pad }) => {
        el.style.paddingLeft = `${pad}px`
      })
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(align)
    }

    schedule()
    const ro = new ResizeObserver(schedule)
    ro.observe(document.documentElement)
    window.addEventListener("resize", schedule)
    document.fonts?.ready?.then(schedule)

    return () => {
      if (raf) cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener("resize", schedule)
      document.querySelectorAll("[data-exp-copy]").forEach((b) => b.style.removeProperty("padding-left"))
    }
  }, [vp.isDesktop, pageReady])

  const [activeExpertise, setActiveExpertise] = useState(null)
  const expertiseRatios = useExpertiseRatios(vp.isMobile)
  const [hoveredExpertise, setHoveredExpertise] = useState(null)
  const cursorX = useMotionValue(0)
  const cursorY = useMotionValue(0)

  const expertiseRefs = useRef([])
  const [expertiseSeen, setExpertiseSeen] = useState(() => new Set())
  useEffect(() => {
    const rows = expertiseRefs.current.filter(Boolean)
    if (!rows.length || typeof IntersectionObserver === "undefined") {
      setExpertiseSeen(new Set(EXPERTISE_DATA.map((_, i) => i)))
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return
          const i = expertiseRefs.current.indexOf(en.target)
          if (i < 0) return
          setExpertiseSeen((prev) => (prev.has(i) ? prev : new Set(prev).add(i)))
          io.unobserve(en.target)
        })
      },
      { threshold: 0.2, rootMargin: "0px 0px -12% 0px" }
    )
    rows.forEach((r) => io.observe(r))
    return () => io.disconnect()
  }, [])
  const scrollIndexRef = useRef(null)
  const lastPointerRef = useRef({ x: -1, y: -1 })
  const pointerRef = useRef(null)
  const hoverRef = useRef(null)
  const isDesktopRef = useRef(vp.isDesktop)
  isDesktopRef.current = vp.isDesktop

  const tickerViewportRef = useRef(null)
  const tickerRef = useRef(null)
  const tickerWrapRef = useRef(null)
  const tickerEngine = useRef(null)
  const [tickerReady, setTickerReady] = useState(false)
  const pageReadyRef = useRef(pageReady)
  pageReadyRef.current = pageReady

  useEffect(() => {
    if (!tickerViewportRef.current || !tickerRef.current) return

    tickerEngine.current = createTicker(tickerViewportRef.current, tickerRef.current, {
      ...TICKER_MOTION,
      ...(vp.isMobile ? TICKER_MOTION_MOBILE : null),
      startPaused: true,
    })
    if (pageReadyRef.current) tickerEngine.current.start()
    setTickerReady(true)
    return () => {
      tickerEngine.current?.destroy()
      tickerEngine.current = null
    }
  }, [vp.isMobile])

  useEffect(() => {
    if (!pageReady) return
    const id = setTimeout(() => tickerEngine.current?.start(), TICKER_START_DELAY)
    return () => clearTimeout(id)
  }, [pageReady])

  useEffect(() => {
    const wrap = tickerWrapRef.current
    if (wrap) wrap.style.transform = ""
  }, [vp.isMobile])

  useEffect(() => {
    if (!tickerReady) return
    const engine = tickerEngine.current
    const track = tickerRef.current
    const viewport = tickerViewportRef.current
    if (!engine || !track || !viewport) return

    const reduce = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    const touch = vp.isMobile || !!window.matchMedia?.("(pointer: coarse)").matches
    const emphasis = vp.isMobile
    const fx = !reduce

    if (!fx && !emphasis) return

    const Z = touch ? { ...TICKER_ZOOM, ...TICKER_ZOOM_TOUCH } : TICKER_ZOOM
    const baseSpeed = vp.isMobile ? TICKER_MOTION_MOBILE.baseSpeed : TICKER_MOTION.baseSpeed
    const driftDeadband = baseSpeed * Z.driftMargin
    const clamp = gsap.utils.clamp(-1, 1)
    const clamp01 = gsap.utils.clamp(0, 1)

    let cards = []
    const setters = new WeakMap()
    let alive = true
    let measureRaf = 0

    const measure = () => {
      const slides = Array.from(track.children)

      const padR = slides[0] ? parseFloat(getComputedStyle(slides[0]).paddingRight) || 0 : 0
      const nodes = slides.map((slide) => {
        const el = slide.querySelector("[data-zoom-group]")
        const card = el?.querySelector("[data-zoom-card]")
        const img = el?.querySelector("[data-parallax]")
        let setImg = null
        if (img) {
          setImg = setters.get(img)
          if (!setImg) {
            setImg = gsap.quickSetter(img, "x", "px")
            setters.set(img, setImg)
          }
        }
        const oy = el && card ? card.offsetTop + card.offsetHeight / 2 : null
        return { slide, el, card, img, setImg, oy }
      })

      cards = nodes.map(({ slide, el, card, img, setImg, oy }) => {
        if (el && oy !== null) el.style.setProperty("--oy", `${oy}px`)
        return {
          slide,
          el,
          card,
          img,
          pic: img ? img.querySelector("img") : null,
          padR,
          setImg,
          imgX: 0,
          dx: NaN,
          zs: NaN,
          near: null,
          act: -1,
        }
      })
    }
    const scheduleMeasure = () => {
      if (measureRaf || !alive) return
      measureRaf = requestAnimationFrame(() => {
        measureRaf = 0
        if (alive) measure()
      })
    }
    measure()

    const mo = new MutationObserver(scheduleMeasure)
    mo.observe(track, { childList: true })
    const ro = new ResizeObserver(scheduleMeasure)
    ro.observe(viewport)
    ro.observe(track)
    document.fonts?.ready?.then(scheduleMeasure)

    const s = { amt: 0, rot: 0 }
    const dAmt = { v: 0 }
    const dRot = { v: 0 }
    let vel = 0
    let zooming = false
    let lastTilt = ""

    track.style.setProperty("--zoom-persp", `${Z.perspective}px`)
    if (emphasis) track.setAttribute("data-emphasis", "true")

    const onTick = (_time, deltaMs) => {
      const st = engine.getState()
      const n = cards.length
      if (!st.visible || !st.vpW || !n || st.lefts.length !== n) return
      const dt = Math.min(Math.max(deltaMs, 1) / 1000, 0.064)

      vel += (st.vel - vel) * (1 - Math.exp(-Z.velSmoothing * dt))
      const mag = Math.max(0, Math.abs(vel) - driftDeadband)
      const speedNorm = fx ? Math.min(1, mag / Z.fullSpeed) : 0

      const rotTarget = (vel < 0 ? -1 : 1) * speedNorm * Z.tiltMax
      const upTime = Z.settle * 0.3
      const downTime = Z.settle * 0.55
      s.amt = smoothDamp(s.amt, speedNorm, dAmt, speedNorm > s.amt ? upTime : downTime, dt)
      s.rot = smoothDamp(s.rot, rotTarget, dRot, downTime * 1.15, dt)
      if (speedNorm === 0 && Math.abs(s.amt) < 0.0005 && Math.abs(dAmt.v) < 0.0005) {
        s.amt = 0
        dAmt.v = 0
      }
      if (rotTarget === 0 && Math.abs(s.rot) < 0.005 && Math.abs(dRot.v) < 0.005) {
        s.rot = 0
        dRot.v = 0
      }

      const amt = clamp01(s.amt)
      const rot = s.rot

      const active = fx && (speedNorm > 0 || amt > 0.0005 || Math.abs(rot) > 0.01)

      if (active) {
        if (!zooming) {
          zooming = true
          track.setAttribute("data-zooming", "true")
        }
        const t = `${rot.toFixed(3)}deg`
        if (t !== lastTilt) {
          lastTilt = t
          track.style.setProperty("--tilt", t)
        }
      } else if (zooming) {
        zooming = false
        lastTilt = ""
        track.removeAttribute("data-zooming")
        track.style.removeProperty("--tilt")
        for (let i = 0; i < n; i++) {
          const c = cards[i]
          if (c.el) {
            c.el.style.removeProperty("--dx")
            c.el.style.removeProperty("--zs")
          }
          c.dx = NaN
          c.zs = NaN
        }
      }

      const vCenter = st.vpW * 0.5
      const pitch = n > 1 ? st.lefts[1] - st.lefts[0] : st.widths[0] || 1

      for (let i = 0; i < n; i++) {
        const c = cards[i]
        const w = st.widths[i] - c.padR
        const left = st.lefts[i] + st.x

        const near = left + w > -pitch && left < st.vpW + pitch
        if (near !== c.near) {
          c.near = near
          c.slide.setAttribute("data-near", near ? "true" : "false")
          if (!near && c.el) {
            c.el.style.removeProperty("--dx")
            c.el.style.removeProperty("--zs")
            c.dx = NaN
            c.zs = NaN
          }
        }
        if (!near) continue

        const off = left + w * 0.5 - vCenter

        if (active && c.el) {
          const tx = off * Z.spread * amt
          if (Number.isNaN(c.dx) || Math.abs(tx - c.dx) > 0.05) {
            c.dx = tx
            c.el.style.setProperty("--dx", `${tx.toFixed(2)}px`)
          }

          const zs = 1 - amt * (1 - Z.minScale)
          if (Number.isNaN(c.zs) || Math.abs(zs - c.zs) > 0.0004) {
            c.zs = zs
            c.el.style.setProperty("--zs", zs.toFixed(4))
          }
        }

        if (fx && c.setImg && Z.parallax) {
          const u = clamp(off / (st.vpW * 0.5))
          const lim = w * 0.06
          const px = Math.max(-lim, Math.min(lim, -u * Z.parallax * w))
          if (Math.abs(px - c.imgX) > 0.2) {
            c.imgX = px
            c.setImg(px)
          }
        }

        if (emphasis) {
          const a = clamp01(1 - Math.abs(off) / (pitch * 1.2))
          const e = a * a * a * (a * (a * 6 - 15) + 10)
          if (Math.abs(e - c.act) > 0.002) {
            c.act = e
            c.slide.style.setProperty("--act", e.toFixed(3))
          }
        }
      }
    }

    gsap.ticker.add(onTick)

    return () => {
      alive = false
      if (measureRaf) cancelAnimationFrame(measureRaf)
      gsap.ticker.remove(onTick)
      mo.disconnect()
      ro.disconnect()
      track.removeAttribute("data-zooming")
      track.removeAttribute("data-emphasis")
      ;["--tilt", "--zoom-persp", "--amt"].forEach((v) => track.style.removeProperty(v))
      cards.forEach(({ slide, el, img }) => {
        slide.removeAttribute("data-near")
        slide.style.removeProperty("--act")
        if (el) {
          el.style.removeProperty("--dx")
          el.style.removeProperty("--zs")
          el.style.removeProperty("--oy")
        }
        if (img) gsap.set(img, { clearProps: "transform" })
      })
    }
  }, [vp.isMobile, tickerReady])

  useEffect(() => {
    const unique = Array.from(new Set(LOOPING_IMAGES))
    const warm = (src, priority) => {
      const img = new Image()
      img.decoding = "async"
      if ("fetchPriority" in img) img.fetchPriority = priority
      img.src = src
      img.decode?.().catch(() => {})
    }
    const initialCount = vp.isMobile ? TICKER_MOBILE_PRIORITY_COUNT : TICKER_PRIORITY_COUNT
    unique.slice(0, initialCount).forEach((src) => warm(src, "high"))
    if (vp.isMobile) return
    const rest = unique.slice(TICKER_PRIORITY_COUNT)
    if (!rest.length) return
    return whenIdle(() => rest.forEach((src) => warm(src, "low")), 2000)
  }, [vp.isMobile])

  useEffect(() => {
    if (!vp.isMobile) {
      const cancel = whenIdle(() => warmAllHeroes(), 2500)
      return () => cancel()
    }
  }, [vp.isMobile])

  useEffect(() => {
    let frame = null
    let rowOffsets = []

    const measure = () => {
      rowOffsets = expertiseRefs.current.map((node) =>
        node ? node.getBoundingClientRect().top + window.scrollY : 0
      )
    }

    const update = () => {
      frame = null
      if (!isDesktopRef.current) return
      const rows = expertiseRefs.current
      if (!rows.some(Boolean)) return

      const mid = window.scrollY + (window.innerHeight || 800) * 0.7
      let idx = null

      rowOffsets.forEach((top, i) => {
        if (top <= mid) idx = i
      })

      scrollIndexRef.current = idx

      let under = null
      const p = pointerRef.current
      if (isDesktopRef.current && p) {
        rows.forEach((node, i) => {
          if (!node) return
          const r = node.getBoundingClientRect()
          if (p.y >= r.top && p.y < r.bottom && p.x >= r.left && p.x <= r.right) under = i
        })
      }
      if (under !== hoverRef.current) {
        hoverRef.current = under
        setHoveredExpertise(under)
      }
      setActiveExpertise(under !== null ? under : idx)
    }
    const onScroll = () => {
      if (frame === null) frame = requestAnimationFrame(update)
    }

    measure()
    update()
    const ro = new ResizeObserver(() => {
      measure()
      if (frame === null) frame = requestAnimationFrame(update)
    })
    ro.observe(document.documentElement)
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", measure)
    window.addEventListener("resize", onScroll)
    return () => {
      if (frame !== null) cancelAnimationFrame(frame)
      ro.disconnect()
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", measure)
      window.removeEventListener("resize", onScroll)
    }
  }, [])

  useEffect(() => {
    if (vp.isDesktop) return

    hoverRef.current = null
    setHoveredExpertise(null)
    setActiveExpertise(null)

    const rows = expertiseRefs.current
    const imgs = EXPERTISE_DATA.map((_, i) => rows[i]?.querySelector("[data-exp-img]") || null)
    const texts = EXPERTISE_DATA.map((_, i) =>
      Array.from(rows[i]?.querySelectorAll("[data-exp-text]") || [])
    )
    const toolsLists = EXPERTISE_DATA.map((_, i) => rows[i]?.querySelector("[data-exp-tools]") || null)

    const allTexts = texts.flat()
    const dimOf = (el) => (el.dataset.expDim === "title" ? EXP_DIM_TITLE : EXP_DIM_COPY)
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    const origin = vp.isMobile ? "100% 100%" : "50% 50%"

    imgs.forEach((img, i) => {
      if (!img) return
      const d = EXPERTISE_DATA[i]
      gsap.set(img, {
        opacity: 0,
        scale: d.scale * 0.8,
        rotation: d.tilt + TILT_ENTER,
        y: 12,
        transformOrigin: origin,
        force3D: true,
      })
    })
    if (allTexts.length) gsap.set(allTexts, { opacity: (_, el) => dimOf(el), force3D: true })
    toolsLists.forEach((tools) => {
      if (tools) gsap.set(tools, { opacity: EXP_DIM_TOOLS, force3D: true })
    })

    let rowTops = []
    const measureTops = () => {
      rowTops = rows.map((node) =>
        node ? node.getBoundingClientRect().top + window.scrollY : Infinity
      )
    }

    let current
    let raf = 0

    const apply = (idx) => {
      if (idx === current) return
      current = idx
      EXPERTISE_DATA.forEach((d, i) => {
        const active = i === idx
        rows[i]?.setAttribute("data-focus", active ? "active" : "dim")
        const img = imgs[i]
        if (img) {
          gsap.to(
            img,
            active
              ? {
                  opacity: 1,
                  scale: d.scale,
                  rotation: d.tilt,
                  y: 0,
                  duration: reduce ? 0 : 0.8,
                  ease: "expo.out",
                  overwrite: "auto",
                }
              : {
                  opacity: 0,
                  scale: d.scale * 0.8,
                  rotation: d.tilt + TILT_ENTER,
                  y: 12,
                  duration: reduce ? 0 : 0.4,
                  ease: "power2.out",
                  overwrite: "auto",
                }
          )
        }
        if (texts[i].length) {
          gsap.to(texts[i], {
            opacity: (_, el) => (active ? 1 : dimOf(el)),
            duration: reduce ? 0 : 0.35,
            ease: "power3.out",
            overwrite: "auto",
          })
        }
        if (toolsLists[i]) {
          gsap.to(toolsLists[i], {
            opacity: active ? 1 : EXP_DIM_TOOLS,
            duration: reduce ? 0 : 0.35,
            ease: "power3.out",
            overwrite: "auto",
          })
        }
      })
    }

    const evaluate = () => {
      raf = 0
      const triggerLine = window.scrollY + (window.innerHeight || 800) * 0.7
      let idx = null
      for (let i = 0; i < rowTops.length; i++) {
        if (rowTops[i] <= triggerLine) idx = i
      }
      apply(idx)
    }

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(evaluate)
    }

    measureTops()
    evaluate()

    const ro = new ResizeObserver(() => {
      measureTops()
      schedule()
    })
    ro.observe(document.documentElement)

    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", measureTops)
    window.addEventListener("resize", schedule)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", measureTops)
      window.removeEventListener("resize", schedule)
      gsap.killTweensOf([...imgs.filter(Boolean), ...allTexts, ...toolsLists.filter(Boolean)])
      gsap.set(imgs.filter(Boolean), { clearProps: "transform,transformOrigin" })
      gsap.set([...allTexts, ...toolsLists.filter(Boolean)], { clearProps: "opacity,transform" })
      rows.forEach((r) => r?.setAttribute("data-focus", "idle"))
    }
  }, [vp.isDesktop, vp.isMobile])

  const handleProjectClickRef = useRef(null)
  const handleProjectClick = (projectName) => {
    const lower = projectName.toLowerCase()
    const dest = lower.includes("weyra")
      ? "/work/weyra"
      : lower.includes("origen")
        ? "/work/origen"
        : lower.includes("yimaj")
          ? "/work/yimaj"
          : lower.includes("zhongshan")
            ? "/work/zhongshan"
            : null
    if (!dest) return

    prefetchHero(heroSlugFor(projectName))

    if (pageTransition?.triggerTransition) {
      pageTransition.triggerTransition(dest)
    } else {
      navigate(dest)
    }
  }
  handleProjectClickRef.current = handleProjectClick

  return (
    <div data-page-transition="" className="relative w-full">
      <section
        id="work"
        ref={workSectionRef}
        className={`relative flex flex-col w-full pt-[144px] bg-[var(--bg-dark)] ${
          vp.isMobile ? "min-h-[100lvh]" : "justify-between min-h-[max(100svh,640px)]"
        }`}
      >
        <div className="flex flex-col flex-1 w-full px-[var(--page-pad)] max-md:pt-0 pt-[32px] lg:pt-[40px] pb-[24px] md:pb-[16px] m-0">
          <div className="flex flex-col w-full mt-auto max-md:gap-[96px] gap-[48px] md:gap-[clamp(24px,6svh,64px)] m-0">
            <main className="flex flex-col items-start gap-[72px] w-full m-0 md:-translate-y-[clamp(0px,calc((100svh_-_760px)_*_0.5),64px)] lg:flex-row lg:items-end lg:justify-between lg:gap-0">
              <MaskRevealText
                as="h1"
                mode="lines"
                linesFrom="md"
                active={pageReady}
                delay={0.1}
                stagger={0.08}
                className="H2 hero-title ![font-family:var(--font-body)] rwd-balance max-md:![text-wrap:pretty] max-md:!text-[40px] max-md:!leading-[1.1] sm:max-md:portrait:text-left sm:max-md:portrait:!text-[56px] lg:!text-[clamp(44px,7.6svh,64px)] !text-white m-0 p-0"
              >
                {"What If Your Brand\nMatched What You\nHave Built?"}
              </MaskRevealText>

              <MaskRevealText
                as="div"
                mode="words"
                active={pageReady}
                delay={0.25}
                stagger={0.03}
                className="svc-size Body rwd-pretty !leading-[1.35] !tracking-[-0.005em] !text-[16px] !text-[var(--text-dark-muted)] max-w-[440px] sm:max-md:portrait:max-w-[560px] sm:max-md:portrait:self-start lg:max-w-none lg:w-[var(--hero-copy-w,300px)] lg:shrink-0 m-0 p-0 text-left self-end lg:max-[1599px]:hidden"
              >
                {"I close the gap between how good your\nbusiness is and how it looks. Through\nthoughtful branding, design, and visual\nstorytelling, I help businesses reflect\ntheir true value, build trust, and make\na lasting impression."}
              </MaskRevealText>
              <MaskRevealText
                as="div"
                mode="words"
                active={pageReady}
                delay={0.25}
                stagger={0.03}
                className="svc-size Body rwd-pretty !leading-[1.35] !tracking-[-0.005em] !text-[16px] !text-[var(--text-dark-muted)] max-w-[440px] sm:max-md:portrait:max-w-[560px] sm:max-md:portrait:self-start lg:max-w-none lg:w-[var(--hero-copy-w,300px)] lg:shrink-0 m-0 p-0 text-left self-end hidden lg:max-[1599px]:block"
              >
                {"I close the gap between how good your business is and how it looks. Through thoughtful branding, design, and visual storytelling, I help businesses reflect their true value, build trust, and make a lasting impression."}
              </MaskRevealText>
            </main>

            <div className="flex flex-col items-start gap-1 w-full m-0 -translate-y-[12px] md:-translate-y-[16px] md:flex-row md:justify-between md:items-center md:gap-0">
              <MaskRevealText
                mode="words"
                active={pageReady}
                delay={0.4}
                className="Nav sm:max-md:portrait:!text-[22px] uppercase !text-[var(--text-dark-muted)]"
              >
                Selected Work
              </MaskRevealText>

              <div className="hidden md:block lg:w-[var(--hero-copy-w,300px)] lg:shrink-0">
                <MaskRevealText
                  mode="words"
                  active={pageReady}
                  delay={0.45}
                  className="Nav sm:max-md:portrait:!text-[22px] uppercase !text-[var(--text-dark-muted)] text-right lg:text-left"
                >
                  Based in Addis Ababa, Ethiopia
                </MaskRevealText>
              </div>
            </div>
          </div>
        </div>

        <div
          ref={tickerWrapRef}
          className="relative z-20 flex-shrink-0 w-full pb-[20px] max-md:pb-[var(--page-pad-y)] m-0 overflow-x-clip overflow-y-visible will-change-transform"
        >
          <div
            ref={tickerViewportRef}
            role="region"
            aria-roledescription="carousel"
            aria-label="Selected work"
            onClickCapture={(e) => {
              if (tickerEngine.current?.consumeDrag()) {
                e.stopPropagation()
                e.preventDefault()
              }
            }}
            style={{ touchAction: "pan-y" }}
            className="w-full overflow-x-clip overflow-y-visible select-none overscroll-x-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] cursor-grab data-[dragging=true]:cursor-grabbing data-[dragging=true]:[&>div]:pointer-events-none"
          >
            <div ref={tickerRef} className="flex w-full">
              {Array.from({ length: TICKER_MOTION.copies }, () => LOOPING_IMAGES).flat().map((src, idx) => {
                const proj = WORK_PROJECTS.find((p) => p.image === src)
                const priorityCount = vp.isMobile ? TICKER_MOBILE_PRIORITY_COUNT : TICKER_PRIORITY_COUNT
                return (
                  <TickerSlide
                    key={idx}
                    src={src}
                    project={proj}
                    ready={tickerReady && pageReady && fontsReady}
                    isClone={idx >= LOOPING_IMAGES.length}
                    fetchPriority={idx < priorityCount ? "high" : undefined}
                    onClick={() => proj && handleProjectClickRef.current?.(proj.name)}
                  />
                )
              })}
            </div>
          </div>
        </div>
      </section>

      <style>{`
        .ticker-zoom-group { transform-origin: 50% var(--oy, 50%); }
        [data-near="true"] .ticker-zoom-group { transform: translateZ(0); will-change: transform; }
        [data-zooming="true"] [data-near="true"] .ticker-zoom-group {
          transform: perspective(var(--zoom-persp, 1400px)) translate3d(var(--dx, 0px), 0, 0) rotateY(var(--tilt, 0deg)) scale(var(--zs, 1));
          will-change: transform;
        }
        [data-emphasis="true"] [data-near="true"] .ticker-zoom-group {
          transform: scale(calc(1 - (${TICKER_MOBILE.restDip} + ${TICKER_MOBILE.flickDip} * var(--amt, 0)) * (1 - var(--act, 1))));
          will-change: transform;
        }
        [data-emphasis="true"][data-zooming="true"] [data-near="true"] .ticker-zoom-group {
          transform: perspective(var(--zoom-persp, 1400px)) translate3d(var(--dx, 0px), 0, 0) rotateY(var(--tilt, 0deg)) scale(calc(var(--zs, 1) * (1 - (${TICKER_MOBILE.restDip} + ${TICKER_MOBILE.flickDip} * var(--amt, 0)) * (1 - var(--act, 1)))));
        }
        @media (prefers-reduced-motion: reduce) {
          [data-emphasis="true"] [data-near="true"] .ticker-zoom-group { transform: none; will-change: auto; }
        }
        [data-emphasis="true"] .ticker-caption { opacity: calc(0.3 + 0.7 * var(--act, 1)); }
      `}</style>

      <style>{`
        #about, #about * { --text-light-primary: #111; }
        #about .about-text { color: #111 !important; -webkit-text-fill-color: #111 !important; }
        #expertise li[data-focus="dim"] :is([data-exp-text], [data-exp-tools]) * { color: #c4c4c4 !important; -webkit-text-fill-color: #c4c4c4 !important; }
      `}</style>
      <SunriseTransition anchorRef={transitionRef} onHeaderTone={setHeaderLight}>
        <div className="pt-[44px] md:pt-[200px]">
          <ServicesWall services={SERVICES_DATA} />
        </div>

        <div ref={transitionRef} aria-hidden="true" className="relative w-full h-[55lvh] pointer-events-none" />

        <section
          id="about"
          className="relative flex flex-col w-full lg:min-h-screen pt-[20px] pb-[48px] md:pb-[64px] px-[var(--page-pad)] text-[#111] max-lg:bg-[linear-gradient(to_bottom,rgba(255,255,255,0),#fff_45lvh)]"
        >
          <div className="w-full flex flex-col gap-[40px] md:gap-[48px] items-start lg:flex-row lg:items-stretch lg:gap-[64px] xl:gap-[138px]">
            <div className="flex-shrink-0 lg:self-stretch">
              <AboutPortrait />
            </div>

            <div className="flex-1 flex flex-col w-full min-w-0">
              <div className="flex flex-col">
                <p className="H5 sm:max-md:portrait:!text-[28px] pb-[4px] mb-[68px] !normal-case text-[#111]">
                  About me
                </p>

                <ScrollWords
                  blocks={[
                    {
                      text: "Industries change; the standard doesn't. Over eight years, I have shaped brands across real estate, coffee, technology, consumer products, and social impact.",
                      className: "H3 about-text !font-semibold rwd-pretty sm:max-md:portrait:!text-[42px] sm:max-md:portrait:!leading-[1.1] lg:max-xl:!text-[36px] lg:max-xl:!leading-[1.1] w-full max-w-[900px] mb-[32px] md:mb-[48px] lg:mb-[64px] !uppercase",
                    },
                    {
                      text: "Great brands win on distinction, not volume. I turn complex ideas into identities that define their category.",
                      className: "H3 about-text !font-semibold rwd-pretty sm:max-md:portrait:!text-[42px] sm:max-md:portrait:!leading-[1.1] lg:max-xl:!text-[36px] lg:max-xl:!leading-[1.1] w-full max-w-[900px] mb-0 !uppercase",
                    },
                  ]}
                />
              </div>

              <div
                id="expertise"
                className="flex flex-col w-full mt-[144px]"
                onPointerMove={vp.isDesktop ? (e) => {
                  pointerRef.current = { x: e.clientX, y: e.clientY }
                  cursorX.set(e.clientX)
                  cursorY.set(e.clientY)
                } : undefined}
                onPointerLeave={() => { pointerRef.current = null }}
              >
                <motion.p
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.8, ease: SMOOTH_SLIDE_EASE }}
                  className="H5 sm:max-md:portrait:!text-[28px] pb-[4px] nav-title mb-[68px] !normal-case text-[#111]"
                >
                  Expertise
                </motion.p>

                {vp.isDesktop && (
                  <ExpertiseCursorImage
                    x={cursorX}
                    y={cursorY}
                    hoveredIndex={hoveredExpertise}
                    ratios={expertiseRatios}
                  />
                )}

                <motion.ul
                  variants={listContainerVariants}
                  initial="hidden"
                  whileInView="show"
                  viewport={{ once: true, amount: 0.1, margin: "0px 0px -25% 0px" }}
                  onMouseLeave={() => {
                    hoverRef.current = null
                    setHoveredExpertise(null)
                    setActiveExpertise(scrollIndexRef.current)
                  }}
                  className="flex flex-col m-0 p-0 list-none w-full"
                >
                  {EXPERTISE_DATA.map((item, index) => {
                    const isActive = activeExpertise === index
                    const isDimmed = activeExpertise !== null && !isActive

                    return (
                      <motion.li
                        key={item.title}
                        ref={(el) => {
                          expertiseRefs.current[index] = el
                        }}
                        variants={listRowVariants}
                        data-focus={isActive ? "active" : isDimmed ? "dim" : "idle"}
                        onMouseMove={
                          vp.isDesktop
                            ? (e) => {
                                cursorX.set(e.clientX)
                                cursorY.set(e.clientY)
                                const last = lastPointerRef.current
                                if (e.clientX === last.x && e.clientY === last.y) return
                                lastPointerRef.current = { x: e.clientX, y: e.clientY }
                                hoverRef.current = index
                                setActiveExpertise(index)
                                setHoveredExpertise(index)
                              }
                            : undefined
                        }
                        className="flex flex-col w-full m-0"
                      >
                        <motion.div
                          variants={listDividerVariants}
                          style={{ backgroundColor: SITE_DIVIDER }}
                          className="w-full h-[1px] origin-left"
                        />

                        <motion.div
                          initial={false}
                          animate={{
                            x: vp.isDesktop && isActive ? EXPERTISE_SHIFT : 0,
                          }}
                          transition={{
                            type: "spring",
                            stiffness: 120,
                            damping: 24,
                            mass: 1,
                          }}
                          className="grid grid-cols-1 gap-[12px] md:grid-cols-2 md:gap-[32px] lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_360px] py-[28px] md:py-[40px] will-change-transform relative items-start"
                        >
                            <motion.div
                              data-exp-text
                              data-exp-dim="title"
                              animate={vp.isDesktop ? { opacity: isDimmed ? EXP_DIM_TITLE : 1 } : undefined}
                              transition={{ duration: 0.7, ease: SMOOTH_SLIDE_EASE }}
                              className="will-change-[opacity]"
                            >
                              <MaskRevealText
                                as="h3"
                                mode="words"
                                active={pageReady && expertiseSeen.has(index)}
                                delay={0.05}
                                stagger={0.04}
                                className={`${item.titleClass || ""} H2 expertise-title rwd-balance m-0 !tracking-[-0.02em] !leading-[1.1] ![font-family:var(--font-body)] !normal-case max-md:!text-[40px] sm:max-md:portrait:!text-[56px] lg:!text-[clamp(44px,7.6svh,64px)] !text-[#1d1d1f]`}
                              >
                                {item.title}
                              </MaskRevealText>
                            </motion.div>

                          <div
                            data-exp-copy
                            className="flex flex-col pr-[120px] md:pr-0 md:pt-[4px]"
                            style={vp.isDesktop ? { paddingRight: EXPERTISE_SHIFT } : undefined}
                          >
                            <motion.div
                              data-exp-text
                              data-exp-dim="copy"
                              animate={vp.isDesktop ? { opacity: isDimmed ? EXP_DIM_COPY : 1 } : undefined}
                              transition={{ duration: 0.7, ease: SMOOTH_SLIDE_EASE }}
                              className="will-change-[opacity]"
                            >
                              <MaskRevealText
                                as="p"
                                mode="words"
                                active={pageReady && expertiseSeen.has(index)}
                                delay={0.15}
                                stagger={0.015}
                                className="svc-size H6 !leading-[1.35] !tracking-[-0.005em] !text-[17px] ![font-family:var(--font-body)] rwd-balance whitespace-pre-line m-0 !text-[#1d1d1f]"
                              >
                                {glueLastWords(item.description)}
                              </MaskRevealText>
                            </motion.div>

                            <motion.div
                              data-exp-tools
                              animate={vp.isDesktop ? { opacity: isDimmed ? EXP_DIM_TOOLS : 1 } : undefined}
                              transition={{ duration: 0.7, ease: SMOOTH_SLIDE_EASE }}
                              style={{ color: "#6e6e73" }}
                              className="mt-[10px] will-change-[opacity]"
                            >
                              <MaskRevealText
                                as="p"
                                mode="words"
                                active={pageReady && expertiseSeen.has(index)}
                                delay={0.3}
                                stagger={0.02}
                                className="svc-size H6 !leading-[1.35] !tracking-[-0.005em] !text-[14px] ![font-family:var(--font-body)] m-0"
                              >
                                {item.tools.join(", ")}
                              </MaskRevealText>
                            </motion.div>
                          </div>

                          {(() => {
                            const fitted = fitByArea(
                              expertiseRatios[item.image] || 1,
                              vp.isMobile ? EXPERTISE_SIZE.mobile : EXPERTISE_SIZE.tablet
                            )
                            const boost = vp.isMobile ? item.mobileBoost || 1 : 1
                            const size = { w: Math.round(fitted.w * boost), h: Math.round(fitted.h * boost) }
                            const nudge = (vp.isMobile && item.mobileOffset) || { x: 0, y: 0 }
                            return (
                              <div className="absolute inset-0 flex items-end justify-end pb-[20px] md:items-center md:justify-end md:pb-0 lg:hidden pointer-events-none">
                                <img
                                  data-exp-img
                                  src={item.image}
                                  alt=""
                                  aria-hidden="true"
                                  draggable={false}
                                  loading="lazy"
                                  decoding="async"
                                  style={{ width: size.w, height: size.h, opacity: 0, marginRight: -nudge.x, marginBottom: nudge.y }}
                                  className="shrink-0 object-contain pointer-events-none select-none will-change-[transform,opacity]"
                                />
                              </div>
                            )
                          })()}
                        </motion.div>
                      </motion.li>
                    )
                  })}

                  <motion.li
                    aria-hidden="true"
                    variants={listDividerVariants}
                    style={{ backgroundColor: SITE_DIVIDER }}
                    className="w-full h-[1px] origin-left list-none"
                  />
                </motion.ul>
              </div>
            </div>
          </div>
          <div className="w-full h-[48px] lg:h-[144px]" aria-hidden="true" />
        </section>
      </SunriseTransition>
    </div>
  )
}