# FreightPilot — AI-CRM for Logistics & 3PL

A CRM built around the six money problems logistics & 3PL companies face
(as defined in `AI_CRM_Logistics_Workflow.pdf`):

| # | Problem | Module | Outcome |
|---|---------|--------|---------|
| 1 | Slow freight quotation | AI Freight Quotation | Win more shipments |
| 2 | Late proof of delivery | Digital POD & Invoicing | Get paid faster |
| 3 | Detention/demurrage not recovered | Detention Recovery | Stop revenue leakage |
| 4 | Customers keep asking for updates | WhatsApp Shipment Tracking | Retain customers |
| 5 | Carrier invoices not checked | Carrier Invoice Audit | Cut operating cost |
| 6 | Silent customer churn | Customer Churn Alerts | Protect revenue |

Architecture follows the 4-layer model from the spec: **Channels → AI
Layer → CRM Core → Integrations**, with human approval required at every
money step.

## Project structure

```
logistics-ai-crm/
  frontend/     Next.js 16 (App Router) + TypeScript + Tailwind CSS v4
                — full UI + login page + session middleware
  backend/      Express + TypeScript + Prisma API (Supabase Postgres)
                — auth, 6 CRM modules, seed data
```

## Quick start

1. **Set up the database** — follow `backend/README.md` sections 1–5 to
   create a free Supabase project, configure `.env`, run migrations, and
   seed demo data (one organization + 2 login users + sample records).
2. **Run the backend**:
   ```bash
   cd backend
   npm install
   npm run dev     # http://localhost:4000
   ```
3. **Run the frontend**:
   ```bash
   cd frontend
   npm install
   cp .env.local.example .env.local   # BACKEND_URL=http://localhost:4000
   npm run dev     # http://localhost:3000
   ```
4. Open `http://localhost:3000` — you'll be redirected to `/login`. Sign in
   with one of the seeded users (see `backend/README.md` step 5), e.g.
   `raj.singh` / `Freight@123` (ADMIN) or `bhavesh.nanda` / `DevAdmin@123`
   (DEVELOPER_ADMIN).

## Authentication model

- **No public sign-up, no "forgot password" self-service.** Every username
  + password is created directly in the database by us when a client
  starts their monthly subscription (see `backend/prisma/seed-data/`).
- Login page (`frontend/src/app/login/`) posts to `/api/auth/login` (a
  Next.js route handler) which proxies to the Express backend, then
  stores the returned JWT in an httpOnly cookie on the frontend's own
  origin.
- `frontend/src/middleware.ts` protects every route except `/login`:
  unauthenticated visitors are redirected to `/login`, and logged-in users
  visiting `/login` are redirected to the dashboard.
- `frontend/src/lib/session.ts` exposes `getCurrentUser()` for server
  components (used by `AppShell` to show the real logged-in user + a
  working "Sign out" menu in the topbar).
- The backend scopes every query to the caller's `organizationId`
  (multi-tenant: each client company only ever sees its own data).

## Frontend

Key folders inside `frontend/src/`:

- `app/(shell)/` — a Next.js route group holding every authenticated page:
  dashboard (`/`), the 6 CRM modules (`/quotations`, `/pod`, `/detention`,
  `/invoice-audit`, `/tracking`, `/customers`), `/inbox` (Gmail module),
  and `/settings`. `app/(shell)/layout.tsx` renders the sidebar/topbar
  shell exactly **once** — Next.js keeps it mounted across client-side
  navigation between these pages, so only the active page's content
  swaps out (this is what makes navigation feel instant instead of
  rebuilding the whole chrome on every click).
- `app/login/` (public) + `app/api/auth/*`, `app/api/gmail/*`,
  `app/api/settings/*`, `app/api/notifications/*` — BFF route handlers
  that proxy to the Express backend with the session's Bearer token.
