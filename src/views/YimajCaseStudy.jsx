// src/pages/YimajCaseStudy.jsx
//
// Yimaj rebuilt on the Weyra / Origen layout system: full-viewport media screens with 20px gaps,
// numbered text chapters on a 12-col grid. The type specimen is now live type (TypeSpecimen) over a
// photo-only background, so it can never be cropped.

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useOutletContext } from "react-router-dom"
import { ArrowDown } from "lucide-react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

import MaskRevealText from "../components/MaskRevealText"
import LineMaskText from "../components/LineMaskText"
import { usePageReady, usePageHeroReady, usePageTransition } from "../components/PageTransitionOverlay"
import NextProject from "../components/NextProject"
import PaletteSwatches from "../components/PaletteSwatches"
import TypeSpecimen from "../components/TypeSpecimen"
import { useIsMobile } from "../components/MobileImageGroups"
import { Img as BaseImg, Media, isVideo, HERO_IMG_PROPS } from "../components/CaseStudyMedia"
import { FETCH_PRIORITY_KEY } from "../lib/loadingHints"
import { useIdlePreload } from "../lib/mediaPreload"
import { useCaseStudyReveal, prefersReducedMotion } from "../lib/useCaseStudyReveal"
import { useQueuedVideoIndices, useVideoShouldLoad } from "../lib/useCaseStudyVideoLoad"

import { CS_HEADING, CS_PARA, CS_HERO_PARA, CS_HERO_SCRIM } from "../lib/caseStudyStyles.js"

gsap.registerPlugin(ScrollTrigger)

const HERO_POS_MOBILE = "35% 30%"
const HERO_POS_DESKTOP = "50% 50%"

const HERO_TITLE = "Yimaj"
const HERO_YEAR = "Completed 2025"
const HERO_SERVICES = ["Brand Identity", "Editorial Design", "3D Visuals"]
const HERO_CHALLENGE =
  "Selling apartments before construction begins asks buyers to commit to floor plans on paper. Yimaj Heights needed to show prospective homeowners what the spaces, materials, and shared community would actually feel like."
const HERO_APPROACH =
  "We paired a warm, residential identity with detailed 3D architectural visuals and buyer collateral—helping families picture daily life on site and contributing to 62M ETB in pre-construction sales."

// ═════════════ HERO SYSTEM (self-contained): fluid 12-col layout CSS, title fit, intro animation ═════════════
// ── Hero fluid system ─────────────────────────────────────────────────────────
// Breakpoints: 640 (tablet) · 1024 (desktop, 12-col reference layout) · 1440 (wide) · 1920 (ultra-wide).
// Tokens interpolate linearly between each pair of key widths and plateau at the last one.
const HERO_KEYS = [360, 640, 1024, 1440, 1920]
const HERO_TOKENS = {
  "--zs-type": [14, 15, 17, 19, 24], //  copy, labels, meta
  "--zs-row-gap": [28, 32, 72, 104, 140], //  space between rows (copy -> title on desktop)
}
// em the title box is pulled left, so the Z's side bearing lines up with the column edge
const TITLE_OPTICAL = 0.04

const fluid = (v1, v2, s1, s2) => {
  const k = (s2 - s1) / (v2 - v1)
  const base = +(s1 - k * v1).toFixed(3)
  const slope = +(k * 100).toFixed(4)
  return `clamp(${Math.min(s1, s2)}px, calc(${base}px + ${slope}vw), ${Math.max(s1, s2)}px)`
}

