import { ArrowUpRight, AudioLines, FileDown, FileText, Image, Layers3, ScanLine, Scissors, Shapes } from 'lucide-react'
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion'
import type { Tool } from '../lib/catalog'
import { useLocale } from '../lib/i18n'

const icons = { image: Image, svg: Shapes, pdf: FileDown, layers: Layers3, audio: AudioLines, scan: ScanLine, split: Scissors, text: FileText }
export default function ToolCard3D({ tool, index }: { tool: Tool; index: number }) {
  const { t, toolCopy } = useLocale()
  const copy = toolCopy(tool)
  const rx = useMotionValue(0), ry = useMotionValue(0)
  const rotateX = useSpring(rx, { damping: 22 }), rotateY = useSpring(ry, { damping: 22 })
  const reduced = useReducedMotion()
  const Icon = icons[tool.icon]
  return <motion.a href={`/${tool.slug}/`} style={reduced ? undefined : { rotateX, rotateY, transformPerspective: 850 }}
    onPointerMove={event => {
      if (reduced || event.pointerType === 'touch') return
      const b = event.currentTarget.getBoundingClientRect()
      rx.set((.5 - (event.clientY - b.top) / b.height) * 7)
      ry.set(((event.clientX - b.left) / b.width - .5) * 7)
    }} onPointerLeave={() => { rx.set(0); ry.set(0) }}
    initial={false} animate={{ y: [reduced ? 0 : 6, 0] }} transition={{ duration: reduced ? 0 : .24, delay: index * .025 }}
    data-category={tool.group} className="group flex min-h-[150px] flex-col rounded-xl border border-line bg-panel p-4 transition-colors hover:border-accent/65 hover:bg-field">
    <div className="flex items-center gap-2.5">
      <span className="grid size-10 place-items-center rounded-[10px] bg-signal/15 text-accent"><Icon size={20} strokeWidth={1.8}/></span>
      {tool.popular && <span className="rounded-full border border-accent/20 bg-signal/10 px-2 py-0.5 text-xs font-bold text-accent">{t('popular')}</span>}
      <ArrowUpRight size={18} className="ms-auto text-muted transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"/>
    </div>
    <h3 className="mt-3 font-display text-lg font-bold">{copy.title}</h3>
    <p className="mt-1 max-w-[38ch] text-sm leading-6 text-muted">{copy.description}</p>
  </motion.a>
}
