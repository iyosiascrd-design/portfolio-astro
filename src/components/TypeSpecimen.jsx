// src/components/TypeSpecimen.jsx
import React, { useEffect, useRef, useState } from "react"
import gsap from "gsap"

function MaskRevealLine({
  children,
  className = "",
  style = undefined,
  delay = 0,
  duration = 0.75,
  holdDuration = 2.4,
  loop = true,
  as: Tag = "div",
}) {
  const wrapRef = useRef(null)

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    if (reduced) {
      gsap.set(el, { yPercent: 0 })
      return
    }

    const ctx = gsap.context(() => {
      if (!loop) {
        gsap.fromTo(
          el,
          { yPercent: 115 },
          { yPercent: 0, duration, delay, ease: "expo.out", clearProps: "transform" }
        )
        return
      }

      const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.35 })
      tl.set(el, { yPercent: 115 })
        .to(el, {
          yPercent: 0,
          duration,
          delay,
          ease: "expo.out",
        })
        .to({}, { duration: holdDuration })
        .to(el, {
          yPercent: -115,
          duration: duration * 0.75,
          ease: "expo.in",
        })
    }, wrapRef)

    return () => ctx.revert()
  }, [delay, duration, holdDuration, loop])

  return (
    <span className="block overflow-hidden">
      <Tag ref={wrapRef} className={`block will-change-transform ${className}`} style={style}>
        {children}
      </Tag>
    </span>
  )
}

