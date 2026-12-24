import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion'

export default function Hero3DCanvas() {
  const x = useMotionValue(0), y = useMotionValue(0)
  const rotateY = useSpring(x, { stiffness: 105, damping: 20 })
  const rotateX = useSpring(y, { stiffness: 105, damping: 20 })
  const reduced = useReducedMotion()
  return <div aria-hidden="true" className="relative mx-auto aspect-[1.28] w-full max-w-[520px]"
    onPointerMove={e => {
      if (reduced || e.pointerType === 'touch') return
      const b = e.currentTarget.getBoundingClientRect()
      x.set(((e.clientX - b.left) / b.width - .5) * 17)
      y.set((.5 - (e.clientY - b.top) / b.height) * 17)
    }} onPointerLeave={() => { x.set(0); y.set(0) }}>
    <motion.div className="h-full w-full" style={reduced ? undefined : { rotateX, rotateY, transformPerspective: 750 }}>
      <svg viewBox="0 0 520 405" fill="none" className="h-full w-full">
        <defs>
          <radialGradient id="aura"><stop stopColor="#6e49fb" stopOpacity=".43"/><stop offset="1" stopColor="#4937ed" stopOpacity="0"/></radialGradient>
          <linearGradient id="topGlass" x1="158" y1="80" x2="330" y2="244" gradientUnits="userSpaceOnUse"><stop stopColor="#b3aeff" stopOpacity=".78"/><stop offset=".48" stopColor="#6857ec" stopOpacity=".65"/><stop offset="1" stopColor="#39d3ff" stopOpacity=".66"/></linearGradient>
          <linearGradient id="frontGlass" x1="153" y1="170" x2="271" y2="346" gradientUnits="userSpaceOnUse"><stop stopColor="#7362fb" stopOpacity=".63"/><stop offset="1" stopColor="#301c89" stopOpacity=".42"/></linearGradient>
          <linearGradient id="rightGlass" x1="383" y1="160" x2="247" y2="328" gradientUnits="userSpaceOnUse"><stop stopColor="#74dfff" stopOpacity=".66"/><stop offset="1" stopColor="#5742d7" stopOpacity=".52"/></linearGradient>
          <linearGradient id="edgeGlass" x1="149" y1="98" x2="386" y2="312" gradientUnits="userSpaceOnUse"><stop stopColor="#e0d7ff"/><stop offset=".51" stopColor="#a498ff"/><stop offset="1" stopColor="#57d7fb"/></linearGradient>
          <linearGradient id="orbit" x1="63" y1="280" x2="455" y2="126" gradientUnits="userSpaceOnUse"><stop stopColor="#5c57e7" stopOpacity="0"/><stop offset=".42" stopColor="#7772ff"/><stop offset=".72" stopColor="#49d3fa"/><stop offset="1" stopColor="#49d3fa" stopOpacity="0"/></linearGradient>
          <linearGradient id="cardGlass" x2="1" y2="1"><stop stopColor="#38346c"/><stop offset="1" stopColor="#12182d"/></linearGradient>
          <filter id="glow"><feGaussianBlur stdDeviation="3" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        </defs>
        <ellipse cx="264" cy="207" rx="249" ry="182" fill="url(#aura)"/>
        <g stroke="#6b6ab1" strokeOpacity=".22">
          <circle cx="266" cy="201" r="135"/><circle cx="266" cy="201" r="162" strokeDasharray="2 6"/>
          <path d="M267 13v380M63 201h409M132 67l268 268M132 335 400 67" strokeDasharray="3 7"/>
          <ellipse cx="263" cy="219" rx="219" ry="83" transform="rotate(-20 263 219)"/>
          <ellipse cx="263" cy="219" rx="208" ry="74" transform="rotate(22 263 219)"/>
        </g>
        <ellipse cx="263" cy="219" rx="219" ry="83" transform="rotate(-20 263 219)" stroke="url(#orbit)" strokeWidth="1.3"/>
        <g fill="#a49bff"><circle cx="91" cy="159" r="2"/><circle cx="329" cy="53" r="2"/><circle cx="463" cy="249" r="2"/><circle cx="175" cy="327" r="2"/><circle cx="127" cy="78" r="1.5"/></g>
        <g stroke="#aab9fc" strokeOpacity=".75"><path d="M106 297v12m-6-6h12M433 60v12m-6-6h12M391 327v10m-5-5h10M211 42v8m-4-4h8"/></g>
        <g className="motion-safe:animate-[hover-file_7s_ease-in-out_infinite]">
          <path d="m142 248 120-63 114 63-114 67z" fill="#4e44d9" fillOpacity=".2" stroke="#7161ee" strokeOpacity=".55"/>
          <path d="m142 248 120 67 114-67v15l-114 67-120-67z" fill="#30276c" fillOpacity=".66" stroke="#7468e8" strokeOpacity=".46"/>
          <path d="m155 163 108-58 110 57-110 62z" fill="url(#topGlass)" stroke="url(#edgeGlass)" strokeWidth="1.4"/>
          <path d="m155 163 108 61v78l-108-63z" fill="url(#frontGlass)" stroke="url(#edgeGlass)" strokeWidth="1.4"/>
          <path d="m263 224 110-62v77l-110 63z" fill="url(#rightGlass)" stroke="url(#edgeGlass)" strokeWidth="1.4"/>
          <path d="m177 186 86 48 88-49m-174 47 86 50 88-51m-88-7v78" stroke="#c1baff" strokeOpacity=".3"/>
          <path d="m181 154 81-43 82 43-82 46z" fill="#b5a5ff" fillOpacity=".16" stroke="#ded6ff" strokeOpacity=".62"/>
          <path d="m215 147 47-25 50 25-48 28z" fill="#191e55" fillOpacity=".75" stroke="#bcb4ff"/>
          <path d="m215 147 49 28 48-28v12l-48 28-49-28z" fill="#7461eb" stroke="#aca2ff"/>
          <path d="m247 146 12-7 21 6-11 7-11-3-6 3z" fill="#e1dcff"/>
          <path d="m289 254 54-30m-54 40 34-19" stroke="#b8e9ff" strokeWidth="2.5" strokeLinecap="round" strokeOpacity=".7"/>
          <path d="m169 217 27 15m-27-7 20 11" stroke="#c0adff" strokeWidth="2" strokeLinecap="round" strokeOpacity=".7"/>
          <path d="m155 163 108 61 110-62M263 224v78" stroke="#ccc4ff" strokeOpacity=".8" filter="url(#glow)"/>
        </g>
        <path d="M47 261c17 39 119 48 241 8 86-28 151-68 175-103" stroke="url(#orbit)" strokeOpacity=".85"/>
        <g transform="translate(86 100) rotate(-12)">
          <rect width="76" height="44" rx="12" fill="url(#cardGlass)" stroke="#8b79e5"/>
          <path d="M12 15h17v14H12zM14 25l5-5 4 4 3-3 3 3" stroke="#b8a5ff" strokeWidth="1.4" strokeLinejoin="round"/>
          <text x="36" y="27" fill="#eee8ff" fontSize="13" fontFamily="monospace" fontWeight="700">JPG</text>
        </g>
        <g transform="translate(386 111) rotate(12)">
          <rect width="75" height="44" rx="12" fill="url(#cardGlass)" stroke="#6a9cca"/>
          <path d="M13 15h10l5 5v10H13zM22 15v6h6m-12 3h8m-8 3h7" stroke="#a5daff" strokeWidth="1.35" strokeLinejoin="round"/>
          <text x="36" y="27" fill="#e7f6ff" fontSize="13" fontFamily="monospace" fontWeight="700">PDF</text>
        </g>
        <g transform="translate(365 281) rotate(-9)">
          <rect width="78" height="43" rx="12" fill="url(#cardGlass)" stroke="#527dba"/>
          <path d="M13 21h2l2-5 3 12 3-12 3 7h3" stroke="#83deff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
          <text x="36" y="26" fill="#e7f6ff" fontSize="13" fontFamily="monospace" fontWeight="700">MP3</text>
        </g>
        <g filter="url(#glow)"><circle cx="94" cy="278" r="3" fill="#9c89ff"/><circle cx="428" cy="189" r="3" fill="#6bdfff"/><circle cx="326" cy="295" r="2" fill="#8ce8ff"/></g>
      </svg>
    </motion.div>
  </div>
}
