/** Shapes shared by the /api/admin/discounts route and the admin page. */
import { formatCurrency } from '@/lib/format'

export type DiscountCode = {
  id: string
  code: string
  active: boolean
  timesRedeemed: number
  maxRedemptions: number | null
  /** ISO timestamp, or null for no expiry. */
  expiresAt: string | null
  createdAt: string
  percentOff: number | null
  amountOffCents: number | null
  currency: string | null
}

export type DiscountListResponse = {
  codes: DiscountCode[]
  /** Currency classes are priced in; fixed-amount codes use it. */
  currency: string
}

export type CreateDiscountInput = {
  code: string
  percentOff?: number
  amountOffCents?: number
  maxRedemptions?: number
  /** ISO timestamp (end of the chosen day in the admin's time zone). */
  expiresAt?: string
}

/** Codes Stripe accepts: letters, digits, dashes and underscores. */
export const DISCOUNT_CODE_PATTERN = /^[A-Za-z0-9_-]{3,40}$/

export function describeDiscount(
  code: Pick<DiscountCode, 'percentOff' | 'amountOffCents' | 'currency'>,
) {
  if (code.percentOff != null) return `${code.percentOff}% off`
  if (code.amountOffCents != null) {
    return `${formatCurrency(code.amountOffCents, code.currency ?? 'usd')} off`
  }
  return 'Discount'
}
