# JEB OS

School management system for **JEB Schools & Colleges (JPSD)**.

Web-first (Next.js admin dashboard) on a Supabase Postgres backend, with an Expo mobile app planned for a later phase.

## Repository layout

```
apps/web            Next.js 16 App Router app (dashboard, API routes)
packages/shared     Shared constants, Zod schemas, permissions, types, design tokens
supabase/           Migrations, seed SQL, local config
scripts/            Operational scripts (admin bootstrap)
docs/decisions/     Architecture decision records
assets/brand/       Brand source assets
```

## Stack

- Next.js 16 (App Router, Turbopack, `proxy.ts` for session refresh), React 19, Tailwind CSS 4
- Supabase: Postgres + Auth + Storage (cloud project, no local Docker required)
- Zod validation shared between client and server
- npm workspaces monorepo, TypeScript strict mode

## Prerequisites

- Node.js >= 20.9 (repo tested on Node 24)
- npm 10+
- A Supabase cloud project

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `apps/web/.env.local` from the example and fill in the keys:

   ```bash
   copy apps/web\.env.example apps/web\.env.local
   ```

   | Variable                                                    | Where to find it                                                                |
   | ----------------------------------------------------------- | ------------------------------------------------------------------------------- |
   | `NEXT_PUBLIC_SUPABASE_URL`                                  | Supabase dashboard → Project Settings → API                                     |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or legacy anon key) | same page                                                                       |
   | `SUPABASE_SECRET_KEY` (or legacy service role key)          | same page — server-only, never expose                                           |
   | `NEXT_PUBLIC_APP_URL`                                       | `http://localhost:3000` in development                                          |
   | `SUPABASE_DB_URL`                                           | dashboard → Connect → Session pooler URI — optional, used by `npm run test:rls` |
   | `E2E_ADMIN_USERNAME` / `E2E_ADMIN_PASSWORD`                 | optional, enables signed-in Playwright tests — create with `npm run e2e:admin`  |

3. Link the Supabase project (one-time) and push the schema:

   ```bash
   npx supabase login
   npx supabase link --project-ref jzxqftqvjykblgwahmsj
   npm run db:push        # applies supabase/migrations
   npm run db:seed        # applies supabase/seed/seed.sql (school, classes, subjects, permissions)
   ```

4. Create the first admin account (uses keys from `apps/web/.env.local`):

   ```bash
   npm run admin:bootstrap -- jeb.admin "JEB Administrator" "Choose-A-Strong-Password1!"
   ```

   The admin must change this password on first sign-in.

5. Run the app:

   ```bash
   npm run dev:web
   ```

   Open http://localhost:3000 — usernames are used for sign-in (no email required).

## Sign-in model

- Users sign in with a **username**; Supabase Auth is used underneath with a synthetic email
  `<username>@jeb.internal`. See `docs/decisions/0001-auth-username-synthetic-email.md`.
- There is no public signup. Admins create accounts and hand over a one-time temporary password;
  `must_change_password` forces a reset at first sign-in.
- Students cannot receive email; password resets for students are admin-assisted.

## Authorization model

- Two layers: a permission catalog + role matrix (`packages/shared/src/permissions`) mirrored in the
  database (`permissions`, `role_permissions`, `user_permission_overrides`) and enforced with
  Postgres **Row Level Security**. See `docs/decisions/0002-rls-permission-model.md`.
- Scoping rule: school-wide reads are granted only to school management roles (admin, accountant) via
  `private.is_admin()` / `private.is_accountant()`. Module permissions (`students.read`,
  `attendance.student.read`, …) are feature flags for the app layer and never widen row scope —
  teachers and students reach rows through relationship/self policies. Per-user revokes always win.
- Privileged operations (create user, reset password, suspend, audit reads) run in server-only API
  routes under `/api/v1` using the secret key; the browser never sees it.
- The permission matrix and `supabase/seed/seed.sql` are kept in sync by a unit test.

## Testing

| Command            | What it runs                                                                            |
| ------------------ | --------------------------------------------------------------------------------------- |
| `npm test`         | Unit tests (Vitest: shared utilities, schemas, permissions + seed parity)               |
| `npm run test:rls` | RLS integration tests against the live DB (impersonated users; needs `SUPABASE_DB_URL`) |
| `npm run test:e2e` | Playwright e2e (starts the dev server; signed-in tests need `E2E_ADMIN_*`)              |

The first e2e run needs a browser: `npx playwright install chromium`.

## Scripts

| Command                                                          | Purpose                                                                   |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `npm run dev:web`                                                | Run the web app in development                                            |
| `npm run build:web`                                              | Production build                                                          |
| `npm run lint`                                                   | ESLint across workspaces                                                  |
| `npm run typecheck`                                              | TypeScript across workspaces                                              |
| `npm test`                                                       | Unit tests (Vitest)                                                       |
| `npm run test:rls`                                               | RLS integration tests (needs `SUPABASE_DB_URL`)                           |
| `npm run test:e2e`                                               | Playwright end-to-end tests                                               |
| `npm run format`                                                 | Prettier write                                                            |
| `npm run db:push`                                                | Apply migrations to the linked project                                    |
| `npm run db:seed`                                                | Push migrations including seed data                                       |
| `npm run db:generate`                                            | Regenerate `apps/web/src/types/database.ts` (needs Supabase access token) |
| `npm run admin:bootstrap -- <username> "<full name>" <password>` | Create the first admin                                                    |
| `npm run e2e:admin`                                              | Create/reset the dedicated e2e admin and sync `.env.local`                |

