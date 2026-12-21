import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router-dom'
import { createCampaign, getCampaign, updateCampaign } from '../api/campaigns'
import { createCreative } from '../api/creatives'
import { ApiError } from '../api/client'
import type { CampaignRequest, CreativeRequest, Targeting } from '../api/types'
import { CreativesSection } from '../components/CreativesSection'
import { FormField } from '../components/FormField'
import { MultiSelectDropdown } from '../components/MultiSelectDropdown'
import { PageHeader, Section } from '../components/Page'
import { FormError } from '../components/QueryState'
import { Button } from '@/components/ui/button'
import { HaloInput } from '@/components/ui/halo-input'
import { StagedCreativeEditor } from '../components/StagedCreativeEditor'
import { DEVICE_OPTIONS, HOUR_OPTIONS } from '../lib/targetingOptions'
import { microsToRupees, rupeesToMicros } from '../lib/money'
import { campaignSchema, type CampaignFormValues as FormValues } from '../lib/campaignForm'
import { ArtCompose } from '../components/LoopArt'

/** ISO "Z" instant -> value a <input type="datetime-local"> wants, in local time. */
function instantToLocalInput(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function parseCommaList(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

function parseHours(value: string | undefined): number[] {
  return parseCommaList(value)
    .map((s) => Number(s))
    .filter((n) => Number.isInteger(n))
}

function targetingToForm(targeting: Targeting | undefined) {
  return {
    cities: (targeting?.cities ?? []).join(', '),
    devices: (targeting?.devices ?? []).join(', '),
    hours: (targeting?.hours ?? []).join(', '),
  }
}

export function CampaignFormPage() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [formError, setFormError] = useState<string | null>(null)
  const [stagedCreatives, setStagedCreatives] = useState<CreativeRequest[]>([])
  // Set only when creating a brand-new campaign AND at least one staged
  // creative failed to save -- switches this page into a "finish up here"
  // view (real CreativesSection, for retrying) instead of auto-navigating.
  const [createdCampaignId, setCreatedCampaignId] = useState<number | null>(null)

  const { data: existing } = useQuery({
    queryKey: ['campaign', id],
    queryFn: () => getCampaign(Number(id)),
    enabled: isEdit,
  })

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(campaignSchema),
    // New campaigns start now and run 30 days, so nobody has to fight two date pickers to get going.
    defaultValues: isEdit
      ? undefined
      : {
          startAt: instantToLocalInput(new Date().toISOString()),
          endAt: instantToLocalInput(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()),
        },
  })

  useEffect(() => {
    if (existing) {
      reset({
        name: existing.name,
        bidRupees: microsToRupees(existing.bidMicros),
        dailyBudgetRupees: microsToRupees(existing.dailyBudgetMicros),
        totalBudgetRupees: microsToRupees(existing.totalBudgetMicros),
        startAt: instantToLocalInput(existing.startAt),
        endAt: instantToLocalInput(existing.endAt),
        ...targetingToForm(existing.targeting),
      })
    }
  }, [existing, reset])

  const mutation = useMutation({
    mutationFn: async (body: CampaignRequest) => {
      if (isEdit) {
        const campaign = await updateCampaign(Number(id), body)
        return { campaign, creativeFailures: 0, creativeTotal: 0 }
      }

      const campaign = await createCampaign(body)
      if (stagedCreatives.length === 0) {
        return { campaign, creativeFailures: 0, creativeTotal: 0 }
      }
      const results = await Promise.allSettled(stagedCreatives.map((creative) => createCreative(campaign.id, creative)))
      const creativeFailures = results.filter((r) => r.status === 'rejected').length
      return { campaign, creativeFailures, creativeTotal: stagedCreatives.length }
    },
    onSuccess: ({ campaign, creativeFailures, creativeTotal }) => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] })
      queryClient.invalidateQueries({ queryKey: ['campaign', id] })
      queryClient.invalidateQueries({ queryKey: ['creatives', campaign.id] })

      if (!isEdit && creativeFailures > 0) {
        setCreatedCampaignId(campaign.id)
        setFormError(
          `Campaign created, but ${creativeFailures} of ${creativeTotal} creative${creativeTotal === 1 ? '' : 's'} failed to save. Retry below.`,
        )
        return
      }
      navigate(`/campaigns/${campaign.id}`)
    },
    onError: (err) => {
      setFormError(err instanceof ApiError ? (err.problem.detail ?? err.message) : 'Save failed')
    },
  })

  function onSubmit(values: FormValues) {
    setFormError(null)

    const targeting: Targeting = {}
    const cities = parseCommaList(values.cities)
    const devices = parseCommaList(values.devices)
    const hours = parseHours(values.hours)
    if (cities.length) targeting.cities = cities
    if (devices.length) targeting.devices = devices
    if (hours.length) targeting.hours = hours

    mutation.mutate({
      name: values.name,
      bidMicros: rupeesToMicros(values.bidRupees),
      dailyBudgetMicros: rupeesToMicros(values.dailyBudgetRupees),
      totalBudgetMicros: rupeesToMicros(values.totalBudgetRupees),
      startAt: new Date(values.startAt).toISOString(),
      endAt: new Date(values.endAt).toISOString(),
      targeting: Object.keys(targeting).length ? targeting : undefined,
    })
  }

  if (createdCampaignId) {
    return (
      <div className="space-y-6">
        <PageHeader art={<ArtCompose />} eyebrow="Campaign" title={existing?.name ?? 'Campaign created'} />
        {formError && <FormError>{formError}</FormError>}
        <CreativesSection campaignId={createdCampaignId} />
        <Button size="lg" onClick={() => navigate(`/campaigns/${createdCampaignId}`)}>
          Continue to campaign →
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        art={<ArtCompose />}
        eyebrow={isEdit ? 'Campaign' : 'Create'}
        title={isEdit ? 'Edit campaign' : 'New campaign'}
        description={
          isEdit
            ? 'Change the budget, schedule or who sees it. Creatives are managed on the campaign page.'
            : 'Set the budget, add your ads, then create.'
        }
      />

      <form id="campaign-form" className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
        <Section title="Campaign" description="What it's called, what a click costs, the caps that stop spend, and when it runs.">
          <div className="grid gap-4 sm:grid-cols-6">
            <div className="sm:col-span-6">
              <FormField label="Name" error={errors.name?.message}>
                <HaloInput type="text" placeholder="Winter Sale 2026" {...register('name')} />
              </FormField>
            </div>
            <div className="sm:col-span-2">
              <FormField label="Bid (₹ per click)" error={errors.bidRupees?.message}>
                <HaloInput type="text" inputMode="decimal" placeholder="0.50" {...register('bidRupees')} />
              </FormField>
            </div>
            <div className="sm:col-span-2">
              <FormField label="Daily budget (₹)" error={errors.dailyBudgetRupees?.message}>
                <HaloInput type="text" inputMode="decimal" placeholder="500.00" {...register('dailyBudgetRupees')} />
              </FormField>
            </div>
            <div className="sm:col-span-2">
              <FormField label="Total budget (₹)" error={errors.totalBudgetRupees?.message}>
                <HaloInput type="text" inputMode="decimal" placeholder="10000.00" {...register('totalBudgetRupees')} />
              </FormField>
            </div>
            <div className="sm:col-span-3">
              <FormField label="Starts" error={errors.startAt?.message}>
                <HaloInput type="datetime-local" {...register('startAt')} />
              </FormField>
            </div>
            <div className="sm:col-span-3">
              <FormField label="Ends" error={errors.endAt?.message}>
                <HaloInput type="datetime-local" {...register('endAt')} />
              </FormField>
            </div>
          </div>
        </Section>

        <Section title="Targeting (optional)" description="Leave a field empty to serve everywhere.">
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Cities (comma-separated)">
              <HaloInput type="text" placeholder="Mumbai, Pune" {...register('cities')} />
            </FormField>
            <FormField label="Devices">
              <MultiSelectDropdown
                options={DEVICE_OPTIONS}
                value={parseCommaList(watch('devices'))}
                onChange={(devices) => setValue('devices', devices.join(', '), { shouldDirty: true })}
                allLabel="All devices"
                countNoun="devices"
              />
            </FormField>
            <FormField label="Hours of day">
              <MultiSelectDropdown
                options={HOUR_OPTIONS}
                value={parseHours(watch('hours'))}
                onChange={(hours) => setValue('hours', hours.join(', '), { shouldDirty: true })}
                allLabel="All hours"
                countNoun="hours"
              />
            </FormField>
          </div>
        </Section>
      </form>

      {/* Creatives come before the submit button, so a new campaign isn't created without its ads.
          The editor has its own <form>, so the button reaches the main one via the form attribute. */}
      {!isEdit && <StagedCreativeEditor value={stagedCreatives} onChange={setStagedCreatives} />}

      <div className="space-y-3">
        {formError && <FormError>{formError}</FormError>}
        <div className="flex gap-2">
          <Button type="submit" form="campaign-form" size="lg" loading={isSubmitting || mutation.isPending} loadingText="Saving…">
            {isEdit ? 'Save changes' : 'Create campaign'}
          </Button>
          <Button type="button" variant="outline" size="lg" onClick={() => navigate(isEdit ? `/campaigns/${id}` : '/campaigns')}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  )
}
