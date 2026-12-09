// src/components/OrigenTypeSpecimen.jsx
//
// Live-type specimen card for Origen (Cormorant Garamond + DM Sans), 726 × 962 frame,
// scaled to fit its parent.
// Looping clip-mask reveal: every line slides up out of its own mask, staggered top to bottom,
// while the divider rule draws in from the left; it holds, then the lines slide out through the
// top in the same order and the rule retracts to the right. Plays while on screen.
//
// Fonts: both families must be loaded by the site (Google Fonts / self-hosted), or the
// fallbacks below are shown.

import React, { useLayoutEffect, useRef } from "react"
import gsap from "gsap"
import { prefersReducedMotion } from "../lib/useCaseStudyReveal"

const DISPLAY_FONT = "'Cormorant Garamond', 'Cormorant', Georgia, 'Times New Roman', serif"
const TEXT_FONT = "'DM Sans', system-ui, sans-serif"

const SPEC_BG = "#F3F1E1"
const SPEC_INK = "#4E5028"

const u = (n) => `calc(var(--u) * ${n})`

// Clip mask for one line. The extra bottom padding (cancelled by a negative margin)
// keeps descenders from being cut off by the mask.
function Line({ children, style }) {
  return (
    <span
      className="block overflow-hidden"
      style={{ paddingBottom: "0.14em", marginBottom: "-0.14em" }}
    >
      <span data-spec-line className="block will-change-transform" style={style}>
        {children}
      </span>
    </span>
  )
}

// 2px divider that draws in from the left
function Rule({ color }) {
  return (
    <span
      data-spec-rule
      aria-hidden="true"
      className="block w-full h-[2px] origin-left"
      style={{ backgroundColor: color }}
    />
  )
}

export default function OrigenTypeSpecimen({
  className = "",
  background = SPEC_BG,
  ink = SPEC_INK,
  // Animation (seconds)
  duration = 1, // each line's slide in / out
  stagger = 0.06, // delay between lines (top → bottom)
  hold = 2.4, // text fully visible
  pause = 0.5, // empty card between loops
  visibleAmount = 0.25, // share of the card on screen before it starts (0–1)
}) {
  const rootRef = useRef(null)
  const ruleColor = `color-mix(in srgb, ${ink} 45%, transparent)`

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    if (prefersReducedMotion()) return

    let tl
    const ctx = gsap.context(() => {
      const lines = gsap.utils.toArray("[data-spec-line]")
      const rules = gsap.utils.toArray("[data-spec-rule]")

      // Hidden state is set before first paint, so nothing flashes
      gsap.set(lines, { yPercent: 115, rotate: 3, transformOrigin: "0% 0%" })
      gsap.set(rules, { scaleX: 0, transformOrigin: "0% 50%" })

      // Loop: lines rise out of their masks → hold → lines leave through the top of their
      // masks in the same order → short empty beat → repeat
      tl = gsap.timeline({ paused: true, repeat: -1, repeatDelay: pause })

      tl
        // IN
        .fromTo(
          lines,
          { yPercent: 115, rotate: 3 },
          { yPercent: 0, rotate: 0, duration, ease: "expo.out", stagger, immediateRender: false },
          0
        )
        .fromTo(
          rules,
          { scaleX: 0, transformOrigin: "0% 50%" },
          { scaleX: 1, duration: duration * 1.2, ease: "expo.inOut", stagger: 0.2, immediateRender: false },
          0.1
        )
        // OUT
        .addLabel("out", `+=${hold}`)
        .to(lines, { yPercent: -115, rotate: -3, duration: duration * 0.8, ease: "expo.in", stagger }, "out")
        .set(rules, { transformOrigin: "100% 50%" }, "out")
        .to(rules, { scaleX: 0, duration: duration * 0.9, ease: "expo.inOut", stagger: 0.2 }, "out+=0.1")
    }, root)

    // Play while the card is on screen, pause when it leaves. IntersectionObserver works with
    // any scroller (window, a scrolling container, Lenis/smooth-scroll), unlike ScrollTrigger.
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
  }, [duration, stagger, hold, pause, visibleAmount])

  return (
    <div
      ref={rootRef}
      data-reveal="wipe"
      className={`absolute inset-0 overflow-hidden ${className}`}
      style={{ backgroundColor: background, containerType: "size" }}
    >
      <div
        className="absolute inset-0 flex flex-col justify-between"
        style={{
          "--u": "min(calc(100cqw / 726), calc(100cqh / 962))",
          padding: `${u(40)} ${u(44)} ${u(52)}`,
          color: ink,
          fontFamily: TEXT_FONT,
          textAlign: "left",
          WebkitFontSmoothing: "antialiased",
          MozOsxFontSmoothing: "grayscale",
        }}
      >
        {/* Top: Primary Font (Cormorant Garamond) */}
        <div className="flex flex-col">
          <Line style={{ fontSize: u(16), fontWeight: 600, lineHeight: 1.2 }}>Primary Font</Line>

          <div style={{ marginTop: u(56) }}>
            <Line
              style={{
                fontFamily: DISPLAY_FONT,
                fontSize: u(66),
                fontWeight: 500,
                lineHeight: 1.05,
                letterSpacing: "-0.01em",
                whiteSpace: "nowrap",
              }}
            >
              Cormorant Garamond
            </Line>
          </div>

          <div style={{ marginTop: u(104) }}>
            <Line
              style={{
                fontFamily: DISPLAY_FONT,
                fontSize: u(168),
                fontWeight: 500,
                lineHeight: 0.95,
                letterSpacing: "-0.02em",
                whiteSpace: "nowrap",
              }}
            >
              AaBbCc
            </Line>
          </div>
        </div>

        {/* Center divider */}
        <Rule color={ruleColor} />

        {/* Bottom: Secondary Font (DM Sans) */}
        <div className="flex flex-col">
          <Line style={{ fontSize: u(16), fontWeight: 600, lineHeight: 1.2 }}>Secondary Font</Line>

          <div style={{ marginTop: u(52) }}>
            <Line
              style={{
                fontFamily: TEXT_FONT,
                fontSize: u(60),
                fontWeight: 500,
                lineHeight: 1.05,
                letterSpacing: "-0.025em",
                whiteSpace: "nowrap",
              }}
            >
              DM Sans
            </Line>
          </div>

          <div style={{ marginTop: u(108) }}>
            <Line
              style={{
                fontFamily: TEXT_FONT,
                fontSize: u(156),
                fontWeight: 500,
                lineHeight: 0.95,
                letterSpacing: "-0.03em",
                whiteSpace: "nowrap",
              }}
            >
              AaBbCc
            </Line>
          </div>
        </div>
      </div>
    </div>
  )
}