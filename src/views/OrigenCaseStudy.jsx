// src/pages/OrigenCaseStudy.jsx
//
// Origen rebuilt on the Weyra layout system: full-viewport media screens with 20px gaps,
// numbered text chapters on a 12-col grid.
// Hero now uses the Challenge / Approach layout from Zhongshan (fitted title, animated services list).

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useOutletContext } from "react-router-dom"
import { ArrowDown } from "lucide-react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

import MaskRevealText from "../components/MaskRevealText"
import LineMaskText from "../components/LineMaskText"
import { usePageReady, usePageHeroReady, usePageTransition } from "../components/PageTransitionOverlay"
import NextProject from "../components/NextProject"
import OrigenTypeSpecimen from "../components/OrigenTypeSpecimen"
import PaletteSwatches from "../components/PaletteSwatches"
import { useIsMobile } from "../components/MobileImageGroups"
import { Img as BaseImg, Media, isVideo, HERO_IMG_PROPS } from "../components/CaseStudyMedia"
import { FETCH_PRIORITY_KEY } from "../lib/loadingHints"
import { useIdlePreload } from "../lib/mediaPreload"
import { useCaseStudyReveal, prefersReducedMotion } from "../lib/useCaseStudyReveal"
import { useQueuedVideoIndices, useVideoShouldLoad } from "../lib/useCaseStudyVideoLoad"

import { CS_HEADING, CS_PARA, CS_HERO_PARA, CS_HERO_SCRIM } from "../lib/caseStudyStyles.js"

gsap.registerPlugin(ScrollTrigger)

/*
  FULL-SCREEN LAYOUT SYSTEM (same as Weyra)
  On desktop every section fills the viewport (100dvh) with a 20px gap between media sections
  (horizontal padding comes from --page-pad on <main>, vertical spacing from lg:pt-[20px]).
  Text chapters sit on a 12-col grid: label in cols 1–4, title from col 5, body from col 7.
*/

const HERO_POS_MOBILE = "50% 30%"
const HERO_POS_DESKTOP = "50% 50%"

const HERO_TITLE = "Origen"
const HERO_YEAR = "Completed 2025"
const HERO_SERVICES = ["Brand Identity", "Packaging Design", "Editorial Design"]
const HERO_CHALLENGE =
  "Ethiopia is the birthplace of coffee, yet specialty brands abroad rarely reflect that origin beyond surface clichés. Origen needed to stand out on shelves in Spain’s specialty coffee market without losing its Ethiopian roots."
const HERO_APPROACH =
  "We created a contemporary packaging and visual system that pairs clean European shelf appeal with subtle Ethiopian visual cues, letting the origin story lead without feeling dated."

// ── Hero fluid system ─────────────────────────────────────────────────────────
// Breakpoints: 640 (tablet) · 1024 (desktop, 12-col reference layout) · 1440 (wide) · 1920 (ultra-wide).
// Tokens interpolate linearly between each pair of key widths and plateau at the last one.
const HERO_KEYS = [360, 640, 1024, 1440, 1920]
const HERO_TOKENS = {
  "--og-type": [14, 15, 17, 19, 24], //  copy, labels, meta
  "--og-row-gap": [28, 32, 72, 104, 140], //  space between rows (copy -> title on desktop)
}
// em the title box is pulled left, so the O's side bearing lines up with the column edge
const TITLE_OPTICAL = 0.04

const fluid = (v1, v2, s1, s2) => {
  const k = (s2 - s1) / (v2 - v1)
  const base = +(s1 - k * v1).toFixed(3)
  const slope = +(k * 100).toFixed(4)
  return `clamp(${Math.min(s1, s2)}px, calc(${base}px + ${slope}vw), ${Math.max(s1, s2)}px)`
}

