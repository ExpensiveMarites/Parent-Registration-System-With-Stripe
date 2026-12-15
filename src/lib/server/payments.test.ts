import { describe, expect, it } from 'vitest'
import {
  applyCheckoutEvent,
  clearAbandonedCheckouts,
  registrationRefundCents,
} from './payments'
import type { CheckoutSessions, OrderRecord, PaymentStore } from './payments'

type Reg = {
  id: string
  child_id: string
  class_id: string
  order_id: string
  status: 'pending' | 'confirmed' | 'cancelled'
}

const NOW = new Date('2026-12-15T12:00:00Z')
const minutesAgo = (m: number) =>
  new Date(NOW.getTime() - m * 60_000).toISOString()

function order(partial: Partial<OrderRecord> & { id: string }): OrderRecord {
  return {
    status: 'pending',
    amount_cents: 18500,
    currency: 'usd',
    created_at: minutesAgo(5),
    stripe_checkout_session_id: `cs_${partial.id}`,
    ...partial,
  }
}

/** In-memory stand-in for Supabase with the same release semantics. */
function fakeStore(orders: OrderRecord[], regs: Reg[]) {
  const confirmed: string[] = []
  const recorded: Parameters<PaymentStore['recordPaymentAmounts']>[0][] = []
  const store: PaymentStore = {
    async pendingOrderIdsFor(classId, childIds) {
      return regs
        .filter(
          (r) =>
            r.class_id === classId &&
            childIds.includes(r.child_id) &&
            r.status === 'pending',
        )
        .map((r) => r.order_id)
    },
    async getOrders(ids) {
      return orders.filter((o) => ids.includes(o.id))
    },
    async getOrder(id) {
      return orders.find((o) => o.id === id) ?? null
    },
    async releaseOrder(id, status) {
      for (const r of regs) {
        if (r.order_id === id && r.status === 'pending') r.status = 'cancelled'
      }
      const o = orders.find((x) => x.id === id)
      if (o?.status === 'pending') o.status = status
    },
    async confirmPaidOrder({ orderId }) {
      confirmed.push(orderId)
      const o = orders.find((x) => x.id === orderId)
      if (o) o.status = 'paid'
      for (const r of regs) if (r.order_id === orderId) r.status = 'confirmed'
    },
    async recordPaymentAmounts(input) {
      recorded.push(input)
    },
  }
  return { store, orders, regs, confirmed, recorded }
}

function fakeSessions(
  statuses: Record<string, 'open' | 'complete' | 'expired' | null>,
  opts: { expireFails?: boolean } = {},
) {
  const expired: string[] = []
  const sessions: CheckoutSessions = {
    async status(id) {
      return statuses[id] ?? null
    },
    async expire(id) {
      if (opts.expireFails) throw new Error('session is complete')
      expired.push(id)
      statuses[id] = 'expired'
    },
  }
  return { sessions, expired }
}

const reg = (
  id: string,
  orderId: string,
  status: Reg['status'] = 'pending',
): Reg => ({
  id,
  child_id: 'kid1',
  class_id: 'class1',
  order_id: orderId,
  status,
})

const input = { classId: 'class1', childIds: ['kid1'], now: NOW }

