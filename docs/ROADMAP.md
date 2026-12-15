# Roadmap

Known gaps and ideas, roughly in order of importance.

## Setup

- Generate database types with `supabase gen types typescript` and remove the remaining `any`s.
- Pin the `@tanstack/*` packages, which currently use `latest`.

## Product

- Add an admin page for schools. They can only be added in Supabase for now.
- Decide what happens to payments when an admin cancels a session. Parents are notified, but nothing is refunded automatically.
- Connect "Forgot password?" to a real password reset.
- Email parents about payments, refunds and schedule changes. Notifications are in-app only.
- Add a payment history page with receipts.

## Code

- Fix the existing ESLint errors, then run lint, type checks and tests in CI.
- Split the larger route files and `src/lib/admin.ts`.
- Merge the two `getMyChildren()` functions in `src/lib/classes.tsx` and `src/lib/profile.tsx`.
- Remove `ThemeToggle`, which is unused, or finish dark mode.