- `components/auth/` — `BrandPanel` (left showcase panel) + `LoginForm`.
- `components/layout/` — sidebar, topbar (derives its title from the
  current route via `config/modules.ts#getPageMeta`), mobile nav, app
  shell, user menu, and the notifications bell dropdown.
- `components/inbox/` — the Gmail module's UI: folder sidebar, thread
  list, reading pane, compose dialog, tag/status/remark controls.
- `components/ui/` — reusable primitives (Button, Card, Badge, Tabs,
  Progress, Avatar, Input).
- `components/dashboard/`, `components/tracking/`, `components/customers/`,
  `components/shared/` — feature-specific building blocks.
- `lib/session.ts`, `middleware.ts` — auth/session plumbing (`getCurrentUser()`
  is wrapped in React's `cache()` so it's only fetched once per request
  even though both the shell layout and some pages need it).
- `lib/gmail-types.ts` — client-safe Gmail/inbox types + JSON normalizer,
  kept separate from `lib/api/gmail.ts` (server-only) so client
  components can import them without pulling in `next/headers`.
- `lib/types.ts` — shared domain types; mirrors the Prisma schema.
- `config/modules.ts` — single source of truth for the 6 modules (nav,
  colors, icons, problem/outcome copy) + per-route page titles.
- `config/mail-folders.ts` — Gmail-style folder definitions (Inbox, Sent,
  Drafts, Starred, Important, Spam, Trash, All Mail) and the label-matching
  logic used to filter threads client-side.

## Backend

Express + TypeScript + Prisma, deployed against Supabase Postgres. See
`backend/README.md` for full setup instructions (Supabase project
creation, connection strings, migrations, seeding) and the API reference.

## Data flow (live, end-to-end)

All 8 pages (dashboard + 6 CRM modules + the Gmail inbox) render real data —
there is no mock/placeholder data anywhere in the app:

- `lib/api/client.ts` — server-only `apiFetch()` helper; reads the session
  JWT from the httpOnly cookie and calls the Express backend with a
  `Bearer` token, no caching (always fresh CRM data).
- `lib/api/mappers.ts` — converts Prisma's `UPPER_SNAKE_CASE` enum values
  (e.g. `PENDING_APPROVAL`) to the `lower_snake_case` values the existing
  UI components expect (e.g. `pending_approval`), so no component markup
  had to change.
- `lib/api/{quotations,pod,detention,invoice-audit,tracking,customers,dashboard,gmail}.ts`
  — one fetcher per module; each maps the raw API response into the
  shapes in `lib/types.ts` (or `lib/gmail-types.ts` for the inbox) and
  computes the page's summary stats (funnel, avg days, recovered amounts,
  churn risk, etc.) from the live records instead of hardcoded numbers.
