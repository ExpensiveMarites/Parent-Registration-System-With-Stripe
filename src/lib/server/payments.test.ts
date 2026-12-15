import { describe, expect, it } from 'vitest'
import { applyCheckoutEvent, clearAbandonedCheckouts } from './payments'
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
  }
  return { store, orders, regs, confirmed }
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
