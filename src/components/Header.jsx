// src/components/Header.jsx

import React, { useState, useRef, useEffect, useLayoutEffect } from "react"
import { useNavigate, useLocation } from "react-router-dom"
import gsap from "gsap"
import MaskRevealText from "./MaskRevealText"
import { usePageTransition, announcePageLanded } from "./PageTransitionOverlay"

/* ------------------------------------------------------------------
   Layout (matches the 1512px reference)
   - 12-column grid, 20px side padding, 20px gutters
   - Fixed 80px bar height, content vertically centred
   - Full desktop header from 1024px and up (lg:): logo left, then
     WORK / SERVICE / ABOUT ME / GET IN TOUCH as plain text links,
     spread evenly from column 7 to the right edge
   - Below 1024px: plain MENU text (no hover animation). Pressing it
     makes the black menu expand out of the word itself (and shrink back on close)
   - No blur. The header uses mix-blend-mode: difference, so the white
     logo + nav + label invert against whatever is behind them (black on
     light areas, white on dark areas) at every screen size.

   Logo file (in /public):
     /iyosias-logo-white.svg  -> the only logo needed (the blend inverts it)
------------------------------------------------------------------- */

const LOGO_WHITE = "/iyosias-logo-white.svg"

const NAV = [
    // `desktop` is the label in the 1024px+ bar; `label` is used in the menu panel
    { label: "Work", desktop: "Work", target: "#work" },
    { label: "Services", desktop: "Service", target: "#services" },
    { label: "About Me", desktop: "About Me", target: "#about" },
]

// The Work link opens the dedicated /work page; the other links scroll to a homepage section.
const WORK_ROUTE = "/work"
const hrefFor = (target) => (target === "#work" ? WORK_ROUTE : target)

// sessionStorage key used to remember which homepage section to scroll to after a page change.
// Must be a NAMED EXPORT: SiteLayout.jsx imports it.
export const PENDING_SCROLL_KEY = "pendingScroll"

// Extra scroll offset in px when landing on a section. Negative = land higher up
// (shows more above the section's top edge). Tweak this if the title still sits too high or low.
const SCROLL_OFFSET = 0

const GET_IN_TOUCH = { label: "Get In Touch", href: "mailto:info@iyosiasdesign.com" }

// Menu panel footer socials
const SOCIALS_LEFT = [
    { label: "LinkedIn", href: "https://www.linkedin.com/in/iyosias-tekezeshoa-3524031ba/" },
    { label: "Twitter(X)", href: "https://x.com/IyosiasTeke" },
    { label: "Instagram", href: "https://www.instagram.com/iyosias.t/" },
]

const BDO_FONT = "![font-family:'BDO_Grotesk','BDO_Grotesk_Variable','BDO Grotesk',system-ui,sans-serif]"

// Desktop nav link text
const NAV_TEXT = `Nav ${BDO_FONT} !text-[16px] !leading-none uppercase`

// Menu/Close button text
const MENU_BTN_TEXT = `${BDO_FONT} !font-semibold !text-[16px] !leading-none uppercase`

// Menu + Close buttons.
const MENU_BTN = "inline-flex shrink-0 items-center whitespace-nowrap cursor-pointer"
// Menu / Close buttons: no stroke, identical 77 x 26 box so one can morph into the other
const MENU_BOX = "w-[77px] h-[26px] justify-center"

/* ------------------------------------------------------------------
   Roll: GSAP version of the RollingLink hover animation.
   Visible text rolls up and out while a duplicate rolls up from below.
   Hover is read from the closest <a> / <button>, so the whole pill or
   link is the hover target. Put the font classes on <Roll className>
   so both copies match. Pass `text` when children is not a plain string.

   Pass hover={false} to render plain static text (no duplicate copy,
   no listeners). Used for the Menu and Close buttons.
------------------------------------------------------------------- */

const ROLL = { duration: 0.6, ease: "power3.inOut", padY: 0.12, offset: 128 }