const buildHeroCSS = () => {
  const names = Object.keys(HERO_TOKENS)
  let css = `.zs-hero{${names.map((n) => `${n}:${HERO_TOKENS[n][0]}px;`).join("")}--zs-col-gap:12px;--zs-title-span:100cqw}`
  HERO_KEYS.forEach((v, i) => {
    const last = i === HERO_KEYS.length - 1
    const decl = names
      .map((n) => {
        const t = HERO_TOKENS[n]
        return `${n}:${last ? `${t[i]}px` : fluid(v, HERO_KEYS[i + 1], t[i], t[i + 1])};`
      })
      .join("")
    css += `@media (min-width:${v}px){.zs-hero{${decl}}}`
  })

  css += `
.zs-grid{display:grid;grid-template-columns:minmax(0,1fr);row-gap:var(--zs-row-gap);width:100%}
.zs-copy{display:flex;flex-direction:column;gap:1.18em;font-size:var(--zs-type)}
.zs-copy p{font-size:var(--zs-type)!important;line-height:1.18!important;letter-spacing:-0.02em}
.zs-meta{font-size:var(--zs-type);font-weight:700;line-height:1.15;letter-spacing:-0.01em;text-transform:uppercase;font-family:var(--font-display)}
.zs-services{display:flex;flex-direction:column}
.zs-svc{position:relative;display:block}
.zs-svc+.zs-svc{margin-top:.55em;padding-top:.55em}
.zs-svc-line{position:absolute;left:0;right:0;top:0;height:1px;background:rgba(255,255,255,.6);transform-origin:left center}
.zs-svc-mask{display:block;overflow:hidden;padding-bottom:.12em;margin-bottom:-.12em}
.zs-svc-text{display:block}
.zs-scroll{display:inline-flex;align-items:center;gap:.4em}
.zs-title-cell{position:relative;min-width:0}
.zs-title{font-size:var(--zs-title-fs,calc(var(--zs-title-span)/6.3))!important;margin-left:-${TITLE_OPTICAL}em;width:calc(100% + ${TITLE_OPTICAL}em)!important;max-width:none!important}
@media (max-width:639.98px){.zs-copy,.zs-title-cell{position:relative;z-index:10}}
/* <640: meta pinned near the top like before, year hidden, copy above title */
.zs-year{display:none}
.zs-services,.zs-scroll{position:absolute;z-index:10;top:max(22.3svh,calc(env(safe-area-inset-top) + 88px))}
.zs-services{left:var(--page-pad);min-width:11em}
.zs-scroll{right:var(--page-pad)}
/* 640-1023: meta row, copy (cols 1-9), title full width */
@media (min-width:640px){
  .zs-hero{--zs-col-gap:16px}
  .zs-grid{grid-template-columns:repeat(12,minmax(0,1fr));column-gap:var(--zs-col-gap)}
  .zs-services,.zs-scroll{position:static}
  .zs-services{min-width:0}
  .zs-year{display:block;grid-area:1/7/2/10;align-self:start}
  .zs-services{grid-area:1/1/2/7;align-self:start}
  .zs-scroll{grid-area:1/10/2/13;justify-self:end;align-self:start}
  .zs-copy{grid-area:2/1/3/10}
  .zs-title-cell{grid-area:3/1/4/13}
}
/* >=1024: reference layout. Copy cols 1-5, title cols 7-12 */
@media (min-width:1024px){
  .zs-hero{--zs-col-gap:20px;--zs-title-span:calc((100cqw - var(--zs-col-gap)) / 2)}
  .zs-copy{grid-area:1/1/2/6}
  .zs-year{grid-area:1/7/2/10;align-self:start}
  .zs-scroll{grid-area:1/10/2/13;align-self:start}
  .zs-services{grid-area:2/1/3/6;align-self:end}
  .zs-title-cell{grid-area:2/7/3/13;align-self:end}
}
@media (min-width:1920px){.zs-hero{--zs-col-gap:24px}}
`
  return css
}
const HERO_CSS = buildHeroCSS()