const buildHeroCSS = () => {
  const names = Object.keys(HERO_TOKENS)
  let css = `.og-hero{${names.map((n) => `${n}:${HERO_TOKENS[n][0]}px;`).join("")}--og-col-gap:12px;--og-title-span:100cqw}`
  HERO_KEYS.forEach((v, i) => {
    const last = i === HERO_KEYS.length - 1
    const decl = names
      .map((n) => {
        const t = HERO_TOKENS[n]
        return `${n}:${last ? `${t[i]}px` : fluid(v, HERO_KEYS[i + 1], t[i], t[i + 1])};`
      })
      .join("")
    css += `@media (min-width:${v}px){.og-hero{${decl}}}`
  })

  css += `
.og-grid{display:grid;grid-template-columns:minmax(0,1fr);row-gap:var(--og-row-gap);width:100%}
.og-copy{display:flex;flex-direction:column;gap:1.18em;font-size:var(--og-type)}
.og-copy p{font-size:var(--og-type)!important;line-height:1.18!important;letter-spacing:-0.02em}
.og-meta{font-size:var(--og-type);font-weight:700;line-height:1.15;letter-spacing:-0.01em;text-transform:uppercase;font-family:var(--font-display)}
.og-services{display:flex;flex-direction:column}
.og-svc{position:relative;display:block}
.og-svc+.og-svc{margin-top:.55em;padding-top:.55em}
.og-svc-line{position:absolute;left:0;right:0;top:0;height:1px;background:rgba(255,255,255,.6);transform-origin:left center}
.og-svc-mask{display:block;overflow:hidden;padding-bottom:.12em;margin-bottom:-.12em}
.og-svc-text{display:block}
.og-scroll{display:inline-flex;align-items:center;gap:.4em}
.og-title-cell{position:relative;min-width:0}
.og-title{font-size:var(--og-title-fs,calc(var(--og-title-span)/6.3))!important;margin-left:-${TITLE_OPTICAL}em;width:calc(100% + ${TITLE_OPTICAL}em)!important;max-width:none!important}
@media (max-width:639.98px){.og-copy,.og-title-cell{position:relative;z-index:10}}
/* <640: meta pinned near the top like before, year hidden, copy above title */
.og-year{display:none}
.og-services,.og-scroll{position:absolute;z-index:10;top:max(22.3svh,calc(env(safe-area-inset-top) + 88px))}
.og-services{left:var(--page-pad);min-width:11em}
.og-scroll{right:var(--page-pad)}
/* 640-1023: meta row, copy (cols 1-9), title full width */
@media (min-width:640px){
  .og-hero{--og-col-gap:16px}
  .og-grid{grid-template-columns:repeat(12,minmax(0,1fr));column-gap:var(--og-col-gap)}
  .og-services,.og-scroll{position:static}
  .og-services{min-width:0}
  .og-year{display:block;grid-area:1/7/2/10;align-self:start}
  .og-services{grid-area:1/1/2/7;align-self:start}
  .og-scroll{grid-area:1/10/2/13;justify-self:end;align-self:start}
  .og-copy{grid-area:2/1/3/10}
  .og-title-cell{grid-area:3/1/4/13}
}
/* >=1024: reference layout. Copy cols 1-5, title cols 7-12 */
@media (min-width:1024px){
  .og-hero{--og-col-gap:20px;--og-title-span:calc((100cqw - var(--og-col-gap)) / 2)}
  .og-copy{grid-area:1/1/2/6}
  .og-year{grid-area:1/7/2/10;align-self:start}
  .og-scroll{grid-area:1/10/2/13;align-self:start}
  .og-services{grid-area:2/1/3/6;align-self:end}
  .og-title-cell{grid-area:2/7/3/13;align-self:end}
}
@media (min-width:1920px){.og-hero{--og-col-gap:24px}}
`
  return css
}
const HERO_CSS = buildHeroCSS()

// Order matters: videos are queued in the order they appear on the page.
const ASSETS = {
  hero: "/origen-hero.webp",
  beans: "/origen-logo%202.mp4",
  construction1: "/origen-logo-constuction%201.webp",
  construction2: "/origen-logo-constuction%202.webp",
  typeTreatment: "/origen-type-treatment.webm",
  billboard: "/origen-billboard.webp",
  paletteBg: "/origen-landscape.webp",
  packaging: "/origen-packaging.webp",
  iced: "/origen-coldbrew.webp",
  box: "/origen-box.webp",
  cup: "/origen-cup-mockup.webp",
  tote: "/origen-totebag.webp",
  pouchWood: "/origen-pouch-wood.webp",
  barista: "/origen-barista.webp",
  wax: "/origen-wax.webp",
  wallposter: "/origen-wallposter.webp",
  mountain: "/origen-mountain.webp",
}

const ALL_ASSET_SRCS = Object.entries(ASSETS)
  .filter(([k]) => k !== "hero")
  .map(([, v]) => v)

const IMAGE_PRELOAD_SRCS = ALL_ASSET_SRCS.filter((src) => !isVideo(src))
const VIDEO_SRCS = ALL_ASSET_SRCS.filter((src) => isVideo(src))

