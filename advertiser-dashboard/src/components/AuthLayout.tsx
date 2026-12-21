import { Activity, Gauge, Zap } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { Brand } from './Layout'
import { PipelineFlow } from './PipelineFlow'
import { HaloCard, HaloCardContent, HaloCardDescription, HaloCardHeader, HaloCardTitle } from '@/components/ui/halo-card'

/** Split screen shared by login and register: form card left, an animated "what AdPulse does" panel right. */
export function AuthLayout({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · AdPulse`
  }, [title])

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="flex flex-col gap-8 px-4 py-10 sm:px-10">
        <Brand />
        <div className="m-auto w-full max-w-sm">
          <HaloCard interactive={false} padding="lg" aria-label={title}>
            <HaloCardHeader>
              <HaloCardTitle>{title}</HaloCardTitle>
              <HaloCardDescription>{intro}</HaloCardDescription>
            </HaloCardHeader>
            <HaloCardContent>{children}</HaloCardContent>
          </HaloCard>
        </div>
      </div>
      <div className="hidden flex-col justify-center gap-10 border-l bg-neutral-950 p-10 lg:flex">
        <div className="space-y-2">
          <h2 className="font-heading text-3xl font-bold tracking-tight">Ads that only cost you when they work.</h2>
          <p className="text-muted-foreground">Pay per click, count only what people actually see, never overspend.</p>
        </div>
        <PipelineFlow
          chip="AdPulse"
          featured={2}
          items={[
            { title: 'Serve', description: 'The highest bid wins each slot, in milliseconds.', icon: <Zap />, accent: '#38bdf8' },
            { title: 'Track', description: 'An impression counts only when half the ad is seen for a second.', icon: <Activity />, accent: '#34d399' },
            { title: 'Pace', description: 'Budgets stop at the cap, even under heavy traffic.', icon: <Gauge />, accent: '#fb923c' },
          ]}
        />
      </div>
    </div>
  )
}
