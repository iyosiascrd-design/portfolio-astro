import React, { useState } from "react"
import { motion, useMotionValue, useSpring } from "framer-motion"

// src/components/Expertise.jsx
// A static list: no scroll listeners, masks or opacity changes, so nothing can flicker.
const ITEMS = [
  { title: "Brand Identity", text: "Complete positioning, visual systems, and brand guideline", tools: "Adobe Illustrator, Adobe Photoshop, Adobe InDesign", image: "/expertise-brand.webp" },
  { title: "Web & UI Design", text: "High-converting landing pages and responsive Framer sites", tools: "Figma, Framer, Webflow", image: "/expertise-web.webp" },
  { title: "Pitch & Presentation", text: "Decks that win clients, funding, and board approval", tools: "Canva, PowerPoint, Keynote", image: "/expertise-pitch.webp" },
  { title: "3D & Motion", text: "High-impact 3D visuals, product renders, and video motion", tools: "Blender, After Effects, DaVinci", image: "/expertise-3d.webp" },
]

export default function Expertise() {
  const [hovered, setHovered] = useState(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 300, damping: 32 })
  const sy = useSpring(y, { stiffness: 300, damping: 32 })

  const follow = (e) => {
    if (e.pointerType !== "mouse") return
    x.set(e.clientX)
    y.set(e.clientY)
  }

  return (
    <div id="expertise" className="flex flex-col w-full mt-[144px]" onPointerMove={follow}>
      <p className="H5 sm:max-md:portrait:!text-[28px] pb-[4px] mb-[68px] !normal-case text-[#111]">Expertise</p>

      <ul className="m-0 p-0 list-none w-full border-b border-black/10">
        {ITEMS.map((item, i) => (
          <li
            key={item.title}
            onPointerEnter={(e) => {
              if (e.pointerType !== "mouse") return
              x.jump(e.clientX)
              y.jump(e.clientY)
              sx.jump(e.clientX)
              sy.jump(e.clientY)
              setHovered(i)
            }}
            onPointerLeave={() => setHovered(null)}
            className="border-t border-black/10 grid grid-cols-[minmax(0,1fr)_96px] items-end gap-[16px] py-[28px] md:py-[40px] md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_160px] md:items-center md:gap-[32px] lg:grid-cols-[minmax(0,1fr)_360px]"
          >
            <h3 className="H3 rwd-pretty col-span-2 md:col-span-1 m-0 !uppercase !font-semibold sm:max-md:portrait:!text-[42px] sm:max-md:portrait:!leading-[1.1] lg:max-xl:!text-[36px] lg:max-xl:!leading-[1.1] text-[#111]">{item.title}</h3>
            <div>
              <p className="H6 m-0 !text-[17px] !leading-[1.35] text-[#1d1d1f]">{item.text}</p>
              <p className="H6 m-0 mt-[10px] !text-[14px] !leading-[1.35] text-[#6e6e73]">{item.tools}</p>
            </div>
            <img src={item.image} alt="" loading="lazy" decoding="async" className="w-full h-[112px] object-contain lg:hidden" />
          </li>
        ))}
      </ul>

      <motion.div aria-hidden="true" style={{ x: sx, y: sy }} className="fixed top-0 left-0 z-40 hidden lg:block pointer-events-none">
        {ITEMS.map((item, i) => (
          <img
            key={item.image}
            src={item.image}
            alt=""
            loading="lazy"
            className={`absolute -left-[130px] -top-[130px] w-[260px] h-[260px] max-w-none object-contain transition-opacity duration-200 ${hovered === i ? "opacity-100" : "opacity-0"}`}
          />
        ))}
      </motion.div>
    </div>
  )
}