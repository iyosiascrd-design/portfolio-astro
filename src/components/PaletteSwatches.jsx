// src/components/PaletteSwatches.jsx
//
// Animated colour-palette card. Columns of swatches rise over a background image one after
// another, hold, then leave through the top. Loops while on screen, pauses off screen.
// Fills its parent (absolute inset-0), so put it inside a positioned box with a size.
//
// On mobile (below `mobileQuery`) the columns are flattened into full-width horizontal bands:
// name on the left, hex on the right, in a fixed readable size. Bands sweep in from the right
// one after another (top → bottom), hold, then leave to the left. Give the card a tall-ish
// aspect on mobile so every band gets ~36px+ of height.
//
// Usage:
//   <PaletteSwatches
//     columns={[
//       [{ name: "Dark Green", hex: "#0B2316", rgb: "11, 35, 22", cmyk: "79, 56, 76, 76", ink: "#D9F5C9" }, …],
//       …
//     ]}
//     backgroundSrc="/flags.jpg"
//   />
//
// Each column is an array of swatches stacked top to bottom (any count per column).
// `ink` is the text colour on that swatch; `rgb` and `cmyk` are optional (desktop only).
//
// A swatch can also be a gradient that carries several labels:
//   { gradient: "linear-gradient(to bottom, #F5F4BE 0%, #C37337 43%, #050505 100%)",
//     stops: [{ name: "Lemon Green", hex: "#F5F4BE", top: "5.5%", ink: "#2B1D15" }, …] }
// `top` is where the label sits down the swatch on desktop (any CSS length / percentage).
// On mobile the gradient becomes a single left → right band labelled "Gradient".

import React, { useLayoutEffect, useRef, useState, useEffect } from "react"
import gsap from "gsap"
import { prefersReducedMotion } from "../lib/useCaseStudyReveal"

const DEFAULT_FONT = "'Acumin Variable Concept', 'acumin-variable', system-ui, sans-serif"
const DEFAULT_MOBILE_QUERY = "(max-width: 767px)"

// True while the viewport matches `query`. Starts with the right value on the client so the
// first paint already uses the correct layout.
function useMatchMedia(query) {
  const [matches, setMatches] = useState(() =>
    typeof window !== "undefined" && window.matchMedia ? window.matchMedia(query).matches : false
  )
  useEffect(() => {
    if (!window.matchMedia) return
    const mq = window.matchMedia(query)
    const onChange = () => setMatches(mq.matches)
    onChange()
    mq.addEventListener("change", onChange)
    return () => mq.removeEventListener("change", onChange)
  }, [query])
  return matches
}

// ---------- Desktop: columns ----------

function Swatch({ name, hex, rgb, cmyk, ink = "#000", fontFamily }) {
  return (
    <div
      className="relative flex-1 min-h-0"
      style={{ backgroundColor: hex, color: ink, padding: "6.3cqh 3.5cqw" }}
    >
      <div
        style={{
          // Scales with the card width (17px on a 1652px-wide card)
          fontSize: "max(8px, 1.05cqw)",
          lineHeight: 1.3,
          letterSpacing: "-0.005em",
          fontFamily,
          fontWeight: 400,
        }}
      >
        <div>{name}</div>
        <div style={{ marginTop: "1.3em" }}>HEX CODE {hex}</div>
        {rgb && <div>RGB ({rgb})</div>}
        {cmyk && <div>CMYK ({cmyk})</div>}
      </div>
    </div>
  )
}

// Gradient swatch: one colour ramp with a name + hex label at each stop
function GradientSwatch({ gradient, stops = [], fontFamily }) {
  return (
    <div className="relative flex-1 min-h-0" style={{ background: gradient }}>
      {stops.map((s) => (
        <div
          key={`${s.name}-${s.hex}`}
          style={{
            position: "absolute",
            top: s.top,
            left: "3.5cqw",
            color: s.ink ?? "#000",
            fontSize: "max(8px, 1.05cqw)",
            lineHeight: 1.3,
            letterSpacing: "-0.005em",
            fontFamily,
            fontWeight: 400,
          }}
        >
          <div>{s.name}</div>
          <div style={{ marginTop: "1.3em" }}>HEX CODE {s.hex}</div>
        </div>
      ))}
    </div>
  )
}

// ---------- Mobile: horizontal bands ----------

const BAND_TEXT = {
  // Compact label size: ~11px at 350px card width, never below 10px or above 13px
  fontSize: "clamp(10px, 3.1cqw, 13px)",
  lineHeight: 1.2,
  letterSpacing: "-0.005em",
  fontWeight: 400,
}

function BandLabel({ name, hex, ink = "#000", fontFamily }) {
  return (
    <div
      className="flex flex-1 min-h-0 items-center justify-between gap-[12px]"
      style={{ color: ink, padding: "0 4.5cqw", fontFamily, ...BAND_TEXT }}
    >
      <span className="min-w-0 truncate">{name}</span>
      <span className="shrink-0 whitespace-nowrap tabular-nums">{hex}</span>
    </div>
  )
}

function Band({ name, hex, ink = "#000", fontFamily }) {
  return (
    <div
      data-swatch-anim
      className="flex flex-1 min-h-0 will-change-transform"
      /* the 1px shadow tucks under the next row so fractional row heights leave no hairline seam */
      style={{ backgroundColor: hex, boxShadow: `0 1px 0 ${hex}` }}
    >
      <BandLabel name={name} hex={hex} ink={ink} fontFamily={fontFamily} />
    </div>
  )
}

