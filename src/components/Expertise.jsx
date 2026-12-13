import React, { useEffect, useLayoutEffect, useRef, useState } from "react"
import { motion, useMotionValue, useSpring } from "framer-motion"
import gsap from "gsap"

// src/components/Expertise.jsx
const ITEMS = [
  { title: "Brand\nIdentity", text: "Complete positioning, visual systems, and brand guideline", tools: "Adobe Illustrator, Adobe Photoshop, Adobe InDesign", image: "/expertise-brand.webp" },
  { title: "Web &\nUI Design", text: "High-converting landing pages and responsive Framer sites", tools: "Figma, Framer, Webflow", image: "/expertise-web.webp" },
  { title: "Pitch &\nPresentation", text: "Decks that win clients, funding, and board approval", tools: "Canva, PowerPoint, Keynote", image: "/expertise-pitch.webp" },
  { title: "3D &\nMotion", text: "High-impact 3D visuals, product renders, and video motion", tools: "Blender, After Effects, DaVinci", image: "/expertise-3d.webp" },
]

const LINE = 0.55
const TEXT_EASE = "cubic-bezier(0.22, 1, 0.36, 1)"

const SLOW_SPEED = 0.25
const FAST_SPEED = 2.2

// Ignore row switches while the page is scrolling under a stationary cursor
const SCROLL_HOVER_GUARD = 0.05

const HIDDEN = "inset(0% 0% 100% 0%)"
const SHOWN = "inset(0% 0% 0% 0%)"

function getSpeedFactor(velocityPxPerMs) {
  const speed = Math.abs(velocityPxPerMs)
  if (speed <= SLOW_SPEED) return 1
  if (speed >= FAST_SPEED) return 0
  return 1 - (speed - SLOW_SPEED) / (FAST_SPEED - SLOW_SPEED)
}

/* -------------------------------------------------------------------------- */
/* Mobile / tablet row image (unchanged behaviour, desktop branch removed)    */
/* -------------------------------------------------------------------------- */

