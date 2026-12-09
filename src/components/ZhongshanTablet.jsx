// src/components/ZhongshanTablet.jsx
//
// Code-built version of the Zhongshan tablet video. The tablet is a still photo; the screen is live
// HTML (logo, spec columns, headline, floor plan) pinned to the photo's screen with a perspective
// matrix, so the text stays sharp and everything can animate.
//
// Fills its parent (absolute inset-0) with object-fit: cover behaviour, so put it inside a
// positioned box with a size (the same <Cell> the old video used).
//
// Loop: floor plan rises → "Sourcing" / "Simplified" slide in from opposite edges → spec text
// fades up → hold → everything leaves → repeat. Plays on screen, pauses off screen.
//
// Usage:
//   <ZhongshanTablet sceneSrc="/zhongshan-type-tablet.webp" planSrc="/zhongshan-floorplan.webp"
//                    logoSrc="/zhongshan-logo.svg" />

import React, { useLayoutEffect, useRef, useState } from "react"
import gsap from "gsap"
import { prefersReducedMotion } from "../lib/useCaseStudyReveal"

// Photo size (px) and the screen's design size. The screen is laid out as a flat 1600 x 1200 page,
// then mapped onto the four corners of the tablet screen in the photo with this homography
// (measured from zhongshan-type-tablet: TL 300,822  TR 1792,312  BR 2184,1418  BL 686,1935).
const SCENE_W = 2576
const SCENE_H = 2281
const SCREEN_W = 1600
const SCREEN_H = 1200
const SCREEN_MATRIX =
  "matrix3d(0.93747353,-0.31743066,0,2.9346175e-06,0.31861714,0.91932239,0,-4.3006499e-06,0,0,1,0,300.50089,821.59119,0,1)"

const INK = "#111214"
const NAVY = "#0F192B"
const SCREEN_BG = "#D9D3D6"
const FONT = "'Inter Variable', 'InterVariable', Inter, system-ui, sans-serif"

// Spec columns: [heading, body, left, top, width] in screen design px (1600 x 1200)
export const TABLET_COLUMNS = [
  {
    title: "Kitchen & wardrobe",
    body: "Customizable cabinetry, refined finishes and smart storage solutions for modern interiors.",
    left: 57, top: 333, width: 245,
  },
  {
    title: "Furniture",
    body: "Curated furniture for homes, hotels and commercial spaces, with customizable materials and finishes.",
    left: 59, top: 715, width: 250,
  },
  {
    title: "Flooring",
    body: "Premium parquet and SPC flooring in timeless patterns and textures, designed for everyday durability.",
    left: 469, top: 327, width: 235,
  },
  {
    title: null,
    body: "Sourcing from China shouldn't mean coordinating multiple suppliers, orders, and shipments. We bring a wide range of building materials under one roof, giving developers a single point of contact to source everything they need for their projects.",
    left: 845, top: 145, width: 672,
  },
  {
    title: "Lighting Systems",
    body: "Architectural and decorative lighting solutions that bring depth, warmth and function to every interior.",
    left: 869, top: 325, width: 255,
  },
  {
    title: "Interior Doors",
    body: "A versatile range of engineered, solid and fire-rated doors in finishes to complement any interior.",
    left: 1300, top: 314, width: 285,
  },
  {
    title: "Ceiling Systems",
    body: "Acoustic, gypsum and aluminum ceiling solutions that bring clean detailing and long-lasting performance.",
    left: 1300, top: 700, width: 285,
  },
]

