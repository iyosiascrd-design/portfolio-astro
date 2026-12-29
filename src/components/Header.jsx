// src/components/Header.jsx

import React, { useState, useRef, useEffect, useLayoutEffect } from "react"
import { useNavigate, useLocation } from "react-router-dom"
import gsap from "gsap"
import MaskRevealText from "./MaskRevealText"
import { usePageTransition, announcePageLanded } from "./PageTransitionOverlay"

const LOGO_WHITE = "/iyosias-logo-white.svg"

// Desktop nav sits on the page's 12-column grid (20px margin, 20px gutter).
// The nav is a 7-column subgrid that starts at page column 6, so these slots land on
// page columns 6, 8 and 10, and "Get In Touch" is right-aligned in columns 11-12.
// Change the col-start numbers to move a link (sub-column n = page column n + 5).
const NAV = [
    { label: "Work", desktop: "Work", target: "#work", col: "col-start-1 row-start-1" },
    { label: "Services", desktop: "Service", target: "#services", col: "col-start-3 row-start-1" },
    { label: "About Me", desktop: "About Me", target: "#about", col: "col-start-5 row-start-1" },
]
const GET_IN_TOUCH_COL = "col-start-6 col-span-2 row-start-1 justify-self-end"

const WORK_ROUTE = "/work"
const hrefFor = (target) => (target === "#work" ? WORK_ROUTE : target)

export const PENDING_SCROLL_KEY = "pendingScroll"

const SCROLL_OFFSET = 0

// The header also appears while the mouse is within this many px of the top of the window.
const PEEK_ZONE = 140

const GET_IN_TOUCH = { label: "Get In Touch", href: "mailto:info@iyosiasdesign.com" }

const SOCIALS_LEFT = [
    { label: "LinkedIn", href: "https://www.linkedin.com/in/iyosias-tekezeshoa-3524031ba/" },
    { label: "Twitter(X)", href: "https://x.com/IyosiasTeke" },
    { label: "Instagram", href: "https://www.instagram.com/iyosias.t/" },
]

const BDO_FONT = "![font-family:'BDO_Grotesk','BDO_Grotesk_Variable','BDO Grotesk',system-ui,sans-serif]"

const NAV_TEXT = `Nav ${BDO_FONT} !text-[16px] !leading-none !tracking-[0.02em] uppercase`

const MENU_BTN_TEXT = `${BDO_FONT} !font-semibold !text-[16px] !leading-none !tracking-[0.02em] uppercase`

const MENU_BTN = "inline-flex shrink-0 items-center whitespace-nowrap cursor-pointer"
const MENU_BOX = "w-[77px] h-[26px] justify-center"

const ROLL = { duration: 0.6, ease: "power3.inOut", padY: 0.12, offset: 128 }

const prefersReducedMotion = () =>
    typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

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
            const opts = { duration: prefersReducedMotion() ? 0 : ROLL.duration, ease: ROLL.ease, overwrite: "auto" }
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

