# Improvement recommendations

Ranked by impact. Items marked **(done)** are addressed on the `feat/ui-level-up` branch.

## 1. Payments & data integrity **(done)**

Fixed in `src/routes/api/checkout.ts`, `src/routes/api/stripe/webhook.ts` and the new `src/lib/server/payments.ts` (unit tested in `payments.test.ts`), plus `supabase/migrations/20261215000000_registration_guards.sql`. Remaining manual step: make sure `get_class_availability` counts `pending` registrations so the post-insert capacity re-check is effective. Original findings:

| #   | Problem                                                                                                                                                                                        | Where                                                              | Fix                                                                                                                                                                  |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Abandoned checkouts leave registrations `pending` forever. Any non-`cancelled` row counts as "already registered", so a parent who closes the Stripe page can never register that child again. | `src/routes/api/checkout.ts:243`, `register.tsx:168`, `webhook.ts` | Handle `checkout.session.expired` (cancel order + registrations), set `expires_at` on the Stripe session, and add a scheduled sweep of stale `pending` rows.         |
| 2   | Capacity and duplicate checks happen before the insert, with no transaction, so two parents can overbook or a child can be registered twice.                                                   | `api/checkout.ts:237-405`                                          | Move check + insert into one Postgres RPC that locks the class row (`FOR UPDATE`); add a partial unique index on `(child_id, class_id) WHERE status <> 'cancelled'`. |
| 3   | Seat count fails open: if the availability RPC returns nothing, the code assumes the class is empty.                                                                                           | `api/checkout.ts:343`, `register.tsx:176`                          | Treat a missing result as an error (or 0).                                                                                                                           |
| 4   | Idempotency key is a fresh `randomUUID()` per request, so it does nothing; double-clicks make duplicate orders.                                                                                | `api/checkout.ts:365`                                              | Derive it from parent + class + sorted child IDs, or accept a client-generated key.                                                                                  |
| 5   | Webhook ignores delayed payment methods and never checks the amount paid.                                                                                                                      | `webhook.ts:46-97`                                                 | Handle `async_payment_succeeded/failed`; compare `amount_total` to `orders.amount_cents`.                                                                            |
| 6   | Failure branches leave orphaned `pending` registrations.                                                                                                                                       | `api/checkout.ts:419-527`                                          | Cancel registrations on every failure path.                                                                                                                          |
| 7   | Redirect URLs are built from the request host.                                                                                                                                                 | `api/checkout.ts:471`                                              | Use a configured `APP_URL`.                                                                                                                                          |
| 8   | `src/lib/server/checkout.ts` is dead code, still exposed as a server function, and has a bug (`order_id: sessionId`).                                                                          | `lib/server/checkout.ts:224`                                       | Delete the file.                                                                                                                                                     |

## 2. Security

- **Done (Dec 15, 2026):** audited the live database. RLS is on for every table and the admin policies use `is_admin()`. Fixed two critical holes in `supabase/migrations/20261215020000_security_hardening.sql`: parents could set their own profile `role` to `admin`, and anyone (even logged out) could call `complete_order_registration()` to mark an order paid without paying. No sign either was abused (1 admin, every paid order has a Stripe payment). No secrets are in the code or git history.
- Admin access is checked only in the browser (`admin.tsx` `useEffect`), and admin writes use the public Supabase client. Safety depends entirely on RLS policies that are **not in the repo**. Commit the policies (writes to `classes`/`sessions` require `is_admin()`), or move admin writes behind server functions that check the role.
- Remove debug `console.log`s that print child data, orders and session IDs (`classes.tsx:270`, `api/checkout.ts:381`, `success.tsx:20`).

## 3. Project health

- Commit the database: a `supabase/migrations/` folder with tables, RLS policies and the RPCs (`get_class_availability`, `confirm_paid_order`, `is_admin`). Right now nobody can set the project up from the README.
- Generate DB types (`supabase gen types typescript`) and use `createClient<Database>`; then remove the `any`s (dashboard, classes, register, admin).
- Pin versions: `@tanstack/*` are `latest` and `nitro` is a beta. Pick one package manager (there's a `package-lock.json` _and_ a `pnpm` block).
- Add tests: Vitest is set up with tests for the payment logic; extend to the rest of the checkout route and the admin flows.
- Split large files: `register.tsx` (636 lines), `admin.ts` (848), `admin/sessions.tsx` (877), `children.tsx` (845).
- Two different `getMyChildren()` functions (`lib/classes.tsx`, `lib/profile.tsx`): keep one.
- Fix existing TypeScript errors (unused imports in `admin/registrations.tsx` etc.) and run `tsc --noEmit` in CI.
- Move data fetching from `useEffect` into TanStack Router loaders (or TanStack Query) for caching, SSR and fewer loading flashes; do the auth redirect in `beforeLoad` instead of rendering `<Navigate>`.

## 4. UX & product

- **Parents can't see their registrations** on the dashboard. Add an "Upcoming classes" list with status (pending / paid / cancellation requested).
- "Forgot password?" links to `/`. Wire it to `supabase.auth.resetPasswordForEmail`.
- "Edit profile" button did nothing. **(done: removed until there's a page for it)**
- Add a receipt / payment history page using the Stripe session data.
- Email confirmations (Supabase Edge Function or Stripe receipts) when a registration is paid or cancelled.
- Theme toggle component exists but is unused and there are no dark styles: either finish dark mode or delete it.

## 5. UI fixes **(done)**

- Parent header loaded the logo from `src="src/image/logo.png"`, which breaks in production builds and on nested routes.
- Parent header showed **two** hamburger buttons on mobile, and one that did nothing between `md` and `lg`.
- Page title was still "TanStack Start Starter".
- `animate-in`, `fade-in`, `slide-in-*` classes were used everywhere but the plugin isn't installed, so none animated. They now work via `styles.css`.
- `<Link><Button/></Link>` nested a button inside a link (invalid HTML, double tab stop). Replaced with `ButtonLink`.
- Design tokens (brand colours, radius, shadows, font) in `@theme`; consistent primitives: `Button` (sizes + loading), `ButtonLink`, `Input`/`Field`, `Badge` (with dot), `Card`, `EmptyState`, `Skeleton`, `Logo`.
- New admin-template style `AppShell` (fixed left sidebar, slide-in drawer on mobile, top bar with breadcrumb and user) shared by the parent portal and admin console.
- Royal-dark green and gold palette, flatter cards and smaller radii; remaining pages recoloured from emerald to the brand tokens.
- Redesigned login / signup (split brand panel), dashboard (welcome banner, stat tiles, event-style upcoming list, month calendar marking class days), class catalog (search + school filter, icon rows instead of emoji), 404 page.