function Roll({ children, text, className = "", hover = true }) {
    const wrapRef = useRef(null)
    const topRef = useRef(null)
    const bottomRef = useRef(null)

    useEffect(() => {
        if (!hover) return

        const wrap = wrapRef.current
        const top = topRef.current
        const bottom = bottomRef.current
        if (!wrap || !top || !bottom) return

        const host = wrap.closest("a,button") || wrap
        gsap.set(top, { yPercent: 0 })
        gsap.set(bottom, { yPercent: ROLL.offset })

        const to = (hovered) => {
            const opts = { duration: ROLL.duration, ease: ROLL.ease, overwrite: "auto" }
            gsap.to(top, { yPercent: hovered ? -ROLL.offset : 0, ...opts })
            gsap.to(bottom, { yPercent: hovered ? 0 : ROLL.offset, ...opts })
        }

        const onEnter = (e) => {
            if (e.pointerType === "touch") return
            to(true)
        }
        const onLeave = () => to(false)
        const onFocus = () => {
            if (host.matches(":focus-visible")) to(true)
        }

        host.addEventListener("pointerenter", onEnter)
        host.addEventListener("pointerleave", onLeave)
        host.addEventListener("focus", onFocus)
        host.addEventListener("blur", onLeave)
        return () => {
            host.removeEventListener("pointerenter", onEnter)
            host.removeEventListener("pointerleave", onLeave)
            host.removeEventListener("focus", onFocus)
            host.removeEventListener("blur", onLeave)
            gsap.killTweensOf([top, bottom])
        }
    }, [hover])

    // Static version: plain text, no rolling copy
    if (!hover) {
        return <span className={`inline-block whitespace-nowrap ${className}`}>{children}</span>
    }

    return (
        <span
            ref={wrapRef}
            className={`relative inline-block overflow-hidden whitespace-nowrap ${className}`}
            style={{
                paddingTop: `${ROLL.padY}em`,
                paddingBottom: `${ROLL.padY}em`,
                marginTop: `-${ROLL.padY}em`,
                marginBottom: `-${ROLL.padY}em`,
            }}
        >
            <span ref={topRef} className="block will-change-transform">
                {children}
            </span>
            <span
                ref={bottomRef}
                aria-hidden="true"
                className="absolute left-0 right-0 block will-change-transform"
                style={{ top: `${ROLL.padY}em` }}
            >
                {text ?? children}
            </span>
        </span>
    )
}

/* ------------------------------------------------------------------
   RollText: the same per-letter rolling link text used on the Home ticker titles.
   Each letter rolls up and out while its twin rolls in from below, 18ms apart.
   Hover is read from the closest <a> / <button> (mouse + keyboard focus), so the
   whole link is the hover target. Put the font classes on className.
------------------------------------------------------------------- */

