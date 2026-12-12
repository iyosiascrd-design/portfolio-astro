import React, { useEffect, useRef, useState } from "react"
import { motion, useMotionValue, useSpring } from "framer-motion"
import gsap from "gsap"

// src/components/Expertise.jsx
// The row under a reading line (55% down the screen) is the "active" row: its text is
// black and, on mobile/tablet, its image is shown. Every other row is very light grey and
// its image is hidden. On desktop a hovered row is active too, and a preview follows the cursor.
const ITEMS = [
  { title: "Brand Identity", text: "Complete positioning, visual systems, and brand guideline", tools: "Adobe Illustrator, Adobe Photoshop, Adobe InDesign", image: "/expertise-brand.webp" },
  { title: "Web & UI Design", text: "High-converting landing pages and responsive Framer sites", tools: "Figma, Framer, Webflow", image: "/expertise-web.webp" },
  { title: "Pitch & Presentation", text: "Decks that win clients, funding, and board approval", tools: "Canva, PowerPoint, Keynote", image: "/expertise-pitch.webp" },
  { title: "3D & Motion", text: "High-impact 3D visuals, product renders, and video motion", tools: "Blender, After Effects, DaVinci", image: "/expertise-3d.webp" },
]

// Where the reading line sits, as a fraction of the screen height.
const LINE = 0.55

// Text colour fade between active and inactive rows.
const TEXT_EASE = "cubic-bezier(0.22, 1, 0.36, 1)"

// Scroll velocity thresholds (px/ms): slow = smoother row reveal, fast = brisk row reveal.
const SLOW_SPEED = 0.25
const FAST_SPEED = 2.2

function getSpeedFactor(velocityPxPerMs) {
  const speed = Math.abs(velocityPxPerMs)
  if (speed <= SLOW_SPEED) return 1
  if (speed >= FAST_SPEED) return 0
  return 1 - (speed - SLOW_SPEED) / (FAST_SPEED - SLOW_SPEED)
}

function MaskedImage({
  src,
  active,
  scrollSpeedRef,
  fast = false,
  instantShow = false,
  className = "",
  style = {},
}) {
  const wrapRef = useRef(null)
  const imgRef = useRef(null)

  useEffect(() => {
    const wrap = wrapRef.current
    const img = imgRef.current
    if (!wrap || !img) return

    const ctx = gsap.context(() => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      gsap.killTweensOf([wrap, img])

      if (reduced || (active && instantShow)) {
        gsap.set(wrap, { clipPath: active ? "inset(0% 0% 0% 0%)" : "inset(0% 0% 100% 0%)" })
        gsap.set(img, { opacity: active ? 1 : 0, scale: 1 })
        return
      }

      const slowFactor = fast ? 0 : getSpeedFactor(scrollSpeedRef?.current ?? FAST_SPEED)

      if (active) {
        const duration = fast ? 0.48 : 0.75 + slowFactor * 0.45
        const startScale = fast ? 1.06 : 1.05 + slowFactor * 0.015

        gsap.fromTo(
          wrap,
          { clipPath: "inset(0% 0% 100% 0%)" },
          {
            clipPath: "inset(0% 0% 0% 0%)",
            duration,
            ease: "power4.out",
          }
        )

        gsap.fromTo(
          img,
          { scale: startScale, opacity: 0.35 },
          {
            scale: 1,
            opacity: 1,
            duration: duration * 1.05,
            ease: "power3.out",
            clearProps: "transform",
          }
        )
      } else {
        const hideDuration = fast ? 0.24 : 0.4 + slowFactor * 0.2
        gsap.to(wrap, {
          clipPath: "inset(0% 0% 100% 0%)",
          duration: hideDuration,
          ease: "power2.inOut",
        })
        gsap.to(img, {
          opacity: 0,
          scale: 1,
          duration: hideDuration,
          ease: "power2.inOut",
        })
      }
    }, wrapRef)

    return () => ctx.revert()
  }, [active, fast, instantShow, scrollSpeedRef])

  return (
    <div
      ref={wrapRef}
      style={{ clipPath: "inset(0% 0% 100% 0%)", ...style }}
      className={`overflow-hidden ${className}`}
    >
      <img
        ref={imgRef}
        src={src}
        alt=""
        decoding="async"
        style={{ opacity: 0, transformOrigin: "50% 50%" }}
        className="w-full h-full object-contain will-change-[transform,opacity]"
      />
    </div>
  )
}

// Desktop cursor preview: animates on the first hover in the section, then shows immediately.
function PreviewImage({ src, show, instantShow }) {
  return (
    <MaskedImage
      src={src}
      active={show}
      fast
      instantShow={instantShow}
      className="absolute -left-[130px] -top-[130px] w-[260px] h-[260px]"
    />
  )
}

// Mobile/tablet row image. Fixed height prevents layout jumps while GSAP masks in/out.
function RowImage({ src, index, active, scrollSpeedRef }) {
  return (
    <div className="w-full min-w-0 h-[112px] overflow-hidden lg:hidden">
      <MaskedImage
        src={src}
        active={active === index}
        scrollSpeedRef={scrollSpeedRef}
        className="w-full h-full"
      />
    </div>
  )
}