const CHAPTERS = {
  symbol: [
    "Origen takes its identity from the place where coffee began, but looks towards how it is enjoyed today.",
    "Rather than relying on familiar Ethiopian motifs or traditional visual references, I approached the brand through a more contemporary lens. The direction brings together heritage, considered typography and a restrained visual language, allowing the coffee’s origin to become part of the brand’s character.",
  ],
  type: [
    "Cormorant Garamond brings an editorial quality to the identity. Its expressive serif forms add a sense of history and craftsmanship, giving Origen a distinctive character.",
    "DM Sans balances this with a more functional voice. Used across product information, origin details and roasting profiles, it keeps the communication clear and easy to navigate.",
    "Together, the typefaces create a balance between heritage and modernity.",
  ],
  color: [
    "The palette takes inspiration from the warmth and natural character of Ethiopia’s coffee-growing landscapes.",
    "Earthy tones give the identity depth and familiarity, while the more restrained combinations keep it feeling contemporary. The result is a palette that connects Origen to its origins without relying on obvious cultural references.",
  ],
  expression: [
    "Origen brings Ethiopian coffee heritage into a contemporary brand experience. From its typography to its packaging, every element works towards the same idea: celebrating where coffee comes from while presenting it in a way that feels relevant today.",
  ],
}

// Colour palette for <PaletteSwatches /> — [top swatch, bottom swatch] per column.
const ORIGEN_PALETTE = [
  [
    { name: "Dark Green", hex: "#252510", rgb: "37, 37, 16", cmyk: "66, 59, 81, 74", ink: "#FFFFFF" },
    { name: "Moss Green", hex: "#575927", rgb: "87, 89, 39", cmyk: "59, 47, 99, 36", ink: "#FFFFFF" },
  ],
  [
    { name: "Beige", hex: "#F1EED7", rgb: "241, 238, 215", cmyk: "0, 1, 11, 5", ink: "#8A8B5A" },
    { name: "Khaki", hex: "#8E8864", rgb: "142, 136, 100", cmyk: "44, 38, 66, 9", ink: "#FFFFFF" },
  ],
  [
    { name: "White", hex: "#FFFFFF", rgb: "255, 255, 255", cmyk: "0, 0, 0, 0", ink: "#000000" },
    { name: "Lime Green", hex: "#D2D254", rgb: "210, 210, 84", cmyk: "21, 7, 82, 0", ink: "#000000" },
  ],
  [
    { name: "Cherry Red", hex: "#C04436", rgb: "192, 68, 54", cmyk: "0, 65, 72, 25", ink: "#FFFFFF" },
    { name: "Black", hex: "#000000", rgb: "0, 0, 0", cmyk: "0, 0, 0, 100", ink: "#C7C446" },
  ],
]
const PALETTE_FONT = "'DM Sans', system-ui, sans-serif"

const MEDIA_PLACEHOLDER = "bg-[#ece7df]"

const CONTAINER = "w-full max-w-[1680px] mx-auto"

// Chapter typography (sentence case, large, tight), identical to Weyra
const TITLE_CLS = `${CS_HEADING} !normal-case [text-wrap:balance] ![font-size:clamp(40px,5.3vw,88px)] !leading-[1.04] !tracking-[-0.02em]`
const PARA_CLS = `${CS_PARA} [text-wrap:pretty] ![font-size:var(--type-case-body-size)] !text-[#5a5a5a] max-md:leading-[1.45] max-md:tracking-[-0.02em]`
const LABEL_CLS = "text-[16px] md:text-[20px] leading-[1.15] tracking-[-0.01em] text-black [font-family:var(--font-display)]"

// A full-viewport media screen: 20px top on desktop, so adjacent media screens sit 20px apart
const MEDIA_SCREEN =
  "w-full pt-[12px] md:pt-[16px] lg:pt-[20px] lg:h-[100dvh] lg:min-h-[640px] lg:flex lg:flex-col"
// Grid that stretches to fill the remaining screen height on desktop
const FILL = "lg:flex-1 lg:min-h-0"
const GAP = "gap-[12px] md:gap-[16px] lg:gap-[20px]"

const Img = (props) => <BaseImg placeholder={MEDIA_PLACEHOLDER} hideOnError {...props} />

const Fill = ({ className = "", ...props }) => (
  <Img className={`!absolute !inset-0 !w-full !h-full !aspect-auto ${className}`} {...props} />
)