## Phase status

Implemented (Phase 0 + Phase 1 web):

- Monorepo, linting, formatting, unit tests, CI-ready scripts
- Full database schema with RLS, audit triggers, storage buckets (migrations 1–19)
- Seed data: school, campus, 2026–27 academic year + terms, classes 1–10, sections A, subjects, permissions
- Auth flows: username login, forced password change, suspended-account page, sign-out
- Dashboard shell with permission-aware navigation and real counts
- User management (create, suspend/reactivate, reset password) and audit log viewer
- **Students module**: searchable list with class/section/status filters (teacher-scoped),
  registration with auto-generated student codes, optional enrollment and login account,
  student detail with editing, enrollment history + status changes, and attendance history
- **Attendance module**: section + date marking sheet for admins and assigned teachers,
  bulk "all present", per-student remarks, upsert per student/day, read-only rosters for accountants
- **Fees module**: auto-numbered invoice creation per student (optional discount), searchable
  invoice list with status filters, overdue detection, invoice detail with payment recording and
  refunds, automatic status recalculation from verified payments (`paid` when the net balance
  clears), students see only their own invoices/payments, admin/accountant-only management,
  fee structure catalog per year/class, outstanding-fees summary on dashboard and student pages
- **Learning module**: assessments (quiz/exam/assignment) per section + subject with a per-student
  marks grid, draft → published → released lifecycle (results lock once released, release requires
  publish), marks validated against total marks, teacher-scoped management, students see only
  published assessments and their own released results, learning-resource library with browser
  uploads to Supabase Storage (100 MB), class/subject tagging, publish toggles, signed-URL downloads
- **Communication module**: announcements with school-wide or class/section audiences, publish
  toggle, expiry dates, per-user read tracking, notice-board feed, teacher-scoped publishing
- **Study groups module**: subject/section-tagged discussion circles, manager-managed membership,
  chronological message threads, archive/read-only state, student scoping to joined groups,
  field-level RLS (members post, moderators delete) and audited membership changes
- **Live classes module**: scheduled online sessions with join links, subject/section audiences,
  lifecycle controls (scheduled → live → ended/cancelled), teacher hosting and student visibility
- **Reports module**: attendance, financial, academic, and staff reports with date/period filters,
  each page gated by its own `reports.*` permission
- **Academic setup**: classes/sections/subjects management UI with class teachers, section
  capacities, subject catalog, and duplicate-level protection
- **Payroll module**: salary profiles (basic + allowances in paisa), monthly runs that snapshot all
  active staff into payslips, deduction edits while draft, admin-only approval, paid locking, and a
  teacher-facing "My payslips" page
- **Recruitment module**: job postings with openings/employment type/close dates, applicant pipeline
  (applied → shortlisted → interviewed → offered → hired/rejected) with ratings and notes,
  event-audited stage changes, admin-only management and evaluation
- Premium brand system: navy/ivory/brass palette derived from the JEB OS mark, Fraunces serif
  display type, warm paper surfaces, grouped permission-aware sidebar, split-screen login, serif
  KPI cards, and a consistent editorial hierarchy across all pages
- `/api/v1` server API with permission checks, bearer-token support ready for mobile
- Playwright e2e specs (public pages, gated auth flow, academics module) and RLS integration tests
- CI workflow (lint, typecheck, unit tests, build) and husky + lint-staged pre-commit hook
- **Live project connected**: migrations 1–19 + seed applied, first admin bootstrapped,
  `npm test` passes 78 unit tests, `npm run test:rls` passes 72/72, and `npm run test:e2e`
  passes 8/8 against the live database

Not yet done (blocked or later phases):

- `db:generate` (typed database client) needs a Supabase access token
- Supabase Auth → URL Configuration (`http://localhost:3000`) for email-based flows
- Expo mobile app (after web modules stabilize)

## Deploy to Vercel

This is a Next.js server app, so deploy it with Vercel's **Next.js** framework preset (do not use static export).

1. Set **Root Directory** to `apps/web` and enable **Include source files outside of the Root Directory**. The app imports the shared `@jeb/shared` workspace from `packages/shared`.
2. Leave the Next.js build and output settings at their defaults (`next build` and `.next`). Vercel detects npm from the root `package-lock.json`.
3. Add these variables in Vercel for both **Production** and **Preview**, using the values from the Supabase project:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (the publishable/anon key)
   - `SUPABASE_SECRET_KEY` (server-only; never prefix with `NEXT_PUBLIC_`)
   - `NEXT_PUBLIC_APP_URL` (the deployed site's `https://` URL)
4. Redeploy after saving the variables. `apps/web/.env.local` is for local development and is not included in Git deployments.
5. Check `https://<your-domain>/api/v1/health`; a configured Supabase connection reports `"db":"ok"`.

Vercel's [monorepo setup guide](https://vercel.com/docs/monorepos) explains the root-directory setting and shared source files. See [environment variables](https://vercel.com/docs/environment-variables) for deployment scopes and redeploy behavior.