export default function TypeSpecimen({
  background,
  backgroundPosition = "center",
  backgroundColor = "#111",
  scrimColor = "rgba(17, 17, 17, 0.42)",
  color = "#fff",
  fonts = [],
  layout,
  glyphBottom = "6cqh",
  labelTop = "6cqh",
  nameSize = "min(4.4cqw, 3.2cqh)",
  glyphSize = "min(20cqw, 15cqh)",
  paddingX = "4.5cqw",
  gapX = "3cqw",
  glyphTracking = "-0.025em",
  glyphLineHeight = "0.86",
  loopMask = true,
  maskDuration = 0.75,
  maskHold = 2.4,
  ariaLabel = "Type specimen",
}) {
  const [imgError, setImgError] = useState(false)
  const isStacked = layout === "vertical" || (layout !== "grid" && fonts.length > 1)
  const cols = Math.max(fonts.length, 1)

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      className="relative w-full h-full overflow-hidden [container-type:size]"
      style={{ backgroundColor, color }}
    >
      {background && !imgError && (
        <img
          src={background}
          alt=""
          draggable={false}
          onError={() => setImgError(true)}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
          style={{ objectPosition: backgroundPosition }}
        />
      )}

      {background && !imgError && scrimColor && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{ backgroundColor: scrimColor }}
        />
      )}

      {isStacked ? (
        <div
          className="relative z-10 w-full h-full flex flex-col justify-between min-h-0"
          style={{
            paddingTop: labelTop,
            paddingBottom: glyphBottom,
            paddingLeft: paddingX,
            paddingRight: paddingX,
            rowGap: "3cqh",
          }}
        >
          {fonts.map((f, i) => {
            const baseDelay = i * 0.14
            return (
              <div key={i} className="min-w-0 flex-1 flex flex-col justify-between">
                <div className="min-w-0">
                  <MaskRevealLine
                    as="p"
                    delay={baseDelay}
                    duration={maskDuration}
                    holdDuration={maskHold}
                    loop={loopMask}
                    className="uppercase font-medium leading-none tracking-[0.04em]"
                    style={{ fontSize: "min(2.1cqw, 1.9cqh)" }}
                  >
                    {f.label}
                  </MaskRevealLine>

                  <div style={{ marginTop: "min(1.6cqw, 1.2cqh)" }}>
                    {f.nameLines ? (
                      f.nameLines.map((l, j) => (
                        <MaskRevealLine
                          key={j}
                          as="p"
                          delay={baseDelay + 0.08 + j * 0.06}
                          duration={maskDuration}
                          holdDuration={maskHold}
                          loop={loopMask}
                          className="tracking-[-0.02em] break-words"
                          style={{
                            fontSize: f.nameSize ?? nameSize,
                            lineHeight: f.nameLineHeight ?? 1.05,
                            fontFamily: f.fontFamily,
                            fontWeight: f.fontWeight ?? 500,
                            fontStyle: f.fontStyle,
                          }}
                        >
                          {l}
                        </MaskRevealLine>
                      ))
                    ) : (
                      <MaskRevealLine
                        as="p"
                        delay={baseDelay + 0.08}
                        duration={maskDuration}
                        holdDuration={maskHold}
                        loop={loopMask}
                        className="tracking-[-0.02em] break-words"
                        style={{
                          fontSize: f.nameSize ?? nameSize,
                          lineHeight: f.nameLineHeight ?? 1.05,
                          fontFamily: f.fontFamily,
                          fontWeight: f.fontWeight ?? 500,
                          fontStyle: f.fontStyle,
                        }}
                      >
                        {f.name}
                      </MaskRevealLine>
                    )}
                  </div>
                </div>

                <div className="min-w-0">
                  <MaskRevealLine
                    as="div"
                    delay={baseDelay + 0.16}
                    duration={maskDuration}
                    holdDuration={maskHold}
                    loop={loopMask}
                    className="w-full"
                    style={{
                      fontSize: f.glyphSize ?? glyphSize,
                      lineHeight: f.glyphLineHeight ?? glyphLineHeight,
                      letterSpacing: f.glyphTracking ?? glyphTracking,
                      fontFamily: f.fontFamily,
                      fontWeight: f.fontWeight ?? 500,
                      fontStyle: f.fontStyle,
                      paddingBottom: "0.06em",
                    }}
                  >
                    {f.glyph ?? "Aa"}
                  </MaskRevealLine>
                  <div
                    className="h-[max(2px,0.22cqw)] w-full shrink-0"
                    style={{ backgroundColor: color }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <>
          <div
            className="relative z-10 grid"
            style={{
              marginTop: labelTop,
              marginLeft: paddingX,
              marginRight: paddingX,
              columnGap: gapX,
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            }}
          >
            {fonts.map((f, i) => {
              const baseDelay = i * 0.12
              return (
                <div key={i} className="min-w-0">
                  <MaskRevealLine
                    as="p"
                    delay={baseDelay}
                    duration={maskDuration}
                    holdDuration={maskHold}
                    loop={loopMask}
                    className="uppercase font-medium leading-none tracking-[0.04em]"
                    style={{ fontSize: "min(2.1cqw, 2cqh)" }}
                  >
                    {f.label}
                  </MaskRevealLine>

                  <div style={{ marginTop: "min(3.5cqw, 3cqh)" }}>
                    {f.nameLines ? (
                      f.nameLines.map((l, j) => (
                        <MaskRevealLine
                          key={j}
                          as="p"
                          delay={baseDelay + 0.08 + j * 0.06}
                          duration={maskDuration}
                          holdDuration={maskHold}
                          loop={loopMask}
                          className="tracking-[-0.02em] break-words"
                          style={{
                            fontSize: f.nameSize ?? nameSize,
                            lineHeight: f.nameLineHeight ?? 1.05,
                            fontFamily: f.fontFamily,
                            fontWeight: f.fontWeight ?? 500,
                            fontStyle: f.fontStyle,
                          }}
                        >
                          {l}
                        </MaskRevealLine>
                      ))
                    ) : (
                      <MaskRevealLine
                        as="p"
                        delay={baseDelay + 0.08}
                        duration={maskDuration}
                        holdDuration={maskHold}
                        loop={loopMask}
                        className="tracking-[-0.02em] break-words"
                        style={{
                          fontSize: f.nameSize ?? nameSize,
                          lineHeight: f.nameLineHeight ?? 1.05,
                          fontFamily: f.fontFamily,
                          fontWeight: f.fontWeight ?? 500,
                          fontStyle: f.fontStyle,
                        }}
                      >
                        {f.name}
                      </MaskRevealLine>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          <div
            className="absolute z-10 grid items-end"
            style={{
              bottom: glyphBottom,
              left: paddingX,
              right: paddingX,
              columnGap: gapX,
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            }}
          >
            {fonts.map((f, i) => (
              <div key={i} className="min-w-0 flex flex-col justify-end">
                <MaskRevealLine
                  as="div"
                  delay={i * 0.12 + 0.16}
                  duration={maskDuration}
                  holdDuration={maskHold}
                  loop={loopMask}
                  className="w-full"
                  style={{
                    fontSize: f.glyphSize ?? glyphSize,
                    lineHeight: f.glyphLineHeight ?? glyphLineHeight,
                    letterSpacing: f.glyphTracking ?? glyphTracking,
                    fontFamily: f.fontFamily,
                    fontWeight: f.fontWeight ?? 500,
                    fontStyle: f.fontStyle,
                    paddingBottom: "0.08em",
                  }}
                >
                  {f.glyph ?? "Aa"}
                </MaskRevealLine>
                <div
                  className="h-[max(2px,0.25cqw)] w-full shrink-0"
                  style={{ backgroundColor: color }}
                />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}