// src/lib/useInViewTimeline.jsx
//
// Shared hook for the looping GSAP cards (PaletteSwatches, WeyraTypeSpecimen, TypeSpecimen,
// ZhongshanTablet, ZhongshanLogoAnimation).
//
// Why it exists: building a timeline means gsap.set()/fromTo() on many elements, and GSAP reads
// computed style for each one. Doing that for every card at mount, interleaved with React's
// DOM writes, is what showed up as forced reflow. This hook:
//
//   1. runs in useEffect (after paint), not useLayoutEffect
//   2. builds the timeline only when the card is within `buildMargin` of the viewport
//   3. plays while >= `visibleAmount` of the card is visible, pauses when it leaves
//
// Hidden start state: elements marked `data-anim` are `visibility: hidden` until the timeline
// is built (the root gets data-anim-ready), so nothing flashes in its final position first.
// Put `data-anim-root` on the root element and render <AnimHideStyle /> once inside it.
//
// Usage:
//   const rootRef = useRef(null)
//   useInViewTimeline(rootRef, (root) => {
//     const els = gsap.utils.toArray("[data-anim]", root)
//     gsap.set(els, { yPercent: 115 })
//     return gsap.timeline({ paused: true, repeat: -1 }).to(els, { yPercent: 0 })
//   }, [deps...], { visibleAmount: 0.25 })
//
// `build` must return a GSAP timeline (or null/undefined to skip animating).

import React, { useEffect, useRef } from "react"
import gsap from "gsap"
import { prefersReducedMotion } from "./useCaseStudyReveal"

const HIDE_CSS =
  "[data-anim-root]:not([data-anim-ready]) [data-anim]{visibility:hidden}"

export function AnimHideStyle() {
  return <style>{HIDE_CSS}</style>
}

export function useInViewTimeline(
  rootRef,
  build,
  deps,
  {
    visibleAmount = 0.25, // share of the card on screen before it plays (0–1)
    buildMargin = "300px 0px", // start building this far before it scrolls into view
    once = false, // play a single time instead of restarting on every re-entry
  } = {}
) {
  // Always call the latest `build` without it being a dependency
  const buildRef = useRef(build)
  buildRef.current = build

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    // Reduced motion: show the finished state, build nothing
    if (prefersReducedMotion()) {
      root.setAttribute("data-anim-ready", "")
      return () => root.removeAttribute("data-anim-ready")
    }

    let ctx = null
    let tl = null
    let built = false
    let buildIO = null
    let playIO = null

    const ensure = () => {
      if (built) return tl
      built = true
      ctx = gsap.context(() => {
        tl = buildRef.current(root) || null
      }, root)
      if (tl) tl.pause()
      root.setAttribute("data-anim-ready", "")
      return tl
    }

    const play = () => {
      const t = ensure()
      if (t && !t.isActive()) t.restart()
    }

    const cleanup = () => {
      buildIO?.disconnect()
      playIO?.disconnect()
      ctx?.revert()
      root.removeAttribute("data-anim-ready")
    }

    if (!("IntersectionObserver" in window)) {
      play()
      return cleanup
    }

    // Build ahead of time, once, when the card gets close
    buildIO = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        ensure()
        buildIO.disconnect()
      },
      { rootMargin: buildMargin }
    )
    buildIO.observe(root)

    // Play while visible, pause when it leaves. IntersectionObserver works with any scroller
    // (window, a scrolling container, smooth-scroll libs), unlike ScrollTrigger.
    playIO = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          play()
          if (once) playIO.disconnect()
        } else {
          tl?.pause()
        }
      },
      { threshold: visibleAmount }
    )
    playIO.observe(root)

    return cleanup
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}