- Every page under `app/(shell)/` is an `async` Server Component that calls
  its fetcher directly — `middleware.ts` already guarantees a valid
  session before these render, and `app/(shell)/layout.tsx` fetches the
  current user once (shared via React's `cache()`) for the whole shell.

Verified against a live Supabase database: logged in as a real seeded user
and confirmed every page (dashboard KPIs/trend/activity, quotations,
tracking + WhatsApp preview, POD queue, detention timers, invoice audit
table, customer churn table, notifications dropdown, Gmail inbox folders)
shows actual rows and computed numbers from the database.

## Admin tooling: onboarding new clients

```bash
cd backend
npm run onboard         # interactive CLI: create a new Organization + User(s)
npm run list-clients    # list every organization and its users
npm run reset-password  # reset a user's password (no self-service "forgot password")
```

`npm run onboard` creates the `Organization` row, then walks you through
adding one or more `User` rows (auto-slugified username, role selection,
typed or auto-generated password), and prints a clean credentials summary
at the end to hand to the client. See `backend/README.md` for full details.

## Graceful degradation when the backend is unreachable

- `lib/api/client.ts`'s `apiFetch()` returns a structured
  `{ data, isError, errorMessage }` result (with an 8s timeout) instead of
  silently returning empty data — every `lib/api/*.ts` fetcher propagates
  `isError`/`errorMessage` back to its page.
- Every `app/*/page.tsx` checks `isError` and renders
  `components/shared/error-state.tsx` (a branded card with a "Retry"
  button) instead of a blank or broken page when the backend is down.
- Every route has a `loading.tsx` using `components/shared/skeleton.tsx`
  building blocks (`PageStatsSkeleton`, `CardListSkeleton`,
  `TableSkeleton`). These only need to skeleton the page's own content
  area — the sidebar/topbar shell from `app/(shell)/layout.tsx` is already
  mounted and stays on screen, so navigation feels instant instead of
  flashing blank while the server component awaits data.
- A root `app/error.tsx` client-side boundary catches any unexpected
  render-time exception as a last resort, with its own "Try again" button.
- Verified end-to-end: logged in, killed the backend process, confirmed
  every page shows the error card with working navigation (not a crash),
  then restarted the backend and confirmed clicking "Retry" fully recovers
  real data.

## Email Inbox (Gmail integration)

The `/inbox` page is a full Gmail-style mailbox embedded in the CRM:
connect a real Gmail account via OAuth2, browse Inbox/Sent/Drafts/
Starred/Important/Spam/Trash/All Mail, read full message threads, reply
or compose new emails (with file attachments), and layer CRM-only
metadata on top of each thread — a tag (New/Unanswered), a status
(Open/Answered/Quotation Sent/Follow-up/Deal Closed), and a free-text
internal remark. See `backend/.env.example` for the step-by-step Google Cloud
OAuth setup — the page works without it configured, it just shows a
clear "not connected" state instead of erroring.

**Layout**: folder navigation (Inbox/Sent/Starred/Spam/Trash/All Mail,
plus the "Folders & labels" dropdown) lives in one horizontal pill bar
above the thread list (`components/inbox/mail-folder-bar.tsx`) instead of
a left-hand sidebar, so the thread list/table gets the full page width —
each row shows a select checkbox, star toggle, sender, subject + snippet,
status badge, and date, mirroring a dense Gmail-style table layout.
Opening a thread replaces the list with a full-width reading pane (with a
"Back to &lt;folder&gt;" button) rather than a permanent side-by-side
split, so the email body always has the entire page's width to itself.
The folder bar's wrapping element intentionally has no `overflow-x`
utility on it — setting only one scroll axis forces the browser to
compute the other axis as `auto` too (per the CSS overflow spec), which
was silently clipping the "Folders & labels" dropdown panel.

**Status pipeline**: the reading pane shows the thread's status
(Open → Answered → Quotation Sent → Follow-up → Deal Closed) as a
clickable 5-step progress bar (`components/inbox/status-stepper.tsx`)
instead of a plain `<select>` — click any step to jump the thread straight
to that status, with a checkmark/loading spinner per step. The final
"Deal Closed" step gets a trophy icon and a green/success treatment
instead of a plain checkmark, since it marks the whole enquiry as won
rather than just another stage. A compact "Add comment" input right
underneath replaces the old separate "Internal remark" card, for jotting
a quick internal note without leaving the status bar.

## Gmail auto-sync

The inbox no longer requires manually clicking "Sync" to see new mail:

- `InboxView` syncs silently (no spinner) ~3s after the page loads, every
  60 seconds while the page stays open, and immediately whenever the
  browser tab regains focus/visibility (switching back from another tab
  or app) — the same cadence real Gmail's web client uses. The manual
  "Sync" button still exists for an on-demand refresh with a visible
  spinner, and a "Synced Xm ago" indicator next to it shows when the last
  sync (of any kind) completed.
- Backend fix: `syncInbox()` previously fetched each thread's details one
  at a time (`for (const t of threads) { await gmail.users.threads.get(...) }`),
  which took 10+ seconds for a mailbox with a few dozen threads — slow
  enough that the UI looked like nothing had happened, which is why it
  felt like syncing "didn't work" until clicked again. It now fetches
  threads in parallel batches of 8, cutting sync time roughly in half to
  a few seconds (the remaining time is mostly genuine Gmail API latency —
  see the perf notes in `backend/.env.example`).

## Gmail labels

The `/inbox` page supports full Gmail label management, backed by the real
Gmail Labels API (`users.labels.*`, `users.threads.modify`) — not a local
CRM-only concept:

- **Folders & labels dropdown**: a button in the horizontal folder bar
  opens a panel listing every custom label in the connected mailbox, each
  with its real Gmail color (from Gmail's fixed 24-color palette), a "+"
  to create a new one, and hover-to-reveal edit/delete icons — clicking a
  label filters the thread list to just that label, same as clicking a
  label in real Gmail's left nav.
- **Create / rename / recolor**: `components/inbox/label-dialog.tsx`
  opens the same create/edit modal for both actions, calling
  `POST /api/gmail/labels` or `PATCH /api/gmail/labels/:labelId`.
- **Delete**: `DELETE /api/gmail/labels/:labelId` removes the label from
  Gmail itself and scrubs it out of every cached `EmailThread.labelIds`
  array for the org so the sidebar/folder view doesn't show a dangling
  reference until the next sync.
- **Apply / remove on a thread**: the reading pane's "Labels" button
  (`components/inbox/label-picker.tsx`) opens a checklist of every custom
  label — toggling one calls `POST /api/gmail/threads/:id/labels` with
  `addLabelIds`/`removeLabelIds`, immediately reflected as colored chips
  under the subject line.
- `syncInbox()` now also pulls threads filed under every custom label
  (not just the fixed system folders), so labels applied directly in
  Gmail itself show up here too after a Sync.

## Gmail trash & delete

The inbox now supports Gmail's own delete lifecycle end-to-end, backed by
the real Gmail API (`users.threads.trash` / `.untrash` / `.delete`) rather
than a local hide flag — so it stays in sync with the real mailbox:

- **Delete (move to Trash)**: a trash-can icon appears on hover over any
  thread row in every folder except Trash itself, and as a "Delete" button
  in the reading pane's toolbar. This calls `POST /api/gmail/threads/:id/trash`,
  which moves the thread to Gmail's Trash (removing `INBOX`, adding `TRASH`)
  — fully reversible, exactly like clicking the trash icon in real Gmail.
- **Move to Inbox (restore)**: while viewing the **Trash** folder, each row
  additionally shows a restore icon (and the reading pane shows a "Move to
  Inbox" button instead of "Delete"). This calls
  `POST /api/gmail/threads/:id/untrash`, which removes `TRASH` **and**
  re-adds `INBOX` — real Gmail's raw `untrash` API only does the former,
  which can strand a thread in archived limbo with no `INBOX` label, so the
  backend explicitly re-adds it to match what "Move to Inbox" actually
  promises.
- **Delete forever**: also only shown while viewing Trash (both as a
  row-hover icon and a reading-pane toolbar button), this calls
  `DELETE /api/gmail/threads/:id`, which permanently deletes the thread from
  Gmail (`users.threads.delete` — cannot be undone) and removes its cached
  `EmailThread` row. A confirmation dialog guards against accidental clicks,
  same as real Gmail's "Delete forever" warning.
- **Bulk select + delete**: a checkbox on every row (plus a "select all"
  checkbox in the list's toolbar) lets you trash several threads at once —
  the selection toolbar's "Delete" button fires all the trash requests in
  parallel, then a single resync, instead of one network round-trip per
  row.
- **Star**: the star icon on each row toggles Gmail's `STARRED` label
  directly (`POST /api/gmail/threads/:id/labels`), same as clicking the
  star in real Gmail — a starred thread also shows up under the Starred
  folder.
- Every trash/restore/delete/star action shows the app's logistics-themed
  **truck loader** (`components/shared/truck-loader.tsx`) on the exact
  button clicked while its request is in flight, then triggers a full
  resync before clearing the loader — so the list is always confirmed
  consistent with the real mailbox the moment the loader disappears,
  rather than only updating on the next scheduled 60s auto-sync.

## AI Email → Quotation pipeline (Gemini)

Every time the inbox syncs, each new/updated email thread is sent through
an automated pipeline that figures out whether a customer is asking for a
freight quote, and if so, drafts one automatically:

1. **Classify**: `backend/src/modules/ai-quotation/gemini.service.ts` sends
   the email's subject + body (plus any PDF/image attachments — read
   natively via Gemini's multimodal input, so a rate request sent as a PDF
   or a scanned cargo list works too) to Google's Gemini API, asking it to
   decide whether this is a quotation request versus an invoice, tracking
   update, complaint, or other mail.
2. **Extract**: if it is a quotation request, the same Gemini call also
   extracts structured shipment requirements — origin, destination,
   container count/type, mode, cargo, weight, incoterms, target ship date,
   special requirements — using Gemini's structured-output JSON schema
   support, so the response is always well-formed data, not free text to
   re-parse.
3. **Price**: the extracted requirements are matched against
   **Settings → Rate Card** (`backend/src/modules/rate-cards/rate-card-matcher.ts`)
   — a configurable table of base rate / fuel surcharge % / port charges /
   margin % per lane, mode, container type, and optional volume tier/carrier,
   with an "ANY" wildcard row usable as a catch-all fallback. The
   best-matching row computes a full quote (base → fuel → port → margin →
   total), and a `Quotation` row is auto-created with status `AI_DRAFTING`
   — the same "AI enquiry inbox" concept the Quotations page already shows,
   now actually populated from real email instead of only seed data.
4. **Surface it**: the inbox thread list shows a "Quotation Request" /
   "AI Quoted" badge, and the reading pane's **AI Quotation Analysis**
   panel (`components/inbox/ai-quotation-panel.tsx`) shows the
   classification reason, every extracted field, which attachments were
   read, and the computed quote with a link into the Quotations page — plus
   a manual "Re-analyze" button for retrying after fixing a missing rate
   card row.

This whole pipeline is **fire-and-forget after sync** (`gmail.controller.ts`'s
`sync` handler calls `queueAnalysis()` without awaiting it) so Gemini calls —
which take a few seconds each — never slow down the inbox's sync response;
results simply populate a few seconds later. It also degrades gracefully: with
no `GEMINI_API_KEY` set, threads stay in `PENDING` and the rest of the app
(Gmail sync, inbox, quotations) works exactly as before. See
`backend/.env.example` for how to get a free Gemini API key.

**Quota protection**: `syncOneThread()` only returns a thread's id to the AI
pipeline when its `lastMessageAt` actually changed since the previous sync —
i.e. a brand-new thread, or an existing thread that just received a new
message. Previously every already-seen thread was re-queued for analysis on
every sync (every 60s auto-sync + every tab-focus sync), which burns through
a small free-tier quota within minutes even with a small mailbox. Re-analyzing
a thread manually (the reading pane's "Re-analyze" button) still always works
regardless of this check. Quota-exceeded and server-overload errors from
Gemini are also translated into a short, readable message
(`gemini.service.ts`'s `friendlyGeminiError()`) instead of surfacing the raw
JSON error blob in the AI Quotation Analysis panel.

**Model choice**: `GEMINI_MODEL` (in `backend/.env`) defaults to
`gemini-3.5-flash-lite`, which has a much higher free-tier daily quota (500
requests/day, 15/min) than the heavier `gemini-3.8-flash` model (20
requests/day, 5/min), while still reading PDF/image attachments natively —
no code changes needed to get ~25x more daily headroom. If you start hitting
extraction accuracy issues on unusually complex attachments, you can switch
back to a "full" flash model in `.env` at the cost of a much lower daily cap.

**Settings → Rate Card** (`components/settings/rate-card-panel.tsx`) is a
full CRUD UI for the pricing table above — add/edit/delete rows with origin,
destination, mode, container type, carrier, base rate, fuel surcharge %,
port charges, margin %, currency, min/max unit volume tiering, transit days,
an active/inactive flag, and notes. It's seeded with a few demo lanes
(`backend/prisma/seed-data/rate-cards.ts`) matching the existing quotation
seed data's routes, plus one generic fallback row.

## Global search

The Topbar's search (`components/layout/topbar-search.tsx`) is a real,
debounced global search backed by `GET /api/search?q=...`, which queries
quotations, shipments, POD records, detention cases, carrier audits, and
customers in parallel (one small `findMany` per module, case-insensitive
`contains` matching on the relevant columns). Results show grouped by
module in a dropdown; clicking one navigates to that module's page.

## Settings → Integrations

The Integrations section (`components/settings/integrations-panel.tsx`)
is real configuration management, not just static text: WhatsApp Business
API, Tally/ERP, Carrier Rate Feeds, and E-Signature each get their own
form (backed by the `IntegrationConfig` table — one JSON `config` column
per type, since each integration has a completely different shape of
settings), a working Save button, and an Enable/Disable switch.

- Saving is allowed with partial data (so you can fill in fields as you
  get them), but **enabling** an integration is blocked server-side until
  its minimum required fields are present (see
  `REQUIRED_FIELDS_TO_ENABLE` in `backend/src/modules/integrations/integrations.controller.ts`).
- Secret fields (access tokens / API keys) are masked as `••••••••` on
  every `GET` — re-saving the form without touching a masked field leaves
  the real stored value untouched (the backend ignores the mask
  placeholder on `PATCH`).
- None of the 4 integrations make real outbound API calls yet (no real
  WhatsApp/Tally/carrier/e-signature developer credentials were available
  to test against, same situation Gmail was in before real OAuth
  credentials were supplied) — this layer gets everything *except* the
  actual API calls ready: the data model, the forms, validation, the
  enable gate, and secret masking. Wiring the real API calls once
  credentials are available is a per-integration follow-up.

## Next steps

- **Wire up the remaining action buttons.** Several buttons render in the
  UI but have no `onClick` handler yet, even though the backend `PATCH`
  endpoint each one needs already exists and is documented in the API
  reference below:
  - Quotations → "Approve & Send" (`PATCH /api/quotations/:id/approve`)
    and "Edit" (no endpoint yet — would need one)
  - POD → "Create Invoice" (`PATCH /api/pod/:id/invoice`) and "Request
    Retake" (no endpoint yet)
  - Invoice Audit → "Approve" / "Dispute" (`PATCH /api/invoice-audit/:id/decision`)
  - Detention → "Log Charge & Notify" / "Resend Approval Link" / "Add to
    Invoice" / "Review Dispute" (all via `PATCH /api/detention/:id/status`)
- **Wire the 4 integrations to their real APIs** once developer
  credentials are available (WhatsApp Business Cloud API, Tally's
  ODBC/XML API, each carrier's rate API, and a chosen e-signature
  provider's API) — the config/enable layer described above is ready for
  each one to plug into.
- **Gmail inbox nice-to-haves**, if needed later: per-user read-tracking
  in the database (notifications/unread counts are currently client-side
  only, via `localStorage`), linking threads to a `Customer` record from
  the UI (the `EmailThread.customerId` column already exists), and
  background/scheduled syncing instead of the manual "Sync" button.
- **AI Quotation pipeline follow-ups**: an "Approve" action on an
  AI-drafted quote already exists (`PATCH /api/quotations/:id/approve`,
  see the "Wire up the remaining action buttons" item above) but isn't
  wired to a button yet; a background job/cron for re-running `NEEDS_RATE_CARD`
  threads automatically once a matching rate card row is added (currently
  manual, via the reading pane's "Re-analyze" button); and matching the
  extracted customer name against `Customer` records more robustly than
  the current simple `contains` lookup on the sender's display name.
