// src/components/WeyraTypeSpecimen.jsx
//
// Live-type Acumin specimen card (Figma "Frame 441", 726 × 962), scaled to fit its parent.
// Looping clip-mask reveal: every line slides up out of its own mask, staggered top to bottom,
// while the divider rules draw in from the left; it holds, then the lines slide out through the
// top in the same order and the rules retract to the right. Plays while on screen.

import React, { useLayoutEffect, useRef } from "react"
import gsap from "gsap"
import { prefersReducedMotion } from "../lib/useCaseStudyReveal"

const SPEC_FONT = "'Acumin Variable Concept', 'acumin-variable', system-ui, sans-serif"
const SPEC_ORANGE = "#d63c13"
const RULE_COLOR = `color-mix(in srgb, ${SPEC_ORANGE} 35%, transparent)`
const u = (n) => `calc(var(--u) * ${n})`

// Clip mask for one line. The extra bottom padding (cancelled by a negative margin)
// keeps descenders like the "g" in "Recognizing" from being cut off by the mask.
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

// 1px divider that draws in from the left
function Rule() {
  return (
    <span
      data-spec-rule
      aria-hidden="true"
      className="absolute left-0 right-0 bottom-0 h-px origin-left"
      style={{ backgroundColor: RULE_COLOR }}
    />
  )
}

export default function WeyraTypeSpecimen({
  className = "",
  // Animation (seconds)
  duration = 1, // each line's slide in / out
  stagger = 0.06, // delay between lines (top → bottom)
  hold = 2.4, // text fully visible
  pause = 0.5, // empty card between loops
  visibleAmount = 0.25, // share of the card on screen before it starts (0–1)
}) {
  const rootRef = useRef(null)

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    // Remove once confirmed: proves this version of the file is the one running
    console.info("[WeyraTypeSpecimen] looping version mounted")
    if (prefersReducedMotion()) {
      console.info("[WeyraTypeSpecimen] Reduce motion is on in this OS/browser, so the animation is skipped.")
      return
    }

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
      style={{ backgroundColor: "#F7E4D0", containerType: "size" }}
    >
      <div
        className="absolute inset-0 flex flex-col justify-between"
        style={{
          "--u": "min(calc(100cqw / 726), calc(100cqh / 962))",
          padding: u(40),
          color: SPEC_ORANGE,
          fontFamily: SPEC_FONT,
          textAlign: "left",
          WebkitFontSmoothing: "antialiased",
          MozOsxFontSmoothing: "grayscale",
        }}
      >
        {/* Top: label, family name, glyph sample */}
        <div className="flex flex-col">
          <Line style={{ fontSize: u(16), fontWeight: 600, lineHeight: 1.19 }}>Primary Font</Line>

          <div className="flex flex-col" style={{ marginTop: u(52), gap: u(6) }}>
            <Line style={{ fontSize: u(80), fontWeight: 500, lineHeight: 1, letterSpacing: "-0.04em" }}>
              Acumin
            </Line>
            <Line style={{ fontSize: u(24), fontWeight: 600, lineHeight: 1.21, letterSpacing: "-0.04em" }}>
              Variable Concept
            </Line>
          </div>

          <div className="relative" style={{ marginTop: u(56), paddingBottom: u(12) }}>
            <Line
              style={{
                fontSize: u(180),
                fontWeight: 500,
                lineHeight: 1,
                letterSpacing: "-0.04em",
                whiteSpace: "nowrap",
              }}
            >
              AaBbCc
            </Line>
            <Rule />
          </div>
        </div>

        {/* Bottom: hierarchy sample */}
        <div className="relative flex flex-col" style={{ paddingBottom: u(40) }}>
          <Line
            style={{ fontSize: u(80), fontWeight: 500, lineHeight: 0.9, letterSpacing: "-0.04em", whiteSpace: "nowrap" }}
          >
            Youth Forum
          </Line>

          <div style={{ marginTop: u(50), fontSize: u(40), fontWeight: 600, lineHeight: 1, letterSpacing: "-0.04em" }}>
            <Line>A Generation Worth</Line>
            <Line>Recognizing</Line>
          </div>

          {/* Paragraph broken into fixed lines so each one masks separately.
              Everything scales with --u, so these breaks hold at every size. */}
          <div style={{ marginTop: u(50), fontSize: u(18), fontWeight: 500, lineHeight: 1.3, whiteSpace: "nowrap" }}>
            <Line>Young people aren't just part of the conversation. They are</Line>
            <Line>shaping solutions, building communities and driving change.</Line>
            <Line>Weyra brings these voices forward, celebrating the role young</Line>
            <Line>people play in creating a more peaceful and prosperous future.</Line>
          </div>

          <Rule />
        </div>
      </div>
    </div>
  )
}