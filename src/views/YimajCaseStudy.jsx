// src/pages/YimajCaseStudy.jsx
//
// Yimaj rebuilt on the Weyra / Origen layout system: full-viewport media screens with 20px gaps,
// numbered text chapters on a 12-col grid.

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
import { useIsMobile } from "../components/MobileImageGroups"
import { Img as BaseImg, Media, isVideo, HERO_IMG_PROPS } from "../components/CaseStudyMedia"
import { FETCH_PRIORITY_KEY } from "../lib/loadingHints"
import { useIdlePreload } from "../lib/mediaPreload"
import { useCaseStudyReveal, prefersReducedMotion } from "../lib/useCaseStudyReveal"
import { useQueuedVideoIndices, useVideoShouldLoad } from "../lib/useCaseStudyVideoLoad"

import { CS_HEADING, CS_PARA, CS_HERO_PARA, CS_HERO_SCRIM } from "../lib/caseStudyStyles.js"

gsap.registerPlugin(ScrollTrigger)

/*
  FULL-SCREEN LAYOUT SYSTEM (same as Weyra / Origen)
  On desktop every section fills the viewport (100dvh) with a 20px gap between media sections
  (horizontal padding comes from --page-pad on <main>, vertical spacing from lg:pt-[20px]).
  Text chapters sit on a 12-col grid: label in cols 1–4, title from col 5, body from col 7.
*/

const HERO_POS_MOBILE = "35% 30%"
const HERO_POS_DESKTOP = "50% 50%"

const HERO_TITLE = "Yimaj"
const HERO_YEAR = "Completed 2025"
const HERO_TEXT =
  "Designing the brand identity and 3D visuals that resulted in 62 Million in sales before a single brick was laid."

// Order matters: videos are queued in the order they appear on the page.
const ASSETS = {
  hero: "/yimaj-hero.jpg",
  logoAnimation: "/yimaj-logo.webm",
  brochure: "/yimaj-brochure.jpg",
  typeApplied: "/yimaj-typeapplied.jpg",
  socials: "/yimaj-socials.webm",
  typeSpecimen: "/yimaj-type.jpg",
  colorCard: "/yimaj-color-card.jpg",
  living: "/yimaj-living.jpg",
  bedroom: "/yimaj-bedroom.jpg",
  kitchen: "/yimaj-kitchen.jpg",
  pool: "/yimaj-swimming.jpg",
  courtyard: "/yimaj-courtyard.jpg",
  football: "/yimaj-basketball.jpg",
  exterior: "/yimaj-exterior.jpg",
  iphone: "/yimaj-iphone.jpg",
  bag: "/yimaj-wood.jpg",
  wayfinding: "/yimaj-wayfinding.jpg",
  businessCard: "/yimaj-buisnesscard.jpg",
  logoPin: "/yimaj-bag.jpg",
  poster: "/yimaj-poster.jpg",
  folder: "/yimaj-folder.jpg",
  keytag: "/yimaj-keychain.jpg",
  presentation: "/yimaj-presentation.jpg",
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

// Colour palette for <PaletteSwatches /> — three columns of two swatches, then a gradient column.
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

const MEDIA_PLACEHOLDER = "bg-[#ece7df]"

const CONTAINER = "w-full max-w-[1680px] mx-auto"

// Chapter typography (sentence case, large, tight), identical to Weyra / Origen
const TITLE_CLS = `${CS_HEADING} !normal-case [text-wrap:pretty] ![font-size:clamp(40px,5.3vw,88px)] !leading-[1.04] !tracking-[-0.02em] max-md:![font-size:clamp(44px,12.5vw,60px)]`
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

// Numbered text chapter: "01 / The Symbol" + large title + body paragraphs
// Desktop: staggered diagonal — label top-left, headline mid-left (stepped in), body bottom-right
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

  // Hero image scales down together with the page slide-up
  useEffect(() => {
    if (!heroReady || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.to("[data-hero-img]", { scale: 1, duration: 2.6, ease: "power3.out", force3D: true })
    }, heroRef)
    return () => ctx.revert()
  }, [heroReady])

  // Meta row fade + scroll-arrow cue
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

  // Heavy non-critical work waits until the hero intro has finished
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
    <div ref={rootRef} data-page-transition="" className="w-full min-h-screen bg-[var(--bg-light)] text-[var(--text-light-primary)]">
      {/* HERO */}
      <section
        data-header-bg="dark"
        ref={heroRef}
        style={{ "--hero-pos-m": HERO_POS_MOBILE, "--hero-pos-d": HERO_POS_DESKTOP }}
        className="sticky top-0 z-0 w-full h-[100dvh] bg-[var(--bg-surface-dark)] overflow-hidden flex flex-col justify-end px-[var(--page-pad)] pb-[max(40px,env(safe-area-inset-bottom))] md:pb-[var(--cs-gap)] lg:pb-[64px]"
      >
        <Media
          src={ASSETS.hero}
          alt="Yimaj Heights lobby interior"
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

          <div className="[container-type:inline-size] flex flex-col lg:grid lg:grid-cols-12 lg:gap-x-[20px] justify-between lg:items-end w-full text-white pt-0 md:pt-[100px] lg:pt-[180px]">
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
              className="CaseH1 lg:col-start-7 lg:col-span-6 lg:justify-self-start lg:-ml-[0.04em] uppercase !leading-[1.1] -my-[0.125em] whitespace-nowrap max-lg:tracking-[-0.02em] max-lg:text-[clamp(2.5rem,22cqw,7.5rem)]"
            >
              {HERO_TITLE}
            </MaskRevealText>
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
                // No parallax shift on mobile. The frame is taller there (4:5), so the video is
                // cropped from the centre (the sign sits in the middle) instead of letterboxed.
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

          {/* Left: welcome signage over social stories | Right: type specimen (full height) */}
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
                <Fill
                  src={ASSETS.typeSpecimen}
                  alt="Switzer Variable and Snell Roundhand type specimen"
                  parallax={false}
                  fade
                  imgClassName="object-cover"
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

          {/* Guidelines booklet | wayfinding signpost (same height) */}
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

          {/* iPhone + wayfinding (two-up) */}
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

          {/* Logo in brushed metal + leather key tag (two-up) */}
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
            <div className="shrink-0">
              <NextProject current="yimaj" />
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}