describe('clearAbandonedCheckouts', () => {
  it('does nothing when there are no pending registrations', async () => {
    const { store } = fakeStore([], [])
    const { sessions } = fakeSessions({})
    expect(await clearAbandonedCheckouts(store, sessions, input)).toEqual({
      released: [],
      blocking: [],
    })
  })

  it('releases a checkout whose Stripe session expired (closed tab)', async () => {
    const f = fakeStore([order({ id: 'o1' })], [reg('r1', 'o1')])
    const { sessions } = fakeSessions({ cs_o1: 'expired' })

    const result = await clearAbandonedCheckouts(f.store, sessions, input)

    expect(result.released).toEqual(['o1'])
    expect(f.regs[0].status).toBe('cancelled')
    expect(f.orders[0].status).toBe('cancelled')
  })

  it('expires a still-open session (Back button / double-click) then releases it', async () => {
    const f = fakeStore([order({ id: 'o1' })], [reg('r1', 'o1')])
    const s = fakeSessions({ cs_o1: 'open' })

    const result = await clearAbandonedCheckouts(f.store, s.sessions, input)

    expect(s.expired).toEqual(['cs_o1'])
    expect(result.released).toEqual(['o1'])
    expect(f.regs[0].status).toBe('cancelled')
  })

  it('blocks when the earlier payment completed (webhook not processed yet)', async () => {
    const f = fakeStore([order({ id: 'o1' })], [reg('r1', 'o1')])
    const { sessions } = fakeSessions({ cs_o1: 'complete' })

    const result = await clearAbandonedCheckouts(f.store, sessions, input)

    expect(result.blocking).toEqual(['o1'])
    expect(f.regs[0].status).toBe('pending')
  })

  it('blocks if expiring fails because the parent just paid', async () => {
    const f = fakeStore([order({ id: 'o1' })], [reg('r1', 'o1')])
    const { sessions } = fakeSessions({ cs_o1: 'open' }, { expireFails: true })

    const result = await clearAbandonedCheckouts(f.store, sessions, input)

    expect(result.blocking).toEqual(['o1'])
    expect(f.regs[0].status).toBe('pending')
  })

  it('blocks a brand-new order without a session (request in flight)', async () => {
    const f = fakeStore(
      [
        order({
          id: 'o1',
          stripe_checkout_session_id: null,
          created_at: minutesAgo(1),
        }),
      ],
      [reg('r1', 'o1')],
    )
    const { sessions } = fakeSessions({})

    expect(
      (await clearAbandonedCheckouts(f.store, sessions, input)).blocking,
    ).toEqual(['o1'])
  })

  it('releases an old order that never got a Stripe session', async () => {
    const f = fakeStore(
      [
        order({
          id: 'o1',
          stripe_checkout_session_id: null,
          created_at: minutesAgo(30),
        }),
      ],
      [reg('r1', 'o1')],
    )
    const { sessions } = fakeSessions({})

    const result = await clearAbandonedCheckouts(f.store, sessions, input)

    expect(result.released).toEqual(['o1'])
    expect(f.orders[0].status).toBe('failed')
  })

  it('frees registrations left pending under an already-failed order', async () => {
    const f = fakeStore(
      [order({ id: 'o1', status: 'failed' })],
      [reg('r1', 'o1')],
    )
    const { sessions } = fakeSessions({})

    const result = await clearAbandonedCheckouts(f.store, sessions, input)

    expect(result.released).toEqual(['o1'])
    expect(f.regs[0].status).toBe('cancelled')
  })

  it('never releases a paid order', async () => {
    const f = fakeStore(
      [order({ id: 'o1', status: 'paid' })],
      [reg('r1', 'o1')],
    )
    const { sessions } = fakeSessions({})

    const result = await clearAbandonedCheckouts(f.store, sessions, input)

    expect(result.blocking).toEqual(['o1'])
    expect(f.regs[0].status).toBe('pending')
  })
})

const paidSession = {
  id: 'cs_o1',
  metadata: { order_id: 'o1' },
  payment_status: 'paid' as const,
  amount_total: 18500,
  currency: 'usd',
  payment_intent: 'pi_1',
}

