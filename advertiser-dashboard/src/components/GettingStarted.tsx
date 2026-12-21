import { ArrowRight, Code2, Images, Megaphone } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Section } from './Page'
import { cn } from '@/lib/utils'

interface Step {
  title: string
  description: string
  icon: ReactNode
  to: string
  cta: string
}

const STEPS: Step[] = [
  {
    title: 'Create a campaign',
    description: 'Set what a click is worth to you and the budget that caps spend.',
    icon: <Megaphone />,
    to: '/campaigns/new',
    cta: 'Create campaign',
  },
  {
    title: 'Add your ads',
    description: 'Upload an image per slot size. You can add them while creating the campaign.',
    icon: <Images />,
    to: '/campaigns/new',
    cta: 'Add creatives',
  },
  {
    title: 'Go live on the site',
    description: 'The publisher adds one script tag; your ads start serving and you pay only for clicks.',
    icon: <Code2 />,
    to: '/sdk',
    cta: 'See the snippet',
  },
]

/**
 * What a brand-new account sees instead of a dashboard full of zeros: the
 * three things that have to happen before there is anything to report on.
 */
export function GettingStarted() {
  return (
    <Section title="Get started" description="Three steps and your first ad is live. Results show up here as soon as it serves.">
      <ol className="grid gap-4 md:grid-cols-3">
        {/* The first step is the one to do now, so it gets the bright border and link. */}
        {STEPS.map((step, i) => (
          <li key={step.title} className={cn('flex flex-col gap-3 rounded-xl border bg-background p-5', i === 0 && 'border-foreground/40')}>
            <span className="flex items-center gap-3">
              <span className="grid size-8 place-items-center rounded-full border text-sm font-bold">{i + 1}</span>
              <span className="text-muted-foreground [&_svg]:size-5">{step.icon}</span>
            </span>
            <span className="font-heading text-lg font-bold">{step.title}</span>
            <p className="text-sm leading-relaxed text-muted-foreground">{step.description}</p>
            <Link
              to={step.to}
              className={cn(
                'mt-auto inline-flex items-center gap-1.5 text-sm font-semibold hover:underline',
                i === 0 ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              {step.cta}
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </li>
        ))}
      </ol>
    </Section>
  )
}