function RollText({ text, className = "" }) {
    const wrapRef = useRef(null)
    const [active, setActive] = useState(false)
    const [reduce, setReduce] = useState(false)

    useEffect(() => {
        setReduce(prefersReducedMotion())
    }, [])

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
                            transform: active && !reduce ? "translateY(-100%)" : "translateY(0)",
                            transition: reduce ? "none" : "transform 380ms cubic-bezier(0.32, 0.72, 0, 1)",
                            transitionDelay: `${i * 10}ms`,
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

function FitWidth({ children, className = "" }) {
    const boxRef = useRef(null)
    const textRef = useRef(null)

    useLayoutEffect(() => {
        const box = boxRef.current
        const text = textRef.current
        if (!box || !text) return

        const fit = () => {
            const boxW = box.clientWidth
            if (!boxW) return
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

// The header is transparent with white text and mix-blend-difference, so the logo and text
// invert automatically over whatever is behind them (the old `dark` prop is no longer needed).
export default function Header({ scrollToTarget }) {
    const navigate = useNavigate()
    const location = useLocation()
    const pageTransition = usePageTransition()

    const [menuOpen, setMenuOpen] = useState(false)
    const [revealActive, setRevealActive] = useState(false)
    const [hidden, setHidden] = useState(false)
    const [activeTarget, setActiveTarget] = useState(null)
    const [peek, setPeek] = useState(false)

    const headerRef = useRef(null)
    const rowRef = useRef(null)
    const mobileMenuRef = useRef(null)
    const menuBtnRef = useRef(null)
    const closeBtnRef = useRef(null)
    const closeLblMenuRef = useRef(null)
    const closeLblCloseRef = useRef(null)
    const closePillRef = useRef(null)
    const landingRef = useRef(false)
    const lockRef = useRef(0)

    useEffect(() => {
        const menuEl = mobileMenuRef.current
        const closeEl = closeBtnRef.current
        const lblMenu = closeLblMenuRef.current
        const lblClose = closeLblCloseRef.current
        const pill = closePillRef.current
        const menuBtn = menuBtnRef.current
        if (!menuEl || !menuBtn) return

        const isTablet = window.matchMedia("(min-width: 768px)").matches
        const D = (n) => (prefersReducedMotion() ? 0 : n)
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

            const opts = { duration: D(0.85), ease: "expo.inOut" }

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
                gsap.to(closeEl, { color: "#000000", duration: D(0.35), delay: D(0.1), ease: "power2.out" })
                gsap.to(pill, { scale: 1, duration: D(0.6), ease: "expo.inOut" })
                gsap.to(lblMenu, { autoAlpha: 0, duration: D(0.15), delay: D(0.2), ease: "none" })
                gsap.to(lblClose, { autoAlpha: 1, duration: D(0.15), delay: D(0.35), ease: "none" })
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
            const hadFocus = menuEl.contains(document.activeElement)
            gsap.set(menuEl, { display: "none" })
            gsap.set(menuEl, { clearProps: clear })
            gsap.set(menuBtn, { clearProps: "opacity,visibility" })
            if (closeEl) gsap.set([closeEl, lblMenu, lblClose, pill], { clearProps: "opacity,visibility,transform,color" })
            setRevealActive(false)
            if (hadFocus) menuBtn.focus({ preventScroll: true })
        }

        if (getComputedStyle(menuEl).display === "none") {
            finish()
            return
        }

        const endColor = getComputedStyle(menuBtn).color
        const opts = { duration: D(0.75), ease: "expo.inOut" }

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
            gsap.to(closeEl, { color: endColor, duration: D(0.3), delay: D(0.2), ease: "power2.in" })
            gsap.to(pill, { scale: 0, duration: D(0.5), delay: D(0.05), ease: "expo.inOut" })
            gsap.to(lblClose, { autoAlpha: 0, duration: D(0.15), delay: D(0.05), ease: "none" })
            gsap.to(lblMenu, { autoAlpha: 1, duration: D(0.15), delay: D(0.2), ease: "none" })
        }
    }, [menuOpen])

    useEffect(() => {
        setMenuOpen(false)
    }, [location.pathname])

    // Menu keyboard support: Escape closes, Tab stays inside, focus moves to Close on open.
    useEffect(() => {
        if (!menuOpen) return
        const menuEl = mobileMenuRef.current

        const onKey = (e) => {
            if (e.key === "Escape") {
                setMenuOpen(false)
                return
            }
            if (e.key !== "Tab" || !menuEl) return
            const items = Array.from(menuEl.querySelectorAll("a[href], button:not([disabled])")).filter(
                (el) => el.getClientRects().length > 0
            )
            if (!items.length) return
            const first = items[0]
            const last = items[items.length - 1]
            const current = document.activeElement
            const inside = menuEl.contains(current)
            if (e.shiftKey && (current === first || !inside)) {
                e.preventDefault()
                last.focus()
            } else if (!e.shiftKey && (current === last || !inside)) {
                e.preventDefault()
                first.focus()
            }
        }

        document.addEventListener("keydown", onKey)
        const raf = requestAnimationFrame(() => closeBtnRef.current?.focus({ preventScroll: true }))
        return () => {
            document.removeEventListener("keydown", onKey)
            cancelAnimationFrame(raf)
        }
    }, [menuOpen])

    // Scroll behaviour: hide on scroll down, show on scroll up,
    // and track which section is under the reading line so the nav can show where you are.
    useEffect(() => {
        let lastY = window.scrollY
        let travel = 0 // distance scrolled in the current direction
        let ticking = false

        const compute = () => {
            ticking = false
            const y = window.scrollY
            const dy = y - lastY
            lastY = y
            if (dy !== 0) travel = Math.sign(dy) === Math.sign(travel) ? travel + dy : dy

            // Hide after a little downward travel; only show again after a deliberate scroll up,
            // so small bounces during iOS momentum scrolling can't bring it back.
            if (menuOpen || y < 120 || landingRef.current || performance.now() < lockRef.current) {
                setHidden(false)
                travel = 0
            } else if (travel > 10) {
                setHidden(true)
            } else if (travel < -28) {
                setHidden(false)
            }

            let next = null
            if (location.pathname === WORK_ROUTE) {
                next = "#work"
            } else if (location.pathname === "/") {
                const line = window.innerHeight * 0.4
                for (const t of ["#services", "#about"]) {
                    const el = document.querySelector(t)
                    if (!el) continue
                    const r = el.getBoundingClientRect()
                    // Active only while the reading line is inside the section. The old test
                    // (top <= line) was also true for a zero-size box (e.g. display: contents)
                    // and for anything already scrolled past, so the link could stay lit.
                    if (r.top <= line && r.bottom > line) next = t
                }
            }
            setActiveTarget(next)
        }

        const onScroll = () => {
            if (ticking) return
            ticking = true
            requestAnimationFrame(compute)
        }

        compute()
        window.addEventListener("scroll", onScroll, { passive: true })
        window.addEventListener("resize", onScroll)
        return () => {
            window.removeEventListener("scroll", onScroll)
            window.removeEventListener("resize", onScroll)
        }
    }, [menuOpen, location.pathname])

    // Reveal on mouse near the top. Touch and pen are ignored.
    useEffect(() => {
        const onMove = (e) => {
            if (e.pointerType === "mouse") setPeek(e.clientY <= PEEK_ZONE)
        }
        // Ends the peek if the mouse leaves the window from below the zone. Leaving from inside
        // the zone keeps it, so overshooting into the browser toolbar doesn't hide the header.
        const onLeave = (e) => {
            if (e.pointerType === "mouse" && e.clientY > PEEK_ZONE) setPeek(false)
        }
        const root = document.documentElement
        window.addEventListener("pointermove", onMove, { passive: true })
        root.addEventListener("pointerleave", onLeave)
        return () => {
            window.removeEventListener("pointermove", onMove)
            root.removeEventListener("pointerleave", onLeave)
        }
    }, [])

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
        lockRef.current = performance.now() + 2500
        setHidden(false)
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
    const isHidden = hidden && !peek

    const logoSize = `h-[28px] lg:h-[34px] w-auto block`

    return (
        <>
            <header
                ref={headerRef}
                onFocus={() => setHidden(false)}
                style={{
                    transitionProperty: "transform, opacity",
                    transitionDuration: "300ms",
                    transitionTimingFunction: "cubic-bezier(0.32, 0.72, 0, 1)",
                    transform: isHidden
                        ? "translate3d(0, calc(-100% - env(safe-area-inset-top, 0px) - 12px), 0)"
                        : "translate3d(0, 0, 0)",
                    opacity: isHidden ? 0 : 1,
                }}
                className={`fixed top-0 left-0 w-full z-50 mix-blend-difference text-white pl-[max(20px,env(safe-area-inset-left))] pr-[max(20px,env(safe-area-inset-right))] select-none motion-reduce:!transition-none h-[80px] ${BDO_FONT}`}
            >
                <div ref={rowRef} className="grid grid-cols-12 gap-x-[20px] items-center h-full">
                    <div className="col-span-6 lg:col-span-5 row-start-1 pointer-events-auto">
                        <a href="/" onClick={handleLogoClick} className="relative inline-block cursor-pointer" aria-label="Home">
                            <img src={LOGO_WHITE} alt="Iyosias" draggable={false} className={logoSize} />
                        </a>
                    </div>

                    <nav
                        aria-label="Primary"
                        className={`hidden lg:grid col-start-6 col-span-7 row-start-1 grid-cols-subgrid items-center pointer-events-none ${textColorClass}`}
                    >
                        {NAV.map(({ desktop, target, label, col }) => {
                            const isActive = activeTarget === target
                            return (
                                <a
                                    key={label}
                                    href={hrefFor(target)}
                                    onClick={(e) => handleNavClick(e, target)}
                                    aria-current={isActive ? (target === "#work" ? "page" : "location") : undefined}
                                    className={`${col} block w-fit cursor-pointer pointer-events-auto rounded-sm transition-opacity duration-200 motion-reduce:transition-none focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current [@media(hover:hover)]:hover:opacity-100 ${isActive ? "opacity-100" : "opacity-60"}`}
                                >
                                    <RollText className={NAV_TEXT} text={desktop} />
                                </a>
                            )
                        })}
                        <a
                            href={GET_IN_TOUCH.href}
                            className={`${GET_IN_TOUCH_COL} block w-fit cursor-pointer pointer-events-auto rounded-sm transition-opacity duration-200 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current`}
                        >
                            <RollText className={NAV_TEXT} text={GET_IN_TOUCH.label} />
                        </a>
                    </nav>

                    <div className="lg:hidden col-start-7 col-span-6 row-start-1 flex justify-end pointer-events-auto">
                        <button
                            ref={menuBtnRef}
                            type="button"
                            onClick={() => setMenuOpen(true)}
                            aria-expanded={menuOpen}
                            aria-controls="mobile-menu"
                            className={`${MENU_BTN} ${MENU_BOX} ${textColorClass} relative rounded-full before:absolute before:-inset-x-[8px] before:-inset-y-[10px] before:content-[''] transition-[transform,opacity] duration-150 motion-reduce:transition-none active:scale-[0.96] active:opacity-60`}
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
                role="dialog"
                aria-modal="true"
                aria-label="Menu"
                style={{ display: "none" }}
                className={`lg:hidden fixed z-[100] bg-black text-white inset-0 overflow-hidden md:inset-auto md:top-[10px] md:right-[10px] md:w-[max(60vw,520px)] md:h-[min(640px,calc(100dvh-20px))] md:rounded-[16px] ${BDO_FONT}`}
            >
                <div className="absolute top-0 right-0 flex flex-col w-[100vw] h-[100dvh] pl-[max(20px,env(safe-area-inset-left))] pr-[max(20px,env(safe-area-inset-right))] pb-[max(40px,env(safe-area-inset-bottom))] md:w-[max(60vw,520px)] md:h-[min(640px,calc(100dvh-20px))] md:p-[20px]">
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

                    <nav aria-label="Menu" className="flex flex-col mt-auto mb-[24px] md:mt-0 md:mb-0 md:absolute md:left-0 md:right-0 md:top-[22%] md:px-[40px]">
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