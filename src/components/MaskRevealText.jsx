// src/components/MaskRevealText.jsx

import React, { useLayoutEffect, useRef, useMemo, useSyncExternalStore } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

gsap.registerPlugin(ScrollTrigger)

// Replaces lib/viewport: reads the breakpoint straight from the browser.
// The server snapshot is "wide" so the first client render matches the prerendered HTML.
const useMinWidth = (px) =>
  useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(`(min-width: ${px}px)`)
      mq.addEventListener("change", onChange)
      return () => mq.removeEventListener("change", onChange)
    },
    () => window.matchMedia(`(min-width: ${px}px)`).matches,
    () => true
  )

const LINES_FROM = { md: 768, lg: 1024 }
const PAD_Y = "0.14em"
const PAD_X = "0.08em"

const maskStyle = {
    padding: `0 ${PAD_X} ${PAD_Y}`,
    margin: `0 -${PAD_X} -${PAD_Y}`,
}

export default function MaskRevealText({
    children,
    as = "div",
    mode = "words",
    linesFrom,
    delay = 0,
    stagger = 0.05,
    duration = 1.2,
    ease = "power3.out",
    fade = true, // false = pure mask slide (no opacity), as in Osmo's masked reveal
    active,
    className = "",
}) {
    const isMd = useMinWidth(LINES_FROM.md)
    const isLg = useMinWidth(LINES_FROM.lg)

    const containerRef = useRef(null)
    const Tag = as

    const isString = typeof children === "string"
    const useLines =
        isString &&
        mode === "lines" &&
        (!linesFrom || (linesFrom === "md" ? isMd : linesFrom === "lg" ? isLg : true))
    const useLetters = mode === "letters"

    const tokens = useMemo(() => {
        const out = []
        const parts = React.Children.toArray(children)
        parts.forEach((child, ci) => {
            if (typeof child === "string" || typeof child === "number") {
                const str = String(child)
                if (useLines) {
                    str.split("\n")
                        .map((l) => l.trim())
                        .filter(Boolean)
                        .forEach((l) => out.push({ type: "line", text: l }))
                    return
                }
                str.split(/(\s+)/).forEach((piece) => {
                    if (!piece) return
                    if (/^\s+$/.test(piece)) out.push({ type: "space" })
                    else out.push({ type: "word", text: piece })
                })
            } else {
                out.push({ type: "node", node: child, key: child.key ?? `n${ci}` })
            }
        })
        if (isString) {
            while (out[0]?.type === "space") out.shift()
            while (out[out.length - 1]?.type === "space") out.pop()
        }
        return out
    }, [children, useLines, isString])

    const contentKey = tokens
        .map((t) => (t.type === "node" ? `<${t.key}>` : t.type === "space" ? " " : t.text))
        .join("|")

    useLayoutEffect(() => {
        const el = containerRef.current
        if (!el) return

        // Reduced motion: leave the text visible and static.
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return

        const innerSpans = el.querySelectorAll(".mask-inner")
        if (!innerSpans.length) return

        const hiddenState = fade ? { y: "110%", opacity: 0 } : { y: "125%" }
        gsap.set(innerSpans, hiddenState)

        const animConfig = {
            y: "0%",
            ...(fade ? { opacity: 1 } : {}),
            duration,
            stagger: stagger,
            delay: delay,
            ease,
        }

        if (active !== undefined) {
            if (active) {
                gsap.to(innerSpans, animConfig)
            } else {
                gsap.set(innerSpans, hiddenState)
            }
        } else {
            const st = ScrollTrigger.create({
                trigger: el,
                start: "top 85%",
                once: true,
                onEnter: () => {
                    gsap.to(innerSpans, animConfig)
                },
            })
            return () => st.kill()
        }
    }, [active, delay, stagger, duration, ease, fade, contentKey, useLetters])

    const flatLabel = tokens
        .map((t) =>
            t.type === "space" || t.type === "node" ? " " : t.type === "line" ? `${t.text} ` : t.text
        )
        .join("")
        .replace(/\s+/g, " ")
        .trim()

    const renderWord = (text, key) => {
        if (useLetters) {
            return (
                <span
                    key={key}
                    aria-hidden="true"
                    className="inline-block whitespace-nowrap align-top"
                >
                    {Array.from(text).map((ch, j) => (
                        <span
                            key={`${ch}-${j}`}
                            className="inline-block overflow-hidden align-top"
                            style={maskStyle}
                        >
                            <span className="mask-inner inline-block will-change-transform">
                                {ch}
                            </span>
                        </span>
                    ))}
                </span>
            )
        }
        return (
            <span
                key={key}
                aria-hidden="true"
                className="inline-block overflow-hidden align-top"
                style={maskStyle}
            >
                <span className="mask-inner inline-block will-change-transform">
                    {text}
                </span>
            </span>
        )
    }

    return (
        <Tag ref={containerRef} className={className}>
            {/* aria-label isn't allowed on a plain div/span, so screen readers get the
                full sentence as real (visually hidden) text; the animated pieces stay aria-hidden. */}
            {flatLabel && <span className="sr-only">{flatLabel}</span>}
            {tokens.map((t, i) => {
                if (t.type === "space") return <React.Fragment key={`s${i}`}> </React.Fragment>
                if (t.type === "node") return t.node
                if (t.type === "line") {
                    return (
                        <span
                            key={`l${i}`}
                            aria-hidden="true"
                            className="block overflow-hidden"
                            style={maskStyle}
                        >
                            <span className="mask-inner block will-change-transform">
                                {t.text}
                            </span>
                        </span>
                    )
                }
                return renderWord(t.text, `w${i}`)
            })}
        </Tag>
    )
}