// Media cell: mobile/tablet uses its aspect ratio, desktop fills the grid track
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
  rootMargin = "500px 0px",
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

// Numbered text chapter: "01 / The Symbol" + large title + body paragraphs
// Desktop: staggered diagonal — label top-left, headline mid-left (stepped in), body bottom-right
function Chapter({ number, label, title, paragraphs }) {
  return (
    <section
      data-header-bg="light"
      className="w-full pt-[120px] pb-[72px] md:py-[140px] lg:py-[20px] lg:h-[100dvh] lg:min-h-[640px] lg:flex lg:flex-col"
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-x-[16px] lg:gap-x-[20px] lg:flex-1 lg:min-h-0 lg:grid-rows-[auto_1fr_auto]">
        <div
          className={`md:col-span-4 lg:col-start-1 lg:col-span-3 lg:row-start-1 flex flex-col gap-[20px] md:gap-[64px] mb-[40px] md:mb-0 ${LABEL_CLS}`}
        >
          <span>{number}</span>
          <span>
            {label[0]}
            <br />
            {label[1]}
          </span>
        </div>

        <h2
          className={`${TITLE_CLS} lg:![font-size:clamp(64px,7.6vw,136px)] md:col-start-5 md:col-span-8 lg:col-start-3 lg:col-span-9 lg:row-start-2 lg:self-center lg:!leading-[0.98]`}
        >
          {title}
        </h2>

        <div className="md:col-start-7 md:col-span-6 lg:col-start-9 lg:col-span-4 lg:row-start-3 lg:self-end mt-[48px] md:mt-[120px] lg:mt-0 flex flex-col gap-[1.25em]">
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

export default function OrigenCaseStudy() {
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
  const [heroLoaded, setHeroLoaded] = useState(false)

  // Mount only. Re-running this during a page change would jump the scroll position.
  useEffect(() => {
    setHeaderLight(false)
    window.scrollTo(0, 0)
    if (heroFade) {
      heroFade.set(1)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Initial hidden / zoomed states. Mount only, and scoped to this hero, so a page
  // transition can't re-apply them (or apply them to the incoming page).
  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const q = gsap.utils.selector(heroRef)
    if (!pageTransition?.isSharedEntry?.()) gsap.set(q("[data-hero-img]"), { scale: 1.25 })
    gsap.set(q("[data-hero-meta]"), { opacity: 0 })
    gsap.set(q("[data-svc-text]"), { yPercent: 110 })
    gsap.set(q("[data-svc-line]"), { scaleX: 0 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  // Fit ORIGEN to its grid cell (cols 7-12 on desktop, full width below 1024).
  // CSS gives a close first guess (see HERO_CSS); this measures the real font so it lands edge to edge.
  useLayoutEffect(() => {
    const root = heroRef.current
    const cell = titleCellRef.current
    const ghost = titleGhostRef.current
    if (!root || !cell || !ghost) return
    ghost.style.setProperty("font-size", "200px", "important")
    ghost.style.setProperty("line-height", "1", "important")
    const fit = () => {
      const cellW = cell.getBoundingClientRect().width
      const em = ghost.getBoundingClientRect().width / 200 // advance width in em
      if (!cellW || !em) return
      // title box is pulled left by TITLE_OPTICAL em, so it can be that much wider than the cell
      const fs = cellW / (em - TITLE_OPTICAL)
      root.style.setProperty("--og-title-fs", `${Math.floor(fs * 100) / 100}px`)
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
  }, [])

  // Zoom-out intro. No revert when heroReady changes: reverting would snap the
  // image back to scale 1.25 just as the next page starts loading.
  useEffect(() => {
    if (!heroReady || prefersReducedMotion()) return
    const img = heroRef.current?.querySelector("[data-hero-img]")
    if (img) gsap.to(img, { scale: 1, duration: 2.6, ease: "power3.out", force3D: true, overwrite: "auto" })
  }, [heroReady])

  // Text intro. Plays once and stays in its final state while the page exits.
  const introCtxRef = useRef(null)
  useEffect(() => {
    if (!ready || introCtxRef.current || prefersReducedMotion()) return
    introCtxRef.current = gsap.context(() => {
      gsap.to("[data-hero-meta]", { opacity: 1, duration: 0.9, delay: 0.6, ease: "power2.out" })

      // Services: each divider draws left→right, then its label rises out of a mask. 120ms stagger per row.
      const svcTl = gsap.timeline({ delay: 0.6 })
      gsap.utils.toArray("[data-svc]").forEach((row, i) => {
        const at = i * 0.12
        const line = row.querySelector("[data-svc-line]")
        const text = row.querySelector("[data-svc-text]")
        if (line) svcTl.to(line, { scaleX: 1, duration: 0.9, ease: "expo.out" }, at)
        svcTl.to(text, { yPercent: 0, duration: 0.8, ease: "expo.out" }, at + (line ? 0.1 : 0))
      })
      gsap
        .timeline({ repeat: -1, repeatDelay: 0.35, delay: 0.6 })
        .fromTo(
          "[data-scroll-arrow]",
          { y: -8, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.42, ease: "power2.out" }
        )
        .to("[data-scroll-arrow]", { y: 10, opacity: 0, duration: 0.78, ease: "power2.in" })
    }, heroRef)
  }, [ready])

  // On unmount: stop the hero animations without reverting them.
  useEffect(() => {
    const img = heroRef.current?.querySelector("[data-hero-img]")
    return () => {
      if (img) gsap.killTweensOf(img)
      introCtxRef.current?.kill()
      introCtxRef.current = null
    }
  }, [])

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
    { parallax = true, fade = false, imgClassName = undefined, mediaClassName = "", rootMargin = "500px 0px" } = {}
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
    />
  )

  return (
    <div ref={rootRef} data-page-transition="" className="w-full min-h-screen bg-[var(--bg-light)] text-[var(--text-light-primary)]">
      {/* HERO */}
      <style>{HERO_CSS}</style>
      <section
        data-header-bg="dark"
        ref={heroRef}
        style={{ "--hero-pos-m": HERO_POS_MOBILE, "--hero-pos-d": HERO_POS_DESKTOP }}
        className="og-hero sticky top-0 z-0 w-full h-[100lvh] bg-[var(--bg-surface-dark)] overflow-hidden flex flex-col justify-end px-[var(--page-pad)] pb-[calc(max(40px,calc(env(safe-area-inset-bottom)_+_24px))_+_100lvh_-_100svh)] md:pb-[calc(var(--cs-gap)_+_100lvh_-_100svh)] lg:pb-[calc(64px_+_100lvh_-_100svh)]"
      >
        <Media
          src={ASSETS.hero}
          alt="Origen brand identity"
          mediaProps={{ "data-hero-img": "", ...HERO_IMG_PROPS, [FETCH_PRIORITY_KEY]: "high" }}
          className="absolute inset-0 w-full h-full object-cover [object-position:var(--hero-pos-m)] md:[object-position:var(--hero-pos-d)] z-0 will-change-transform"
        />
        <div className={CS_HERO_SCRIM} aria-hidden="true" />

        {/* 12-col grid. Desktop: copy cols 1-5, ORIGEN cols 7-12 (fitted edge to edge). */}
        <div className={`${CONTAINER} min-[640px]:relative z-10 min-[640px]:[container-type:inline-size]`}>
          <div className="og-grid text-white">
            <div className="og-copy">
              <span data-hero-meta className="og-meta">The Challenge</span>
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
              <span data-hero-meta className="og-meta">The Approach</span>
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

            <span data-hero-meta className="og-meta og-year">{HERO_YEAR}</span>

            <span data-hero-meta className="og-meta og-scroll">
              Scroll Down
              <span data-scroll-arrow className="inline-flex">
                <ArrowDown className="w-[1.1em] h-[1.1em]" strokeWidth={2.2} aria-hidden="true" />
              </span>
            </span>

            <span className="og-meta og-services">
              {HERO_SERVICES.map((s, i) => (
                <span key={s} data-svc className="og-svc">
                  {i > 0 && <span data-svc-line className="og-svc-line" aria-hidden="true" />}
                  <span className="og-svc-mask">
                    <span data-svc-text className="og-svc-text">{s}</span>
                  </span>
                </span>
              ))}
            </span>

            <div ref={titleCellRef} className="og-title-cell">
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
                className="og-title CaseH1 uppercase !leading-[1.1] -my-[0.125em] whitespace-nowrap !tracking-[-0.03em]"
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
            title={<>Tradition<br />made functional</>}
            paragraphs={CHAPTERS.symbol}
          />

          {/* Beans logo animation (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] ${FILL}`}>
              {renderVideoFill(ASSETS.beans, "", {
                rootMargin: "650px 0px",
                mediaClassName: "!object-cover",
              })}
            </Cell>
          </section>

          {/* Logo construction (two-up) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <Cell className="aspect-[726/962]">
                <Fill
                  src={ASSETS.construction1}
                  alt=""
                  parallax={false}
                  className="bg-[#2a1810]"
                />
              </Cell>
              <Cell className="aspect-[726/962]">
                <Fill src={ASSETS.construction2} alt="" parallax={false} />
              </Cell>
            </div>
          </section>

          {/* ───────── 02 THE TYPOGRAPHY ───────── */}
          <Chapter
            number="02"
            label={["The", "Typography"]}
            title={<>Heritage in<br />every letter</>}
            paragraphs={CHAPTERS.type}
          />

          {/* Drip box (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] ${FILL}`}>
              <Fill src={ASSETS.box} alt="" />
            </Cell>
          </section>

          {/* Left: type treatment over billboard | Right: type specimen (full height) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <div className="flex flex-col gap-[12px] md:gap-[16px] lg:gap-[20px] lg:h-full lg:min-h-0">
              <Cell className="aspect-[726/481] lg:!aspect-auto lg:flex-1 lg:min-h-0">
                {renderVideoFill(
                  ASSETS.typeTreatment,
                  "",
                  {
                    parallax: false,
                    fade: true,
                    imgClassName: "object-cover",
                    mediaClassName: "!object-cover",
                  }
                )}
              </Cell>
                <Cell className="aspect-[726/471] lg:!aspect-auto lg:flex-1 lg:min-h-0">
                  <Fill src={ASSETS.billboard} alt="" />
                </Cell>
              </div>

              <Cell className="aspect-[726/962]">
                <OrigenTypeSpecimen />
              </Cell>
            </div>
          </section>

          {/* ───────── 03 THE COLORS ───────── */}
          <Chapter
            number="03"
            label={["The", "Colors"]}
            title={<>Drawn from<br />the highlands</>}
            paragraphs={CHAPTERS.color}
          />

          {/* Palette (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[4/3] ${FILL}`}>
              <PaletteSwatches
                columns={ORIGEN_PALETTE}
                backgroundSrc={ASSETS.paletteBg}
                backgroundAlt=""
                backgroundColor="#252510"
                fontFamily={PALETTE_FONT}
                ariaLabel="Origen colour palette"
              />
            </Cell>
          </section>

          {/* Packaging + iced coffee (both full height) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <Cell className="aspect-[726/962]">
                <Fill src={ASSETS.packaging} alt="" />
              </Cell>
              <Cell className="aspect-[726/962]">
                <Fill src={ASSETS.iced} alt="" />
              </Cell>
            </div>
          </section>

          {/* ───────── 04 THE BRAND EXPRESSION ───────── */}
          <Chapter
            number="04"
            label={["The", "Brand Expression"]}
            title={<>From the<br />source, with<br />character</>}
            paragraphs={CHAPTERS.expression}
          />

          {/* Mountain (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] ${FILL}`}>
              <Fill src={ASSETS.mountain} alt="" imgClassName="max-md:object-[50%_50%]" />
            </Cell>
          </section>

          {/* Cup + tote bag (two-up) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <Cell className="aspect-[3/4] md:aspect-[726/962]">
                <Fill src={ASSETS.cup} alt="" />
              </Cell>
              <Cell className="aspect-[3/4] md:aspect-[726/962]">
                <Fill src={ASSETS.tote} alt="" />
              </Cell>
            </div>
          </section>

          {/* Pouch on wooden shelf (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] ${FILL}`}>
              <Fill src={ASSETS.pouchWood} alt="" />
            </Cell>
          </section>

          {/* Barista + wax seal (two-up) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <Cell className="aspect-[3/4] md:aspect-[726/962]">
                <Fill src={ASSETS.barista} alt="" />
              </Cell>
              <Cell className="aspect-[3/4] md:aspect-[726/962]">
                <Fill src={ASSETS.wax} alt="" />
              </Cell>
            </div>
          </section>

          {/* Wall posters + Back / Next share the final screen */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[475/270] md:aspect-[3/2] ${FILL}`}>
              <Fill src={ASSETS.wallposter} alt="" imgClassName="max-md:object-[50%_50%]" />
            </Cell>
            <div className="shrink-0">
              <NextProject current="origen" />
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}