describe('applyCheckoutEvent', () => {
  it('confirms a paid order', async () => {
    const f = fakeStore([order({ id: 'o1' })], [reg('r1', 'o1')])
    const out = await applyCheckoutEvent(
      f.store,
      'checkout.session.completed',
      paidSession,
    )
    expect(out).toEqual({ kind: 'confirmed', orderId: 'o1' })
    expect(f.confirmed).toEqual(['o1'])
  })

  it('is safe when Stripe retries the same event', async () => {
    const f = fakeStore([order({ id: 'o1' })], [reg('r1', 'o1')])
    await applyCheckoutEvent(f.store, 'checkout.session.completed', paidSession)
    await applyCheckoutEvent(f.store, 'checkout.session.completed', paidSession)
    expect(f.confirmed).toEqual(['o1'])
  })

  it('waits for delayed payment methods, then confirms on async success', async () => {
    const f = fakeStore([order({ id: 'o1' })], [reg('r1', 'o1')])
    const unpaid = { ...paidSession, payment_status: 'unpaid' as const }

    const first = await applyCheckoutEvent(
      f.store,
      'checkout.session.completed',
      unpaid,
    )
    expect(first.kind).toBe('ignored')
    expect(f.confirmed).toEqual([])

    const later = await applyCheckoutEvent(
      f.store,
      'checkout.session.async_payment_succeeded',
      paidSession,
    )
    expect(later.kind).toBe('confirmed')
  })

  it('does not confirm when the amount paid is wrong', async () => {
    const f = fakeStore([order({ id: 'o1' })], [reg('r1', 'o1')])
    const out = await applyCheckoutEvent(
      f.store,
      'checkout.session.completed',
      {
        ...paidSession,
        amount_total: 100,
      },
    )
    expect(out.kind).toBe('needs_review')
    expect(f.confirmed).toEqual([])
  })

  it('flags a payment that arrives for a released order', async () => {
    const f = fakeStore([order({ id: 'o1', status: 'cancelled' })], [])
    const out = await applyCheckoutEvent(
      f.store,
      'checkout.session.completed',
      paidSession,
    )
    expect(out.kind).toBe('needs_review')
  })

  it('releases the order when the session expires', async () => {
    const f = fakeStore([order({ id: 'o1' })], [reg('r1', 'o1')])
    const out = await applyCheckoutEvent(
      f.store,
      'checkout.session.expired',
      paidSession,
    )
    expect(out.kind).toBe('released')
    expect(f.regs[0].status).toBe('cancelled')
    expect(f.orders[0].status).toBe('cancelled')
  })

  it('marks the order failed when a delayed payment fails', async () => {
    const f = fakeStore([order({ id: 'o1' })], [reg('r1', 'o1')])
    await applyCheckoutEvent(
      f.store,
      'checkout.session.async_payment_failed',
      paidSession,
    )
    expect(f.orders[0].status).toBe('failed')
    expect(f.regs[0].status).toBe('cancelled')
  })

  it('ignores expiry of an order that was already paid', async () => {
    const f = fakeStore(
      [order({ id: 'o1', status: 'paid' })],
      [reg('r1', 'o1', 'confirmed')],
    )
    const out = await applyCheckoutEvent(
      f.store,
      'checkout.session.expired',
      paidSession,
    )
    expect(out.kind).toBe('ignored')
    expect(f.regs[0].status).toBe('confirmed')
  })
})

