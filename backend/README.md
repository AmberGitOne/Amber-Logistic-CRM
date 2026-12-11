# Logistics AI-CRM — Backend

Express + TypeScript + Prisma API for the FreightPilot AI-CRM, backed by a
Supabase Postgres database. Implements the 6-module domain model from the
product spec plus a simple, closed authentication system:

- **No public sign-up.** No "forgot password" self-service flow.
- We (the vendor) seed one `Organization` (the paying client company) and
  one or more `User` rows (username + bcrypt password hash) directly into
  the database, and hand the username/password to the client.
- Login issues a JWT stored in an httpOnly cookie; every CRM API route
  requires a valid session and is automatically scoped to the caller's
  `organizationId` (multi-tenant by design).

## Folder structure

```
backend/
  prisma/
    schema.prisma       # full data model (Organization, User, + 6 modules)
    seed.ts             # orchestrates seeding; imports from seed-data/
    seed-data/           # realistic sample data per module
  scripts/               # admin-only CLIs (see "Onboarding new clients" below)
    lib/                  # password.ts, prompt.ts helpers
    onboard-client.ts     # create a new Organization + User(s)
    list-clients.ts       # list all organizations + their users
    reset-password.ts     # reset a user's password
  src/
    app.ts              # Express app wiring (CORS, routes, error handling)
    server.ts            # entrypoint (app.listen)
    config/              # env.ts, prisma.ts
    common/               # jwt.ts, async-handler.ts
    middleware/           # auth.ts (requireAuth), error-handler.ts
    modules/
      auth/               # login / logout / me
      dashboard/          # aggregated KPIs + activity feed
      quotations/         # AI Freight Quotation (USP 1)
      pod/                # Digital POD & Invoicing
      detention/          # Detention & Demurrage Recovery
      invoice-audit/       # Carrier Invoice Verification
      tracking/           # WhatsApp Shipment Tracking
      customers/          # Customer & Churn Alerts (USP 2)
      settings/           # company profile / workspace settings
      notifications/       # recent-activity feed for the Topbar bell
      search/             # global search across every CRM module
      integrations/        # WhatsApp/Tally/Carrier/E-sign config + enable
      gmail/              # Gmail OAuth2 + inbox sync/send/reply/attachments
      rate-cards/          # configurable lane pricing + the rate-matching engine
      ai-quotation/        # Gemini email classify+extract -> auto-quote pipeline
```

## 1. Create your free Supabase project

