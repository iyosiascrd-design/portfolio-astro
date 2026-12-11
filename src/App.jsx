import React, { lazy, useEffect } from "react"
import { Routes, Route, Navigate } from "react-router-dom"
import SiteLayout from "./layouts/SiteLayout"
import Home from "./views/Home"

// Case studies and Work load on demand, but are also prefetched when the
// browser is idle, so navigating to them never has to wait on a chunk.
const loaders = {
    work: () => import("./views/Work"),
    weyra: () => import("./views/WeyraCaseStudy"),
    origen: () => import("./views/OrigenCaseStudy"),
    yimaj: () => import("./views/YimajCaseStudy"),
    zhongshan: () => import("./views/ZhongshanCaseStudy"),
}

const Work = lazy(loaders.work)
const WeyraCaseStudy = lazy(loaders.weyra)
const OrigenCaseStudy = lazy(loaders.origen)
const YimajCaseStudy = lazy(loaders.yimaj)
const ZhongshanCaseStudy = lazy(loaders.zhongshan)

function prefetchRoutes() {
    Object.values(loaders).forEach((load) => load().catch(() => {}))
}

export default function App() {
    useEffect(() => {
        if (navigator.connection?.saveData) return
        // Safari has no requestIdleCallback, so fall back to a timeout.
        const idle = window.requestIdleCallback
        const id = idle ? idle(prefetchRoutes, { timeout: 4000 }) : setTimeout(prefetchRoutes, 2000)
        return () => (idle ? window.cancelIdleCallback(id) : clearTimeout(id))
    }, [])

    // The Suspense boundary lives inside SiteLayout (around <Outlet />), so a
    // lazy route that is still loading never hides the header, footer or
    // page transition.
    return (
        <Routes>
            <Route element={<SiteLayout />}>
                <Route path="/" element={<Home />} />
                <Route path="/work" element={<Work />} />
                <Route path="/work/weyra" element={<WeyraCaseStudy />} />
                <Route path="/work/origen" element={<OrigenCaseStudy />} />
                <Route path="/work/yimaj" element={<YimajCaseStudy />} />
                <Route path="/work/zhongshan" element={<ZhongshanCaseStudy />} />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
        </Routes>
    )
}