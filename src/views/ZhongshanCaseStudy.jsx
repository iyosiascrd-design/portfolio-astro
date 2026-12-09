\// src/views/ZhongshanCaseStudy.jsx
//
// Zhongshan rebuilt on the Yimaj / Weyra / Origen layout system: full-viewport media screens with
// 20px gaps, numbered text chapters on a 12-col grid, animated PaletteSwatches colour section.
// The hero is unchanged.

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
import ZhongshanTablet from "../components/ZhongshanTablet"
import ZhongshanLogoAnimation from "../components/ZhongshanLogoAnimation"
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
  FULL-SCREEN LAYOUT SYSTEM (same as Yimaj / Weyra / Origen)
  On desktop every section fills the viewport (100dvh) with a 20px gap between media sections
  (horizontal padding comes from --page-pad on <main>, vertical spacing from lg:pt-[20px]).
  Text chapters sit on a 12-col grid: label in cols 1–3, title from col 3, body from col 9.
*/

const HERO_POS_MOBILE = "50% 30%"
const HERO_POS_DESKTOP = "50% 50%"

const HERO_TITLE = "Zhongshan"
const HERO_YEAR = "Completed 2025"
const HERO_TEXT =
  "Turning the complexity of sourcing an entire building into a refined architectural brand that feels clear, tangible and trustworthy."

// Order matters: videos are queued in the order they appear on the page.
const ASSETS = {
  hero: "/zhongshan-house.jpg",
  logoBackground: "/zhongshan-background.jpeg", // backdrop for the coded logo animation
  logoConstruction: "/zhongshan-logo-construction.jpg",
  brass: "/zhongshan-brass.jpg",
  tabletScene: "/zhongshan-type-tablet.webp",
  tabletPlan: "/zhongshan-floorplan.webp",
  tabletLogo: "/zhongshan-logo.svg",
  font: "/zhongshan-font.jpg",
  book: "/zhongshan-book.jpg",
  colorTexture: "/zhongshan-color-texture.jpg",
  colorTexture2: "/zhongshan-color-texture2.jpg",
  hardhat: "/zhongshan-hardhat.jpg",
  screen: "/zhongshan-screen.jpg",
  poster: "/zhongshan-poster.jpg",
  flyer: "/zhongshan-flyer.jpg",
  cardboard: "/zhongshan-cardboard.jpg",
  boxes: "/zhongshan-boxes.jpg",
  cargo: "/zhongshan-cargo.jpg",
  folder: "/zhongshan-folder.jpg",
  construction: "/zhongshan-construction.jpg",
  wallPanel: "/zhongshan-wall-panel.jpg",
  tiles: "/zhongshan-tiles.webm",
  floorplan: "/zhongshan-floorplan.webm",
  doors: "/zhongshan-doors.jpg",
  kitchen: "/zhongshan-kitchen.jpg",
  bathroom: "/zhongshan-bathroom.jpg",
  living: "/zhongshan-living.jpg",
}

const ALL_ASSET_SRCS = Object.entries(ASSETS)
  .filter(([k]) => k !== "hero")
  .map(([, v]) => v)

const IMAGE_PRELOAD_SRCS = ALL_ASSET_SRCS.filter((src) => !isVideo(src))
const VIDEO_SRCS = ALL_ASSET_SRCS.filter((src) => isVideo(src))

const CHAPTERS = {
  direction: [
    "The direction was to bring the discipline of technical documentation together with the clarity of editorial design.",
    "Rather than following the familiar visual language of trading and freight companies, I approached Zhongshan as a more considered architectural sourcing brand. The identity puts information first, using structure, typography and restrained layouts to make complex product offerings easier to navigate.",
  ],
  type: [
    "Inter forms the foundation of the typographic system. Its clean, functional character works across everything from bold editorial headlines to detailed product specifications and technical tables.",
    "The range of weights creates a clear hierarchy, helping readers move between broad ideas and technical information without losing focus.",
  ],
  color: [
    "A restrained grey palette gives the materials room to speak for themselves. Deep blue introduces a sense of confidence and stability, while turquoise adds contrast and a more distinctive character.",
    "Together, the colors create a visual system that feels technical without becoming cold, and refined without distracting from the products.",
  ],
  expression: [
    "Beyond specifications and material catalogs, Zhongshan needed to communicate what those materials could become.",
    "The brand expression moves from individual products to the spaces they help create. Through considered layouts and architectural imagery, the identity connects the technical side of sourcing with the more human ambition behind every building project.",
  ],
  visuals: [
    "The 3D visuals take Zhongshan beyond product listings and into the spaces those products can help shape.",
    "I developed architectural interiors that bring materials, finishes and furnishings together in a more complete setting. The aim was to help people see how individual sourcing decisions could come together as a finished space, making the possibilities easier to understand and evaluate.",
  ],
}

