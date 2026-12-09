// src/views/ZhongshanCaseStudy.jsx
//
// Zhongshan rebuilt on the Yimaj / Weyra / Origen layout system: full-viewport media screens with
// 20px gaps, numbered text chapters on a 12-col grid, animated PaletteSwatches colour section.
// The hero is unchanged. The Inter specimen is now live type (TypeSpecimen) over a texture-only
// background, so it can never be cropped.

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

const HERO_POS_MOBILE = "50% 30%"
const HERO_POS_DESKTOP = "50% 50%"

const HERO_TITLE = "Zhongshan"
const HERO_YEAR = "Completed 2025"
const HERO_TEXT =
  "Turning the complexity of sourcing an entire building into a refined architectural brand that feels clear, tangible and trustworthy."

// Order matters: videos are queued in the order they appear on the page.
const ASSETS = {
  hero: "/zhongshan-house.webp",
  logoBackground: "/zhongshan-background.webp",
  logoConstruction: "/zhongshan-logo-construction.webp",
  brass: "/zhongshan-brass.webp",
  tabletScene: "/zhongshan-type-tablet.webp",
  tabletPlan: "/zhongshan-floorplan.webp",
  tabletLogo: "/zhongshan-logo.svg",
  fontBg: "/zhongshan-type-background.webp", // texture ONLY, no text baked in (type is live, see TypeSpecimen)
  book: "/zhongshan-book.webp",
  colorTexture: "/zhongshan-color-texture.webp",
  colorTexture2: "/zhongshan-color-texture2.webp",
  hardhat: "/zhongshan-hardhat.webp",
  screen: "/zhongshan-screen.webp",
  poster: "/zhongshan-poster.webp",
  flyer: "/zhongshan-flyer.webp",
  cardboard: "/zhongshan-cardboard.webp",
  boxes: "/zhongshan-boxes.webp",
  cargo: "/zhongshan-cargo.webp",
  folder: "/zhongshan-folder.webp",
  construction: "/zhongshan-construction.webp",
  wallPanel: "/zhongshan-wall-panel.webp",
  tiles: "/zhongshan-tiles.webm",
  floorplan: "/zhongshan-floorplan.webm",
  doors: "/zhongshan-doors.webp",
  kitchen: "/zhongshan-kitchen.webp",
  bathroom: "/zhongshan-bathroom.webp",
  living: "/zhongshan-living.webp",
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

const ZHONGSHAN_SPECIMEN_FONTS = [
  {
    label: "Primary font",
    nameLines: ["Inter", "Variable"],
    glyph: "Aa",
    fontFamily: PALETTE_FONT,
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

const Fill = ({ className = "", parallax = false, ...props }) => (
  <Img parallax={parallax} className={`!absolute !inset-0 !w-full !h-full !aspect-auto ${className}`} {...props} />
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

  useEffect(() => {
    if (!heroReady || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.to("[data-hero-img]", { scale: 1, duration: 2.6, ease: "power3.out", force3D: true })
    }, heroRef)
    return () => ctx.revert()
  }, [heroReady])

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
        className="sticky top-0 z-0 w-full h-[100lvh] bg-[var(--bg-surface-dark)] overflow-hidden flex flex-col justify-end px-[var(--page-pad)] pb-[calc(max(40px,calc(env(safe-area-inset-bottom)_+_24px))_+_100lvh_-_100svh)] md:pb-[calc(var(--cs-gap)_+_100lvh_-_100svh)] lg:pb-[calc(64px_+_100lvh_-_100svh)]"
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
              className="CaseH1 lg:col-start-7 lg:col-span-6 lg:justify-self-start lg:-ml-[0.04em] uppercase !leading-[1.1] -my-[0.125em] whitespace-nowrap w-full max-w-full !tracking-[-0.03em] !text-[14.6cqw] lg:!text-[116px]"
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

          {/* Inter type specimen (live type) | product books (two-up) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] ${GAP} ${FILL}`}>
              <Cell className="aspect-[726/962]">
                <TypeSpecimen
                  background={ASSETS.fontBg}
                  backgroundColor="#1b1b1b"
                  ariaLabel="Inter Variable type specimen"
                  fonts={ZHONGSHAN_SPECIMEN_FONTS}
                  labelTop="14cqh"
                  glyphBottom="5cqh"
                  nameSize="min(6.4cqw, 5cqh)"
                  glyphSize="min(60cqw, 43cqh)"
                />
              </Cell>
              <Cell className="aspect-[726/962]">
                <Fill
                  src={ASSETS.book}
                  alt="Stack of teal Zhongshan product books"
                  parallax={false}
                  imgClassName="object-[100%_50%]"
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
            <div className="shrink-0 max-lg:pb-[env(safe-area-inset-bottom)]">
              <NextProject current="zhongshan" />
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}