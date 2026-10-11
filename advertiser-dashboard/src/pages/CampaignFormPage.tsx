import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router-dom'
import { z } from 'zod'
import { createCampaign, getCampaign, updateCampaign } from '../api/campaigns'
import { ApiError } from '../api/client'
import type { CampaignRequest, Targeting } from '../api/types'
import { FormField } from '../components/FormField'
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

  const { data: existing } = useQuery({
    queryKey: ['campaign', id],
    queryFn: () => getCampaign(Number(id)),
    enabled: isEdit,
  })

  const {
    register,
    handleSubmit,
    reset,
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
    mutationFn: (body: CampaignRequest) => (isEdit ? updateCampaign(Number(id), body) : createCampaign(body)),
    onSuccess: (campaign) => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] })
      queryClient.invalidateQueries({ queryKey: ['campaign', id] })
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

  return (
    <div>
      <h1>{isEdit ? 'Edit campaign' : 'New campaign'}</h1>
      <form className="auth-form" style={{ width: 480 }} onSubmit={handleSubmit(onSubmit)}>
        <FormField label="Name" error={errors.name?.message}>
          <input type="text" {...register('name')} />
        </FormField>
        <FormField label="Bid (₹ per click)" error={errors.bidRupees?.message}>
          <input type="text" inputMode="decimal" placeholder="0.50" {...register('bidRupees')} />
        </FormField>
        <FormField label="Daily budget (₹)" error={errors.dailyBudgetRupees?.message}>
          <input type="text" inputMode="decimal" placeholder="500.00" {...register('dailyBudgetRupees')} />
        </FormField>
        <FormField label="Total budget (₹)" error={errors.totalBudgetRupees?.message}>
          <input type="text" inputMode="decimal" placeholder="10000.00" {...register('totalBudgetRupees')} />
        </FormField>
        <FormField label="Start" error={errors.startAt?.message}>
          <input type="datetime-local" {...register('startAt')} />
        </FormField>
        <FormField label="End" error={errors.endAt?.message}>
          <input type="datetime-local" {...register('endAt')} />
        </FormField>

        <h3 style={{ margin: '8px 0 0' }}>Targeting (optional)</h3>
        <FormField label="Cities (comma-separated)">
          <input type="text" placeholder="Mumbai, Pune" {...register('cities')} />
        </FormField>
        <FormField label="Devices (comma-separated)">
          <input type="text" placeholder="mobile, desktop" {...register('devices')} />
        </FormField>
        <FormField label="Hours 0-23 (comma-separated)">
          <input type="text" placeholder="9, 10, 18" {...register('hours')} />
        </FormField>

        {formError && <p className="form-error">{formError}</p>}
        <button type="submit" disabled={isSubmitting || mutation.isPending}>
          {isEdit ? 'Save changes' : 'Create campaign'}
        </button>
      </form>
    </div>
  )
}
