import React, { Suspense, lazy, useEffect, useRef, useState } from "react"

// three.js + gsap live in the ServicesWall chunk. This wrapper keeps that chunk
// out of the first load and only mounts it when the section is about to scroll
// into view. The chunk is also fetched once the browser is idle, so it is
// usually already cached by the time the person scrolls here. The wrapper
// reserves the section's height so nothing shifts.
const loadServicesWall = () => import("./ServicesWall")
const ServicesWall = lazy(loadServicesWall)

export default function ServicesWallLazy(props) {
  const holderRef = useRef(null)
  const [near, setNear] = useState(false)

  // Mount the wall when the section is within 800px of the viewport so it is
  // ready before Safari composites across the sunrise/white boundary.
  useEffect(() => {
    const el = holderRef.current
    if (!el || typeof IntersectionObserver === "undefined") {
      setNear(true)
      return
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true)
          io.disconnect()
        }
      },
      { rootMargin: "800px 0px" }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // Warm the chunk after the page has settled (download only, no mount).
  useEffect(() => {
    const hasIdle = typeof window.requestIdleCallback === "function"
    const handle = hasIdle
      ? window.requestIdleCallback(() => loadServicesWall(), { timeout: 5000 })
      : window.setTimeout(() => loadServicesWall(), 3000)

    return () => {
      if (hasIdle) window.cancelIdleCallback(handle)
      else window.clearTimeout(handle)
    }
  }, [])

  return (
    <div
      id="services"
      ref={holderRef}
      className="w-full min-h-[100svh] lg:h-[100svh] lg:min-h-[680px]"
    >
      {near && (
        <Suspense fallback={null}>
          <ServicesWall {...props} />
        </Suspense>
      )}
    </div>
  )
}