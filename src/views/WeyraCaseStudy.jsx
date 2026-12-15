// src/pages/WeyraCaseStudy.jsx

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useOutletContext } from "react-router-dom"
import { ArrowDown } from "lucide-react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

import MaskRevealText from "../components/MaskRevealText"
import LineMaskText from "../components/LineMaskText"
import { usePageReady, usePageHeroReady, usePageTransition } from "../components/PageTransitionOverlay"
import NextProject from "../components/NextProject"
import WeyraTypeSpecimen from "../components/WeyraTypeSpecimen"
import PaletteSwatches from "../components/PaletteSwatches"
import { useIsMobile } from "../components/MobileImageGroups"
import { Img as BaseImg, Media, isVideo, HERO_IMG_PROPS } from "../components/CaseStudyMedia"
import { FETCH_PRIORITY_KEY } from "../lib/loadingHints"
import { useIdlePreload } from "../lib/mediaPreload"
import { useCaseStudyReveal, prefersReducedMotion } from "../lib/useCaseStudyReveal"
import { useQueuedVideoIndices, useVideoShouldLoad } from "../lib/useCaseStudyVideoLoad"

import * as CaseStudyStyles from "../lib/caseStudyStyles.js"

const CS_HEADING = CaseStudyStyles.CS_HEADING ?? "CaseH2 uppercase text-black"
const CS_PARA = CaseStudyStyles.CS_PARA ?? "CaseBody text-black"
const CS_HERO_PARA = CaseStudyStyles.CS_HERO_PARA ?? "CaseHero text-white"
const CS_HERO_SCRIM =
  CaseStudyStyles.CS_HERO_SCRIM ?? "pointer-events-none absolute inset-0 bg-black/35 z-[1]"

gsap.registerPlugin(ScrollTrigger)

/*
  FULL-SCREEN LAYOUT SYSTEM
  On desktop every section fills the viewport (100dvh) with a 20px gap between media sections
  (horizontal padding comes from --page-pad on <main>, vertical spacing from lg:pt-[20px]).
  Text chapters sit on a 12-col grid: label in cols 1–4, title from col 5, body from col 7.
*/

const HERO_TITLE = "Weyra"
const HERO_YEAR = "Completed 2023"
const HERO_SERVICES = ["Brand Identity", "Editorial Design", "Digital Design"]
const HERO_CHALLENGE =
  "Young people are usually treated as leaders of tomorrow while their work today goes unrecognized. Weyra needed a visual system that moved away from stiff institutional graphics and put youth peacebuilders front and center."
const HERO_APPROACH =
  "We built an identity around an olive-branch mark, Ethiopian color cues, and accessible typography across signage, publications, and digital channels—giving over 100 participants from government, media, and civil society a clear platform to be heard."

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

// Order matters: videos are queued in the order they appear here.
const ASSETS = {
  hero: "/weyra-hero.webp",
  stage: "/weyra-logo 2.mp4",
  story: "/weyra-logo-construction 2.webp",
  clothing: "/weyra-clothing.webp",
  typeTreatment: "/weyra-type-treatment.webm",
  billboard: "/Weyra-Billboard 2.webp", // NEW: "Voices That Build" billboard
  phones: "/weyra-phones.webp",
  magazine: "/weyra-magazine.webp",
  iphone: "/Weyra-iphone.webm",
  wristbands: "/weyra-wristbands.webp",
  banner: "/weyra-banner.webp",
  badge: "/weyra-badge.webp",
  tote: "/weyra-tote.webp",
  flags: "/weyra-flags.webp",
}

const ALL_ASSET_SRCS = Object.entries(ASSETS)
  .filter(([k]) => k !== "hero")
  .map(([, v]) => v)

const IMAGE_PRELOAD_SRCS = ALL_ASSET_SRCS.filter((src) => !isVideo(src))
const VIDEO_SRCS = ALL_ASSET_SRCS.filter((src) => isVideo(src))

const MEDIA_PLACEHOLDER = "bg-[#ece7df]"

const CONTAINER = "w-full max-w-[1680px] mx-auto"

