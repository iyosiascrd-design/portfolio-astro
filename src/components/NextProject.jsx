// src/components/NextProject.jsx
import React, { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"

import { usePageTransition } from "./PageTransitionOverlay"

export const PROJECTS = [
  { slug: "weyra", route: "/work/weyra", title: "Weyra", disciplines: ["Brand Identity"], year: "2023", hero: "/weyra-hero.webp" },
  { slug: "yimaj", route: "/work/yimaj", title: "Yimaj", disciplines: ["Brand Identity", "3D Visuals"], year: "2025", hero: "/yimaj-hero.webp" },
  { slug: "origen", route: "/work/origen", title: "Origen", disciplines: ["Brand Identity"], year: "2025", hero: "/origen-hero.webp" },
  { slug: "zhongshan", route: "/work/zhongshan", title: "Zhongshan", disciplines: ["Brand Identity", "3D Visuals"], year: "2026", hero: "/zhongshan-house.webp" },
]

// Base tracking in em (matches the old tracking-[-0.04em]).
const TRACKING = 0.01

// Optical kerning per letter pair, in em, added on top of TRACKING.
// Positive opens the pair, negative tightens it.
// Per-letter inline-blocks disable the font's native kerning, so we restore it by hand.
// Tune XT first: it is the pair where the X arm and the T bar collide.
const KERN = {
  NE: 0.002,   // straight stems against each other read tight
  EX: 0.0,    // E's open arms into X's diagonal
  XT: 0.002,   // X arm and T bar collide at the top, so open this one up
  BA: 0.002,
  AC: -0.002,
  CK: 0.015,
}

// Rolling link text (same as the ticker titles on Home): each letter rolls up and out while its twin rolls in from below.
const RollingText = ({ text, active }) => {
  const chars = Array.from(text)
  return (
    <span
      aria-label={text}
      className="relative inline-flex overflow-hidden align-top whitespace-pre"
      style={{ letterSpacing: 0 }} // override inherited tracking; handled per letter below
    >
      {chars.map((ch, i) => {
        const glyph = ch === " " ? "\u00A0" : ch
        const pair = i > 0 ? chars[i - 1] + ch : null
        const ml = i > 0 ? TRACKING + (KERN[pair] ?? 0) : 0
        return (
          <span
            key={i}
            aria-hidden="true"
            className="relative inline-block"
            style={{
              marginLeft: `${ml}em`,
              transform: active ? "translateY(-100%)" : "translateY(0)",
              transition: "transform 550ms cubic-bezier(0.25, 0.8, 0.25, 1)",
              transitionDelay: `${i * 18}ms`,
            }}
          >
            <span className="block">{glyph}</span>
            <span className="absolute left-0 top-full block">{glyph}</span>
          </span>
        )
      })}
    </span>
  )
}

const SHOW_MARGIN = "0px 0px -5% 0px"

export default function NextProject({ current }) {
  const pageTransition = usePageTransition()
  const rowRef = useRef(null)
  const [visible, setVisible] = useState(false)
  const [hovered, setHovered] = useState(null) // "prev" | "next" | null

  const index = PROJECTS.findIndex((p) => p.slug === current)
  const next = PROJECTS[(index + 1) % PROJECTS.length]
  const prev = PROJECTS[(index - 1 + PROJECTS.length) % PROJECTS.length]

  useEffect(() => {
    const el = rowRef.current
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true)
      return
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          io.disconnect()
        }
      },
      { rootMargin: SHOW_MARGIN, threshold: 0 }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const go = (e, route) => {
    if (!pageTransition?.triggerTransition) return
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    pageTransition.triggerTransition(route)
  }

  return (
    <div ref={rowRef} className="relative z-40 w-full flex items-center justify-between pt-[32px] pb-[var(--cs-gap)] overflow-hidden">

      {/* BACK Button */}
      <Link
        to={prev.route}
        onClick={(e) => go(e, prev.route)}
        onPointerEnter={(e) => e.pointerType === "mouse" && setHovered("prev")}
        onPointerLeave={() => setHovered(null)}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && setHovered("prev")}
        onBlur={() => setHovered(null)}
        className="group flex items-center text-[var(--text-light-primary)]"
      >
        {/* Thumbnail */}
        <div
          className="hidden md:block w-0 opacity-0 overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none group-hover:w-[96px] group-hover:opacity-100 group-hover:mr-[16px] h-[54px]"
        >
          <img
            src={prev.hero}
            alt={`Previous project: ${prev.title}`}
            className="block w-full h-full object-cover object-center"
          />
        </div>

        <span
          className={`block pb-[0.04em] [font-family:var(--font-heading)] font-medium uppercase text-[clamp(32px,2.778vw,64px)] leading-[1.02] transition-transform duration-[700ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
            visible ? "translate-y-0" : "translate-y-[110%]"
          }`}
        >
          <RollingText text="BACK" active={hovered === "prev"} />
        </span>
      </Link>

      {/* NEXT Button */}
      <Link
        to={next.route}
        onClick={(e) => go(e, next.route)}
        onPointerEnter={(e) => e.pointerType === "mouse" && setHovered("next")}
        onPointerLeave={() => setHovered(null)}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && setHovered("next")}
        onBlur={() => setHovered(null)}
        className="group flex items-center justify-end text-[var(--text-light-primary)]"
      >
        <span
          className={`block pb-[0.04em] [font-family:var(--font-heading)] font-medium uppercase text-[clamp(32px,2.778vw,64px)] leading-[1.02] transition-transform duration-[700ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
            visible ? "translate-y-0" : "translate-y-[110%]"
          }`}
        >
          <RollingText text="NEXT" active={hovered === "next"} />
        </span>

        {/* Thumbnail */}
        <div
          className="hidden md:block w-0 opacity-0 overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none group-hover:w-[96px] group-hover:opacity-100 group-hover:ml-[16px] h-[54px]"
        >
          <img
            src={next.hero}
            alt={`Next project: ${next.title}`}
            className="block w-full h-full object-cover object-center"
          />
        </div>
      </Link>

    </div>
  )
}