// Hand-typed to match the backend's actual response/request records exactly
// (confirmed against the real Java source, not guessed from docs).

export type CampaignStatus = 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'EXHAUSTED' | 'ENDED'
export type CreativeStatus = 'ACTIVE' | 'PAUSED'

export interface Targeting {
  cities?: string[]
  devices?: string[]
  hours?: number[]
}

export interface AuthResponse {
  accessToken: string
  refreshToken: string
  tokenType: string
  expiresInSeconds: number
}

export interface AdvertiserResponse {
  id: number
  name: string
  status: 'ACTIVE' | 'SUSPENDED'
  createdAt: string
}

export type Role = 'ADMIN' | 'ADVERTISER' | 'MARKETPLACE_ADMIN'

/** GET /api/v1/session. advertiser is the user's own, or the one a marketplace admin is acting as. */
export interface SessionResponse {
  email: string
  role: Role
  actingAsAdvertiser: boolean
  advertiser: AdvertiserResponse | null
  marketplace: { id: number; name: string; domain: string } | null
}

/** GET /api/v1/sdk/install */
export interface InstallResponse {
  marketplace: { id: number; name: string; domain: string; publishableKey: string } | null
  /** floorCpcMicros 0 = no floor: any bid can win the slot. */
  slots: { id: number; name: string; width: number; height: number; floorCpcMicros: number }[]
  /** loginEmail null = nobody signs in as this advertiser; the admin runs it via act-as. */
  advertisers: { id: number; name: string; status: AdvertiserResponse['status']; sdkKey: string; loginEmail: string | null }[]
}

export interface CampaignResponse {
  id: number
  advertiserId: number
  name: string
  status: CampaignStatus
  bidMicros: number
  dailyBudgetMicros: number
  totalBudgetMicros: number
  spendMicros: number
  startAt: string
  endAt: string
  targeting: Targeting
  version: number
  createdAt: string
  updatedAt: string
}

export interface CampaignRequest {
  name: string
  bidMicros: number
  dailyBudgetMicros: number
  totalBudgetMicros: number
  startAt: string
  endAt: string
  targeting?: Targeting
}

export interface CreativeResponse {
  id: number
  campaignId: number
  headline: string
  imageUrl: string
  clickUrl: string
  width: number
  height: number
  status: CreativeStatus
  createdAt: string
  updatedAt: string
}

export interface CreativeRequest {
  headline: string
  imageUrl: string
  clickUrl: string
  width: number
  height: number
}

export interface Page<T> {
  content: T[]
  totalElements: number
  totalPages: number
  number: number
  size: number
  first: boolean
  last: boolean
  empty: boolean
  numberOfElements: number
}

export interface OverviewMetric {
  campaignsWithActivity: number
  impressions: number
  clicks: number
  spendMicros: number
  ctrPercent: number
}

export type LiveMetric = OverviewMetric

export interface DailyMetric {
  day: string
  impressions: number
  clicks: number
  spendMicros: number
  cumulativeSpendMicros: number
  ctrPercent: number
}

/** One ad slot's delivery. slotId null = older clicks that can't be tied to a slot. */
export interface PlacementMetric {
  slotId: number | null
  slotName: string | null
  width: number | null
  height: number | null
  siteName: string | null
  impressions: number
  clicks: number
  spendMicros: number
  ctrPercent: number
}

/** One advertiser's delivery on a marketplace's slots. ownAdvertiser false = a self-serve buyer. */
export interface AdvertiserDelivery {
  advertiserId: number
  name: string
  ownAdvertiser: boolean
  impressions: number
  clicks: number
  spendMicros: number
}

/** Valid /serve requests for a slot and how many came back with an ad. */
export interface SlotFill {
  slotId: number
  slotName: string
  width: number
  height: number
  requests: number
  filled: number
}

export interface DailyFill {
  day: string
  requests: number
  filled: number
}

export interface MarketplaceReport {
  slots: PlacementMetric[]
  advertisers: AdvertiserDelivery[]
  /** Every slot of the marketplace, including ones never asked for an ad. */
  fill: SlotFill[]
  /** One row per day in range, zeros included. */
  fillDaily: DailyFill[]
}

export interface CreativeMetric {
  creativeId: number
  headline: string
  impressions: number
  clicks: number
  spendMicros: number
  ctrPercent: number
}

export interface ProblemDetail {
  type?: string
  title?: string
  status?: number
  detail?: string
  instance?: string
  fieldErrors?: Record<string, string>
}

export interface InventorySlot {
  id: number
  name: string
  width: number
  height: number
  publisherId: number
  publisherName: string
  publisherDomain: string
}
