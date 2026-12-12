import { useRef } from "react"
import { motion, useInView } from "framer-motion"

const EASE = [0.22, 1, 0.36, 1]

/** Portrait that unmasks top-down and settles from a slight zoom as it enters view. */
export default function AboutPortrait() {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, amount: 0.3 })

  return (
    <div ref={ref} className="w-[160px] h-[211px] md:w-[217px] md:h-[286px] lg:sticky lg:top-[120px]">
      <motion.div
        initial={false}
        animate={{ clipPath: inView ? "inset(0% 0% 0% 0%)" : "inset(0% 0% 100% 0%)" }}
        transition={{ duration: 1.2, ease: EASE }}
        className="relative w-full h-full bg-[var(--bg-surface-light)] isolate overflow-hidden"
      >
        <motion.img
          src="/portrait.webp"
          alt="Iyosias"
          loading="eager"
          decoding="sync"
          initial={false}
          animate={{ scale: inView ? 1 : 1.25 }}
          transition={{ duration: 1.6, ease: EASE }}
          className="object-cover w-full h-full grayscale"
        />
      </motion.div>
    </div>
  )
}