// Chapter typography (sentence case, large, tight)
const TITLE_CLS = `${CS_HEADING} !normal-case [text-wrap:pretty] ![font-size:clamp(40px,5.3vw,88px)] !leading-[1.04] !tracking-[-0.02em] max-md:![font-size:clamp(44px,12.5vw,60px)]`
const PARA_CLS = `${CS_PARA} [text-wrap:pretty] ![font-size:var(--type-case-body-size)] !text-[#5a5a5a] max-md:leading-[1.45] max-md:tracking-[-0.02em]`
const LABEL_CLS = "text-[16px] md:text-[20px] leading-[1.15] tracking-[-0.01em] text-black [font-family:var(--font-display)]"

// A full-viewport media screen: 20px top on desktop, so adjacent media screens sit 20px apart
const MEDIA_SCREEN =
  "w-full pt-[12px] md:pt-[16px] lg:pt-[20px] lg:h-[100dvh] lg:min-h-[640px] lg:flex lg:flex-col"
// Grid that stretches to fill the remaining screen height on desktop
const FILL = "lg:flex-1 lg:min-h-0"
const GAP = "gap-[12px] md:gap-[16px] lg:gap-[20px]"

// Colour palette for <PaletteSwatches /> — [top swatch, bottom swatch] per column
const WEYRA_PALETTE = [
  [
    { name: "Dark Green", hex: "#0B2316", rgb: "11, 35, 22", cmyk: "79, 56, 76, 76", ink: "#D9F5C9" },
    { name: "Flag Green", hex: "#357015", rgb: "53, 112, 21", cmyk: "80, 33, 100, 22", ink: "#D9F5C9" },
  ],
  [
    { name: "Green", hex: "#D9F5C9", rgb: "217, 245, 201", cmyk: "11, 0, 18, 4", ink: "#357015" },
    { name: "Forest Green", hex: "#499630", rgb: "73, 150, 48", cmyk: "75, 18, 100, 4", ink: "#D9F5C9" },
  ],
  [
    { name: "White", hex: "#FFFFFF", rgb: "255, 255, 255", cmyk: "0, 0, 0, 0", ink: "#357015" },
    { name: "Cream", hex: "#F7E4D0", rgb: "247, 228, 208", cmyk: "0, 8, 16, 3", ink: "#B8300E" },
  ],
  [
    { name: "Burnt Orange", hex: "#D63C13", rgb: "214, 60, 19", cmyk: "0, 72, 91, 16", ink: "#F7E4D0" },
    { name: "Honey Yellow", hex: "#F0B842", rgb: "240, 184, 66", cmyk: "0, 23, 73, 6", ink: "#0B2316" },
  ],
]
const PALETTE_FONT = "'Acumin Variable Concept', 'acumin-variable', system-ui, sans-serif"

const Img = (props) => <BaseImg placeholder={MEDIA_PLACEHOLDER} hideOnError {...props} />

const Fill = ({ className = "", ...props }) => (
  <Img className={`!absolute !inset-0 !w-full !h-full !aspect-auto ${className}`} {...props} />
)

// Media cell: mobile/tablet uses its aspect ratio, desktop fills the grid track
const Cell = ({ className = "", children }) => (
  <div className={`relative w-full overflow-hidden lg:!aspect-auto lg:h-full lg:min-h-0 ${className}`}>{children}</div>
)

function NearViewportVideoSlot({
  src,
  alt,
  videoSrcs,
  releasedCount,
  enabled,
  rootMargin = "1200px 0px",
  className = "",
  mediaClassName = "",
  mediaProps = undefined,
  parallax = true,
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
          mediaProps={mediaProps}
          className={`!absolute !inset-0 !w-full !h-full !aspect-auto ${mediaClassName}`}
        />
      )}
    </div>
  )
}

// Numbered text chapter: "01 / The Symbol" + large title + body paragraphs
// Desktop: staggered diagonal — label top-left, headline mid-left (stepped in), body bottom-right
// Turns <>Line one<br />Line two</> into "Line one\nLine two" so MaskRevealText can
// reveal each authored line as one unit (mode="lines" only splits plain strings).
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

        {/* One mask-slide per line, no fade: 0.8s, 0.1s stagger, expo.out (Osmo's recipe). */}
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