function RollText({ text, className = "" }) {
    const wrapRef = useRef(null)
    const [active, setActive] = useState(false)

    useEffect(() => {
        const host = wrapRef.current?.closest("a,button")
        if (!host) return
        const onEnter = (e) => {
            if (e.pointerType === "mouse") setActive(true)
        }
        const onLeave = () => setActive(false)
        const onFocus = () => {
            if (host.matches(":focus-visible")) setActive(true)
        }
        host.addEventListener("pointerenter", onEnter)
        host.addEventListener("pointerleave", onLeave)
        host.addEventListener("focus", onFocus)
        host.addEventListener("blur", onLeave)
        return () => {
            host.removeEventListener("pointerenter", onEnter)
            host.removeEventListener("pointerleave", onLeave)
            host.removeEventListener("focus", onFocus)
            host.removeEventListener("blur", onLeave)
        }
    }, [])

    return (
        <span
            ref={wrapRef}
            aria-label={text}
            className={`relative inline-flex overflow-hidden align-top whitespace-pre ${className}`}
        >
            {Array.from(text).map((ch, i) => {
                const glyph = ch === " " ? "\u00A0" : ch
                return (
                    <span
                        key={i}
                        aria-hidden="true"
                        className="relative inline-block"
                        style={{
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

/* ------------------------------------------------------------------
   FitWidth: scales its text so it spans the full width of its box.
   Measures the text at 100px, then sets the font size that makes it
   exactly as wide as the box. Re-fits when the box resizes (the menu
   panel is hidden until opened, so the first real size arrives via
   the ResizeObserver) and once the fonts have loaded.
   Children must inherit their font size (use !text-[1em]).
------------------------------------------------------------------- */

function FitWidth({ children, className = "" }) {
    const boxRef = useRef(null)
    const textRef = useRef(null)

    useLayoutEffect(() => {
        const box = boxRef.current
        const text = textRef.current
        if (!box || !text) return

        const fit = () => {
            const boxW = box.clientWidth
            if (!boxW) return // hidden (menu closed)
            text.style.fontSize = "100px"
            const textW = text.getBoundingClientRect().width
            if (!textW) return
            text.style.fontSize = `${(100 * boxW * 0.997) / textW}px`
        }

        fit()
        const ro = new ResizeObserver(fit)
        ro.observe(box)
        document.fonts?.ready?.then(fit)
        return () => ro.disconnect()
    }, [])

    return (
        <div ref={boxRef} className={`w-full ${className}`}>
            <div ref={textRef} className="w-fit whitespace-nowrap">
                {children}
            </div>
        </div>
    )
}

/* ------------------------------------------------------------------ */

export default function Header({ opacity = 1, scrollToTarget }) {
    const navigate = useNavigate()
    const location = useLocation()
    const pageTransition = usePageTransition()

    const [menuOpen, setMenuOpen] = useState(false)
    const [revealActive, setRevealActive] = useState(false)

    const headerRef = useRef(null)
    const rowRef = useRef(null)
    const mobileMenuRef = useRef(null)
    const menuBtnRef = useRef(null)
    const closeBtnRef = useRef(null)
    const closeLblMenuRef = useRef(null)
    const closeLblCloseRef = useRef(null)
    const closePillRef = useRef(null)
    // true while we programmatically land on a section (the scroll-linked header must ignore it)
    const landingRef = useRef(false)

    useEffect(() => {
        const el = headerRef.current
        if (!el) return

        const mq = window.matchMedia("(max-width: 767px)")
        const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        const HIDE_GAIN = 2
        // Must outlast a stalled frame or two: this page runs WebGL, a ticker and springs, so Safari
        // can hold scroll events back for >90ms mid-gesture. Settling then makes the header blink.
        const SETTLE_DELAY = 180
        const SETTLE_DURATION = 0.28
        const JITTER = 1.5 // px; smaller reversals (momentum rounding) don't change direction
        const clamp = (n, a, b) => Math.min(b, Math.max(a, n))
        // force3D: true keeps the header on its own compositor layer. GSAP's default ("auto")
        // swaps translate3d for a 2D transform when a tween ends, and iOS re-creates the layer
        // (and re-evaluates mix-blend-mode) for a frame when that happens.
        const FORCE3D = { force3D: true }

        let H = el.offsetHeight
        let offset = 0
        let lastY = Math.max(0, window.scrollY)
        let lastDir = 0
        let settleTimer = 0
        let touching = false

        // Position the header from the scroll event itself; going through requestAnimationFrame
        // lands it a frame behind Safari's compositor-driven scroll.
        const paint = () => {
            gsap.set(el, { y: offset, ...FORCE3D })
        }

        const settle = () => {
            // Never settle with a finger on the screen: the user is still mid-gesture.
            if (touching) {
                clearTimeout(settleTimer)
                settleTimer = setTimeout(settle, SETTLE_DELAY)
                return
            }
            const hide = lastDir > 0 && offset < -4
            const to = hide ? -H : 0
            offset = to
            gsap.to(el, {
                y: to,
                duration: reduce ? 0 : SETTLE_DURATION,
                ease: "power3.out",
                overwrite: true,
                ...FORCE3D,
            })
        }

        const scheduleSettle = () => {
            clearTimeout(settleTimer)
            settleTimer = setTimeout(settle, SETTLE_DELAY)
        }

        const onScroll = () => {
            // Clamp to the real scroll range so rubber-banding past the top or bottom isn't read
            // as a scroll back up (which pops the header in).
            const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
            const y = clamp(window.scrollY, 0, maxY)
            if (landingRef.current) {
                lastY = y
                return
            }
            const diff = y - lastY
            lastY = y
            if (!diff) return

            if (gsap.isTweening(el)) {
                offset = gsap.getProperty(el, "y")
                gsap.killTweensOf(el)
            }

            if (Math.abs(diff) >= JITTER) lastDir = diff
            H = el.offsetHeight
            offset =
                y <= 0 || menuOpen
                    ? 0
                    : clamp(offset - (diff > 0 ? diff * HIDE_GAIN : diff), -H, 0)

            paint()
            scheduleSettle()
        }

        const onTouchStart = () => {
            touching = true
        }
        // A lift with no momentum fires no further scroll event, so settle from here too.
        const onTouchEnd = () => {
            touching = false
            scheduleSettle()
        }
        const onScrollEnd = () => {
            if (!touching) scheduleSettle()
        }

        const reset = () => {
            offset = 0
            gsap.killTweensOf(el)
            gsap.set(el, { clearProps: "transform" })
        }

        const attach = () => {
            lastY = Math.max(0, window.scrollY)
            window.addEventListener("scroll", onScroll, { passive: true })
            window.addEventListener("touchstart", onTouchStart, { passive: true })
            window.addEventListener("touchend", onTouchEnd, { passive: true })
            window.addEventListener("touchcancel", onTouchEnd, { passive: true })
            window.addEventListener("scrollend", onScrollEnd, { passive: true })
        }
        const detach = () => {
            window.removeEventListener("scroll", onScroll)
            window.removeEventListener("touchstart", onTouchStart)
            window.removeEventListener("touchend", onTouchEnd)
            window.removeEventListener("touchcancel", onTouchEnd)
            window.removeEventListener("scrollend", onScrollEnd)
            clearTimeout(settleTimer)
            touching = false
        }

        const onBreakpoint = (e) => {
            if (e.matches) attach()
            else {
                detach()
                reset()
            }
        }

        if (mq.matches) attach()
        if (menuOpen) {
            offset = 0
            gsap.to(el, { y: 0, duration: 0.2, overwrite: true, force3D: true })
        }
        mq.addEventListener("change", onBreakpoint)

        return () => {
            mq.removeEventListener("change", onBreakpoint)
            detach()
            reset()
        }
    }, [menuOpen, location.pathname])

    useEffect(() => {
        const menuEl = mobileMenuRef.current
        const closeEl = closeBtnRef.current
        const lblMenu = closeLblMenuRef.current
        const lblClose = closeLblCloseRef.current
        const pill = closePillRef.current
        const menuBtn = menuBtnRef.current
        if (!menuEl || !menuBtn) return

        const isTablet = window.matchMedia("(min-width: 768px)").matches
        const clear = "top,right,left,bottom,width,height,backgroundColor,borderRadius,clipPath,opacity,willChange"
        const CLEAR = "rgba(0,0,0,0)"
        const MENU_RADIUS = 16
        const PHONE_END_RADIUS = 0
        const endRadius = isTablet ? MENU_RADIUS : PHONE_END_RADIUS

        const full = isTablet
            ? {
                  top: 10,
                  right: 10,
                  width: Math.max(window.innerWidth * 0.6, 520),
                  height: Math.min(640, window.innerHeight - 20),
              }
            : {
                  top: 0,
                  right: 0,
                  width: window.innerWidth,
                  height: window.innerHeight,
              }

        const wordBox = () => {
            const r = menuBtn.getBoundingClientRect()
            return {
                top: r.top,
                right: window.innerWidth - r.right,
                width: r.width,
                height: r.height,
            }
        }

        const clipFull = (radius) => `inset(0px 0px 0px 0px round ${radius}px)`
        const clipFor = (box, radius) => {
            const t = box.top - full.top
            const r = box.right - full.right
            const b = full.height - t - box.height
            const l = full.width - r - box.width
            return `inset(${t}px ${r}px ${b}px ${l}px round ${radius}px)`
        }
        const closeOffset = (cs, box) => ({
            x: parseFloat(cs.right) - (box.right - full.right),
            y: box.top - full.top - parseFloat(cs.top),
        })
        const cardBox = { top: full.top, right: full.right, width: full.width, height: full.height }

        gsap.killTweensOf(menuEl)
        if (closeEl) gsap.killTweensOf([closeEl, lblMenu, lblClose, pill])

        if (menuOpen) {
            document.body.style.overflow = "hidden"

            const opts = { duration: 0.85, ease: "expo.inOut" }

            const wb = wordBox()
            gsap.set(menuEl, {
                display: "block",
                opacity: 1,
                left: "auto",
                bottom: "auto",
                backgroundColor: CLEAR,
                willChange: "clip-path",
                ...cardBox,
                clipPath: clipFor(wb, MENU_RADIUS),
            })
            gsap.set(menuBtn, { autoAlpha: 0 })

            if (closeEl) {
                const startColor = getComputedStyle(menuBtn).color
                const cs = getComputedStyle(closeEl)
                gsap.set(closeEl, { autoAlpha: 1, ...closeOffset(cs, wb), color: startColor })
                gsap.set(pill, { scale: 0 })
                gsap.set(lblMenu, { autoAlpha: 1 })
                gsap.set(lblClose, { autoAlpha: 0 })
                gsap.to(closeEl, { x: 0, y: 0, ...opts })
                gsap.to(closeEl, { color: "#000000", duration: 0.35, delay: 0.1, ease: "power2.out" })
                gsap.to(pill, { scale: 1, duration: 0.6, ease: "expo.inOut" })
                gsap.to(lblMenu, { autoAlpha: 0, duration: 0.15, delay: 0.2, ease: "none" })
                gsap.to(lblClose, { autoAlpha: 1, duration: 0.15, delay: 0.35, ease: "none" })
            }

            gsap.to(menuEl, {
                clipPath: clipFull(endRadius),
                backgroundColor: "#000000",
                ...opts,
                onComplete: () => {
                    gsap.set(menuEl, { clipPath: "none", willChange: "auto" })
                    if (!isTablet) gsap.set(menuEl, { clearProps: "top,right,left,bottom,width,height" })
                },
            })

            setRevealActive(true)
            return
        }

        document.body.style.overflow = ""

        const finish = () => {
            gsap.set(menuEl, { display: "none" })
            gsap.set(menuEl, { clearProps: clear })
            gsap.set(menuBtn, { clearProps: "opacity,visibility" })
            if (closeEl) gsap.set([closeEl, lblMenu, lblClose, pill], { clearProps: "opacity,visibility,transform,color" })
            setRevealActive(false)
        }

        if (getComputedStyle(menuEl).display === "none") {
            finish()
            return
        }

        const endColor = getComputedStyle(menuBtn).color
        const opts = { duration: 0.75, ease: "expo.inOut" }

        const wb = wordBox()
        gsap.set(menuEl, {
            left: "auto",
            bottom: "auto",
            willChange: "clip-path",
            ...cardBox,
            clipPath: clipFull(endRadius),
        })
        gsap.to(menuEl, { clipPath: clipFor(wb, MENU_RADIUS), backgroundColor: CLEAR, ...opts, onComplete: finish })
        if (closeEl) {
            const cs = getComputedStyle(closeEl)
            gsap.to(closeEl, { ...closeOffset(cs, wb), ...opts })
            gsap.to(closeEl, { color: endColor, duration: 0.3, delay: 0.2, ease: "power2.in" })
            gsap.to(pill, { scale: 0, duration: 0.5, delay: 0.05, ease: "expo.inOut" })
            gsap.to(lblClose, { autoAlpha: 0, duration: 0.15, delay: 0.05, ease: "none" })
            gsap.to(lblMenu, { autoAlpha: 1, duration: 0.15, delay: 0.2, ease: "none" })
        }
    }, [menuOpen])

    useEffect(() => {
        setMenuOpen(false)
    }, [location.pathname])

    useEffect(() => {
        const mq = window.matchMedia("(min-width: 1024px)")
        const onChange = (e) => {
            if (e.matches) setMenuOpen(false)
        }
        mq.addEventListener("change", onChange)
        return () => mq.removeEventListener("change", onChange)
    }, [])

    useEffect(() => {
        return () => {
            document.body.style.overflow = ""
        }
    }, [])

    useLayoutEffect(() => {
        if (location.pathname !== "/") return

        let target = null
        try {
            target = sessionStorage.getItem(PENDING_SCROLL_KEY)
        } catch {}
        if (!target && location.hash) target = location.hash
        if (!target) return
        try {
            sessionStorage.removeItem(PENDING_SCROLL_KEY)
        } catch {}

        let cancelled = false
        let raf = 0
        let quietTimer = 0
        let hardStop = 0
        let ro = null

        const pageShift = () => {
            const main = document.querySelector("[data-page-transition]")
            if (!main) return 0
            const t = getComputedStyle(main).transform
            return t && t !== "none" ? new DOMMatrixReadOnly(t).m42 : 0
        }
        const targetY = (el) => el.getBoundingClientRect().top - pageShift() + window.scrollY + SCROLL_OFFSET

        const jump = (el) => {
            const y = Math.max(0, targetY(el))
            window.scrollTo({ top: y, behavior: "instant" })
        }
        const offBy = (el) => Math.abs(targetY(el) - window.scrollY)

        const userEvents = ["wheel", "touchstart", "keydown", "mousedown"]

        const finish = () => {
            if (cancelled) return
            cancelled = true
            cancelAnimationFrame(raf)
            clearTimeout(quietTimer)
            clearTimeout(hardStop)
            ro?.disconnect()
            userEvents.forEach((ev) => window.removeEventListener(ev, finish))
            landingRef.current = false
            announcePageLanded()
        }

        userEvents.forEach((ev) => window.addEventListener(ev, finish, { passive: true }))

        landingRef.current = true

        const watchLayout = (el) => {
            let pending = false
            ro = new ResizeObserver(() => {
                if (cancelled || pending) return
                pending = true
                raf = requestAnimationFrame(() => {
                    pending = false
                    if (cancelled) return
                    if (offBy(el) > 1) jump(el)
                    clearTimeout(quietTimer)
                    quietTimer = setTimeout(finish, 400)
                })
            })
            ro.observe(document.documentElement)
            quietTimer = setTimeout(finish, 400)
            hardStop = setTimeout(finish, 2500)
        }

        const land = (el) => {
            jump(el)
            const fontsReady = document.fonts?.ready ?? Promise.resolve()
            fontsReady.then(() => {
                if (cancelled) return
                raf = requestAnimationFrame(() => {
                    if (cancelled) return
                    if (offBy(el) > 1) jump(el)
                    watchLayout(el)
                })
            })
        }

        const first = document.querySelector(target)
        if (first) {
            land(first)
        } else {
            let frames = 0
            const poll = () => {
                if (cancelled) return
                const el = document.querySelector(target)
                if (el) return land(el)
                if (++frames > 240) return finish()
                raf = requestAnimationFrame(poll)
            }
            raf = requestAnimationFrame(poll)
        }

        return finish
    }, [location.pathname, location.hash])

    const handleNavClick = (e, targetId) => {
        e.preventDefault()
        const wasOpen = menuOpen
        setMenuOpen(false)

        const go = (to) => {
            if (pageTransition?.triggerTransition) pageTransition.triggerTransition(to)
            else navigate(to)
        }

        const run = () => {
            if (targetId === "#work") {
                if (location.pathname !== WORK_ROUTE) go(WORK_ROUTE)
                return
            }
            if (location.pathname !== "/") {
                try {
                    sessionStorage.setItem(PENDING_SCROLL_KEY, targetId)
                } catch {}
                go("/" + targetId)
                return
            }
            window.dispatchEvent(new CustomEvent("header-anchor", { detail: targetId }))
            if (scrollToTarget) {
                scrollToTarget(targetId)
            } else {
                document.querySelector(targetId)?.scrollIntoView({ behavior: "smooth" })
            }
        }

        if (wasOpen) setTimeout(run, 650)
        else run()
    }

    const handleLogoClick = (e) => {
        e.preventDefault()
        setMenuOpen(false)
        if (location.pathname === "/") {
            if (scrollToTarget) scrollToTarget(0)
            else window.scrollTo({ top: 0, behavior: "smooth" })
        } else if (pageTransition?.triggerTransition) {
            pageTransition.triggerTransition("/")
        } else {
            navigate("/")
        }
    }

    const textColorClass = "text-white"

    const logoSize = "h-[28px] lg:h-[34px] w-auto block"

    return (
        <>
            <header
                ref={headerRef}
                style={{ opacity }}
                className={`fixed top-0 left-0 w-full h-[80px] z-50 px-[20px] pointer-events-none select-none mix-blend-difference will-change-transform ${BDO_FONT}`}
            >
                <div ref={rowRef} className="grid grid-cols-12 gap-x-[20px] items-center h-full">
                    <div className="col-span-6 pointer-events-auto">
                        <a href="/" onClick={handleLogoClick} className="relative inline-block cursor-pointer" aria-label="Home">
                            <img src={LOGO_WHITE} alt="Iyosias" draggable={false} className={logoSize} />
                        </a>
                    </div>

                    <nav
                        className={`hidden lg:flex col-start-7 col-span-6 items-center justify-between pointer-events-none ${textColorClass}`}
                    >
                        {NAV.map(({ desktop, target, label }) => (
                            <a
                                key={label}
                                href={hrefFor(target)}
                                onClick={(e) => handleNavClick(e, target)}
                                className="block w-fit cursor-pointer pointer-events-auto"
                            >
                                <RollText className={NAV_TEXT} text={desktop} />
                            </a>
                        ))}
                        <a
                            href={GET_IN_TOUCH.href}
                            className="block w-fit cursor-pointer pointer-events-auto"
                        >
                            <RollText className={NAV_TEXT} text={GET_IN_TOUCH.label} />
                        </a>
                    </nav>

                    <div className="lg:hidden col-span-6 flex justify-end pointer-events-auto">
                        <button
                            ref={menuBtnRef}
                            type="button"
                            onClick={() => setMenuOpen(true)}
                            aria-expanded={menuOpen}
                            aria-controls="mobile-menu"
                            className={`${MENU_BTN} ${MENU_BOX} ${textColorClass}`}
                        >
                            <Roll hover={false} className={MENU_BTN_TEXT}>Menu</Roll>
                        </button>
                    </div>
                </div>
            </header>

            {menuOpen && (
                <div
                    aria-hidden="true"
                    onClick={() => setMenuOpen(false)}
                    className="hidden md:block lg:hidden fixed inset-0 z-[99]"
                />
            )}

            <div
                id="mobile-menu"
                ref={mobileMenuRef}
                style={{ display: "none" }}
                className={`lg:hidden fixed z-[100] bg-black text-white inset-0 overflow-hidden md:inset-auto md:top-[10px] md:right-[10px] md:w-[max(60vw,520px)] md:h-[min(640px,calc(100dvh-20px))] md:rounded-[16px] ${BDO_FONT}`}
            >
                <div className="absolute top-0 right-0 flex flex-col w-[100vw] h-[100dvh] px-[20px] pb-[40px] md:w-[max(60vw,520px)] md:h-[min(640px,calc(100dvh-20px))] md:p-[20px]">
                    <div className="flex items-center w-full h-[80px] flex-none md:hidden">
                        <a href="/" onClick={handleLogoClick} className="block cursor-pointer" aria-label="Home">
                            <img src={LOGO_WHITE} alt="Iyosias" draggable={false} className="h-[28px] w-auto block" />
                        </a>
                    </div>

                    <button
                        ref={closeBtnRef}
                        type="button"
                        onClick={() => setMenuOpen(false)}
                        aria-label="Close menu"
                        className={`${MENU_BTN} ${MENU_BOX} absolute z-10 top-[27px] right-[20px] md:top-[12px] md:right-[12px] text-white`}
                    >
                        <span ref={closePillRef} aria-hidden="true" className="absolute inset-0 rounded-full bg-white" />
                        <span className="relative block w-full h-[16px] overflow-hidden">
                            <span ref={closeLblMenuRef} className="absolute inset-0 flex items-center justify-center pt-[2px]">
                                <span className={MENU_BTN_TEXT}>Menu</span>
                            </span>
                            <span ref={closeLblCloseRef} className="absolute inset-0 flex items-center justify-center pt-[2px]">
                                <Roll hover={false} className={MENU_BTN_TEXT}>Close</Roll>
                            </span>
                        </span>
                    </button>

                    <nav className="flex flex-col mt-auto mb-[24px] md:mt-0 md:mb-0 md:absolute md:left-0 md:right-0 md:top-[22%] md:px-[40px]">
                        {NAV.map(({ label, target }, idx) => (
                            <a
                                key={label}
                                href={hrefFor(target)}
                                onClick={(e) => handleNavClick(e, target)}
                                className="block w-fit cursor-pointer"
                            >
                                <Roll text={label} className={`H3 ${BDO_FONT} !leading-[1.12] uppercase !whitespace-nowrap max-md:!text-[clamp(28px,8.2vw,36px)]`}>
                                    <MaskRevealText
                                        as="span"
                                        mode="words"
                                        active={revealActive}
                                        delay={0.45 + idx * 0.12}
                                        stagger={0.06}
                                        className="block"
                                    >
                                        {label}
                                    </MaskRevealText>
                                </Roll>
                            </a>
                        ))}
                    </nav>

                    <div className="md:mt-auto flex flex-col md:px-[20px] md:pb-[28px]">
                        <div className="h-px w-full bg-white/15 mb-[20px]" />

                        <div className="flex items-start justify-between">
                            <div className="flex flex-col gap-[4px]">
                                {SOCIALS_LEFT.map(({ label, href }, idx) => (
                                    <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="block w-fit cursor-pointer">
                                        <Roll text={label} className={`Nav ${BDO_FONT} !text-[16px] uppercase`}>
                                            <MaskRevealText
                                                as="span"
                                                mode="words"
                                                active={revealActive}
                                                delay={1.0 + idx * 0.08}
                                                stagger={0.05}
                                                className="block"
                                            >
                                                {label}
                                            </MaskRevealText>
                                        </Roll>
                                    </a>
                                ))}
                            </div>
                        </div>

                        <div className="h-px w-full bg-white/15 mt-[16px]" />

                        <FitWidth className="mt-[16px]">
                            <a
                                href={GET_IN_TOUCH.href}
                                onClick={() => setMenuOpen(false)}
                                className="block w-fit cursor-pointer"
                            >
                                <Roll text="GET IN TOUCH" className={`H3 ${BDO_FONT} !text-[1em] !leading-[1.05] uppercase block`}>
                                    <MaskRevealText
                                        as="span"
                                        mode="words"
                                        active={revealActive}
                                        delay={0.45 + NAV.length * 0.12}
                                        stagger={0.06}
                                        className="block"
                                    >
                                        GET IN TOUCH
                                    </MaskRevealText>
                                </Roll>
                            </a>
                        </FitWidth>
                    </div>
                </div>
            </div>
        </>
    )
}