function MaskedImage({ src, active, scrollSpeedRef, className = "", style = {} }) {
  const wrapRef = useRef(null)
  const imgRef = useRef(null)

  useEffect(() => {
    const wrap = wrapRef.current
    const img = imgRef.current
    if (!wrap || !img) return

    const ctx = gsap.context(() => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      gsap.killTweensOf([wrap, img])

      if (!active) {
        gsap.set(wrap, { clipPath: HIDDEN })
        gsap.set(img, { opacity: 0, scale: 1 })
        return
      }

      if (reduced) {
        gsap.set(wrap, { clipPath: SHOWN })
        gsap.set(img, { opacity: 1, scale: 1 })
        return
      }

      const slowFactor = getSpeedFactor(scrollSpeedRef?.current ?? FAST_SPEED)
      const duration = 0.85 + slowFactor * 0.4
      const startScale = 1.05 + slowFactor * 0.015

      gsap.fromTo(
        wrap,
        { clipPath: HIDDEN },
        { clipPath: SHOWN, duration, ease: "power3.out" }
      )

      gsap.fromTo(
        img,
        { scale: startScale, opacity: 0.25 },
        {
          scale: 1,
          opacity: 1,
          duration: duration * 1.05,
          ease: "power3.out",
          clearProps: "transform",
        }
      )
    }, wrapRef)

    return () => ctx.revert()
  }, [active, scrollSpeedRef])

  return (
    <div
      ref={wrapRef}
      style={{ clipPath: HIDDEN, ...style }}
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

/* -------------------------------------------------------------------------- */
/* Desktop cursor preview: one persistent follower with stacked image layers  */
/* -------------------------------------------------------------------------- */

function PreviewStack({ items, index, visible }) {
  const wrapRef = useRef(null)
  const layerRefs = useRef([])

  // Preload + decode every image so a swap never shows an undecoded frame
  useEffect(() => {
    items.forEach((item) => {
      const im = new Image()
      im.src = item.image
      im.decode?.().catch(() => {})
    })
    gsap.set(wrapRef.current, { opacity: 0, scale: 0.9 })
    return () => gsap.killTweensOf(wrapRef.current)
  }, [items])

  // Only the container animates, and only when the pointer enters / leaves the list
  useEffect(() => {
    gsap.to(wrapRef.current, {
      opacity: visible ? 1 : 0,
      scale: visible ? 1 : 0.9,
      duration: visible ? 0.5 : 0.3,
      ease: visible ? "expo.out" : "power3.in",
      overwrite: "auto",
    })
  }, [visible])

  // Row switch is an instant swap, applied before paint so there is never an in-between frame
  useLayoutEffect(() => {
    layerRefs.current.forEach((layer, i) => {
      if (!layer) return
      layer.style.opacity = i === index ? "1" : "0"
    })
  }, [index])

  return (
    <div
      ref={wrapRef}
      className="absolute -left-[130px] -top-[130px] w-[260px] h-[260px] opacity-0 will-change-[transform,opacity]"
    >
      {items.map((item, i) => (
        <img
          key={item.image}
          ref={(el) => (layerRefs.current[i] = el)}
          src={item.image}
          alt=""
          decoding="async"
          style={{ opacity: 0 }}
          className="absolute inset-0 w-full h-full object-contain"
        />
      ))}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Section                                                                    */
/* -------------------------------------------------------------------------- */

export default function Expertise() {
  const [hovered, setHovered] = useState(-1) // stays on the last row while inside the list
  const [listHover, setListHover] = useState(false)
  const [activeRow, setActiveRow] = useState(-1)

  const containerRef = useRef(null)
  const listRef = useRef(null)
  const rowRefs = useRef([])
  const scrollSpeedRef = useRef(0)

  // Reset hover state when the section leaves the viewport
  useEffect(() => {
    const section = containerRef.current
    if (!section || typeof IntersectionObserver === "undefined") return

    const sectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) {
            setListHover(false)
            setHovered(-1)
          }
        })
      },
      { threshold: 0 }
    )

    sectionObserver.observe(section)
    return () => sectionObserver.disconnect()
  }, [])

  // Scroll velocity tracking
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

  // Scroll-line driven active row (mobile / touch / outside the list)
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

  // While the pointer is in the list, hover wins; otherwise the scroll line does
  const shownRow = listHover && hovered >= 0 ? hovered : activeRow

  // Cursor follower
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 380, damping: 34, mass: 0.6 })
  const sy = useSpring(y, { stiffness: 380, damping: 34, mass: 0.6 })

  const follow = (e) => {
    if (e.pointerType !== "mouse") return
    x.set(e.clientX)
    y.set(e.clientY)
  }

  const handleListEnter = (e) => {
    if (e.pointerType !== "mouse") return
    // Jump only when entering the list from outside, never between rows
    x.jump(e.clientX)
    y.jump(e.clientY)
    sx.jump(e.clientX)
    sy.jump(e.clientY)
    // Pick the row under the pointer now, so the container fades in already showing the right image
    const row = document.elementFromPoint(e.clientX, e.clientY)?.closest("li")
    const i = rowRefs.current.indexOf(row)
    if (i !== -1) setHovered(i)
    setListHover(true)
  }

  const handleListLeave = (e) => {
    if (e.pointerType !== "mouse") return
    setListHover(false)
  }

  const activateRow = (e, i) => {
    if (e.pointerType !== "mouse") return
    if (Math.abs(scrollSpeedRef.current) > SCROLL_HOVER_GUARD) return
    setHovered((prev) => (prev === i ? prev : i))
  }

  return (
    <div ref={containerRef} id="expertise" className="flex flex-col w-full mt-[144px]" onPointerMove={follow}>
      <p className="Nav sm:max-md:portrait:!text-[22px] uppercase md:!text-[16px] mb-[72px] md:mb-[calc(60px+clamp(16px,6svh,95px))] text-[var(--text-light-secondary)]">Expertise</p>

      <ul
        ref={listRef}
        onPointerEnter={handleListEnter}
        onPointerLeave={handleListLeave}
        className="m-0 p-0 list-none w-full border-b border-black/10"
      >
        {ITEMS.map((item, i) => (
          <li
            key={item.title}
            ref={(el) => (rowRefs.current[i] = el)}
            data-active={shownRow === i}
            onPointerEnter={(e) => activateRow(e, i)}
            onPointerMove={(e) => activateRow(e, i)}
            style={{ transitionTimingFunction: TEXT_EASE }}
            className="group border-t first:border-t-0 border-black/10 grid grid-cols-[minmax(0,1fr)_96px] items-end gap-[16px] py-[28px] md:py-[40px] md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_160px] md:items-center md:gap-[32px] lg:grid-cols-[minmax(0,1fr)_calc((100vw_-_260px)/4_+_40px)] text-[var(--text-light-disabled)] data-[active=true]:text-[var(--text-light-primary)] transition-colors duration-[700ms] motion-reduce:transition-none"
          >
            <h3 className="H4 rwd-pretty whitespace-pre-line col-span-2 md:col-span-1 m-0 !normal-case !text-[length:var(--type-row-title-size)]">{item.title}</h3>
            <div
              style={{ transitionTimingFunction: TEXT_EASE }}
              className="text-[var(--text-light-disabled)] group-data-[active=true]:text-[var(--text-light-paragraph)] transition-colors duration-[700ms] motion-reduce:transition-none"
            >
              <p className="m-0 font-normal !text-[length:var(--type-body-size)] !leading-[var(--type-body-line-height)] !tracking-[var(--type-body-letter-spacing)]">{item.text}</p>
              <p className="m-0 mt-2 font-normal !text-[length:var(--type-body-size)] !leading-[var(--type-body-line-height)] !tracking-[var(--type-body-letter-spacing)]">
                {item.tools}
              </p>
            </div>
            <RowImage src={item.image} index={i} active={shownRow} scrollSpeedRef={scrollSpeedRef} />
          </li>
        ))}
      </ul>

      <motion.div
        aria-hidden="true"
        style={{ x: sx, y: sy }}
        className="fixed top-0 left-0 z-40 hidden lg:block pointer-events-none"
      >
        <PreviewStack items={ITEMS} index={hovered} visible={listHover} />
      </motion.div>
    </div>
  )
}