/** Fit the title to its grid cell (cols 7-12 on desktop, full width below 1024). CSS gives a first guess; this measures the real font. */
function useFitHeroTitle(heroRef, cellRef, ghostRef) {
  useLayoutEffect(() => {
    const root = heroRef.current
    const cell = cellRef.current
    const ghost = ghostRef.current
    if (!root || !cell || !ghost) return
    ghost.style.setProperty("font-size", "200px", "important")
    ghost.style.setProperty("line-height", "1", "important")
    const fit = () => {
      const cellW = cell.getBoundingClientRect().width
      const em = ghost.getBoundingClientRect().width / 200 // advance width in em
      if (!cellW || !em) return
      // title box is pulled left by TITLE_OPTICAL em, so it can be that much wider than the cell
      const fs = cellW / (em - TITLE_OPTICAL)
      root.style.setProperty("--zs-title-fs", `${Math.floor(fs * 100) / 100}px`)
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(cell)
    let alive = true
    document.fonts?.ready.then(() => alive && fit())
    document.fonts?.addEventListener?.("loadingdone", fit)
    return () => {
      alive = false
      ro.disconnect()
      document.fonts?.removeEventListener?.("loadingdone", fit)
    }
  }, [heroRef, cellRef, ghostRef])
}

/** Hidden start state. Call from a layout effect (skip when prefers-reduced-motion). */
function prepHeroIntro() {
  gsap.set("[data-hero-meta]", { opacity: 0 })
  gsap.set("[data-svc-text]", { yPercent: 110 })
  gsap.set("[data-svc-line]", { scaleX: 0 })
}

/** Intro animation. Call inside gsap.context(..., heroRef) once the page is ready; pass heroRef.current. */
function playHeroIntro(root) {
  gsap.to("[data-hero-meta]", { opacity: 1, duration: 0.9, delay: 0.6, ease: "power2.out" })

  // Scroll arrow loops forever
  gsap
    .timeline({ repeat: -1, repeatDelay: 0.35, delay: 0.6 })
    .fromTo("[data-scroll-arrow]", { y: -8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.42, ease: "power2.out" })
    .to("[data-scroll-arrow]", { y: 10, opacity: 0, duration: 0.78, ease: "power2.in" })

  // Services: each divider draws left to right, then its label rises out of a mask. 120ms stagger per row.
  const svcTl = gsap.timeline({ delay: 0.6 })
  gsap.utils.toArray("[data-svc]", root).forEach((row, i) => {
    const at = i * 0.12
    const line = row.querySelector("[data-svc-line]")
    const text = row.querySelector("[data-svc-text]")
    if (line) svcTl.to(line, { scaleX: 1, duration: 0.9, ease: "expo.out" }, at)
    svcTl.to(text, { yPercent: 0, duration: 0.8, ease: "expo.out" }, at + (line ? 0.1 : 0))
  })
}

// Order matters: videos are queued in the order they appear on the page.
const ASSETS = {
  hero: "/yimaj-hero.webp",
  logoAnimation: "/yimaj-logo.webm",
  brochure: "/yimaj-brochure.webp",
  typeApplied: "/yimaj-typeapplied.webp",
  socials: "/yimaj-socials.webm",
  typeSpecimenBg: "/yimaj-type-background.webp", // photo ONLY (wood wall + book), no text baked in
  colorCard: "/yimaj-color-card.webp",
  living: "/yimaj-living.webp",
  bedroom: "/yimaj-bedroom.webp",
  kitchen: "/yimaj-kitchen.webp",
  pool: "/yimaj-swimming.webp",
  courtyard: "/yimaj-courtyard.webp",
  football: "/yimaj-basketball.webp",
  exterior: "/yimaj-exterior.webp",
  iphone: "/yimaj-iphone.webp",
  bag: "/yimaj-wood.webp",
  wayfinding: "/yimaj-wayfinding.webp",
  businessCard: "/yimaj-buisnesscard.webp",
  logoPin: "/yimaj-bag.webp",
  poster: "/yimaj-poster.webp",
  folder: "/yimaj-folder.webp",
  keytag: "/yimaj-keychain.webp",
  presentation: "/yimaj-presentation.webp",
}

const ALL_ASSET_SRCS = Object.entries(ASSETS)
  .filter(([k]) => k !== "hero")
  .map(([, v]) => v)

const IMAGE_PRELOAD_SRCS = ALL_ASSET_SRCS.filter((src) => !isVideo(src))
const VIDEO_SRCS = ALL_ASSET_SRCS.filter((src) => isVideo(src))

const CHAPTERS = {
  symbol: [
    "The identity brings together two ideas: a star and a bridge.",
    "The star represents aspiration, the ambition to own a home and build a better future. The bridge represents continuity, connecting what one generation builds with what the next carries forward.",
    "Together, they give Yimaj a symbol rooted in progress, family and the idea of building something that lasts.",
  ],
  type: [
    "The typography balances architectural precision with a more personal character. A clean sans serif provides structure and clarity, while a timeless serif introduces a sense of refinement.",
    "Together, they give Yimaj a visual voice that feels premium without becoming cold or overly formal.",
  ],
  color: [
    "Instead of following the cold, minimal language common in luxury real estate, Yimaj uses warm mineral tones to make the brand feel more human.",
  ],
  visuals: [
    "With construction yet to begin, the 3D visuals played an important role in showing what Yimaj Heights could become.",
    "I developed the imagery to give prospective buyers a clearer sense of the architecture, spaces and atmosphere. Instead of asking people to imagine everything from a floor plan, the visuals gave them something tangible to respond to and a place they could begin to see themselves living in.",
  ],
}

const CREAM_INK = "#F1E7DA"
const COFFEE_INK = "#2B1D15"
const YIMAJ_PALETTE = [
  [
    { name: "Dark Coffee", hex: "#2B1D15", rgb: "43, 29, 21", cmyk: "0, 33, 51, 83", ink: CREAM_INK },
    { name: "Copper", hex: "#C37337", rgb: "195, 115, 55", cmyk: "0, 41, 72, 24", ink: CREAM_INK },
  ],
  [
    { name: "Linen Brown", hex: "#F1E7DA", rgb: "241, 231, 218", cmyk: "0, 4, 10, 5", ink: COFFEE_INK },
    { name: "Park Green", hex: "#365629", rgb: "54, 86, 41", cmyk: "37, 0, 52, 66", ink: CREAM_INK },
  ],
  [
    { name: "White", hex: "#FEFDF6", rgb: "255, 255, 255", cmyk: "0, 0, 0, 0", ink: COFFEE_INK },
    { name: "Lemon Green", hex: "#F5F4BE", rgb: "245, 244, 190", cmyk: "0, 0, 22, 4", ink: COFFEE_INK },
  ],
  [
    {
      gradient:
        "linear-gradient(to bottom, #F5F4BE 0%, #C37337 43%, #2B1D15 74%, #050505 100%)",
      stops: [
        { name: "Lemon Green", hex: "#F5F4BE", top: "5.5%", ink: COFFEE_INK },
        { name: "Copper", hex: "#C37337", top: "32%", ink: CREAM_INK },
        { name: "Dark Coffee", hex: "#2B1D15", top: "56%", ink: CREAM_INK },
        { name: "Black", hex: "#050505", top: "85%", ink: CREAM_INK },
      ],
    },
  ],
]
const PALETTE_FONT = "'Switzer Variable', 'Switzer', system-ui, sans-serif"

const SNELL_FONT = "'Snell Roundhand', 'Snell Roundhand Script', 'Pinyon Script', cursive"
const YIMAJ_SPECIMEN_FONTS = [
  {
    label: "Primary font",
    nameLines: ["Switzer", "Variable"],
    glyph: "Aa",
    fontFamily: PALETTE_FONT,
    fontWeight: 500,
  },
  {
    label: "Secondary font",
    nameLines: ["Snell", "Roundhand"],
    glyph: "Aa",
    fontFamily: SNELL_FONT,
    fontStyle: "italic",
    fontWeight: 400,
  },
]

const MEDIA_PLACEHOLDER = "bg-[#ece7df]"

const CONTAINER = "w-full max-w-[1680px] mx-auto"

const TITLE_CLS = `${CS_HEADING} !normal-case [text-wrap:pretty] ![font-size:clamp(40px,5.3vw,88px)] !leading-[1.04] !tracking-[-0.02em] max-md:![font-size:clamp(44px,12.5vw,60px)]`
const PARA_CLS = `${CS_PARA} [text-wrap:pretty] ![font-size:var(--type-case-body-size)] !text-[#5a5a5a] max-md:leading-[1.45] max-md:tracking-[-0.02em]`
const LABEL_CLS = "text-[16px] md:text-[20px] leading-[1.15] tracking-[-0.01em] text-black [font-family:var(--font-display)]"

const MEDIA_SCREEN =
  "w-full pt-[12px] md:pt-[16px] lg:pt-[20px] lg:h-[100dvh] lg:min-h-[640px] lg:flex lg:flex-col lg:box-border"
const FILL = "lg:flex-1 lg:min-h-0"
const GAP = "gap-[12px] md:gap-[16px] lg:gap-[20px]"

const Img = (props) => <BaseImg placeholder={MEDIA_PLACEHOLDER} hideOnError {...props} />

const Fill = ({ className = "", ...props }) => (
  <Img className={`!absolute !inset-0 !w-full !h-full !aspect-auto ${className}`} {...props} />
)

const Cell = ({ className = "", top = false, children }) => (
  <div
    className={`relative w-full overflow-hidden ${
      top ? "lg:self-start" : "lg:!aspect-auto lg:h-full lg:min-h-0"
    } ${className}`}
  >
    {children}
  </div>
)

function NearViewportVideoSlot({
  src,
  alt = "",
  videoSrcs,
  releasedCount,
  enabled,
  rootMargin = "1200px 0px",
  className = "",
  mediaClassName = "",
  imgClassName = undefined,
  mediaProps = undefined,
  parallax = true,
  fade = false,
}) {
  const slotRef = useRef(null)
  const shouldLoad = useVideoShouldLoad({
    ref: slotRef,
    src,
    videoSrcs,
    releasedCount,
    enabled,
    rootMargin,
  })

  return (
    <div data-reveal="wipe" ref={slotRef} className={`absolute inset-0 isolate overflow-hidden ${className}`}>
      {shouldLoad && (
        <Media
          src={src}
          alt={alt}
          lazy={false}
          parallax={parallax}
          fade={fade}
          imgClassName={imgClassName}
          mediaProps={mediaProps}
          className={`!absolute !inset-0 !w-full !h-full !aspect-auto ${mediaClassName}`}
        />
      )}
    </div>
  )
}

const titleToLines = (node) => {
  const inner = React.isValidElement(node) && node.type === React.Fragment ? node.props.children : node
  return React.Children.toArray(inner)
    .map((p) => (typeof p === "string" ? p : p?.type === "br" ? "\n" : ""))
    .join("")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n")
}

function Chapter({ number, label, title, paragraphs }) {
  return (
    <section
      data-header-bg="light"
      className="w-full pt-[120px] pb-[72px] md:py-[140px] lg:py-[20px] lg:h-[100dvh] lg:min-h-[640px] lg:flex lg:flex-col"
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-x-[16px] lg:gap-x-[20px] lg:flex-1 lg:min-h-0 lg:grid-rows-[auto_1fr_auto]">
        <div
          className={`md:col-span-4 lg:col-start-1 lg:col-span-3 lg:row-start-1 flex flex-col gap-[20px] md:gap-[64px] mb-[48px] md:mb-0 ${LABEL_CLS}`}
        >
          <span>{number}</span>
          <span>
            {label[0]}
            <br />
            {label[1]}
          </span>
        </div>

        <MaskRevealText
          as="h2"
          mode="lines"
          stagger={0.1}
          duration={0.8}
          ease="expo.out"
          fade={false}
          className={`${TITLE_CLS} lg:![font-size:clamp(64px,7.6vw,136px)] md:col-start-5 md:col-span-8 lg:col-start-3 lg:col-span-9 lg:row-start-2 lg:self-center lg:!leading-[0.98]`}
        >
          {titleToLines(title)}
        </MaskRevealText>

        <div className="md:col-start-7 md:col-span-6 lg:col-start-9 lg:col-span-4 lg:row-start-3 lg:self-end mt-[72px] md:mt-[120px] lg:mt-0 flex flex-col gap-[1.25em]">
          {paragraphs.map((p, i) => (
            <LineMaskText key={i} as="p" className={PARA_CLS}>
              {p}
            </LineMaskText>
          ))}
        </div>
      </div>
    </section>
  )
}

export default function YimajCaseStudy() {
  const outletCtx = useOutletContext()
  const setHeaderLight = outletCtx?.setHeaderLight || (() => {})
  const heroFade = outletCtx?.heroFade

  const isMobile = useIsMobile()
  const ready = usePageReady()
  const heroReady = usePageHeroReady()
  const pageTransition = usePageTransition()

  const rootRef = useRef(null)
  const heroRef = useRef(null)
  const titleCellRef = useRef(null)
  const titleGhostRef = useRef(null)
  useFitHeroTitle(heroRef, titleCellRef, titleGhostRef)
  const [heroLoaded, setHeroLoaded] = useState(false)

  useEffect(() => {
    setHeaderLight(false)
    window.scrollTo(0, 0)
    if (heroFade) {
      heroFade.set(1)
    }
  }, [setHeaderLight, heroFade])

  // Set the start state once, scoped to this hero, so it can never touch a page that is leaving
  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    gsap.context(() => {
      if (!pageTransition?.isSharedEntry?.()) gsap.set("[data-hero-img]", { scale: 1.25 })
      prepHeroIntro()
    }, heroRef)
  }, [])

  useEffect(() => {
    const img = heroRef.current?.querySelector("[data-hero-img]")
    let cancelled = false

    const settled = () => {
      if (!cancelled) setHeroLoaded(true)
    }

    const decoded = img?.decode ? img.decode() : Promise.resolve()
    decoded.then(settled, settled)
    const fallback = setTimeout(settled, 4000)

    return () => {
      cancelled = true
      clearTimeout(fallback)
    }
  }, [])

  useEffect(() => {
    if (!heroReady || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.to("[data-hero-img]", { scale: 1, duration: 2.6, ease: "power3.out", force3D: true })
    }, heroRef)
    return () => ctx.kill() // keep the current frame; revert() would snap back
  }, [heroReady])

  useEffect(() => {
    if (!ready || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      playHeroIntro(heroRef.current)
    }, heroRef)
    return () => ctx.kill() // keep the current frame; revert() would snap back
  }, [ready])

  const [introSettled, setIntroSettled] = useState(false)
  useEffect(() => {
    if (!heroReady) return
    const t = setTimeout(() => setIntroSettled(true), prefersReducedMotion() ? 0 : 700)
    return () => clearTimeout(t)
  }, [heroReady])

  useEffect(() => {
    if (!ready || !introSettled) return
    const t = gsap.delayedCall(0.3, () => ScrollTrigger.refresh())
    return () => t.kill()
  }, [ready, introSettled, isMobile])

  const videoGateEnabled = Boolean(ready && heroLoaded && introSettled)
  const imagesToPreload = useMemo(
    () => (isMobile ? IMAGE_PRELOAD_SRCS.slice(0, 2) : IMAGE_PRELOAD_SRCS),
    [isMobile]
  )

  useIdlePreload(imagesToPreload, videoGateEnabled)
  useCaseStudyReveal(rootRef)
  const releasedCount = useQueuedVideoIndices(VIDEO_SRCS, videoGateEnabled)

  const renderVideoFill = (
    src,
    alt = "",
    { parallax = true, fade = false, imgClassName = undefined, mediaClassName = "", mediaProps = undefined, rootMargin = "1200px 0px" } = {}
  ) => (
    <NearViewportVideoSlot
      src={src}
      alt={alt}
      videoSrcs={VIDEO_SRCS}
      releasedCount={releasedCount}
      enabled={videoGateEnabled}
      rootMargin={rootMargin}
      parallax={parallax}
      fade={fade}
      imgClassName={imgClassName}
      mediaClassName={mediaClassName}
      mediaProps={mediaProps}
    />
  )

  return (
    <div
      ref={rootRef}
      data-page-transition=""
      className="w-full min-h-screen overflow-x-clip bg-[var(--bg-light)] text-[var(--text-light-primary)]"
    >
      {/* HERO */}
      <style>{HERO_CSS}</style>
      <section
        data-header-bg="dark"
        ref={heroRef}
        style={{ "--hero-pos-m": HERO_POS_MOBILE, "--hero-pos-d": HERO_POS_DESKTOP }}
        className="zs-hero sticky top-0 z-0 w-full h-[100dvh] bg-[var(--bg-surface-dark)] overflow-hidden flex flex-col justify-end px-[var(--page-pad)] pb-[max(40px,calc(env(safe-area-inset-bottom)+24px))] md:pb-[var(--cs-gap)] lg:pb-[64px]"
      >
        <Media
          src={ASSETS.hero}
          alt="Yimaj Heights lobby interior"
          mediaProps={{ "data-hero-img": "", ...HERO_IMG_PROPS, [FETCH_PRIORITY_KEY]: "high" }}
          className="absolute inset-0 w-full h-full object-cover [object-position:var(--hero-pos-m)] md:[object-position:var(--hero-pos-d)] z-0 will-change-transform"
        />
        <div className={CS_HERO_SCRIM} aria-hidden="true" />

        <div className="w-full max-w-[1680px] mx-auto min-[640px]:relative z-10 min-[640px]:[container-type:inline-size]">
          <div className="zs-grid text-white">
            <div className="zs-copy">
              <span data-hero-meta className="zs-meta">The Challenge</span>
              <MaskRevealText
                as="p"
                active={ready}
                mode="words"
                delay={0.25}
                stagger={0.03}
                className={`${CS_HERO_PARA} [text-wrap:pretty]`}
              >
                {HERO_CHALLENGE}
              </MaskRevealText>
              <span data-hero-meta className="zs-meta">The Approach</span>
              <MaskRevealText
                as="p"
                active={ready}
                mode="words"
                delay={0.45}
                stagger={0.03}
                className={`${CS_HERO_PARA} [text-wrap:pretty]`}
              >
                {HERO_APPROACH}
              </MaskRevealText>
            </div>

            <span data-hero-meta className="zs-meta zs-year">{HERO_YEAR}</span>

            <span data-hero-meta className="zs-meta zs-scroll">
              Scroll Down
              <span data-scroll-arrow className="inline-flex">
                <ArrowDown className="w-[1.1em] h-[1.1em]" strokeWidth={2.2} aria-hidden="true" />
              </span>
            </span>

            <span className="zs-meta zs-services">
              {HERO_SERVICES.map((s, i) => (
                <span key={s} data-svc className="zs-svc">
                  {i > 0 && <span data-svc-line className="zs-svc-line" aria-hidden="true" />}
                  <span className="zs-svc-mask">
                    <span data-svc-text className="zs-svc-text">{s}</span>
                  </span>
                </span>
              ))}
            </span>

            <div ref={titleCellRef} className="zs-title-cell">
              {/* Invisible 1-line twin of the title, measured to fit the font size to the cell width. */}
              <span
                ref={titleGhostRef}
                aria-hidden="true"
                className="CaseH1 uppercase whitespace-nowrap !tracking-[-0.03em] invisible pointer-events-none absolute left-0 top-0"
              >
                {HERO_TITLE}
              </span>
              <MaskRevealText
                as="h1"
                mode="words"
                active={ready}
                delay={0.25}
                className="zs-title CaseH1 uppercase !leading-[1.1] -my-[0.125em] whitespace-nowrap !tracking-[-0.03em]"
              >
                {HERO_TITLE}
              </MaskRevealText>
            </div>
          </div>
        </div>
      </section>

      <main className="relative z-10 w-full bg-[var(--bg-light)] px-[var(--page-pad)] max-md:overflow-x-clip">
        <div className={`${CONTAINER} flex flex-col`}>
          {/* ───────── 01 THE SYMBOL ───────── */}
          <Chapter
            number="01"
            label={["The", "Symbol"]}
            title={<>Ambition connected<br />across generations</>}
            paragraphs={CHAPTERS.symbol}
          />

          {/* Logo animation (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[1228/624] max-md:aspect-[653/562] ${FILL}`}>
              {renderVideoFill(ASSETS.logoAnimation, "Yimaj Heights logo animation", {
                rootMargin: "1400px 0px",
                parallax: !isMobile,
                mediaClassName: "!object-cover",
                mediaProps: isMobile ? { style: { objectFit: "cover", objectPosition: "center" } } : undefined,
              })}
            </Cell>
          </section>

          {/* Logo construction + sales folder (two-up) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <Cell className="aspect-[726/962]">
                <Fill
                  src={ASSETS.businessCard}
                  alt="Yimaj Heights embossed business card"
                  parallax={false}
                />
              </Cell>
              <Cell className="aspect-[726/962]">
                <Fill src={ASSETS.logoPin} alt="Yimaj Heights bag" parallax={false} />
              </Cell>
            </div>
          </section>

          {/* ───────── 02 THE TYPOGRAPHY ───────── */}
          <Chapter
            number="02"
            label={["The", "Typography"]}
            title={<>Precision softened<br />by warmth</>}
            paragraphs={CHAPTERS.type}
          />

          {/* Brochure (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] ${FILL}`}>
              <Fill
                src={ASSETS.brochure}
                alt="Woman reading the Yimaj Heights brochure"
                imgClassName="max-md:object-[65%_50%]"
              />
            </Cell>
          </section>

          {/* Left: welcome signage over social stories | Right: live type specimen (full height) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <div className="flex flex-col gap-[12px] md:gap-[16px] lg:gap-[20px] lg:h-full lg:min-h-0">
                <Cell className="aspect-[726/471] lg:!aspect-auto lg:flex-1 lg:min-h-0">
                  <Fill
                    src={ASSETS.typeApplied}
                    alt="Yimaj Heights welcome signage with serif script"
                    parallax={false}
                  />
                </Cell>
                <Cell className="aspect-[726/471] lg:!aspect-auto lg:flex-1 lg:min-h-0">
                  {renderVideoFill(ASSETS.socials, "Yimaj Heights social media stories", {
                    parallax: false,
                    fade: true,
                    imgClassName: "object-cover",
                    mediaClassName: "!object-cover",
                  })}
                </Cell>
              </div>

              <Cell className="aspect-[726/962] max-md:aspect-[5/6]">
                <TypeSpecimen
                  background={ASSETS.typeSpecimenBg}
                  backgroundColor="#2B1D15"
                  backgroundPosition="50% 100%"
                  ariaLabel="Switzer Variable and Snell Roundhand type specimen"
                  fonts={YIMAJ_SPECIMEN_FONTS}
                  labelTop="10cqh"
                  glyphBottom="12cqh"
                  nameSize="min(4.2cqw, 3.2cqh)"
                  glyphSize="min(32cqw, 24cqh)"
                />
              </Cell>
            </div>
          </section>

          {/* ───────── 03 THE COLORS ───────── */}
          <Chapter
            number="03"
            label={["The", "Colors"]}
            title={<>Contrast<br />with purpose</>}
            paragraphs={CHAPTERS.color}
          />

          {/* Palette (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] max-md:aspect-[3/4] ${FILL}`}>
              <PaletteSwatches
                columns={YIMAJ_PALETTE}
                backgroundSrc={ASSETS.exterior}
                backgroundAlt=""
                backgroundColor="#2B1D15"
                fontFamily={PALETTE_FONT}
                ariaLabel="Yimaj Heights colour palette"
              />
            </Cell>
          </section>

          {/* Guidelines booklet | folder (same height) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <Cell className="aspect-[726/962]">
                <Fill src={ASSETS.colorCard} alt="Yimaj Heights guidelines booklet" parallax={false} />
              </Cell>
              <Cell className="aspect-[726/962]">
                <Fill src={ASSETS.folder} alt="Yimaj Heights folder" />
              </Cell>
            </div>
          </section>

          {/* ───────── 04 3D VISUALS ───────── */}
          <Chapter
            number="04"
            label={["3D", "Visuals"]}
            title={<>Bringing the<br />vision into view</>}
            paragraphs={CHAPTERS.visuals}
          />

          {/* Living room (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] max-md:aspect-[1/1] ${FILL}`}>
              <Fill src={ASSETS.living} alt="Yimaj Heights living room render" />
            </Cell>
          </section>

          {/* Bedroom + kitchen (two-up) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <Cell className="aspect-[3/4] md:aspect-[726/962]">
                <Fill src={ASSETS.bedroom} alt="Yimaj Heights bedroom render" />
              </Cell>
              <Cell className="aspect-[3/4] md:aspect-[726/962]">
                <Fill src={ASSETS.kitchen} alt="Yimaj Heights kitchen and dining render" />
              </Cell>
            </div>
          </section>

          {/* Indoor pool (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] max-md:aspect-[1/1] ${FILL}`}>
              <Fill src={ASSETS.pool} alt="Yimaj Heights indoor swimming pool" />
            </Cell>
          </section>

          {/* Courtyard + rooftop courts (two-up) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <Cell className="aspect-[3/4] md:aspect-[726/962]">
                <Fill src={ASSETS.courtyard} alt="Yimaj Heights courtyard and amenity block" parallax={false} />
              </Cell>
              <Cell className="aspect-[3/4] md:aspect-[726/962]">
                <Fill src={ASSETS.football} alt="Yimaj Heights rooftop courts from above" parallax={false} />
              </Cell>
            </div>
          </section>

          {/* Exterior (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] max-md:aspect-[1/1] ${FILL}`}>
              <Fill src={ASSETS.exterior} alt="Yimaj Heights towers exterior render" />
            </Cell>
          </section>

          {/* iPhone + wood wall logo (two-up) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <Cell className="aspect-[3/4] md:aspect-[726/962]">
                <Fill src={ASSETS.iphone} alt="Yimaj Heights 3D logo on a phone" />
              </Cell>
              <Cell className="aspect-[3/4] md:aspect-[726/962]">
                <Fill src={ASSETS.bag} alt="Yimaj Heights star logo in brushed metal on a wood wall" />
              </Cell>
            </div>
          </section>

          {/* Embossed business card (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] max-md:aspect-[1/1] ${FILL}`}>
              <Fill src={ASSETS.businessCard} alt="Yimaj Heights embossed business card" />
            </Cell>
          </section>

          {/* Poster + leather key tag (two-up) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <Cell className="aspect-[3/4] md:aspect-[726/962]">
                <Fill src={ASSETS.poster} alt="Yimaj Heights poster" parallax={false} />
              </Cell>
              <Cell className="aspect-[3/4] md:aspect-[726/962]">
                <Fill src={ASSETS.keytag} alt="Yimaj Heights leather key tag" />
              </Cell>
            </div>
          </section>

          {/* Investor presentation + Back / Next share the final screen */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[475/270] md:aspect-[3/2] max-md:aspect-[1/1] ${FILL}`}>
              <Fill src={ASSETS.presentation} alt="Yimaj Heights investor presentation on a monitor" />
            </Cell>
            <div className="shrink-0 max-lg:pb-[env(safe-area-inset-bottom)]">
              <NextProject current="yimaj" />
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}