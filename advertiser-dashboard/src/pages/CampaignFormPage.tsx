import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router-dom'
import { z } from 'zod'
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
import { RUPEES_PATTERN, microsToRupees, rupeesToMicros } from '../lib/money'

const rupeesField = z
  .string()
  .regex(RUPEES_PATTERN, 'Enter an amount like 19.99')
  .refine((v) => Number(v) > 0, 'Must be greater than 0')

const schema = z
  .object({
    name: z.string().min(1, 'Required'),
    bidRupees: rupeesField,
    dailyBudgetRupees: rupeesField,
    totalBudgetRupees: rupeesField,
    startAt: z.string().min(1, 'Required'),
    endAt: z.string().min(1, 'Required'),
    cities: z.string().optional(),
    devices: z.string().optional(),
    hours: z.string().optional(),
  })
  .refine((v) => new Date(v.endAt) > new Date(v.startAt), {
    message: 'End must be after start',
    path: ['endAt'],
  })
type FormValues = z.infer<typeof schema>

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
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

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
      setFormError(err instanceof ApiError ? err.problem.detail ?? err.message : 'Save failed')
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
        <PageHeader eyebrow="Campaign" title={existing?.name ?? 'Campaign created'} />
        {formError && <FormError>{formError}</FormError>}
        <CreativesSection campaignId={createdCampaignId} />
        <Button size="lg" onClick={() => navigate(`/campaigns/${createdCampaignId}`)}>Continue to campaign →</Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={isEdit ? 'Campaign' : 'Create'}
        title={isEdit ? 'Edit campaign' : 'New campaign'}
        description="Bid, budget, schedule and who sees it."
      />

      <form className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
        <Section title="Basics">
          <FormField label="Name" error={errors.name?.message}>
            <HaloInput type="text" {...register('name')} />
          </FormField>
        </Section>

        <Section title="Bid & budget" description="Cost per click, and the caps that stop spend.">
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Bid (₹ per click)" error={errors.bidRupees?.message}>
              <HaloInput type="text" inputMode="decimal" placeholder="0.50" {...register('bidRupees')} />
            </FormField>
            <FormField label="Daily budget (₹)" error={errors.dailyBudgetRupees?.message}>
              <HaloInput type="text" inputMode="decimal" placeholder="500.00" {...register('dailyBudgetRupees')} />
            </FormField>
            <FormField label="Total budget (₹)" error={errors.totalBudgetRupees?.message}>
              <HaloInput type="text" inputMode="decimal" placeholder="10000.00" {...register('totalBudgetRupees')} />
            </FormField>
          </div>
        </Section>

        <Section title="Schedule">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Start" error={errors.startAt?.message}>
              <HaloInput type="datetime-local" {...register('startAt')} />
            </FormField>
            <FormField label="End" error={errors.endAt?.message}>
              <HaloInput type="datetime-local" {...register('endAt')} />
            </FormField>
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
            <FormField label="Hourly ad slots">
              <MultiSelectDropdown
                options={HOUR_OPTIONS}
                value={parseHours(watch('hours'))}
                onChange={(hours) => setValue('hours', hours.join(', '), { shouldDirty: true })}
                allLabel="All hours"
                countNoun="hourly slots"
              />
            </FormField>
          </div>
        </Section>

        {formError && <FormError>{formError}</FormError>}
        <Button type="submit" size="lg" loading={isSubmitting || mutation.isPending} loadingText="Saving…">
          {isEdit ? 'Save changes' : 'Create campaign'}
        </Button>
      </form>

      {!isEdit && <StagedCreativeEditor value={stagedCreatives} onChange={setStagedCreatives} />}
      {isEdit && <CreativesSection campaignId={Number(id)} />}
    </div>
  )
}
