import { createFileRoute } from '@tanstack/react-router'
import type Stripe from 'stripe'

import { requireAdmin } from '@/lib/server/adminAuth'
import { stripe } from '@/lib/server/stripe'
import { supabaseServer } from '@/lib/server/supabase'
import { DISCOUNT_CODE_PATTERN } from '@/lib/discounts'
import type {
  CreateDiscountInput,
  DiscountCode,
  DiscountListResponse,
} from '@/lib/discounts'

/** The currency most classes are priced in (fixed-amount codes need one). */
async function classCurrency(): Promise<string> {
  const { data, error } = await supabaseServer
    .from('classes')
    .select('currency')
    .neq('status', 'cancelled')
  if (error) {
    console.error('Failed to load class currencies:', error)
    return 'usd'
  }
  const counts = new Map<string, number>()
  for (const row of data as { currency: string | null }[]) {
    const c = row.currency?.toLowerCase()
    if (c) counts.set(c, (counts.get(c) ?? 0) + 1)
  }
  let best = 'usd'
  let bestCount = 0
  for (const [c, n] of counts) {
    if (n > bestCount) {
      best = c
      bestCount = n
    }
  }
  return best
}

async function couponFor(
  promo: Stripe.PromotionCode,
  cache: Map<string, Promise<Stripe.Coupon | null>>,
): Promise<Stripe.Coupon | null> {
  const coupon = promo.promotion.coupon
  if (!coupon) return null
  if (typeof coupon !== 'string') return coupon
  if (!cache.has(coupon)) {
    cache.set(
      coupon,
      stripe.coupons.retrieve(coupon).catch((error: unknown) => {
        console.error(`Failed to load coupon ${coupon}:`, error)
        return null
      }),
    )
  }
  return cache.get(coupon) ?? null
}

function toDiscountCode(
  promo: Stripe.PromotionCode,
  coupon: Stripe.Coupon | null,
): DiscountCode {
  return {
    id: promo.id,
    code: promo.code,
    active: promo.active,
    timesRedeemed: promo.times_redeemed,
    maxRedemptions: promo.max_redemptions,
    expiresAt: promo.expires_at
      ? new Date(promo.expires_at * 1000).toISOString()
      : null,
    createdAt: new Date(promo.created * 1000).toISOString(),
    percentOff: coupon?.percent_off ?? null,
    amountOffCents: coupon?.amount_off ?? null,
    currency: coupon?.currency ?? null,
  }
}

const badRequest = (error: string) => Response.json({ error }, { status: 400 })

/** Stripe's own message is useful to an admin (e.g. "code already exists"). */
function stripeErrorMessage(error: unknown, fallback: string) {
  const e = error as { type?: string; message?: string }
  return e.type === 'StripeInvalidRequestError' && e.message
    ? e.message
    : fallback
}

async function createCode(body: CreateDiscountInput) {
  const code = body.code.trim().toUpperCase()
  if (!DISCOUNT_CODE_PATTERN.test(code)) {
    return badRequest(
      'Codes must be 3-40 letters, numbers, dashes or underscores.',
    )
  }

  const hasPercent = body.percentOff != null
  const hasAmount = body.amountOffCents != null
  if (hasPercent === hasAmount) {
    return badRequest('Choose either a percentage or a fixed amount off.')
  }
  if (
    hasPercent &&
    (!Number.isFinite(body.percentOff) ||
      body.percentOff! <= 0 ||
      body.percentOff! > 100)
  ) {
    return badRequest('Percentage must be between 1 and 100.')
  }
  if (
    hasAmount &&
    (!Number.isInteger(body.amountOffCents) || body.amountOffCents! <= 0)
  ) {
    return badRequest('Amount off must be greater than zero.')
  }
  if (
    body.maxRedemptions != null &&
    (!Number.isInteger(body.maxRedemptions) || body.maxRedemptions < 1)
  ) {
    return badRequest('Maximum uses must be a whole number of at least 1.')
  }

  let expiresAt: number | undefined
  if (body.expiresAt) {
    const ms = Date.parse(body.expiresAt)
    if (Number.isNaN(ms) || ms <= Date.now()) {
      return badRequest('Expiry date must be in the future.')
    }
    expiresAt = Math.floor(ms / 1000)
  }

  const currency = await classCurrency()

  let coupon: Stripe.Coupon
  try {
    coupon = await stripe.coupons.create({
      name: code,
      duration: 'once',
      ...(hasPercent
        ? { percent_off: body.percentOff }
        : { amount_off: body.amountOffCents, currency }),
      metadata: { created_from: 'admin_discounts' },
    })
  } catch (error) {
    console.error('Failed to create Stripe coupon:', error)
    return Response.json(
      { error: stripeErrorMessage(error, 'Unable to create the discount.') },
      { status: 502 },
    )
  }

  try {
    const promo = await stripe.promotionCodes.create({
      promotion: { type: 'coupon', coupon: coupon.id },
      code,
      ...(body.maxRedemptions != null
        ? { max_redemptions: body.maxRedemptions }
        : {}),
      ...(expiresAt ? { expires_at: expiresAt } : {}),
    })
    return Response.json({ code: toDiscountCode(promo, coupon) })
  } catch (error) {
    console.error('Failed to create Stripe promotion code:', error)
    // Don't leave an orphan coupon behind.
    await stripe.coupons.del(coupon.id).catch((cleanupError: unknown) => {
      console.error('Failed to delete orphan coupon:', cleanupError)
    })
    return Response.json(
      { error: stripeErrorMessage(error, 'Unable to create the code.') },
      { status: 502 },
    )
  }
}

async function deactivateCode(id: unknown) {
  if (typeof id !== 'string' || !id.startsWith('promo_')) {
    return badRequest('A promotion code ID is required.')
  }
  try {
    const promo = await stripe.promotionCodes.update(id, { active: false })
    const coupon = await couponFor(promo, new Map())
    return Response.json({ code: toDiscountCode(promo, coupon) })
  } catch (error) {
    console.error('Failed to deactivate promotion code:', error)
    return Response.json(
      { error: stripeErrorMessage(error, 'Unable to deactivate the code.') },
      { status: 502 },
    )
  }
}

export const Route = createFileRoute('/api/admin/discounts')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const auth = await requireAdmin(request)
        if (!auth.ok) return auth.response

        try {
          const [list, currency] = await Promise.all([
            // Coupons are fetched separately (and cached) by couponFor.
            stripe.promotionCodes.list({ limit: 100 }),
            classCurrency(),
          ])
          const cache = new Map<string, Promise<Stripe.Coupon | null>>()
          const codes = await Promise.all(
            list.data.map(async (promo) =>
              toDiscountCode(promo, await couponFor(promo, cache)),
            ),
          )
          const body: DiscountListResponse = { codes, currency }
          return Response.json(body)
        } catch (error) {
          console.error('Failed to list promotion codes:', error)
          return Response.json(
            { error: 'Unable to load discount codes from Stripe.' },
            { status: 502 },
          )
        }
      },

      POST: async ({ request }) => {
        const auth = await requireAdmin(request)
        if (!auth.ok) return auth.response

        let body:
          (CreateDiscountInput & { action?: string; id?: unknown }) | null
        try {
          body = await request.json()
        } catch {
          return badRequest('Invalid request.')
        }
        if (!body || typeof body !== 'object') {
          return badRequest('Invalid request.')
        }

        if (body.action === 'deactivate') return deactivateCode(body.id)

        if (typeof body.code !== 'string') {
          return badRequest('A code is required.')
        }
        return createCode(body)
      },
    },
  },
})
