import React, { Suspense, lazy, useEffect, useRef, useState } from "react"

// three.js + gsap live in the ServicesWall chunk. This wrapper keeps that chunk
// out of the first load and only fetches it when the section is about to scroll
// into view. The wrapper reserves the section's height so nothing shifts.
const loadServicesWall = () => import("./ServicesWall")
const ServicesWall = lazy(loadServicesWall)

export default function ServicesWallLazy(props) {
  const holderRef = useRef(null)
  const [near, setNear] = useState(false)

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
      { rootMargin: "50px 0px" }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div
      id="services"
      ref={holderRef}
      className="w-full bg-black min-h-[100svh] lg:h-[100svh] lg:min-h-[680px]"
    >
      {near && (
        <Suspense fallback={null}>
          <ServicesWall {...props} />
        </Suspense>
      )}
    </div>
  )
}