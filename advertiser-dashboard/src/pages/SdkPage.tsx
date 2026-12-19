import { useQuery } from '@tanstack/react-query'
import { KeyRound, LayoutTemplate, ScrollText } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { PipelineFlow } from '../components/PipelineFlow'
import { Button } from '@/components/ui/button'
import { BASE_URL } from '../api/client'
import { install } from '../api/session'
import type { InstallResponse } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { Avatar } from '../components/AdvertiserSwitcher'
import { CodeBlock, KeyField } from '../components/CodeBlock'
import { DataTable, Td, Th } from '../components/DataTable'
import { PageHeader, Section } from '../components/Page'
import { QueryState } from '../components/QueryState'
import { cn } from '@/lib/utils'

// Where the SDK file is hosted. Local dev serves adpulse-sdk/ on :5175.
const SDK_URL = 'http://localhost:5175/adpulse.js'

type Slot = InstallResponse['slots'][number]

function scriptTag(publishableKey: string) {
  return `<script async src="${SDK_URL}"\n        data-api="${BASE_URL}"\n        data-key="${publishableKey}"></script>`
}

function slotDiv(slot: Slot, advertiserKey?: string) {
  const brand = advertiserKey ? `\n     data-adpulse-advertiser="${advertiserKey}"` : ''
  return `<div data-adpulse-slot="${slot.id}" data-width="${slot.width}" data-height="${slot.height}"${brand}></div>`
}

export function SdkPage() {
  const { advertiser, isMarketplaceAdmin, switchAdvertiser } = useAuth()
  const navigate = useNavigate()
  const scrollToId = (target: string) => document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  function actAs(id: number) {
    switchAdvertiser(id)
    navigate('/dashboard')
  }
  const query = useQuery({ queryKey: ['sdk-install'], queryFn: install })
  const data = query.data

  return (
    <>
      <PageHeader
        eyebrow="Install"
        title="SDK & keys"
        description={
          isMarketplaceAdmin
            ? 'Add one script tag to your marketplace, place slots where ads should show, and give each advertiser their own key for brand placements.'
            : 'Your advertiser key, and the snippet that shows only your ads on your marketplace.'
        }
      />
      <QueryState isLoading={query.isLoading} error={query.error}>
        {data && (
          <div className="space-y-6">
            {data.marketplace && (
              <PipelineFlow
                chip={data.marketplace.name}
                featured={0}
                items={[
                  {
                    title: 'Add the script',
                    description: 'One tag with your publishable key, on every page of the site.',
                    icon: <ScrollText />,
                    accent: '#fb923c',
                    onClick: () => scrollToId('install'),
                  },
                  {
                    title: 'Place slots',
                    stat: `${data.slots.length} slot${data.slots.length === 1 ? '' : 's'}`,
                    description: 'Drop a slot wherever an ad should appear.',
                    icon: <LayoutTemplate />,
                    accent: '#38bdf8',
                    onClick: () => scrollToId('slots'),
                  },
                  {
                    title: 'Advertiser keys',
                    stat: `${data.advertisers.length} advertiser${data.advertisers.length === 1 ? '' : 's'}`,
                    description: 'Pin a slot to one brand, e.g. on its store page.',
                    icon: <KeyRound />,
                    accent: '#34d399',
                    onClick: () => scrollToId('keys'),
                  },
                ]}
              />
            )}
            {data.marketplace ? (
              <>
                <Section
                  id="install"
                  title={`1. Add the SDK to ${data.marketplace.name}`}
                  description={`Paste once, before </body>, on every page of ${data.marketplace.domain}. The publishable key is public by design: it only says which site is asking.`}
                >
                  <div className="space-y-3">
                    <KeyField label="Publishable key" value={data.marketplace.publishableKey} />
                    <CodeBlock code={scriptTag(data.marketplace.publishableKey)} label="Copy script tag" />
                  </div>
                </Section>

                <Section id="slots" title="2. Place ad slots" description="Put a slot where the ad should appear. The SDK fills it and counts the impression once it's actually seen.">
                  {data.slots.length === 0 ? (
                    <p className="text-sm text-muted-foreground">This marketplace has no ad slots yet.</p>
                  ) : (
                    <DataTable>
                      <thead>
                        <tr>
                          <Th>Slot</Th>
                          <Th>Size</Th>
                          <Th>Snippet</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.slots.map((slot) => (
                          <tr key={slot.id} className="border-b last:border-0">
                            <Td className="font-medium whitespace-nowrap">
                              {slot.name} <span className="text-muted-foreground">#{slot.id}</span>
                            </Td>
                            <Td className="tabular-nums whitespace-nowrap">
                              {slot.width}×{slot.height}
                            </Td>
                            <Td className="w-full">
                              <CodeBlock code={slotDiv(slot)} />
                            </Td>
                          </tr>
                        ))}
                      </tbody>
                    </DataTable>
                  )}
                </Section>
              </>
            ) : (
              <Section title="Self-serve advertiser" description="You aren't part of a marketplace, so your ads run on any publisher's slots. Publishers install the SDK with their own key.">
                <p className="text-sm text-muted-foreground">Your advertiser key is below if a publisher asks for it.</p>
              </Section>
            )}

            <Section
              id="keys"
              title={isMarketplaceAdmin ? '3. Advertiser keys' : 'Your advertiser key'}
              description="Add an advertiser key to a slot to show only that advertiser's ads there, e.g. on their brand store page. It only works on this marketplace's slots."
            >
              <div className="space-y-4">
                {data.advertisers.map((a) => {
                  const current = a.id === advertiser?.id
                  return (
                    <div key={a.id} className={cn('space-y-3 rounded-lg border p-4', current && 'border-foreground/40 bg-secondary/40')}>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <Avatar name={a.name} />
                        <span className="font-semibold">{a.name}</span>
                        {current && isMarketplaceAdmin && (
                          <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-primary-foreground">
                            Acting as
                          </span>
                        )}
                        {a.status !== 'ACTIVE' && <span className="text-xs text-muted-foreground">{a.status.toLowerCase()}</span>}
                        {isMarketplaceAdmin && !current && (
                          <Button variant="outline" size="sm" className="ml-auto" onClick={() => actAs(a.id)}>
                            Act as {a.name}
                          </Button>
                        )}
                        {current && (
                          <Button variant="outline" size="sm" className="ml-auto" onClick={() => navigate('/campaigns')}>
                            View campaigns
                          </Button>
                        )}
                      </div>
                      <KeyField label="Advertiser key" value={a.sdkKey} />
                      {data.slots[0] && <CodeBlock code={slotDiv(data.slots[0], a.sdkKey)} label={`Copy ${a.name} slot`} />}
                    </div>
                  )
                })}
              </div>
            </Section>
          </div>
        )}
      </QueryState>
    </>
  )
}
