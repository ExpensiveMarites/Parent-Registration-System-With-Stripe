# Parent Registration System

A registration and payment system for after-school classes run on school campuses. Parents create an account, add their children, register them for classes, and pay through Stripe — all in one flow. Admins manage schools, classes, sessions, registrations, and cancellation requests.

Built to answer a specific set of hard problems head-on: overselling limited-capacity classes under concurrent load, reconciling payment success against partial failures, and keeping enrollment and payment as two separate, individually correct sources of truth.

## Stack

| Layer | Choice | Why |
|---|---|---|
| UI | React 19 | Component model, ecosystem |
| App framework | TanStack Start + TanStack Router | Server functions run pricing/capacity logic on the server, not the browser |
| Database | PostgreSQL (via Supabase) | Real transactions and row locking — required for safe concurrent registration |
| Auth | Supabase Auth | Identity is available at the database layer via `auth.uid()`, not just in application code |
| Authorization | Postgres Row Level Security | The database enforces access control, not just frontend routes |
| Payments | Stripe (Checkout + Webhooks) | Offloads sensitive payment handling; webhook confirms payment independent of the browser |
| Styling | Tailwind CSS v4 | Utility-first, fast iteration |

**Guiding principle:** the browser handles the experience; the database owns the decisions. Anything that determines money, capacity, or access is verified server-side or enforced in Postgres — never trusted from client state.

## How It Works

A parent signs up → a database trigger (`handle_new_user`) creates a matching `profiles` row with role `parent` → they add children → they browse classes and register one or more kids for a session → the server validates identity, child ownership, and class/session capacity → a `pending` order and `pending` registrations are created → the parent is redirected to Stripe Checkout → on success, a signed Stripe webhook (not the browser redirect) confirms the order and flips its registrations to `confirmed`.

Parents can view their registrations and submit cancellation requests. Admins review and approve or reject those requests, and separately manage classes and individual sessions (for holiday cancellations or rescheduling) without needing to touch the class's recurring schedule.

## Data Model

```
schools ──< classes ──< sessions
                │
profiles ──< children
                │
                └──< registrations >── orders
                              │
                    cancellation_requests

stripe_events (webhook delivery log)
```

**`schools` → `classes` → `sessions`**
A class is the recurring program (school, name, capacity, price in cents, day/time, date range). A session is one specific occurrence of that class. Splitting these apart means a single date can be cancelled or rescheduled — with its original date/time preserved — without touching the other nine weeks of the program.

**`profiles` → `children`**
A parent (profile) can have multiple children. A child can register for multiple classes. Profiles are tied one-to-one to a Supabase Auth user.

**`registrations`**
The actual enrollment: a child, a class, a session, and the order that paid for it. Because registrations attach to a session rather than assuming everyone starts on day one, a child joining mid-semester or dropping early fits the existing model with no special-case logic.

**`orders`**
Kept separate from registrations because one Stripe checkout can pay for multiple children at once — a parent can register two kids in a single payment, and that should be one payment record, not two. Each order carries an `idempotency_key` with a unique constraint, plus the Stripe checkout session ID and payment intent ID.

**`cancellation_requests`**
A parent never cancels a confirmed registration directly — they submit a request, and an admin approves or rejects it. This keeps cancellation reviewable and auditable rather than a silent state flip.

**`stripe_events`**
Logs processed Stripe webhook event IDs so a retried webhook delivery can't be processed twice.

## Registration Flow, In Order

