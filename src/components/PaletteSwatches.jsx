// src/components/PaletteSwatches.jsx
//
// Animated colour-palette card. Columns of swatches rise over a background image one after
// another, hold, then leave through the top. Loops while on screen, pauses off screen.
// Fills its parent (absolute inset-0), so put it inside a positioned box with a size.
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
// `ink` is the text colour on that swatch; `rgb` and `cmyk` are optional.
//
// A swatch can also be a gradient that carries several labels:
//   { gradient: "linear-gradient(to bottom, #F5F4BE 0%, #C37337 43%, #050505 100%)",
//     stops: [{ name: "Lemon Green", hex: "#F5F4BE", top: "5.5%", ink: "#2B1D15" }, …] }
// `top` is where the label sits down the swatch (any CSS length / percentage).

import React, { useLayoutEffect, useRef } from "react"
import gsap from "gsap"
import { prefersReducedMotion } from "../lib/useCaseStudyReveal"

const DEFAULT_FONT = "'Acumin Variable Concept', 'acumin-variable', system-ui, sans-serif"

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

export default function PaletteSwatches({
  columns,
  backgroundSrc,
  backgroundAlt = "",
  backgroundColor = "#4a8fe0",
  fontFamily = DEFAULT_FONT,
  ariaLabel = "Colour palette",
  // Timing (seconds)
  duration = 0.9, // each column's slide in / out
  stagger = 0.1, // delay between columns (left → right)
  hold = 2.4, // palette fully on screen
  pause = 0.6, // background visible between loops
  visibleAmount = 0.25, // share of the card on screen before it starts (0–1)
  className = "",
}) {
  const rootRef = useRef(null)

  // Layout effect so the columns are placed off screen before the first paint (no flash)
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    const cols = root.querySelectorAll("[data-swatch-col]")

    // Reduced motion: just show the palette
    if (prefersReducedMotion()) {
      gsap.set(cols, { y: 0, yPercent: 0 })
      return
    }

    let tl
    const ctx = gsap.context(() => {
      // Only yPercent moves the columns; y stays 0 so nothing gets stuck part way
      gsap.set(cols, { y: 0, yPercent: 101 })

      // Loop: columns rise one after another → hold → leave through the top one after another
      // → background shows briefly → repeat
      tl = gsap.timeline({ paused: true, repeat: -1, repeatDelay: pause })
      tl.fromTo(
        cols,
        { yPercent: 101 },
        { yPercent: 0, duration, ease: "power3.inOut", stagger, immediateRender: false }
      ).to(cols, { yPercent: -101, duration, ease: "power3.inOut", stagger }, `+=${hold}`)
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
  }, [columns, duration, stagger, hold, pause, visibleAmount])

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
    </div>
  )
}