export default function ZhongshanTablet({
  sceneSrc = "/zhongshan-type-tablet.webp",
  planSrc = "/zhongshan-floorplan.webp",
  logoSrc = "/zhongshan-logo.svg",
  alt = "Tablet showing Zhongshan: Sourcing Simplified",
  columns = TABLET_COLUMNS,
  hold = 3.2, // seconds the finished screen stays up
  visibleAmount = 0.25, // share of the card on screen before it plays (0–1)
  className = "",
}) {
  const rootRef = useRef(null)
  const [fit, setFit] = useState({ s: 0, x: 0, y: 0 })

  // Cover-fit the fixed-size scene to whatever box the parent gives us
  useLayoutEffect(() => {
    const el = rootRef.current
    if (!el) return
    const measure = () => {
      const { width: cw, height: ch } = el.getBoundingClientRect()
      if (!cw || !ch) return
      const s = Math.max(cw / SCENE_W, ch / SCENE_H)
      setFit({ s, x: (cw - SCENE_W * s) / 2, y: (ch - SCENE_H * s) / 2 })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Animation
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    const q = (sel) => root.querySelectorAll(sel)

    if (prefersReducedMotion()) return // static finished screen

    let tl
    const ctx = gsap.context(() => {
      const plan = q("[data-tb-plan]")
      const left = q("[data-tb-word='left']")
      const right = q("[data-tb-word='right']")
      const logo = q("[data-tb-logo]")
      const copy = q("[data-tb-copy]")

      gsap.set(plan, { yPercent: 14, opacity: 0 })
      gsap.set(left, { xPercent: -115 })
      gsap.set(right, { xPercent: 115 })
      gsap.set([logo, copy], { opacity: 0, y: 14 })

      tl = gsap.timeline({ paused: true, repeat: -1, repeatDelay: 0.5 })
      tl.to(plan, { yPercent: 0, opacity: 1, duration: 1.3, ease: "expo.out" }, 0)
        .to(logo, { opacity: 1, y: 0, duration: 0.8, ease: "power2.out" }, 0.15)
        .to(left, { xPercent: 0, duration: 1.2, ease: "expo.out" }, 0.35)
        .to(right, { xPercent: 0, duration: 1.2, ease: "expo.out" }, 0.35)
        .to(copy, { opacity: 1, y: 0, duration: 0.8, ease: "power2.out", stagger: 0.07 }, 0.7)
        // leave: words exit through the edges, plan sinks, copy fades
        .to(left, { xPercent: -115, duration: 0.8, ease: "power3.in" }, `+=${hold}`)
        .to(right, { xPercent: 115, duration: 0.8, ease: "power3.in" }, "<")
        .to(plan, { yPercent: 14, opacity: 0, duration: 0.8, ease: "power3.in" }, "<0.05")
        .to([logo, copy], { opacity: 0, duration: 0.5, ease: "power1.in" }, "<")
    }, root)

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
  }, [hold, visibleAmount, columns])

  return (
    <div
      ref={rootRef}
      data-reveal="wipe"
      role="img"
      aria-label={alt}
      className={`absolute inset-0 overflow-hidden bg-[#050505] ${className}`}
      style={{ containerType: "size" }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: SCENE_W,
          height: SCENE_H,
          transformOrigin: "0 0",
          transform: `translate(${fit.x}px, ${fit.y}px) scale(${fit.s})`,
          visibility: fit.s ? "visible" : "hidden",
        }}
      >
        <img
          src={sceneSrc}
          alt=""
          decoding="async"
          draggable={false}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
        />

        {/* The live screen, pinned to the tablet screen in the photo */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: SCREEN_W,
            height: SCREEN_H,
            transformOrigin: "0 0",
            transform: SCREEN_MATRIX,
            background: SCREEN_BG,
            borderRadius: 44,
            overflow: "hidden",
            color: INK,
            fontFamily: FONT,
          }}
        >
          <img
            data-tb-logo
            src={logoSrc}
            alt=""
            draggable={false}
            style={{ position: "absolute", left: 53, top: 82, width: 247, height: "auto" }}
          />

          {columns.map((c, i) => (
            <div
              key={i}
              data-tb-copy
              style={{ position: "absolute", left: c.left, top: c.top, width: c.width, fontSize: 14.5, lineHeight: 1.3, letterSpacing: "-0.005em" }}
            >
              {c.title && <div style={{ fontWeight: 700, marginBottom: 20 }}>{c.title}</div>}
              <div style={{ fontWeight: 400 }}>{c.body}</div>
            </div>
          ))}

          {/* Headline row: one line, words enter from opposite edges and meet across the floor plan */}
          <div
            style={{
              position: "absolute",
              left: 15,
              right: 14,
              top: 444,
              display: "flex",
              justifyContent: "space-between",
              fontSize: 181,
              fontWeight: 700,
              lineHeight: 1,
              letterSpacing: "-0.058em",
              whiteSpace: "nowrap",
            }}
          >
            <span data-tb-word="left" style={{ display: "block" }}>Sourcing</span>
            <span data-tb-word="right" style={{ display: "block" }}>Simplified</span>
          </div>

          <img
            data-tb-plan
            src={planSrc}
            alt=""
            draggable={false}
            style={{ position: "absolute", left: 93, top: 486, width: 1440, height: "auto" }}
          />
        </div>
      </div>
    </div>
  )
}