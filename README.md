# 🚀 AfterSchool Parent Portal

**AfterSchool Parent Portal** is a full-stack web application that lets parents browse after-school classes, register their children for sessions, and pay online — while giving administrators a dedicated dashboard to manage schools, classes, sessions, registrations, and cancellation requests. It's built to remove the spreadsheets-and-email chaos that typically runs after-school programs and replace it with a single, real-time source of truth.

---

## ✨ Features

- 🔐 **Secure authentication** — email/password sign-up and login powered by Supabase Auth, with role-aware routing (parent vs. admin).
- 🧒 **Child profile management** — parents can add and manage their children's profiles under one account.
- 📚 **Class & session browsing** — a searchable catalog of open classes with schedules, capacity, and availability.
- 📝 **Online registration flow** — parents register a child for a class/session in a guided, multi-step flow.
- 💳 **Integrated payments** — checkout and payment confirmation handled via Stripe, with server-side webhook verification.
- ❌ **Cancellation requests** — parents can request to cancel a registration; admins review and approve/deny from the dashboard.
- 🛠️ **Admin dashboard** — at-a-glance stats (schools, open classes, upcoming sessions, active registrations, pending cancellations) plus full CRUD over classes, sessions, and registrations.
- 🌗 **Light/Dark/Auto theme** — persisted per-browser theme toggle.
- ⚡ **Server-side rendering** — fast first paint and SEO-friendly routing via TanStack Start.

---

## 📦 Tech Stack & Badges

**Frontend**

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TanStack Router](https://img.shields.io/badge/TanStack%20Router-file--based-FF4154?logo=react-router&logoColor=white)
![TanStack Start](https://img.shields.io/badge/TanStack%20Start-SSR-FF4154)
![TypeScript](https://img.shields.io/badge/TypeScript-5+-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Lucide](https://img.shields.io/badge/Icons-Lucide-000000?logo=lucide&logoColor=white)

**Backend / Server**

![TanStack Start](https://img.shields.io/badge/API-TanStack%20Start%20Server%20Routes-FF4154)
![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=node.js&logoColor=white)
![Stripe](https://img.shields.io/badge/Payments-Stripe-635BFF?logo=stripe&logoColor=white)

**Database & Auth**

![Supabase](https://img.shields.io/badge/Backend-Supabase-3FCF8E?logo=supabase&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL-4169E1?logo=postgresql&logoColor=white)

**Tooling & Deployment**

![Vite](https://img.shields.io/badge/Bundler-Vite-646CFF?logo=vite&logoColor=white)
![ESLint](https://img.shields.io/badge/Lint-ESLint-4B32C3?logo=eslint&logoColor=white)
![Prettier](https://img.shields.io/badge/Format-Prettier-F7B93E?logo=prettier&logoColor=black)
![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-000000?logo=vercel&logoColor=white)

---

## ⚙️ Prerequisites & Installation

### Prerequisites

- **Node.js** `v20+` (project developed on `v22`)
- **npm** (comes with Node.js)
- A **[Supabase](https://supabase.com)** project (URL, publishable key, and service role key)
- A **[Stripe](https://stripe.com)** account (secret key and webhook signing secret)

### Installation

1. **Clone the repository**

   ```bash
   git clone https://github.com/<your-username>/parent-registration-system.git
   cd parent-registration-system
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Configure environment variables**

   Create a `.env.local` file in the project root:

   ```bash
   # Supabase
   VITE_SUPABASE_URL=your-supabase-project-url
   VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
   SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

   # Stripe
   STRIPE_SECRET_KEY=your-stripe-secret-key
   STRIPE_WEBHOOK_SECRET=your-stripe-webhook-signing-secret

   # Public URL of the app, used for Stripe success/cancel redirects
   APP_URL=http://localhost:3000
   ```

   > ⚠️ Never commit `.env.local` — it's already covered by `.gitignore`.

4. **Set up the database**

   Provision the required tables (schools, classes, sessions, children, registrations, cancellations) and an `is_admin()` policy/function in your Supabase project's SQL editor, then enable Row Level Security on each table.

   Then run the migrations in `supabase/migrations/` (SQL editor or `supabase db push`). They add the one-active-registration-per-child index the checkout relies on.

5. **Configure the Stripe webhook**

   Point a webhook at `/api/stripe/webhook` and enable these events:
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`.
   Locally: `stripe listen --forward-to localhost:3000/api/stripe/webhook`.

---

## 🚀 Usage Instructions

**Run the app in development mode:**

```bash
npm run dev
```

The app will be available at `http://localhost:3000`.

**Build for production:**

```bash
npm run build
```

**Preview the production build locally:**

```bash
npm run preview
```

**Lint, format, and check code style:**

```bash
npm run lint      # run ESLint
npm run format    # auto-format with Prettier + fix lint issues
npm run check     # verify formatting without writing changes
npm test          # run unit tests (payment logic)
```

**Regenerate the file-based route tree** (after adding/removing route files):

```bash
npm run generate-routes
```

---

## 📂 Project Structure

```
parent-registration-system/
├── src/
│   ├── components/
│   │   ├── layout/          # Shared shells: AppHeader, AdminHeader, ParentPortalLayout
│   │   ├── ui/               # Reusable UI primitives (Button, Card, Badge, PageHeader)
│   │   ├── classes/          # Components for browsing/listing classes
│   │   ├── class-details/    # Class detail view components
│   │   └── ThemeToggle.tsx   # Light/Dark/Auto theme switcher
│   │
│   ├── lib/
│   │   ├── AuthProvider.tsx  # React context wrapping Supabase auth state
│   │   ├── auth.tsx          # Auth helper utilities
│   │   ├── admin.ts          # Admin-role checks & dashboard stats queries
│   │   ├── classes.tsx       # Class/session data access
│   │   ├── profile.tsx       # Parent/child profile helpers
│   │   ├── supabase.tsx      # Client-side Supabase client
│   │   ├── types.ts          # Shared TypeScript types
│   │   └── server/           # Server-only modules (Supabase admin client, Stripe, checkout)
│   │
│   ├── routes/                # File-based routing (TanStack Router / Start)
│   │   ├── __root.tsx         # Root document shell (providers, global scripts)
│   │   ├── index.tsx          # Landing redirect
│   │   ├── login.tsx / signup.tsx
│   │   ├── dashboard.tsx      # Parent dashboard
│   │   ├── children.tsx       # Manage children profiles
│   │   ├── classes.tsx / classes/  # Class catalog & registration flow
│   │   ├── admin.tsx          # Admin layout + route guard
│   │   ├── admin/             # Admin sub-pages: classes, sessions, registrations, cancellations
│   │   └── api/                # Server routes: Stripe checkout & webhook
│   │
│   ├── router.tsx             # Router instance factory
│   ├── routeTree.gen.ts       # Auto-generated route tree (do not edit manually)
│   └── styles.css             # Tailwind entry point
│
├── vite.config.ts             # Vite + Tailwind + TanStack Start config
├── vercel.json                # Vercel deployment config
├── tsconfig.json
└── package.json
```

---

## 🤝 Contributing

Contributions are welcome and appreciated! To contribute:

1. **Fork** this repository.
2. **Create a feature branch**:
   ```bash
   git checkout -b feature/your-feature-name
   ```
3. **Make your changes**, following the existing code style (`npm run format` before committing).
4. **Commit** with a clear, descriptive message:
   ```bash
   git commit -m "Add: short description of your change"
   ```
5. **Push** to your fork and **open a Pull Request** against the `main` branch.

Please open an issue first for large changes so we can discuss the approach before you invest significant time.