export default function WeyraCaseStudy() {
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
    if (!ready || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      playHeroIntro(heroRef.current)
    }, heroRef)
    return () => ctx.kill() // keep the current frame; revert() would snap back
  }, [ready])

  // Hero image scales down together with the page slide-up; runs longer so it keeps settling after the slide lands
  useEffect(() => {
    if (!heroReady || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.to("[data-hero-img]", { scale: 1, duration: 2.6, ease: "power3.out", force3D: true })
    }, heroRef)
    return () => ctx.kill() // keep the current frame; revert() would snap back
  }, [heroReady])

  // Heavy non-critical work waits until the hero intro has finished
  const [introSettled, setIntroSettled] = useState(false)
  useEffect(() => {
    if (!heroReady) return
    const t = setTimeout(() => setIntroSettled(true), prefersReducedMotion() ? 0 : 700)
    return () => clearTimeout(t)
  }, [heroReady])

  // Refresh ScrollTrigger when page settles or mobile/desktop layout switches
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

  const renderVideoFill = (src, alt, { parallax = true, mediaClassName = "", rootMargin = "1200px 0px" } = {}) => (
    <NearViewportVideoSlot
      src={src}
      alt={alt}
      videoSrcs={VIDEO_SRCS}
      releasedCount={releasedCount}
      enabled={videoGateEnabled}
      rootMargin={rootMargin}
      parallax={parallax}
      mediaClassName={mediaClassName}
    />
  )

  return (
    <div
      ref={rootRef}
      data-page-transition=""
      className="w-full min-h-screen overflow-x-clip bg-[var(--bg-light)] text-[var(--text-light-primary)]"
    >
      {/* HERO (unchanged) */}
      <style>{HERO_CSS}</style>
      <section
        data-header-bg="dark"
        ref={heroRef}
        className="zs-hero sticky top-0 z-0 w-full h-[100dvh] bg-[var(--bg-surface-dark)] overflow-hidden flex flex-col justify-end px-[var(--page-pad)] md:px-[var(--page-pad)] lg:px-[var(--page-pad)] pb-[max(40px,calc(env(safe-area-inset-bottom)+24px))] md:pb-[var(--cs-gap)] lg:pb-[64px]"
      >
        <img
          data-hero-img
          {...HERO_IMG_PROPS}
          {...{ [FETCH_PRIORITY_KEY]: "high" }}
          src={ASSETS.hero}
          alt="Weyra Brand Identity Sticker"
          className="absolute inset-0 w-full h-full object-cover object-[35%_30%] md:object-center z-0 will-change-transform"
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
                className="CaseH1 uppercase whitespace-nowrap !tracking-[-0.02em] invisible pointer-events-none absolute left-0 top-0"
              >
                {HERO_TITLE}
              </span>
              <MaskRevealText
                as="h1"
                mode="words"
                active={ready}
                delay={0.25}
                className="zs-title CaseH1 uppercase !leading-[1.1] -my-[0.125em] whitespace-nowrap !tracking-[-0.02em]"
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
            title={<>An olive branch<br />reimagined</>}
            paragraphs={[
              "The olive branch became the foundation of the identity. I reworked this familiar symbol into a graphic mark that could represent peace building without feeling overly formal or institutional.",
              "The result gives Weyra a recognizable visual anchor, keeping the meaning of the symbol while giving it a more contemporary character.",
            ]}
          />

          {/* Stage / logo wall (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] max-md:aspect-[5/4] ${FILL}`}>
              {renderVideoFill(ASSETS.stage, "Weyra logo on a stage wall", {
                rootMargin: "1400px 0px",
                mediaClassName: "!object-cover",
              })}
            </Cell>
          </section>

          {/* Poster + clothing (two-up) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <Cell className="aspect-[4/5]">
                <Fill src={ASSETS.story} alt="Olive Leaves + White Dove = Weyra poster" />
              </Cell>
              <Cell className="aspect-[4/5]">
                <Fill src={ASSETS.clothing} alt="Weyra branded clothing" className="bg-[#e1efdc]" imgClassName="object-top" />
              </Cell>
            </div>
          </section>

          {/* ───────── 02 THE TYPOGRAPHY ───────── */}
          <Chapter
            number="02"
            label={["The", "Typography"]}
            title={<>A voice that <br />feels clear and <br /> approachable</>}
            paragraphs={[
              "Acumin Variable Concept was chosen for its geometric structure and versatility. Its clarity makes it suitable for everything from social media and editorial layouts to physical signage.",
              "The typeface gives the identity consistency across different formats while keeping the communication direct and accessible.",
            ]}
          />

          {/* Billboard (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] max-md:aspect-[1/1] ${FILL}`}>
              <Fill src={ASSETS.billboard} alt="Voices That Build Youth Forum billboard" />
            </Cell>
          </section>

          {/* Type treatment + report (stacked) | specimen */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <div className={`grid grid-cols-1 lg:grid-rows-2 ${GAP} lg:h-full lg:min-h-0`}>
                <Cell className="aspect-[3/2]">
                  {renderVideoFill(ASSETS.typeTreatment, "Beyond Conflict typography treatment", {
                    parallax: false,
                    mediaClassName: "!object-cover",
                  })}
                </Cell>
                <Cell className="aspect-[3/2]">
                  <Fill src={ASSETS.magazine} alt="Empowering Youth for Peace report" />
                </Cell>
              </div>
              <Cell className="aspect-[726/962]">
                <WeyraTypeSpecimen />
              </Cell>
            </div>
          </section>

          {/* ───────── 03 THE COLORS ───────── */}
          <Chapter
            number="03"
            label={["The", "Colors"]}
            title={<>Familiar colors<br />a new perspective</>}
            paragraphs={[
              "The palette draws from familiar Ethiopian colors, bringing a sense of cultural connection to the identity.",
              "Rather than using them as a literal reference, I used color to give the brand warmth, energy and a sense of youth. It grounds Weyra in its context while giving the identity room to feel contemporary.",
            ]}
          />

          {/* Palette (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[4/3] max-md:aspect-[3/4] ${FILL}`}>
              <PaletteSwatches
                columns={WEYRA_PALETTE}
                backgroundSrc={ASSETS.flags}
                backgroundAlt="Weyra flags against a blue sky"
                fontFamily={PALETTE_FONT}
                ariaLabel="Weyra colour palette"
              />
            </Cell>
          </section>

          {/* Stories (tall, left) | phone in pocket + wristbands (stacked, right) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <Cell className="aspect-[3/4]">
                <Fill src={ASSETS.phones} alt="Weyra social media stories" className="bg-[#d9f5c8]" />
              </Cell>
              <div className={`grid grid-cols-1 lg:grid-rows-2 ${GAP} lg:h-full lg:min-h-0`}>
                <Cell className="aspect-[3/2]">
                  {renderVideoFill(ASSETS.iphone, "Weyra mobile app on a phone", {
                    parallax: false,
                    mediaClassName: "!object-cover",
                  })}
                </Cell>
                <Cell className="aspect-[3/2]">
                  <Fill src={ASSETS.wristbands} alt="Weyra branded wristbands" className="bg-[#0b1f14]" />
                </Cell>
              </div>
            </div>
          </section>

          {/* ───────── 04 THE IDENTITY ───────── */}
          <Chapter
            number="04"
            label={["The", "Identity"]}
            title={<>One identity, across<br />every touchpoint</>}
            paragraphs={[
              "The identity was designed to work beyond a logo. Typography, color and graphic elements come together as a flexible system that can carry Weyra’s message across different formats and environments.",
              "From communication materials to digital applications, the system gives the initiative a consistent presence while keeping the message at the center.",
            ]}
          />

          {/* Street hoarding (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] max-md:aspect-[1/1] ${FILL}`}>
              <Fill src={ASSETS.banner} alt="Voices That Build outdoor banners" imgClassName="max-md:object-[50%_50%]" />
            </Cell>
          </section>

          {/* Badge + tote (two-up) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <Cell className="aspect-[4/5]">
                <Fill src={ASSETS.badge} alt="Weyra event lanyard" />
              </Cell>
              <Cell className="aspect-[4/5]">
                <Fill src={ASSETS.tote} alt="Weyra branded tote bag" />
              </Cell>
            </div>
          </section>

          {/* Flags + Back / Next share the final screen */}
          <section
            data-header-bg="light"
            className="w-full pt-[12px] md:pt-[16px] lg:pt-[20px] lg:h-[100dvh] lg:min-h-[640px] lg:flex lg:flex-col"
          >
            <Cell className={`aspect-[3/2] max-md:aspect-[1/1] ${FILL}`}>
              <Fill src={ASSETS.flags} alt="Weyra outdoor event flags" imgClassName="max-md:object-[50%_50%]" />
            </Cell>
            <div className="shrink-0 max-lg:pb-[env(safe-area-inset-bottom)]">
              <NextProject current="weyra" />
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}