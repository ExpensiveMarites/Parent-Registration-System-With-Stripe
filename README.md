# AfterSchool Parent Portal

A web app for running after-school programs. Parents find classes, register their children and pay online. Admins manage classes, schedules, attendance, discounts and refunds.

Built with React 19, TanStack Start, Supabase and Stripe.

![Parent dashboard](docs/screenshots/dashboard.jpg)

| Class catalog                                  | My children                                   |
| ---------------------------------------------- | --------------------------------------------- |
| ![Class catalog](docs/screenshots/classes.jpg) | ![My children](docs/screenshots/children.jpg) |

## Features

**For parents**

- Search classes by name or school, with live spot counts
- Register one or more children and pay with Stripe Checkout, including discount codes
- Join a waitlist when a class is full, and get notified when a spot opens
- See the family schedule on a calendar, and add sessions to Apple, Outlook or Google Calendar
- Request a cancellation and see past classes and refunds
- Get in-app notifications for payments, refunds, waitlist spots and schedule changes

**For admins**

- Create and edit classes, with photos, capacity and pricing
- Add, reschedule and cancel sessions
- Take attendance for each session
- Create and deactivate Stripe discount codes
- Approve cancellations, which refunds the child's share of the payment automatically

## Tech stack

| Area     | Tools                                                     |
| -------- | --------------------------------------------------------- |
| Frontend | React 19, TypeScript, TanStack Router, Tailwind CSS 4     |
| Server   | TanStack Start server routes, Nitro                       |
| Database | Supabase (PostgreSQL, Auth, Row Level Security, Realtime) |
| Payments | Stripe Checkout, webhooks, refunds, promotion codes       |
| Tooling  | Vite, Vitest, ESLint, Prettier                            |

## Getting started

You need Node.js 22.12 or newer, a [Supabase](https://supabase.com) project and a [Stripe](https://stripe.com) account in test mode.

### 1. Install

```bash
git clone https://github.com/ExpensiveMarites/Parent-Registration-System-With-Stripe.git
cd Parent-Registration-System-With-Stripe
npm install
```

### 2. Add your keys

Copy `.env.example` to `.env.local` and fill in the values.

| Variable                        | What it is                                                |
| ------------------------------- | --------------------------------------------------------- |
| `VITE_SUPABASE_URL`             | Your Supabase project URL                                 |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key, safe in the browser             |
| `SUPABASE_SERVICE_ROLE_KEY`     | Supabase secret key, **server only**                      |
| `STRIPE_SECRET_KEY`             | Stripe secret key, **server only**                        |
| `STRIPE_WEBHOOK_SECRET`         | Signing secret for the Stripe webhook                     |
| `APP_URL`                       | Public URL of the app, used to return parents from Stripe |

Git ignores `.env.local`. Never commit it.

### 3. Set up the database

> [!IMPORTANT]
> The base schema is not in this repo yet, so a brand-new Supabase project needs it created first. The migrations only add to it.

The app expects:

- **Tables:** `profiles`, `schools`, `classes`, `sessions`, `children`, `orders`, `registrations` and `cancellation_requests`, with Row Level Security on
- **Functions:** `is_admin`, `get_class_availability`, `confirm_paid_order`, `approve_cancellation_request` and `reject_cancellation_request`

Then run the files in [`supabase/migrations`](supabase/migrations) in filename order, using the Supabase SQL editor.

To make someone an admin, set `role` to `admin` on their row in `profiles`. Parents can't change their own role.

### 4. Forward Stripe webhooks

Registrations are confirmed by Stripe's webhook, so payments stay pending without it. With the [Stripe CLI](https://docs.stripe.com/stripe-cli) installed, run:

```bash
stripe listen --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired --forward-to localhost:3000/api/stripe/webhook
```

Copy the signing secret it prints into `STRIPE_WEBHOOK_SECRET`.

### 5. Start the app

```bash
npm run dev
```

Open <http://localhost:3000>. To test a payment, use card `4242 4242 4242 4242` with any future expiry date and any security code.

## Scripts

| Command                   | What it does                                    |
| ------------------------- | ----------------------------------------------- |
| `npm run dev`             | Start the dev server on port 3000               |
| `npm run build`           | Build for production                            |
| `npm run preview`         | Preview the production build                    |
| `npm test`                | Run the unit tests                              |
| `npm run lint`            | Run ESLint                                      |
| `npm run check`           | Check formatting                                |
| `npm run format`          | Format the code and apply ESLint fixes          |
| `npm run generate-routes` | Regenerate the route tree after changing routes |

## How payments work

1. The server checks the price, capacity and existing registrations, then creates a pending order and a Stripe Checkout session.
2. The parent pays on Stripe's page. Their spot is held for 30 minutes.
3. Stripe calls `/api/stripe/webhook`. The server verifies the signature and the amount, then confirms the registration.
4. If the checkout expires or the payment fails, the spot is released.

## Project structure

```text
src/
├── components/     UI, grouped by feature
├── lib/            Data access and helpers
│   └── server/     Server-only code: Stripe, payments, admin checks
└── routes/         Pages (file-based routing)
    ├── admin/      Admin pages
    └── api/        Checkout, Stripe webhook and admin endpoints
supabase/migrations/  Database changes
docs/                 Roadmap and screenshots
```

`src/routeTree.gen.ts` is generated, so don't edit it by hand.

## Deployment

The repo includes a Vercel config. In your hosting settings:

1. Add every variable from `.env.example`, with `APP_URL` set to your live address.
2. In Stripe, add a webhook for `https://your-domain/api/stripe/webhook` with the four events listed above, and use its signing secret.
3. Use live Stripe keys only when you're ready to take real payments.

## Contributing

Create a branch, run `npm test` and `npm run format`, then open a pull request against `main`. For larger changes, open an issue first. See the [roadmap](docs/ROADMAP.md) for known gaps.