1. Server confirms identity from the authenticated session — never from a client-supplied ID.
2. Server verifies every selected child belongs to that parent.
3. Server re-checks the class and session are open and have available capacity (the client's view may be stale).
4. A `pending` order is created, priced entirely server-side.
5. A `pending` registration row is created for each child in the submission — one order can cover multiple children.
6. A Stripe Checkout session is created and the parent is redirected to pay.
7. Stripe sends a **signed webhook** on success. The webhook — not the browser's return redirect — is the only trusted proof of payment.
8. The webhook handler calls a Postgres function that flips the order to `paid` and every pending registration on it to `confirmed`, in one transaction.

### Failure handling this was designed around

- **Payment succeeds, but the app doesn't finish recording it (crash, dropped connection, closed tab):** the order and pending registrations exist *before* Stripe is ever called. Stripe already knows the charge succeeded independent of the original request's survival, and retries the webhook until it's acknowledged — so confirmation doesn't depend on that first request completing.
- **The same submission arrives twice** (double-click, retry, flaky connection): the order's `idempotency_key` has a unique database constraint, so a duplicate submission can't create a second order.
- **The webhook itself gets redelivered** (Stripe's default retry behavior): the confirmation function checks current order status first — confirming an already-paid order is a no-op, not a duplicate charge or registration.
- **Two kids in one submission:** handled natively — one order, one registration row per child, not a special code path.

Stripe is treated as the source of truth for *payment*. Postgres is treated as the source of truth for *registration state*. Neither is trusted to speak for the other.

## Preventing Overselling Under Load

The scenario this was built to survive: registration opens, a class has 12 seats, and 50 parents submit within the same second.

Checking availability and then inserting a registration is unsafe under concurrency — two requests can both read "seats available" before either one writes, and the class oversells.

Instead, `create_registration()` runs the capacity check and the insert inside a single transaction, after locking the class row with `FOR UPDATE`. The first request to arrive gets the lock, checks capacity, inserts, and commits. Every other concurrent request waits for that lock — and when it's released, they re-check against current numbers, not the numbers they started with. No two requests can act on the same stale seat count.

Known v1 limitation: a `pending` registration that never completes payment currently holds its seat indefinitely. There's no expiration/cleanup job for abandoned checkouts yet.

## Deliberately Left Out of v1

These were scoped out on purpose, not missed:

- Waitlists for full classes
- Automatic refunds (cancellation is admin-reviewed by design — refund policy is a business decision, not a default)
- Recurring/subscription billing (payment happens once, at registration)
- Attendance tracking
- Email/SMS notifications
- Reporting/analytics
- Prorated pricing for mid-semester joins or discounts/coupons

The priority for v1 was making the core loop — register, pay, confirm, cancel — correct under failure and concurrency before adding surface area.

## Getting Started

### Prerequisites
- Node.js
- A Supabase project (Postgres + Auth)
- A Stripe account (test mode is fine)

### Environment variables
Create `.env.local` with:

```bash
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SERVICE_ROLE_KEY=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
```

`VITE_`-prefixed variables are exposed to the browser bundle. Keep the rest server-only.

### Install & run

```bash
npm install
npm run dev
```

App runs at `http://localhost:3000`.

### Other scripts

```bash
npm run build      # production build
npm run preview    # preview the production build
npm run lint        # eslint
npm run format      # prettier + eslint --fix
npm run check       # prettier --check
```

### Database
Apply the schema, functions (`create_registration`, `confirm_paid_order`, `approve_cancellation_request`, `reject_cancellation_request`, `is_admin`, `handle_new_user`, `get_class_availability`), and Row Level Security policies to your Supabase project before running the app.

## Project Structure

```
src/
├── routes/
│   ├── login.tsx, signup.tsx          # auth
│   ├── dashboard.tsx                   # parent home
│   ├── children.tsx                    # manage children, view registrations, request cancellation
│   ├── classes.tsx, classes/$classId/  # browse + register for a class
│   ├── admin.tsx, admin/               # classes, sessions, registrations, cancellations
│   └── api/
│       ├── checkout.ts                 # creates order + pending registrations + Stripe session
│       └── stripe/webhook.ts           # verifies + processes Stripe payment confirmation
└── lib/
    ├── server/                         # supabase (service role), stripe, checkout logic
    ├── auth.tsx, AuthProvider.tsx      # Supabase Auth integration
    ├── admin.ts, classes.tsx, profile.tsx
    └── types.ts
```

## What This Would Need Before Production

- Confirmation of an existing auth/identity system to integrate with, rather than assuming this schema is the source of truth
- Whether Stripe is already in use elsewhere (to avoid two payment sources of truth)
- Real numbers on peak concurrent registration load, to tune locking/queueing accordingly
- Business rules for refunds, mid-semester pricing, and cancellation deadlines
- An expiration/cleanup mechanism for abandoned pending registrations
