# AutoCount Dashboard

A web dashboard that connects to AutoCount Cloud Accounting and turns your live accounting data into charts, summaries, and editable records.

This is a Next.js application that talks directly to the AutoCount Cloud API. It gives you a single place to view financial health (receivables, payables, revenue, cash flow) and to create, edit, and delete day-to-day documents like invoices, quotations, payments, debtors, creditors, and products.

## Features

- **Financial overview dashboard** that computes accounts receivable and payable, overdue amounts, revenue by month, expenses, and a cash-flow projection from live data.
- **Sales charts and trends** including a daily sales chart with selectable date ranges, plus mini bar, line, and sparkline charts and a recent activity feed.
- **Sales documents** — create, view, edit, and delete Quotations, Invoices, and Credit Notes.
- **Purchases** — Purchase Orders, Purchase Invoices, Purchase Returns, and Creditors.
- **Inventory** — Products, Stock Adjustments, and Stock Transfers.
- **Accounting** — Journal Entries, Payments, Knock-Off Entries, and Tax Entities.
- **Debtors and creditors management** with dedicated forms and "top by outstanding" rankings.
- **Reference data** view for supporting lookups.
- **Generic, config-driven CRUD** — many modules are powered by a single module registry, so list, create, edit, and void/delete behavior is defined in one place.
- **Server Actions** handle every create/update/delete against the AutoCount API, with friendly error messages and flash notifications.
- **Internal API routes** for fetching single records (e.g. invoices, payments, products, debtors, creditors) by their document number or code.
- **Seed scripts** to populate the connected AutoCount account with sample data, and to clean it up afterwards.

## Tech Stack

- **Framework:** Next.js 15 (App Router) with React 19
- **Language:** TypeScript
- **Styling:** Tailwind CSS with `tailwindcss-animate`, `class-variance-authority`, `clsx`, and `tailwind-merge`
- **UI components:** Radix UI primitives (Dialog, Select, Label, Toast, Slot) with a local shadcn-style component set, and Lucide icons
- **Data source:** AutoCount Cloud Accounting API, accessed via Axios
- **Charts:** custom React/SVG chart components (no external charting library)
- **Tooling:** ESLint, `tsx` for running seed scripts

## Getting Started

### Prerequisites

- Node.js 20+
- AutoCount Cloud API credentials (API key, key ID, and your account's base URL)

### Installation

```bash
npm install
```

### Environment Variables

Copy `.env.example` to `.env.local` and fill in your AutoCount Cloud credentials:

| Variable | Description |
|----------|-------------|
| `AUTOCOUNT_API_KEY` | Your AutoCount Cloud API key |
| `AUTOCOUNT_KEY_ID` | Your AutoCount Cloud key ID |
| `AUTOCOUNT_BASE_URL` | The base URL for your AutoCount Cloud account's API |

### Running Locally

```bash
npm run dev
```

Then open http://localhost:3000 in your browser.

To populate the connected AutoCount account with sample data, run `npm run seed`. To remove that sample data again, run `npm run seed:clean`.

## Project Structure

- `app/` — Next.js App Router pages (dashboard, sales, purchases, inventory, accounting) and internal `api/` routes for single-record lookups.
- `actions/` — Server Actions for creating, updating, and deleting records (invoices, quotations, payments, debtors, creditors, products, and generic modules).
- `components/` — React UI: forms, charts, layout (sidebar, header), and a `ui/` folder of reusable primitives (button, card, dialog, table, inputs, selects).
- `lib/` — Core logic: the AutoCount API client (`autocount.ts`), dashboard calculations (`dashboard.ts`), the module registry (`modules.ts`), formatting and helper utilities.
- `scripts/` — Seed and cleanup scripts (`seed.ts`, `seed-clean.ts`).

## Notes

This dashboard reads from and writes to a live AutoCount Cloud account, so any documents you create, edit, delete, or seed will affect the real connected account. Use the seed and `seed:clean` scripts to safely add and remove demo data while exploring.
