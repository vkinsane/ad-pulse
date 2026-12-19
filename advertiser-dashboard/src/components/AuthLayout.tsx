import type { ReactNode } from 'react'
import { Brand } from './Layout'
import { CircuitBoard } from '@/components/ui/circuit-board'
import { HaloCard, HaloCardContent, HaloCardDescription, HaloCardHeader, HaloCardTitle } from '@/components/ui/halo-card'

/** Split screen shared by login and register: form card left, Cult UI circuit board right. */
export function AuthLayout({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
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
      <div className="dark hidden items-center justify-center bg-neutral-950 p-10 text-foreground lg:flex">
        <CircuitBoard />
      </div>
    </div>
  )
}