export default function Expertise() {
  const [hovered, setHovered] = useState(null)
  const [hasAnimatedPreview, setHasAnimatedPreview] = useState(false)

  // Which row is active (-1 = none yet). An IntersectionObserver watches a thin band at the
  // reading line, so nothing runs on every scroll event and nothing forces layout.
  const [activeRow, setActiveRow] = useState(-1)
  const containerRef = useRef(null)
  const listRef = useRef(null)
  const rowRefs = useRef([])
  const scrollSpeedRef = useRef(0)

  // Reset desktop "first image animates" state when leaving the Expertise section.
  useEffect(() => {
    const section = containerRef.current
    if (!section || typeof IntersectionObserver === "undefined") return

    const sectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) {
            setHasAnimatedPreview(false)
            setHovered(null)
          }
        })
      },
      { threshold: 0 }
    )

    sectionObserver.observe(section)
    return () => sectionObserver.disconnect()
  }, [])

  // Track scroll speed (px/ms) passively so slow scrolls get a longer, smoother reveal
  // and fast scrolls stay closer to the current brisk timing.
  useEffect(() => {
    let lastY = window.scrollY
    let lastTime = performance.now()
    let decayTimer = null

    const onScroll = () => {
      const now = performance.now()
      const currentY = window.scrollY
      const dt = Math.max(now - lastTime, 1)
      scrollSpeedRef.current = (currentY - lastY) / dt
      lastY = currentY
      lastTime = now

      window.clearTimeout(decayTimer)
      decayTimer = window.setTimeout(() => {
        scrollSpeedRef.current = 0
      }, 120)
    }

    window.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      window.removeEventListener("scroll", onScroll)
      window.clearTimeout(decayTimer)
    }
  }, [])

  useEffect(() => {
    const list = listRef.current
    if (!list || typeof IntersectionObserver === "undefined") return

    const top = Math.round(LINE * 100)
    const bottom = 100 - top - 1
    const options = { rootMargin: `-${top}% 0px -${bottom}% 0px`, threshold: 0 }

    const rowObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        const i = rowRefs.current.indexOf(entry.target)
        if (i !== -1) setActiveRow(i)
      })
    }, options)
    rowRefs.current.forEach((el) => el && rowObserver.observe(el))

    // Scrolled back above the list: nothing is active, every row goes grey again.
    const listObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const root = entry.rootBounds
        if (!entry.isIntersecting && root && entry.boundingClientRect.top > root.bottom) {
          setActiveRow(-1)
        }
      })
    }, options)
    listObserver.observe(list)

    return () => {
      rowObserver.disconnect()
      listObserver.disconnect()
    }
  }, [])

  // A hovered row (mouse only) takes over as the active row; otherwise the scroll row is active.
  const shownRow = hovered !== null ? hovered : activeRow

  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 380, damping: 34 })
  const sy = useSpring(y, { stiffness: 380, damping: 34 })

  const follow = (e) => {
    if (e.pointerType !== "mouse") return
    x.set(e.clientX)
    y.set(e.clientY)
  }

  return (
    <div ref={containerRef} id="expertise" className="flex flex-col w-full mt-[144px]" onPointerMove={follow}>
      <p className="H5 sm:max-md:portrait:!text-[28px] pb-[4px] mb-[68px] !normal-case text-[#111]">Expertise</p>

      <ul ref={listRef} className="m-0 p-0 list-none w-full border-b border-black/10">
        {ITEMS.map((item, i) => (
          <li
            key={item.title}
            ref={(el) => (rowRefs.current[i] = el)}
            data-active={shownRow === i}
            onPointerEnter={(e) => {
              if (e.pointerType !== "mouse") return
              x.jump(e.clientX)
              y.jump(e.clientY)
              sx.jump(e.clientX)
              sy.jump(e.clientY)
              setHovered(i)
              setHasAnimatedPreview(true)
            }}
            onPointerLeave={() => setHovered(null)}
            style={{ transitionTimingFunction: TEXT_EASE }}
            className="group border-t border-black/10 grid grid-cols-[minmax(0,1fr)_96px] items-end gap-[16px] py-[28px] md:py-[40px] md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_160px] md:items-center md:gap-[32px] lg:grid-cols-[minmax(0,1fr)_360px] text-[#d1d1d6] data-[active=true]:text-black transition-colors duration-[700ms] motion-reduce:transition-none"
          >
            <h3 className="H3 rwd-pretty col-span-2 md:col-span-1 m-0 !uppercase !font-semibold sm:max-md:portrait:!text-[42px] sm:max-md:portrait:!leading-[1.1] lg:max-xl:!text-[36px] lg:max-xl:!leading-[1.1]">{item.title}</h3>
            <div>
              <p className="H6 m-0 !text-[17px] !leading-[1.35]">{item.text}</p>
              <p
                style={{ transitionTimingFunction: TEXT_EASE }}
                className="H6 m-0 mt-[10px] !text-[14px] !leading-[1.35] group-data-[active=true]:text-[#737373] transition-colors duration-[700ms] motion-reduce:transition-none"
              >
                {item.tools}
              </p>
            </div>
            <RowImage src={item.image} index={i} active={shownRow} scrollSpeedRef={scrollSpeedRef} />
          </li>
        ))}
      </ul>

      <motion.div aria-hidden="true" style={{ x: sx, y: sy }} className="fixed top-0 left-0 z-40 hidden lg:block pointer-events-none">
        {ITEMS.map((item, i) => (
          <PreviewImage
            key={item.image}
            src={item.image}
            show={hovered === i}
            instantShow={hasAnimatedPreview}
          />
        ))}
      </motion.div>
    </div>
  )
}