// src/pages/OrigenCaseStudy.jsx
//
// Origen rebuilt on the Weyra layout system: full-viewport media screens with 20px gaps,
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

const HERO_TEXT =
  "Designing Origen’s brand identity and packaging to stand out with a distinctive, premium look in Spain’s sea of minimalist coffee brands."

// Order matters: videos are queued in the order they appear on the page.
const ASSETS = {
  hero: "/origen-hero.webp",
  beans: "/origen-logo 2.mp4",
  construction1: "/origen-logo-constuction 1.webp",
  construction2: "/origen-logo-constuction 2.webp",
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
    { parallax = true, fade = false, imgClassName = undefined, mediaClassName = "", rootMargin = "1200px 0px" } = {}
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
      <section
        data-header-bg="dark"
        ref={heroRef}
        style={{ "--hero-pos-m": HERO_POS_MOBILE, "--hero-pos-d": HERO_POS_DESKTOP }}
        className="sticky top-0 z-0 w-full h-[100dvh] bg-[var(--bg-surface-dark)] overflow-hidden flex flex-col justify-end px-[var(--page-pad)] pb-[max(40px,env(safe-area-inset-bottom))] md:pb-[var(--cs-gap)] lg:pb-[64px]"
      >
        <Media
          src={ASSETS.hero}
          alt=""
          mediaProps={{ "data-hero-img": "", ...HERO_IMG_PROPS, [FETCH_PRIORITY_KEY]: "high" }}
          className="absolute inset-0 w-full h-full object-cover [object-position:var(--hero-pos-m)] md:[object-position:var(--hero-pos-d)] z-0 will-change-transform"
        />
        <div className={CS_HERO_SCRIM} aria-hidden="true" />

        <div className={`${CONTAINER} relative z-10`}>
          <div
            data-hero-meta
            className="max-md:fixed max-md:inset-x-[var(--page-pad)] max-md:top-[max(22.3svh,calc(env(safe-area-inset-top)+88px))] md:relative flex justify-between max-md:items-start md:grid md:grid-cols-12 md:max-lg:gap-x-[16px] lg:gap-x-[20px] text-white text-[16px] sm:max-md:portrait:text-[20px] md:text-[18px] uppercase font-semibold [font-family:var(--font-display)]"
          >
            <span className="md:col-span-6">Brand Identity</span>
            <span className="max-md:hidden md:col-start-7 md:col-span-3">Completed 2025</span>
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
              className="CaseH1 lg:col-start-7 lg:col-span-6 lg:justify-self-start lg:-ml-[0.04em] uppercase !leading-[1.1] -my-[0.125em] whitespace-nowrap max-lg:tracking-[-0.02em] max-lg:text-[clamp(2.5rem,18cqw,7.5rem)]"
            >
              Origen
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
            title={<>Tradition<br />made functional</>}
            paragraphs={CHAPTERS.symbol}
          />

          {/* Beans logo animation (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] max-md:aspect-[4/3] ${FILL}`}>
              {renderVideoFill(ASSETS.beans, "", {
                rootMargin: "1400px 0px",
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
            <Cell className={`aspect-[3/2] max-md:aspect-[1/1] ${FILL}`}>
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
            <Cell className={`aspect-[4/3] max-md:aspect-[3/4] ${FILL}`}>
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
            title={<>From the source, <br />with character</>}
            paragraphs={CHAPTERS.expression}
          />

          {/* Mountain (full screen) */}
          <section data-header-bg="light" className={MEDIA_SCREEN}>
            <Cell className={`aspect-[3/2] max-md:aspect-[1/1] ${FILL}`}>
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
            <Cell className={`aspect-[3/2] max-md:aspect-[1/1] ${FILL}`}>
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
            <Cell className={`aspect-[475/270] md:aspect-[3/2] max-md:aspect-[1/1] ${FILL}`}>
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