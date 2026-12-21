import { ArrowUpRight } from 'lucide-react'
import { motion, type Variants } from 'motion/react'
import { useId, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

/**
 * AdPulse's take on Cult UI's CircuitBoard: a chip in the middle, circuit
 * traces with travelling light pulses, and three cards the traces feed into.
 * Unlike the vendored CircuitBoard (fixed demo content), every card here is
 * data-driven and does something when clicked.
 */
export interface FlowItem {
  title: string
  description: string
  icon: ReactNode
  /** Hex colour for the icon, the trace pulse and the hover glow. */
  accent: string
  /** Optional headline number shown above the description. */
  stat?: ReactNode
  /** Route to open, or an action to run, when the card is clicked. Neither = a plain, non-interactive card. */
  to?: string
  onClick?: () => void
}

const stagger: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1, delayChildren: 0.15 } },
}

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 20, filter: 'blur(8px)' },
  visible: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { type: 'spring', stiffness: 300, damping: 24 } },
}

// Traces from the chip to the top-centre of each of the three cards (viewBox 900x150;
// card centres sit at 1/6, 1/2 and 5/6 of the width, matching the 3-column grid below).
const TRACES = ['M330 40 H150 V150', 'M450 70 V150', 'M570 40 H750 V150']
const DECOR = ['M20 14 H300 V24', 'M600 14 H880 V110', 'M60 96 H120', 'M780 96 H840', 'M300 104 H390 V150', 'M510 150 V112 H600']

export function PipelineFlow({ chip, items, featured }: { chip: string; items: FlowItem[]; featured?: number }) {
  const id = useId().replace(/:/g, '')

  return (
    <div className="relative">
      <style>{`
        @keyframes adp-trace-${id} { from { stroke-dashoffset: 22; } to { stroke-dashoffset: -100; } }
        .adp-pulse-${id} { stroke-dasharray: 22 122; animation: adp-trace-${id} 2.4s linear infinite; }
        @media (prefers-reduced-motion: reduce) { .adp-pulse-${id} { animation: none; stroke-dasharray: none; opacity: .35; } }
      `}</style>

      {/* Fixed height whatever the width: the traces stretch sideways (preserveAspectRatio="none",
          non-scaling strokes) so they stay on the three card centres, and the chip is HTML so its
          label never distorts. At full width the old scaled SVG grew to ~220px of pure decoration. */}
      <div className="relative hidden h-24 md:block" aria-hidden="true">
        <svg viewBox="0 0 900 150" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" fill="none">
          {DECOR.map((d) => (
            <path key={d} d={d} stroke="var(--border)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          ))}
          {TRACES.map((d, i) => (
            <g key={d}>
              <path d={d} stroke="var(--border)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
              <path
                d={d}
                pathLength={100}
                className={`adp-pulse-${id}`}
                stroke={items[i]?.accent ?? '#fff'}
                strokeWidth="2"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                style={{ animationDelay: `${i * 0.6}s`, filter: `drop-shadow(0 0 4px ${items[i]?.accent ?? '#fff'})` }}
              />
            </g>
          ))}
        </svg>
        {/* Chip spans x 330-570 and y 8-72 of the 900x150 trace space. */}
        <div className="absolute top-[5.3%] left-[36.67%] grid h-[42.7%] w-[26.67%] place-items-center truncate rounded-xl border border-[#4a4a4a] bg-gradient-to-b from-[#4b4b4b] to-[#262626] px-3 font-heading text-lg font-bold text-[#fafafa]">
          <span className="truncate">{chip}</span>
        </div>
      </div>

      <motion.div className="grid gap-3 md:grid-cols-3 md:gap-4" variants={stagger} initial="hidden" animate="visible">
        {items.map((item, i) => (
          <motion.div key={item.title} variants={fadeUp}>
            <FlowCard item={item} featured={featured === i} />
          </motion.div>
        ))}
      </motion.div>
    </div>
  )
}

function FlowCard({ item, featured }: { item: FlowItem; featured: boolean }) {
  const body = (
    <>
      {/* Phones get a compact row (icon beside the title, no description) so the cards don't push real content off-screen. */}
      <span className="hidden h-8 md:block [&_svg]:size-8" style={{ color: item.accent }}>
        {item.icon}
      </span>
      <span className="flex items-start justify-between gap-2 md:mt-6">
        <span className="flex items-center gap-2.5 font-heading text-lg font-bold md:text-xl">
          <span className="md:hidden [&_svg]:size-5" style={{ color: item.accent }}>
            {item.icon}
          </span>
          {item.title}
        </span>
        {(item.to || item.onClick) && <ArrowUpRight
          aria-hidden="true"
          className="mt-1 size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
        />}
      </span>
      {item.stat != null && <span className="mt-1 block font-heading text-xl font-bold tabular-nums md:mt-2 md:text-2xl">{item.stat}</span>}
      <span className="mt-2 hidden text-sm leading-relaxed text-muted-foreground md:block">{item.description}</span>
    </>
  )
  const className = cn(
    'group flex h-full flex-col justify-start rounded-2xl border bg-card p-4 text-left md:p-6 transition-all duration-200 hover:-translate-y-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
  )
  const style = {
    '--accent-glow': item.accent,
    borderColor: featured ? `${item.accent}66` : undefined,
    boxShadow: featured ? `0 0 40px -12px ${item.accent}` : undefined,
  } as CSSProperties
  const hover = 'hover:border-[var(--accent-glow)] hover:shadow-[0_0_40px_-14px_var(--accent-glow)]'

  if (!item.to && !item.onClick) {
    return (
      <div className={cn(className, 'hover:translate-y-0')} style={style}>
        {body}
      </div>
    )
  }
  return item.to ? (
    <Link to={item.to} className={cn(className, hover)} style={style}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={item.onClick} className={cn(className, hover, 'w-full')} style={style}>
      {body}
    </button>
  )
}
