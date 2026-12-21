import { useQuery } from '@tanstack/react-query'
import { KeyRound, LayoutTemplate, ScrollText } from 'lucide-react'
import { Fragment, useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { PipelineFlow } from '../components/PipelineFlow'
import { Button } from '@/components/ui/button'
import { BASE_URL } from '../api/client'
import { install } from '../api/session'
import type { InstallResponse } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { Avatar } from '../components/AdvertiserSwitcher'
import { CodeBlock, CopyTextButton, KeyField } from '../components/CodeBlock'
import { DataTable, Td, Th } from '../components/DataTable'
import { PageHeader, Section } from '../components/Page'
import { QueryState } from '../components/QueryState'
import { cn } from '@/lib/utils'
import { ArtInstall } from '../components/LoopArt'
import { SlotFloorEditor } from '../components/SlotFloorEditor'
import { OnboardAdvertiserForm } from '../components/OnboardAdvertiserForm'
import { ManageAdvertiserPanel } from '../components/ManageAdvertiserPanel'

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

function nativeDiv(slot: Slot) {
  return `<div data-adpulse-slot="${slot.id}" data-adpulse-format="native"></div>`
}

// Module-level so the ref callback keeps one identity and runs only when the form mounts.
const scrollIntoViewOnMount = (el: HTMLElement | null) => el?.scrollIntoView({ behavior: 'smooth', block: 'center' })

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
  // The switcher's "Add advertiser" lands here with the form open. Keyed on location.key so it
  // also opens when you're already on this page (no remount, so a useState initializer wouldn't rerun).
  const location = useLocation()
  const [adding, setAdding] = useState(false)
  const [managing, setManaging] = useState<number | null>(null)
  useEffect(() => {
    if ((location.state as { add?: boolean } | null)?.add) setAdding(true)
  }, [location.key, location.state])

  return (
    <>
      <PageHeader
        art={<ArtInstall />}
        eyebrow="Install"
        title="SDK & keys"
        description={
          isMarketplaceAdmin
            ? 'Add one script tag to your marketplace, place slots where ads should show, and give each advertiser their own key for brand placements.'
            : 'Your advertiser key, for slots that should show only your ads.'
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

                <Section
                  id="slots"
                  title="2. Place ad slots"
                  description={
                    isMarketplaceAdmin
                      ? "Put a slot where the ad should appear. The SDK fills it and counts the impression once it's actually seen. A floor CPC keeps bids below it off that slot; expect its fill rate to drop."
                      : "Put a slot where the ad should appear. The SDK fills it and counts the impression once it's actually seen."
                  }
                >
                  {data.slots.length === 0 ? (
                    <p className="text-sm text-muted-foreground">This marketplace has no ad slots yet.</p>
                  ) : (
                    <DataTable>
                      <thead>
                        <tr>
                          <Th>Slot</Th>
                          <Th>Size</Th>
                          {isMarketplaceAdmin && <Th>Floor CPC</Th>}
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
                            {isMarketplaceAdmin && (
                              <Td className="whitespace-nowrap">
                                <SlotFloorEditor slot={slot} />
                              </Td>
                            )}
                            <Td className="w-full">
                              <CodeBlock code={slotDiv(slot)} />
                            </Td>
                          </tr>
                        ))}
                      </tbody>
                    </DataTable>
                  )}
                  {data.slots.length > 0 && (
                    <div className="mt-5 space-y-2">
                      <p className="text-sm text-muted-foreground">
                        <span className="font-medium text-foreground">In a feed of products or stories?</span> Add{' '}
                        <code className="font-mono text-xs">data-adpulse-format="native"</code> to show the ad as a card in your own font
                        and colours, sized by its grid cell. It disappears when there's no ad, so the feed never gets a gap. Ads never
                        repeat on one page either way.
                      </p>
                      <CodeBlock code={nativeDiv(data.slots.find((slot) => /feed|native/i.test(slot.name)) ?? data.slots[0])} />
                    </div>
                  )}
                </Section>
              </>
            ) : null}

            {isMarketplaceAdmin ? (
              <Section
                id="keys"
                title="3. Advertiser keys"
                description="Add an advertiser key to a slot to show only that advertiser's ads there, e.g. on their brand store page. It only works on this marketplace's slots."
                action={
                  !adding && data.advertisers.length > 0 && (
                    <Button size="sm" onClick={() => setAdding(true)}>
                      <Plus aria-hidden="true" />
                      Add advertiser
                    </Button>
                  )
                }
              >
                <div className="space-y-4">
                  {(adding || data.advertisers.length === 0) && (
                    <div id="add-advertiser" ref={scrollIntoViewOnMount} className="rounded-xl border bg-background p-5">
                      <h3 className="mb-4 font-heading text-base font-semibold">
                        {data.advertisers.length === 0 ? 'Add your first advertiser' : 'Add an advertiser'}
                      </h3>
                      <OnboardAdvertiserForm onCancel={data.advertisers.length > 0 ? () => setAdding(false) : undefined} />
                    </div>
                  )}
                  {data.slots[0] && data.advertisers[0] && (
                    <CodeBlock code={slotDiv(data.slots[0], data.advertisers[0].sdkKey)} label="Copy example brand slot" />
                  )}
                  <DataTable>
                    <thead>
                      <tr>
                        <Th>Advertiser</Th>
                        <Th>Key</Th>
                        <Th>Login</Th>
                        <Th>
                          <span className="sr-only">Actions</span>
                        </Th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.advertisers.map((a) => {
                        const current = a.id === advertiser?.id
                        const open = managing === a.id
                        return (
                          <Fragment key={a.id}>
                          <tr className={cn('border-b last:border-0', current && 'bg-secondary/40')}>
                            <Td>
                              <span className="flex items-center gap-2.5 whitespace-nowrap">
                                <Avatar name={a.name} className="size-6 text-[10px]" />
                                <span className="font-medium">{a.name}</span>
                                {current && isMarketplaceAdmin && (
                                  <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-primary-foreground">
                                    Acting as
                                  </span>
                                )}
                                {a.status === 'SUSPENDED' && (
                                  <span className="rounded-full border border-amber-500/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-amber-400">
                                    Suspended
                                  </span>
                                )}
                              </span>
                            </Td>
                            <Td className="w-full">
                              <code className="font-mono text-[13px] text-muted-foreground">{a.sdkKey}</code>
                            </Td>
                            <Td className="whitespace-nowrap text-sm">
                              {a.loginEmail ?? <span className="text-muted-foreground">You run it</span>}
                            </Td>
                            <Td>
                              <span className="flex justify-end gap-2">
                                <CopyTextButton text={a.sdkKey} label={`Copy ${a.name} key`}>
                                  Key
                                </CopyTextButton>
                                {data.slots[0] && (
                                  <CopyTextButton text={slotDiv(data.slots[0], a.sdkKey)} label={`Copy ${a.name} slot snippet`}>
                                    Slot
                                  </CopyTextButton>
                                )}
                                {isMarketplaceAdmin && !current && (
                                  <Button variant="outline" size="sm" onClick={() => actAs(a.id)}>
                                    Act as
                                  </Button>
                                )}
                                <Button variant="ghost" size="sm" aria-expanded={open} onClick={() => setManaging(open ? null : a.id)}>
                                  {open ? 'Close' : 'Manage'}
                                </Button>
                              </span>
                            </Td>
                          </tr>
                          {open && (
                            <tr className="border-b bg-background/60">
                              <td colSpan={4} className="px-4 py-5">
                                <ManageAdvertiserPanel advertiser={a} />
                              </td>
                            </tr>
                          )}
                          </Fragment>
                        )
                      })}
                    </tbody>
                  </DataTable>
                </div>
              </Section>
            ) : (
              data.advertisers[0] && (
                <Section
                  id="keys"
                  title="Your advertiser key"
                  description={
                    data.marketplace
                      ? `Add it to a ${data.marketplace.name} slot to show only your ads there, e.g. on your brand page.`
                      : "You're a self-serve advertiser: your ads run on any publisher's slots without a key. Share it with a publisher who wants a slot to show only your ads."
                  }
                >
                  <div className="space-y-4">
                    <KeyField label="Advertiser key" value={data.advertisers[0].sdkKey} />
                    {data.slots[0] && <CodeBlock code={slotDiv(data.slots[0], data.advertisers[0].sdkKey)} label="Copy brand slot" />}
                  </div>
                </Section>
              )
            )}
          </div>
        )}
      </QueryState>
    </>
  )
}