// Gradient on mobile: its stops repeat colours already listed in the bands above, so it is
// shown as ONE band with the ramp running left → right and a single "Gradient" label.
// (Set `mobileLabel` on the swatch to change the text.)
function GradientBand({ gradient, stops = [], mobileLabel = "Gradient", fontFamily }) {
  const horizontal = gradient
    .replace(/to bottom/g, "to right")
    .replace(/\b180deg\b/g, "90deg")
  return (
    <div
      data-swatch-anim
      className="flex flex-1 min-h-0 will-change-transform"
      style={{ background: horizontal }}
    >
      <div
        className="flex flex-1 min-h-0 items-center"
        style={{ color: stops[0]?.ink ?? "#000", padding: "0 4.5cqw", fontFamily, ...BAND_TEXT }}
      >
        <span>{mobileLabel}</span>
      </div>
    </div>
  )
}

export default function PaletteSwatches({
  columns,
  backgroundSrc,
  backgroundAlt = "",
  backgroundColor = "#4a8fe0",
  fontFamily = DEFAULT_FONT,
  ariaLabel = "Colour palette",
  mobileQuery = DEFAULT_MOBILE_QUERY, // below this the palette becomes horizontal bands
  // Timing (seconds)
  duration = 0.9, // each column's slide in / out
  stagger = 0.1, // delay between columns (left → right)
  hold = 2.4, // palette fully on screen
  pause = 0.6, // background visible between loops
  visibleAmount = 0.25, // share of the card on screen before it starts (0–1)
  className = "",
}) {
  const rootRef = useRef(null)
  const isMobile = useMatchMedia(mobileQuery)

  // Layout effect so the swatches are placed off screen before the first paint (no flash)
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    const items = root.querySelectorAll(isMobile ? "[data-swatch-anim]" : "[data-swatch-col]")
    if (!items.length) return

    // Desktop columns move vertically; mobile bands sweep in from the right, out to the left
    const axis = isMobile ? "xPercent" : "yPercent"
    const resetAxis = isMobile ? "x" : "y"
    const from = 101
    const to = isMobile ? -101 : -101

    // Reduced motion: just show the palette
    if (prefersReducedMotion()) {
      gsap.set(items, { x: 0, y: 0, xPercent: 0, yPercent: 0 })
      return
    }

    // With many bands, keep the whole cascade to roughly 0.9s
    const step = isMobile ? Math.min(stagger, 0.9 / items.length) : stagger

    let tl
    const ctx = gsap.context(() => {
      // Only the percent axis moves the items; x / y stay 0 so nothing gets stuck part way
      gsap.set(items, { x: 0, y: 0, xPercent: 0, yPercent: 0, [axis]: from })

      // Loop: items arrive one after another → hold → leave one after another
      // → background shows briefly → repeat
      tl = gsap.timeline({ paused: true, repeat: -1, repeatDelay: pause })
      tl.fromTo(
        items,
        { [axis]: from },
        { [axis]: 0, duration, ease: "power3.inOut", stagger: step, immediateRender: false }
      ).to(items, { [axis]: to, duration, ease: "power3.inOut", stagger: step }, `+=${hold}`)
    }, root)

    // Play while on screen, pause when it leaves. IntersectionObserver works with any
    // scroller (window, a scrolling container, Lenis/smooth-scroll), unlike ScrollTrigger.
    if (!("IntersectionObserver" in window)) {
      tl.play()
      return () => ctx.revert()
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (!tl.isActive()) tl.restart()
        } else {
          tl.pause()
        }
      },
      { threshold: visibleAmount }
    )
    io.observe(root)

    return () => {
      io.disconnect()
      ctx.revert()
    }
  }, [columns, isMobile, duration, stagger, hold, pause, visibleAmount])

  // Mobile: flatten every column into one stack of bands, left column first
  const bands = isMobile ? columns.flat() : null

  return (
    <div
      ref={rootRef}
      data-reveal="wipe"
      className={`absolute inset-0 overflow-hidden ${className}`}
      style={{ containerType: "size", backgroundColor }}
    >
      {backgroundSrc && (
        <img
          src={backgroundSrc}
          alt={backgroundAlt}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}

      {isMobile ? (
        <div className="absolute inset-0 flex flex-col" role="img" aria-label={ariaLabel}>
          {bands.map((s, j) =>
            s.gradient ? (
              <GradientBand key={`gradient-${j}`} {...s} fontFamily={fontFamily} />
            ) : (
              <Band key={`${s.name}-${s.hex}-${j}`} {...s} fontFamily={fontFamily} />
            )
          )}
          {/* Hairline frame: keeps a near-white gradient end (Platinum, Lemon Green) from
              melting into a white page and reading as a gap */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{ boxShadow: "inset 0 0 0 1px rgba(0, 0, 0, 0.14)" }}
          />
        </div>
      ) : (
        <div
          className="absolute inset-0 grid"
          style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
          role="img"
          aria-label={ariaLabel}
        >
          {columns.map((col, i) => (
            <div
              key={i}
              data-swatch-col
              className="flex flex-col h-full will-change-transform"
            >
              {col.map((s, j) =>
                s.gradient ? (
                  <GradientSwatch key={`gradient-${j}`} {...s} fontFamily={fontFamily} />
                ) : (
                  <Swatch key={`${s.name}-${s.hex}`} {...s} fontFamily={fontFamily} />
                )
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}