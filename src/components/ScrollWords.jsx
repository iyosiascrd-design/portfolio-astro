import { Fragment, useEffect, useMemo, useRef } from "react"

/**
 * Words start light grey and darken as you scroll. All blocks form one
 * continuous reveal. Colours are written straight to the DOM from a rAF
 * callback, so scrolling never re-renders React.
 */

const FROM = [209, 209, 214] // #d1d1d6
const TO = [17, 17, 17] // #111
const SOFT_EDGE = 4 // words mid-fade at once
const START = 0.85 // reveal begins when the text top reaches 85% down the viewport
const END = 0.5 // …and completes when the text bottom reaches 50%
const STEPS = 64 // colour quantisation: skips redundant style writes

const clamp01 = (v) => Math.min(1, Math.max(0, v))
const mix = (t) => `rgb(${FROM.map((f, k) => Math.round(f + (TO[k] - f) * t)).join(",")})`

export default function ScrollWords({ blocks }) {
  const rootRef = useRef(null)
  const wordRefs = useRef([])

  const { words, offsets } = useMemo(() => {
    const words = blocks.map((b) => b.text.split(" "))
    const offsets = words.reduce((acc, w, i) => [...acc, (acc[i] ?? 0) + w.length], [0])
    return { words, offsets }
  }, [blocks])

  useEffect(() => {
    const root = rootRef.current
    const els = wordRefs.current.filter(Boolean)
    const n = els.length
    if (!root || !n) return

    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      els.forEach((el) => (el.style.color = mix(1)))
      return
    }

    const applied = new Array(n).fill(-1)
    let queued = false

    const update = () => {
      queued = false
      const vh = window.innerHeight
      const { top, height } = root.getBoundingClientRect()
      const startLine = vh * START
      const span = startLine - (vh * END - height)
      const progress = clamp01((startLine - top) / span)

      for (let i = 0; i < n; i++) {
        const t = clamp01((progress * (n + SOFT_EDGE) - i) / SOFT_EDGE)
        const step = Math.round(t * STEPS)
        if (step === applied[i]) continue
        applied[i] = step
        els[i].style.color = mix(step / STEPS)
      }
    }

    const schedule = () => {
      if (queued) return
      queued = true
      requestAnimationFrame(update)
    }

    update()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    document.fonts?.ready?.then(schedule)
    return () => {
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
    }
  }, [blocks])

  return (
    <div ref={rootRef}>
      {blocks.map((block, b) => (
        <p key={b} className={block.className}>
          {words[b].map((word, w) => (
            <Fragment key={w}>
              <span
                ref={(el) => (wordRefs.current[offsets[b] + w] = el)}
                style={{ color: mix(0), WebkitTextFillColor: "currentcolor" }}
              >
                {word}
              </span>
              {w < words[b].length - 1 ? " " : null}
            </Fragment>
          ))}
        </p>
      ))}
    </div>
  )
}