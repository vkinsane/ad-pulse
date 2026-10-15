// Small line-icon set, 18x18, stroke=currentColor so each inherits its
// stat-icon chip's color token. Kept inline (no icon library) since this is
// a handful of fixed glyphs.
const common = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

export function IconTarget() {
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="12" cy="12" r="0.5" fill="currentColor" />
    </svg>
  )
}

export function IconEye() {
  return (
    <svg {...common}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

export function IconCursorClick() {
  return (
    <svg {...common}>
      <path d="M8.5 3.5 10 14l3-2.7 2.3 4.3 2-1.1-2.3-4.3 3.7-.9-10.2-5.5Z" strokeLinejoin="round" />
    </svg>
  )
}

export function IconCoin() {
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="9" />
      <path d="M9 9.5c0-1 1-1.8 3-1.8s3 .6 3 1.6-1 1.3-3 1.7-3 .8-3 1.8 1 1.7 3 1.7 3-.7 3-1.7" />
      <path d="M12 6.3v1.1M12 16.6v1.1" />
    </svg>
  )
}

export function IconTrendUp() {
  return (
    <svg {...common}>
      <path d="M3 17l6-6 4 4 8-8" />
      <path d="M15 6h6v6" />
    </svg>
  )
}

export function IconTag() {
  return (
    <svg {...common}>
      <path d="M3 12V5a2 2 0 0 1 2-2h7l9 9-9 9-9-9Z" />
      <circle cx="8" cy="8" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function IconCalendarDays() {
  return (
    <svg {...common}>
      <rect x="3" y="5" width="18" height="16" rx="2.5" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </svg>
  )
}

export function IconWallet() {
  return (
    <svg {...common}>
      <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h11A2.5 2.5 0 0 1 19 7.5V8H5.5A2.5 2.5 0 0 1 3 5.5Z" />
      <rect x="3" y="8" width="18" height="11" rx="2.5" />
      <circle cx="16.5" cy="13.5" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function PulseLogo() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" className="pulse-logo">
      <circle cx="12" cy="12" r="11" stroke="currentColor" strokeWidth="1.6" opacity="0.35" />
      <path
        className="pulse-logo-wave"
        d="M4 12.5 H7.2 L9 7 L12 17 L14.2 9.5 H15.8 L16 12.5 H20"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={100}
      />
    </svg>
  )
}
