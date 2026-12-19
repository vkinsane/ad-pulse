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
  /** Route to open, or an action to run, when the card is clicked. */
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

      <svg viewBox="0 0 900 150" className="hidden h-auto w-full overflow-visible md:block" fill="none" aria-hidden="true">
        {DECOR.map((d) => (
          <path key={d} d={d} stroke="var(--border)" strokeWidth="1" />
        ))}
        {[
          [20, 14],
          [880, 110],
          [60, 96],
          [840, 96],
        ].map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="2.5" fill="var(--muted-foreground)" opacity=".6" />
        ))}

        {TRACES.map((d, i) => (
          <g key={d}>
            <path d={d} stroke="var(--border)" strokeWidth="1.5" />
            <path
              d={d}
              pathLength={100}
              className={`adp-pulse-${id}`}
              stroke={items[i]?.accent ?? '#fff'}
              strokeWidth="2"
              strokeLinecap="round"
              style={{ animationDelay: `${i * 0.6}s`, filter: `drop-shadow(0 0 4px ${items[i]?.accent ?? '#fff'})` }}
            />
          </g>
        ))}

        {/* The chip: body, pins, label. */}
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <g key={n}>
            <rect x={378 + n * 26} y="2" width="14" height="8" rx="1.5" fill="#3a3a3a" />
            <rect x={378 + n * 26} y="70" width="14" height="8" rx="1.5" fill="#3a3a3a" />
          </g>
        ))}
        <rect x="330" y="8" width="240" height="64" rx="12" fill="url(#adp-chip)" stroke="#4a4a4a" />
        <defs>
          <linearGradient id="adp-chip" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4b4b4b" />
            <stop offset="100%" stopColor="#262626" />
          </linearGradient>
        </defs>
        <text x="450" y="47" textAnchor="middle" fill="#fafafa" fontSize="22" fontWeight="700" style={{ fontFamily: 'var(--font-heading)' }}>
          {chip.length > 20 ? `${chip.slice(0, 19)}…` : chip}
        </text>
      </svg>

      <motion.div className="grid gap-4 md:grid-cols-3" variants={stagger} initial="hidden" animate="visible">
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
      <span className="block h-8 [&_svg]:size-8" style={{ color: item.accent }}>
        {item.icon}
      </span>
      <span className="mt-6 flex items-start justify-between gap-2">
        <span className="font-heading text-xl font-bold">{item.title}</span>
        <ArrowUpRight
          aria-hidden="true"
          className="mt-1 size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
        />
      </span>
      {item.stat != null && <span className="mt-2 block font-heading text-2xl font-bold tabular-nums">{item.stat}</span>}
      <span className="mt-2 block text-sm leading-relaxed text-muted-foreground">{item.description}</span>
    </>
  )
  const className = cn(
    'group flex h-full flex-col justify-start rounded-2xl border bg-card p-6 text-left transition-all duration-200 hover:-translate-y-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
  )
  const style = {
    '--accent-glow': item.accent,
    borderColor: featured ? `${item.accent}66` : undefined,
    boxShadow: featured ? `0 0 40px -12px ${item.accent}` : undefined,
  } as CSSProperties
  const hover = 'hover:border-[var(--accent-glow)] hover:shadow-[0_0_40px_-14px_var(--accent-glow)]'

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
