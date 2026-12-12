import React, {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  memo,
  useSyncExternalStore,
} from "react"
import {
  motion,
  useInView,
} from "framer-motion"
import { useNavigate, useOutletContext } from "react-router-dom"
import gsap from "gsap"
import ServicesWall from "../components/ServicesWall"
import Expertise from "../components/Expertise"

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
import { usePageReady, usePageTransition } from "../components/PageTransitionOverlay"

// Replaces lib/viewport: reads the breakpoint straight from the browser.
// The server snapshot is "wide" so the first client render matches the prerendered HTML.
const useMinWidth = (px) =>
  useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(`(min-width: ${px}px)`)
      mq.addEventListener("change", onChange)
      return () => mq.removeEventListener("change", onChange)
    },
    () => window.matchMedia(`(min-width: ${px}px)`).matches,
    () => true
  )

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
          decoding="sync"
          initial={false}
          animate={{ scale: inView ? 1 : 1.25 }}
          transition={{ duration: 1.6, ease: SMOOTH_SLIDE_EASE }}
          className="object-cover w-full h-full grayscale"
        />
      </motion.div>
    </div>
  )
}

// About text: every word starts light grey and turns to the text colour as you scroll.
// Both paragraphs are one continuous reveal. Colours are written straight to the DOM on a
// requestAnimationFrame, so scrolling never re-renders React.
const REVEAL_FROM = [209, 209, 214] // #d1d1d6
const REVEAL_TO = [17, 17, 17] // #111
const REVEAL_EDGE = 4 // how many words are mid-fade at once (the soft edge)
const REVEAL_START = 0.85 // reveal begins when the text top reaches 85% down the screen
const REVEAL_END = 0.5 // and is complete when the text bottom reaches 50% down the screen

const mixRgb = (t) =>
  `rgb(${REVEAL_FROM.map((from, k) => Math.round(from + (REVEAL_TO[k] - from) * t)).join(",")})`

function ScrollWords({ blocks }) {
  const rootRef = useRef(null)
  const wordRefs = useRef([])

  const wordsByBlock = blocks.map((block) => block.text.split(" "))
  let total = 0
  const offsets = wordsByBlock.map((words) => {
    const start = total
    total += words.length
    return start
  })

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const words = wordRefs.current.filter(Boolean)
    const n = words.length
    if (!n) return

    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    if (reduce) {
      words.forEach((el) => (el.style.color = mixRgb(1)))
      return
    }

    const last = new Array(n).fill(-1)
    let ticking = false

    const update = () => {
      ticking = false
      const vh = window.innerHeight
      const rect = root.getBoundingClientRect()
      const startLine = vh * REVEAL_START
      const endLine = vh * REVEAL_END
      const span = startLine - (endLine - rect.height)
      const progress = Math.min(1, Math.max(0, (startLine - rect.top) / span))

      for (let i = 0; i < n; i++) {
        const raw = (progress * (n + REVEAL_EDGE) - i) / REVEAL_EDGE
        const t = Math.min(1, Math.max(0, raw))
        const q = Math.round(t * 64)
        if (q === last[i]) continue
        last[i] = q
        words[i].style.color = mixRgb(q / 64)
      }
    }

    const onScroll = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(update)
    }

    update()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    document.fonts?.ready?.then(onScroll)
    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
    }
  }, [])

  return (
    <div ref={rootRef}>
      {blocks.map((block, b) => (
        <p key={b} className={block.className}>
          {wordsByBlock[b].map((word, w) => (
            <React.Fragment key={w}>
              <span
                ref={(el) => (wordRefs.current[offsets[b] + w] = el)}
                style={{ color: mixRgb(0), WebkitTextFillColor: "currentcolor" }}
              >
                {word}
              </span>
              {w < wordsByBlock[b].length - 1 ? " " : null}
            </React.Fragment>
          ))}
        </p>
      ))}
    </div>
  )
}

export default function Home() {
  const vp = { isMobile: !useMinWidth(768), isDesktop: useMinWidth(1024) }
  const navigate = useNavigate()
  const pageTransition = usePageTransition()
  const pageReady = usePageReady()

  const outletCtx = useOutletContext()
  const setHeaderLight = outletCtx?.setHeaderLight || (() => {})

  // Switch the header to its light style while the white About section is under it.
  const headerToneRef = useRef(setHeaderLight)
  headerToneRef.current = setHeaderLight
  useEffect(() => {
    const el = document.getElementById("about")
    if (!el) return
    let last = null
    const update = () => {
      const r = el.getBoundingClientRect()
      const light = r.top <= 36 && r.bottom > 36
      if (light !== last) {
        last = light
        headerToneRef.current(light)
      }
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    return () => {
      headerToneRef.current(false)
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [pageReady])

  const workSectionRef = useRef(null)

  // ServicesWall reads the screen size while rendering, so it must not be server rendered.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  // Safari colours its bottom bar from the page background. Turn it white only
  // while the white section is at the bottom edge of the screen.
  useEffect(() => {
    const el = document.getElementById("about")
    if (!el || typeof IntersectionObserver === "undefined") return
    const set = (color) => {
      document.documentElement.style.backgroundColor = color
      document.body.style.backgroundColor = color
    }
    const io = new IntersectionObserver(
      ([entry]) => set(entry.isIntersecting ? "#ffffff" : ""),
      { rootMargin: "-99% 0px 0px 0px" }
    )
    io.observe(el)
    return () => {
      io.disconnect()
      set("")
    }
  }, [pageReady])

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
      `}</style>

      <div className="relative w-full bg-[var(--bg-dark)] pb-[96px] md:pb-[160px] overflow-y-clip">
        <div className="pt-[44px] md:pt-[200px]">
          <div id="services" className="w-full min-h-[100svh] lg:h-[100svh] lg:min-h-[680px]">
            {mounted && <ServicesWall services={SERVICES_DATA} />}
          </div>
        </div>
      </div>

        <section
          id="about"
          className="relative z-10 flex flex-col w-full lg:min-h-screen pt-[80px] md:pt-[120px] pb-[48px] md:pb-[64px] px-[var(--page-pad)] bg-white text-[#111]"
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

              <Expertise />
            </div>
          </div>
          <div className="w-full h-[48px] lg:h-[144px]" aria-hidden="true" />
        </section>
    </div>
  )
}