1. Go to [supabase.com](https://supabase.com) → **Start your project** → sign
   in with GitHub/Google.
2. Click **New project**. Pick an organization, name it (e.g.
   `freightpilot-prod`), set a strong **Database Password** (save it
   somewhere safe — you'll need it below), choose the region closest to
   your users, and select the **Free** plan.
3. Wait ~2 minutes for the project to finish provisioning.

## 2. Get your connection strings

1. In the Supabase dashboard, go to **Project Settings → Database**.
2. Under **Connection string**, select the **URI** tab and pick the
   **Session pooler** (port `5432`).
3. Replace `[YOUR-PASSWORD]` with the database password you set in step 1.
4. Use this **same** session-pooler URL for both `DATABASE_URL` and
   `DIRECT_URL` below.

   > **Important (performance):** do NOT use the **Transaction pooler**
   > (port `6543`) with `?pgbouncer=true` for `DATABASE_URL`. This backend
   > is a long-running Express server (not serverless functions), and the
   > `pgbouncer=true` compatibility flag forces Prisma into a much slower
   > per-query protocol — measured ~1.8s/query vs ~0.37s/query on the
   > session pooler in this project, because transaction-mode PgBouncer
   > doesn't support prepared statements.

## 3. Configure the backend

```bash
cd backend
cp .env.example .env
```

Edit `.env` and paste in your connection string (used for both
`DATABASE_URL` and `DIRECT_URL`) plus a random `JWT_SECRET` (any long
random string — e.g. generate one with
`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`):

```env
DATABASE_URL="postgresql://postgres.xxxx:PASSWORD@aws-0-xx.pooler.supabase.com:5432/postgres"
DIRECT_URL="postgresql://postgres.xxxx:PASSWORD@aws-0-xx.pooler.supabase.com:5432/postgres"
JWT_SECRET="paste-a-long-random-string-here"
```

See `.env.example` for the optional `GOOGLE_CLIENT_ID` /
`GOOGLE_CLIENT_SECRET` setup needed to activate the Gmail inbox module, and
the optional `GEMINI_API_KEY` (free from https://aistudio.google.com/apikey)
needed to activate the AI email-to-quote pipeline described below.

## 4. Install dependencies & create the database tables

```bash
npm install
npm run prisma:migrate -- --name init
```

This creates every table in `prisma/schema.prisma` (organizations, users,
customers, quotations, shipments, milestone_events, pod_records,
detention_cases, carrier_invoice_audits, activity_items, gmail_accounts,
email_threads) inside your Supabase database. You can verify it worked by
opening **Supabase dashboard → Table Editor** — you should see all the
new tables.

## 5. Seed demo data (direct seeding, as requested)

```bash
npm run seed
```

This creates:

- One organization: **Samudra Freight & Logistics Pvt Ltd**
- Two login users:

  | Username        | Password        | Role            |
  |------------------|-----------------|------------------|
  | `raj.singh`      | `Freight@123`   | ADMIN            |
  | `bhavesh.nanda`  | `DevAdmin@123`  | DEVELOPER_ADMIN  |

- Realistic sample data for every module (same examples used in the
  frontend mocks and the product spec — ABC Exports churn, ₹15,000
  detention, Mumbai→Dubai lane, etc.)

**To onboard a real paying client, use the interactive CLI below** — there
is no UI for this on purpose, it's an admin-only, direct database
operation.

## Onboarding new clients (admin CLI)

```bash
npm run onboard
```

This walks you through:

1. **Company name** — creates a new `Organization` (or reuses an existing
   one with the same name, if you confirm, so you can add more users to a
   client that's already set up).
2. **One or more users** — for each: full name, a suggested username
   (auto-slugified from the name, e.g. "Raj Singh" → `raj.singh`,
   de-duplicated automatically if taken), a role (`ADMIN`, `OPERATIONS`,
   `SALES`, `ACCOUNTS`, `DEVELOPER_ADMIN`), and a password — either typed
   manually or auto-generated as a secure random string.
3. At the end it **prints a clean credentials summary** to hand to the
   client, and optionally saves it to `scripts/.credentials/` (git-ignored
   — delete the file once you've delivered the credentials).

Other admin scripts:

```bash
npm run list-clients     # list every organization and its users
npm run reset-password   # reset a user's password (no self-service "forgot password")
```

All three scripts connect directly to your Supabase database via the same
`DATABASE_URL`/`DIRECT_URL` in `.env` — run them from your machine (or a
secure admin environment), never expose them as HTTP endpoints.

## 6. Run the backend

```bash
npm run dev       # http://localhost:4000, auto-reloads on changes
```

Health check: `GET http://localhost:4000/api/health`

## 7. Point the frontend at it

In `frontend/.env.local` (copy from `.env.local.example`):

```env
BACKEND_URL="http://localhost:4000"
```

The frontend's `/api/auth/login` route handler proxies to this backend and
stores the session in its own httpOnly cookie — see
`frontend/src/app/api/auth/`, `frontend/src/lib/session.ts`, and
`frontend/src/middleware.ts` for the full flow.

## API reference (all require a session except `/login`)

| Method | Path                              | Purpose                             |
|--------|-----------------------------------|--------------------------------------|
| POST   | `/api/auth/login`                 | Verify username/password, issue JWT |
| POST   | `/api/auth/logout`                | Clear session cookie                 |
| GET    | `/api/auth/me`                    | Current user + organization          |
| GET    | `/api/dashboard`                  | KPIs, churn summary, activity feed   |
| GET    | `/api/quotations`                 | List quotations                      |
| PATCH  | `/api/quotations/:id/approve`     | Approve & send an AI-drafted quote   |
| GET    | `/api/pod`                        | List POD records                     |
| PATCH  | `/api/pod/:id/invoice`            | Mark a verified POD as invoiced      |
| GET    | `/api/detention`                  | List detention/demurrage cases       |
| PATCH  | `/api/detention/:id/status`       | Update a case's recovery status      |
| GET    | `/api/invoice-audit`              | List carrier invoice audits          |
| PATCH  | `/api/invoice-audit/:id/decision` | Approve or dispute an audit          |
| GET    | `/api/tracking`                   | List shipments + milestone timelines |
| GET    | `/api/customers`                  | List customers + weekly volume trend |
| GET    | `/api/settings`                   | Current org's company profile / workspace settings |
| PATCH  | `/api/settings`                   | Update company profile (ADMIN / DEVELOPER_ADMIN only) |
| GET    | `/api/notifications`              | Recent activity feed for the Topbar bell dropdown |
| GET    | `/api/search?q=...`               | Global search across quotations/shipments/POD/detention/audits/customers |
| GET    | `/api/integrations`               | List all 4 integration configs (WhatsApp/Tally/Carrier/E-sign) for this org |
| PATCH  | `/api/integrations/:type`         | Update one integration's config and/or enabled flag (ADMIN / DEVELOPER_ADMIN only) |
| GET    | `/api/gmail/status`               | Whether a Gmail mailbox is connected for this org |
| GET    | `/api/gmail/oauth/url`            | Google consent-screen URL (JSON, for the BFF to redirect to) |
| GET    | `/api/gmail/oauth/callback`       | Google's OAuth redirect target — not behind `requireAuth` |
| POST   | `/api/gmail/disconnect`           | Disconnect the connected mailbox |
| POST   | `/api/gmail/sync`                 | Pull latest threads from every Gmail folder into `EmailThread` rows |
| GET    | `/api/gmail/threads`              | List CRM-tracked email threads (tag/status/remark/labelIds) |
| GET    | `/api/gmail/threads/:id/messages` | Full message bodies + attachment metadata for one thread |
| PATCH  | `/api/gmail/threads/:id`          | Update a thread's tag / status / remark / linked customer |
| POST   | `/api/gmail/threads/:id/reply`    | Reply within a thread (multipart/form-data, supports attachments) |
| POST   | `/api/gmail/send`                 | Compose a brand-new email (multipart/form-data, supports attachments) |
| GET    | `/api/gmail/messages/:messageId/attachments/:attachmentId` | Download one attachment |
| GET    | `/api/gmail/labels`               | List every label in the mailbox (Gmail system labels + custom user labels) |
| POST   | `/api/gmail/labels`               | Create a new custom label |
| PATCH  | `/api/gmail/labels/:labelId`      | Rename and/or recolor an existing label |
| DELETE | `/api/gmail/labels/:labelId`      | Delete a label (also scrubs it from cached thread data) |
| POST   | `/api/gmail/threads/:id/labels`   | Add/remove labels on a thread (`addLabelIds`/`removeLabelIds`) |
| POST   | `/api/gmail/threads/:id/trash`    | Move a thread to Trash (reversible) |
| POST   | `/api/gmail/threads/:id/untrash`  | Restore a thread out of Trash back to Inbox |
| DELETE | `/api/gmail/threads/:id`          | Permanently delete a thread from Gmail (cannot be undone) |
| GET    | `/api/rate-cards`                 | List every lane pricing rule for this org |
| POST   | `/api/rate-cards`                 | Add a new pricing rule (ADMIN / DEVELOPER_ADMIN only) |
| PATCH  | `/api/rate-cards/:id`             | Edit an existing pricing rule (ADMIN / DEVELOPER_ADMIN only) |
| DELETE | `/api/rate-cards/:id`             | Delete a pricing rule (ADMIN / DEVELOPER_ADMIN only) |
| GET    | `/api/ai-quotation/threads/:emailThreadId` | Full Gemini classification + extraction detail for one thread |
| POST   | `/api/ai-quotation/threads/:emailThreadId/retry` | Re-run classification/extraction for one thread (e.g. after adding a missing rate card row) |

## Useful scripts

```bash
npm run dev             # start in watch mode
npm run build            # compile TypeScript to dist/
npm run start             # run the compiled build
npm run prisma:studio     # visual database browser (Prisma Studio)
npm run prisma:migrate    # create a new migration after schema changes
npm run seed              # re-run the seed script (safe to re-run)
npm run onboard            # interactive CLI: create a new client organization + users
npm run list-clients       # list every organization and its users
npm run reset-password     # reset a user's password
```

## Build order (matches the product roadmap)

1. Phase 1 — Core CRM (customers, shipments, invoices) + Digital POD +
   auto invoice trigger. ✅ data model + API done.
2. Phase 2 — Detention/demurrage recovery + AI freight quotation. ✅ done.
3. Phase 3 — WhatsApp tracking & alerts + carrier invoice verification. ✅ done.
4. Phase 4 — Churn alerts & dashboards (+ optional predictive churn risk). ✅ done.
5. Phase 5 — Gmail inbox module (OAuth2, folders, compose/reply with
   attachments, CRM tag/status/remark metadata) + a persistent app shell
   layout for fast navigation + a real notifications feed. ✅ done.
6. Next — see the root `README.md`'s "Next steps" section (wiring up a
   handful of remaining action buttons, real topbar search, and the
   Settings page's other integrations).