// Colour palette for <PaletteSwatches /> — three columns of two swatches, then a gradient column.
const PRUSSIAN_INK = "#0F192B"
const PLATINUM_INK = "#F0F6F6"
const ZHONGSHAN_PALETTE = [
  [
    { name: "Prussian Blue", hex: "#0F192B", rgb: "15, 25, 43", cmyk: "65, 42, 0, 83", ink: PLATINUM_INK },
    { name: "Pacific Blue", hex: "#2DA1B2", rgb: "45, 161, 178", cmyk: "75, 10, 0, 30", ink: PRUSSIAN_INK },
  ],
  [
    { name: "Platinum", hex: "#F0F6F6", rgb: "240, 246, 246", cmyk: "2, 0, 0, 4", ink: PRUSSIAN_INK },
    { name: "Dust Grey", hex: "#D9D3D6", rgb: "217, 211, 214", cmyk: "0, 3, 1, 15", ink: PRUSSIAN_INK },
  ],
  [
    { name: "Pale Oak", hex: "#CDC1B6", rgb: "205, 193, 182", cmyk: "0, 6, 11, 20", ink: PRUSSIAN_INK },
    { name: "Onyx", hex: "#111214", rgb: "17, 18, 20", cmyk: "15, 10, 0, 92", ink: PLATINUM_INK },
  ],
  [
    {
      gradient:
        "linear-gradient(to bottom, #F0F6F6 0%, #2DA1B2 39%, #0F192B 70%, #111214 100%)",
      stops: [
        { name: "Platinum", hex: "#F0F6F6", top: "7.7%", ink: PRUSSIAN_INK },
        { name: "Pacific Blue", hex: "#2DA1B2", top: "36%", ink: PLATINUM_INK },
        { name: "Prussian Blue", hex: "#0F192B", top: "64%", ink: PLATINUM_INK },
        { name: "Onyx", hex: "#111214", top: "88%", ink: PLATINUM_INK },
      ],
    },
  ],
]
const PALETTE_FONT = "'Inter Variable', 'InterVariable', Inter, system-ui, sans-serif"

const MEDIA_PLACEHOLDER = "bg-[#ece7df]"

const CONTAINER = "w-full max-w-[1680px] mx-auto"

// Chapter typography (sentence case, large, tight), identical to Yimaj / Weyra / Origen
const TITLE_CLS = `${CS_HEADING} !normal-case [text-wrap:pretty] ![font-size:clamp(40px,5.3vw,88px)] !leading-[1.04] !tracking-[-0.02em] max-md:![font-size:clamp(44px,12.5vw,60px)]`
const PARA_CLS = `${CS_PARA} [text-wrap:pretty] ![font-size:var(--type-case-body-size)] !text-[#5a5a5a] max-md:leading-[1.45] max-md:tracking-[-0.02em]`
const LABEL_CLS = "text-[16px] md:text-[20px] leading-[1.15] tracking-[-0.01em] text-black [font-family:var(--font-display)]"

// A full-viewport media screen: 20px top on desktop, so adjacent media screens sit 20px apart
const MEDIA_SCREEN =
  "w-full pt-[12px] md:pt-[16px] lg:pt-[20px] lg:h-[100dvh] lg:min-h-[640px] lg:flex lg:flex-col lg:box-border"
// Grid that stretches to fill the remaining screen height on desktop
const FILL = "lg:flex-1 lg:min-h-0"
const GAP = "gap-[12px] md:gap-[16px] lg:gap-[20px]"

const Img = (props) => <BaseImg placeholder={MEDIA_PLACEHOLDER} hideOnError {...props} />