describe('applyCheckoutEvent with discount codes', () => {
  const discountedSession = {
    ...paidSession,
    amount_subtotal: 18500,
    amount_total: 16650,
    total_details: { amount_discount: 1850 },
    discounts: [{ promotion_code: 'promo_1' }],
  }

  it('accepts a discounted payment and records what was paid', async () => {
    const f = fakeStore([order({ id: 'o1' })], [reg('r1', 'o1')])
    const out = await applyCheckoutEvent(
      f.store,
      'checkout.session.completed',
      discountedSession,
      {
        resolvePromotionCode: async (id) =>
          id === 'promo_1' ? 'SPRING10' : null,
      },
    )
    expect(out).toEqual({ kind: 'confirmed', orderId: 'o1' })
    expect(f.confirmed).toEqual(['o1'])
    expect(f.recorded).toEqual([
      {
        orderId: 'o1',
        discountCents: 1850,
        amountPaidCents: 16650,
        promotionCode: 'SPRING10',
      },
    ])
  })

  it('still confirms when the promotion code cannot be looked up', async () => {
    const f = fakeStore([order({ id: 'o1' })], [reg('r1', 'o1')])
    const out = await applyCheckoutEvent(
      f.store,
      'checkout.session.completed',
      discountedSession,
      {
        resolvePromotionCode: async () => {
          throw new Error('stripe down')
        },
      },
    )
    expect(out.kind).toBe('confirmed')
    expect(f.recorded[0].promotionCode).toBeNull()
  })

  it('confirms a 100% discount that needed no payment', async () => {
    const f = fakeStore([order({ id: 'o1' })], [reg('r1', 'o1')])
    const out = await applyCheckoutEvent(
      f.store,
      'checkout.session.completed',
      {
        ...discountedSession,
        payment_status: 'no_payment_required',
        amount_total: 0,
        total_details: { amount_discount: 18500 },
        payment_intent: null,
      },
    )
    expect(out.kind).toBe('confirmed')
    expect(f.recorded[0]).toMatchObject({
      discountCents: 18500,
      amountPaidCents: 0,
    })
  })

  it('flags a payment whose subtotal does not match the order', async () => {
    const f = fakeStore([order({ id: 'o1' })], [reg('r1', 'o1')])
    const out = await applyCheckoutEvent(
      f.store,
      'checkout.session.completed',
      {
        ...discountedSession,
        amount_subtotal: 10000,
        amount_total: 9000,
        total_details: { amount_discount: 1000 },
      },
    )
    expect(out.kind).toBe('needs_review')
    expect(f.confirmed).toEqual([])
    expect(f.recorded).toEqual([])
  })

  it('flags a total that does not add up to subtotal minus discount', async () => {
    const f = fakeStore([order({ id: 'o1' })], [reg('r1', 'o1')])
    const out = await applyCheckoutEvent(
      f.store,
      'checkout.session.completed',
      { ...discountedSession, amount_total: 100 },
    )
    expect(out.kind).toBe('needs_review')
    expect(f.confirmed).toEqual([])
  })

  it('flags a payment in the wrong currency', async () => {
    const f = fakeStore([order({ id: 'o1' })], [reg('r1', 'o1')])
    const out = await applyCheckoutEvent(
      f.store,
      'checkout.session.completed',
      { ...discountedSession, currency: 'eur' },
    )
    expect(out.kind).toBe('needs_review')
  })

  it('records a full-price payment with no discount (old path)', async () => {
    const f = fakeStore([order({ id: 'o1' })], [reg('r1', 'o1')])
    const out = await applyCheckoutEvent(
      f.store,
      'checkout.session.completed',
      {
        ...paidSession,
        amount_subtotal: 18500,
        total_details: { amount_discount: 0 },
      },
    )
    expect(out.kind).toBe('confirmed')
    expect(f.recorded).toEqual([
      {
        orderId: 'o1',
        discountCents: 0,
        amountPaidCents: 18500,
        promotionCode: null,
      },
    ])
  })
})

describe('registrationRefundCents', () => {
  const r = (
    id: string,
    refund_cents: number | null = null,
    stripe_refund_id: string | null = refund_cents === null ? null : `re_${id}`,
  ) => ({ id, refund_cents, stripe_refund_id })

  it('refunds the whole payment for a single-child order', () => {
    expect(
      registrationRefundCents({
        paidCents: 6000,
        registrationId: 'a',
        registrations: [r('a')],
      }),
    ).toBe(6000)
  })

  it('refunds an equal share, rounded down, while others remain', () => {
    expect(
      registrationRefundCents({
        paidCents: 10000,
        registrationId: 'a',
        registrations: [r('a'), r('b'), r('c')],
      }),
    ).toBe(3333)
  })

  it('gives the last child the remainder so no pennies are lost', () => {
    expect(
      registrationRefundCents({
        paidCents: 10000,
        registrationId: 'c',
        registrations: [r('a', 3333), r('b', 3333), r('c')],
      }),
    ).toBe(3334)
  })

  it('uses the discounted amount paid', () => {
    expect(
      registrationRefundCents({
        paidCents: 16650,
        registrationId: 'a',
        registrations: [r('a'), r('b')],
      }),
    ).toBe(8325)
  })

  it('never refunds more than is left', () => {
    expect(
      registrationRefundCents({
        paidCents: 1000,
        registrationId: 'b',
        registrations: [r('a', 900), r('b'), r('c')],
      }),
    ).toBe(100)
  })

  it('returns 0 when nothing was paid', () => {
    expect(
      registrationRefundCents({
        paidCents: 0,
        registrationId: 'a',
        registrations: [r('a')],
      }),
    ).toBe(0)
  })
})
