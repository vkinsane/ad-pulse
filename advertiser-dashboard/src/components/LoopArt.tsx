import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Small looping illustrations, one per important view, used like GIFs. Built
 * from SVG plus the `la-*` keyframes in globals.css instead of image files,
 * so they're tiny, sharp at any size and match the dark theme.
 */
const BLUE = '#38bdf8'
const AMBER = '#fbbf24'
const GREEN = '#34d399'
const ORANGE = '#fb923c'
const INDIGO = '#818cf8'
const LINE = '#3f3f46'

function Frame({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 96 96"
      role="img"
      aria-label={label}
      className={cn('la-art size-20 shrink-0 rounded-2xl border bg-card', className)}
    >
      {children}
    </svg>
  )
}

/** Dashboard: bars breathing and a trend line drawing itself. */
export function ArtAnalytics({ className }: { className?: string }) {
  return (
    <Frame label="Animated analytics chart" className={className}>
      <path d="M16 78 H80" stroke={LINE} strokeWidth="2" />
      {[INDIGO, BLUE, AMBER, GREEN].map((color, i) => (
        <rect key={color} className="la-bar" x={20 + i * 15} y="38" width="9" height="40" rx="2" fill={color} opacity=".85" style={{ animationDelay: `${i * 0.25}s` }} />
      ))}
      <path className="la-draw" pathLength={100} d="M18 34 L34 26 L48 31 L62 18 L78 22" fill="none" stroke="#fafafa" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle className="la-ring" cx="78" cy="22" r="3.5" fill="none" stroke="#fafafa" strokeWidth="1.5" />
      <circle cx="78" cy="22" r="2.5" fill="#fafafa" />
    </Frame>
  )
}

/** Campaigns: a megaphone sending out waves. */
export function ArtMegaphone({ className }: { className?: string }) {
  return (
    <Frame label="Animated megaphone" className={className}>
      <g className="la-float">
        <path d="M22 42 H32 L56 28 V68 L32 54 H22 Z" fill={BLUE} opacity=".9" strokeLinejoin="round" />
        <path d="M30 54 L34 68 H40 L37 55" fill={BLUE} opacity=".55" />
      </g>
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          className="la-wave"
          d={`M${64 + i * 7} ${36 - i * 4} Q${72 + i * 9} 48 ${64 + i * 7} ${60 + i * 4}`}
          fill="none"
          stroke="#fafafa"
          strokeWidth="2.5"
          strokeLinecap="round"
          style={{ animationDelay: `${i * 0.25}s` }}
        />
      ))}
    </Frame>
  )
}

/** Campaign detail: coins dropping into a budget meter that fills up. */
export function ArtBudget({ className }: { className?: string }) {
  return (
    <Frame label="Animated budget meter" className={className}>
      <rect x="34" y="30" width="28" height="50" rx="6" fill="none" stroke={LINE} strokeWidth="2" />
      <rect className="la-fill" x="38" y="44" width="20" height="32" rx="3" fill={AMBER} opacity=".85" />
      {[0, 1].map((i) => (
        <g key={i} className="la-drop" style={{ animationDelay: `${i * 0.8}s` }}>
          <circle cx={44 + i * 8} cy="16" r="6" fill={AMBER} />
          <path d={`M${44 + i * 8} 13 V19`} stroke="#1c1917" strokeWidth="2" strokeLinecap="round" />
        </g>
      ))}
      <path d="M66 40 H74 M66 52 H72 M66 64 H74" stroke={LINE} strokeWidth="2" strokeLinecap="round" />
    </Frame>
  )
}

/** Campaign form: an ad card composing itself, line by line. */
export function ArtCompose({ className }: { className?: string }) {
  return (
    <Frame label="Animated ad being composed" className={className}>
      <rect x="18" y="16" width="60" height="64" rx="8" fill="none" stroke={LINE} strokeWidth="2" />
      <rect className="la-shimmer" x="24" y="22" width="48" height="22" rx="4" fill={INDIGO} />
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          className="la-type"
          x="24"
          y={52 + i * 8}
          width={[44, 34, 22][i]}
          height="4"
          rx="2"
          fill={i === 0 ? '#fafafa' : '#a3a3a3'}
          style={{ animationDelay: `${i * 0.35}s` }}
        />
      ))}
      <rect className="la-blink" x="50" y="68" width="2" height="8" fill="#fafafa" />
    </Frame>
  )
}

/** SDK page: a page with the tag in it, and an ad popping into its slot as it's viewed. */
export function ArtInstall({ className }: { className?: string }) {
  return (
    <Frame label="Animated SDK installing an ad" className={className}>
      <rect x="14" y="18" width="68" height="60" rx="7" fill="none" stroke={LINE} strokeWidth="2" />
      <path d="M14 30 H82" stroke={LINE} strokeWidth="2" />
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={21 + i * 6} cy="24" r="1.8" fill={[ORANGE, AMBER, GREEN][i]} />
      ))}
      <text x="22" y="47" fill={ORANGE} fontSize="11" fontWeight="700" fontFamily="var(--font-mono, monospace)">
        {'</>'}
      </text>
      <rect className="la-blink" x="46" y="38" width="2" height="10" fill="#fafafa" />
      <rect x="40" y="52" width="34" height="20" rx="3" fill="none" stroke={LINE} strokeDasharray="3 3" />
      <rect className="la-pop" x="42" y="54" width="30" height="16" rx="2" fill={GREEN} opacity=".9" />
      <circle className="la-ring" cx="57" cy="62" r="8" fill="none" stroke={GREEN} strokeWidth="1.5" style={{ animationDelay: '1s' }} />
    </Frame>
  )
}