const Fill = ({ className = "", parallax = false, ...props }) => (
  <Img parallax={parallax} className={`!absolute !inset-0 !w-full !h-full !aspect-auto ${className}`} {...props} />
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
  rootMargin = "1200px 0px",
  className = "",
  mediaClassName = "",
  imgClassName = undefined,
  mediaProps = undefined,
  parallax = false,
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

// Numbered text chapter: "01 / Brand Direction" + large title + body paragraphs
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

export default function ZhongshanCaseStudy() {
  const outletCtx = useOutletContext()
  const setHeaderLight = outletCtx?.setHeaderLight || (() => {})
  const heroFade = outletCtx?.heroFade

  const isMobile = useIsMobile()
  const ready = usePageReady()
  const heroReady = usePageHeroReady()
  const pageTransition = usePageTransition()

  const rootRef = useRef(null)
  const heroRef = useRef(null)
  const [heroLoaded, setHeroLoaded] = useState(false)

  useEffect(() => {
    setHeaderLight(false)
    window.scrollTo(0, 0)
    if (heroFade) {
      heroFade.set(1)
    }
  }, [setHeaderLight, heroFade])

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    if (!pageTransition?.isSharedEntry?.()) gsap.set("[data-hero-img]", { scale: 1.25 })
    gsap.set("[data-hero-meta]", { opacity: 0 })
  }, [pageTransition])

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

  // Hero image scales down together with the page slide-up; runs longer so it keeps settling after the slide lands
  useEffect(() => {
    if (!heroReady || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.to("[data-hero-img]", { scale: 1, duration: 2.6, ease: "power3.out", force3D: true })
    }, heroRef)
    return () => ctx.revert()
  }, [heroReady])

  // Meta row fade + unified GSAP scroll-arrow cue
  useEffect(() => {
    if (!ready || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.to("[data-hero-meta]", { opacity: 1, duration: 0.9, delay: 0.6, ease: "power2.out" })
      gsap
        .timeline({ repeat: 2, repeatDelay: 0.8 })
        .fromTo(
          "[data-scroll-arrow]",
          { y: -8, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.42, ease: "power2.out" }
        )
        .to("[data-scroll-arrow]", { y: 10, opacity: 0, duration: 0.78, ease: "power2.in" })
    }, heroRef)
    return () => ctx.revert()
  }, [ready])

  // Heavy non-critical work (idle image preload, video queue, ScrollTrigger refresh) waits until the
  // hero intro has finished, so it can't steal frames from the slide-up / scale-in.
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

  // Videos always fill (crop to) their frame, so the frame edge is the video edge and the 20px gaps
  // stay exact. Without this a video can letterbox and the white bars read as extra margin.
  const renderVideoFill = (
    src,
    alt = "",
    {
      parallax = false,
      fade = false,
      imgClassName = "object-cover",
      mediaClassName = "!object-cover",
      mediaProps = { style: { objectFit: "cover", objectPosition: "center" } },
      rootMargin = "1200px 0px",
    } = {}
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
      <section
        data-header-bg="dark"
        ref={heroRef}
        style={{ "--hero-pos-m": HERO_POS_MOBILE, "--hero-pos-d": HERO_POS_DESKTOP }}
        className="sticky top-0 z-0 w-full h-[100lvh] bg-[var(--bg-surface-dark)] overflow-hidden flex flex-col justify-end px-[var(--page-pad)] pb-[calc(max(40px,env(safe-area-inset-bottom))_+_100lvh_-_100svh)] md:pb-[calc(var(--cs-gap)_+_100lvh_-_100svh)] lg:pb-[calc(64px_+_100lvh_-_100svh)]"
      >
        <Media
          src={ASSETS.hero}
          alt="Zhongshan brand identity"
          mediaProps={{ "data-hero-img": "", ...HERO_IMG_PROPS, [FETCH_PRIORITY_KEY]: "high" }}
          className="absolute inset-0 w-full h-full object-cover [object-position:var(--hero-pos-m)] md:[object-position:var(--hero-pos-d)] z-0 will-change-transform"
        />
        <div className={CS_HERO_SCRIM} aria-hidden="true" />

        <div className={`${CONTAINER} relative z-10`}>
          <div
            data-hero-meta
            className="max-md:fixed max-md:inset-x-[var(--page-pad)] max-md:top-[max(22.3svh,calc(env(safe-area-inset-top)+88px))] md:relative flex justify-between max-md:items-start md:grid md:grid-cols-12 md:max-lg:gap-x-[16px] lg:gap-x-[20px] text-white text-[16px] sm:max-md:portrait:text-[20px] md:text-[18px] uppercase font-semibold [font-family:var(--font-display)]"
          >
            <span className="md:col-span-6 inline-flex flex-col items-start gap-[4px]">
              <span>Brand Identity</span>
              <span>3D Visuals</span>
            </span>
            <span className="max-md:hidden md:col-start-7 md:col-span-3">{HERO_YEAR}</span>
            <span className="inline-flex items-center gap-[0.4em] md:col-start-10 md:col-span-3 md:justify-self-end">
              Scroll Down
              <span data-scroll-arrow className="inline-flex">
                <ArrowDown className="w-[1.1em] h-[1.1em]" strokeWidth={2.2} aria-hidden="true" />
              </span>
            </span>
          </div>

          <div className="[container-type:inline-size] flex flex-col lg:grid lg:grid-cols-12 lg:gap-x-[20px] justify-between lg:items-end w-full min-w-0 text-white pt-0 md:pt-[100px] lg:pt-[180px]">
            <div className="max-w-[min(660px,46vw)] max-lg:max-w-none lg:max-w-none lg:col-span-5 md:max-lg:max-w-[60vw] max-lg:mb-[48px]">
              <MaskRevealText
                as="p"
                active={ready}
                mode="words"
                delay={0.25}
                stagger={0.05}
                className={`${CS_HERO_PARA} [text-wrap:pretty]`}
              >
                {HERO_TEXT}
              </MaskRevealText>
            </div>

            <MaskRevealText
              as="h1"
              mode="words"
              active={ready}
              delay={0.25}
              className="CaseH1 lg:col-start-7 lg:col-span-6 lg:-ml-[0.04em] uppercase !leading-[1.1] -my-[0.125em] whitespace-nowrap w-full max-w-full !tracking-[-0.03em] !text-[14.6cqw] lg:!text-[116px]"
            >
              {HERO_TITLE}
            </MaskRevealText>
          </div>
        </div>
      </section>

      <main className="relative z-10 w-full bg-[var(--bg-light)] px-[var(--page-pad)] max-md:overflow-x-clip">
        <div className={`${CONTAINER} flex flex-col`}>
          {/* ───────── 01 BRAND DIRECTION ───────── */}
          <Chapter
            number="01"
            label={["Brand", "Direction"]}
            title={<>Technical by nature<br />Editorial by design</>}
            paragraphs={CHAPTERS.direction}
          />

          {/* Logo animation (full screen) — built in code, loops */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[1228/624] max-md:aspect-[4/5] ${FILL}`}>
              <ZhongshanLogoAnimation background={ASSETS.logoBackground} />
            </Cell>
          </section>

          {/* Logo construction + brass detail (two-up) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <Cell className="aspect-[726/962]">
                <Fill
                  src={ASSETS.logoConstruction}
                  alt="Zhongshan logo construction"
                  parallax={false}
                  className="bg-[#1b1b1b]"
                />
              </Cell>
              <Cell className="aspect-[726/962]">
                <Fill src={ASSETS.brass} alt="Navy hang tag with foil logo" parallax={false} />
              </Cell>
            </div>
          </section>

          {/* ───────── 02 THE TYPOGRAPHY ───────── */}
          <Chapter
            number="02"
            label={["The", "Typography"]}
            title={<>Built on clarity<br />and precision</>}
            paragraphs={CHAPTERS.type}
          />

          {/* Tablet showing the type in use (full screen), built in code */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] ${FILL}`}>
              <ZhongshanTablet
                sceneSrc={ASSETS.tabletScene}
                planSrc={ASSETS.tabletPlan}
                logoSrc={ASSETS.tabletLogo}
                alt="Tablet showing Zhongshan: Sourcing Simplified"
              />
            </Cell>
          </section>

          {/* Inter type specimen | product books (two-up) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <Cell className="aspect-[726/962]">
                <Fill src={ASSETS.font} alt="Inter Variable type specimen" parallax={false} />
              </Cell>
              <Cell className="aspect-[726/962]">
                <Fill src={ASSETS.book} alt="Stack of teal Zhongshan product books" parallax={false} />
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
                columns={ZHONGSHAN_PALETTE}
                backgroundSrc={ASSETS.colorTexture}
                backgroundAlt=""
                backgroundColor="#0F192B"
                fontFamily={PALETTE_FONT}
                ariaLabel="Zhongshan colour palette"
              />
            </Cell>
          </section>

          {/* Hard hat | material samples (two-up) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <Cell className="aspect-[726/962]">
                <Fill src={ASSETS.hardhat} alt="Worker in a branded Zhongshan hard hat" parallax={false} />
              </Cell>
              <Cell className="aspect-[726/962]">
                <Fill src={ASSETS.colorTexture2} alt="Material samples in grey, wood and blue" parallax={false} />
              </Cell>
            </div>
          </section>

          {/* ───────── 04 BRAND EXPRESSION ───────── */}
          <Chapter
            number="04"
            label={["Brand", "Expression"]}
            title={<>Bringing it to life<br />with warmth<br />and legacy</>}
            paragraphs={CHAPTERS.expression}
          />

          {/* Display screen (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] ${FILL}`}>
              <Fill src={ASSETS.screen} alt="Display screen: Sourcing without the guesswork" />
            </Cell>
          </section>

          {/* Poster + flyer (two-up) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <Cell className="aspect-[3/4] md:aspect-[726/962]">
                <Fill src={ASSETS.poster} alt="Poster: A home is only as good as its details" />
              </Cell>
              <Cell className="aspect-[3/4] md:aspect-[726/962]">
                <Fill src={ASSETS.flyer} alt="Brochure on stone material samples" />
              </Cell>
            </div>
          </section>

          {/* Catalogues (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] max-md:aspect-[1/1] ${FILL}`}>
              <Fill src={ASSETS.cardboard} alt="Zhongshan catalogues" />
            </Cell>
          </section>

          {/* Branded boxes + cargo truck (two-up) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <Cell className="aspect-[3/4] md:aspect-[726/962]">
                <Fill src={ASSETS.boxes} alt="Branded boxes in a warehouse" />
              </Cell>
              <Cell className="aspect-[3/4] md:aspect-[726/962]">
                <Fill src={ASSETS.cargo} alt="Zhongshan cargo truck" />
              </Cell>
            </div>
          </section>

          {/* Folder (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] max-md:aspect-[1/1] ${FILL}`}>
              <Fill src={ASSETS.folder} alt="Person carrying a Zhongshan folder" />
            </Cell>
          </section>

          {/* ───────── 05 3D VISUALS ───────── */}
          <Chapter
            number="05"
            label={["3D", "Visuals"]}
            title={<>Making the<br />possibilities tangible</>}
            paragraphs={CHAPTERS.visuals}
          />

          {/* Construction hoarding with interior renders (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] max-md:aspect-[1/1] ${FILL}`}>
              <Fill src={ASSETS.construction} alt="Construction hoarding with interior renders" />
            </Cell>
          </section>

          {/* Wall panel + tiles (two-up) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <Cell className="aspect-[3/4] md:aspect-[726/962]">
                <Fill src={ASSETS.wallPanel} alt="3D render of a wall panel" />
              </Cell>
              <Cell className="aspect-[3/4] md:aspect-[726/962]">
                {/* The tiles video has thin blank margins baked into its left/right edges; a 5% scale crops them
                    so the video reaches the frame edges and the 20px gap stays exact. */}
                {renderVideoFill(ASSETS.tiles, "3D render of tiles", {
                  mediaClassName: "!object-cover scale-[1.05]",
                })}
              </Cell>
            </div>
          </section>

          {/* Isometric floorplan (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] ${FILL}`}>
              {renderVideoFill(ASSETS.floorplan, "Isometric floorplan render")}
            </Cell>
          </section>

          {/* Doors (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] max-md:aspect-[1/1] ${FILL}`}>
              <Fill src={ASSETS.doors} alt="Zhongshan doors render" />
            </Cell>
          </section>

          {/* Kitchen + bathroom (two-up) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <Cell className="aspect-[3/4] md:aspect-[726/962]">
                <Fill src={ASSETS.kitchen} alt="Kitchen render" />
              </Cell>
              <Cell className="aspect-[3/4] md:aspect-[726/962]">
                <Fill src={ASSETS.bathroom} alt="Bathroom render" />
              </Cell>
            </div>
          </section>

          {/* Living room + Back / Next share the final screen */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[475/270] md:aspect-[3/2] max-md:aspect-[1/1] ${FILL}`}>
              <Fill src={ASSETS.living} alt="Zhongshan living room render" />
            </Cell>
            <div className="shrink-0">
              <NextProject current="zhongshan" />
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}