# Nexora — Enterprise Operations & ERP Suite

A modern, responsive enterprise SaaS frontend inspired by **Odoo**, **Linear**, and **Stripe**. Built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, **Recharts**, and **Lucide Icons**.

## Features

- **Executive Dashboard** — Live-computed KPIs with sparklines, time-range selector (`7D` / `30D` / `90D` / `12M`), Revenue & Collections area chart, Billing Status donut, Pipeline by Stage bar chart, Attention Required queue, and live Activity Feed.
- **CRM & Pipeline** — Drag-and-drop **Kanban board** and sortable **Data Table** views, weighted forecasts, deal detail slide-over drawer with notes timeline, stage stepper, CSV export, and one-click **Convert to Sales Order**.
- **Sales Orders** — Tabbed status views, dynamic **line items builder** pulling from live Inventory SKUs, automatic tax/discount/subtotal calculation, **Mark Fulfilled** (auto-decrements inventory), and one-click **Generate Invoice**.
- **Inventory** — Real-time SKU catalog, warehouse stock level progress bars vs reorder points, unit margin %, inline stock adjustment modal, category/stock filters, and CSV export.
- **Invoices & Billing** — AR summary metrics, bulk **Mark Paid**, **Send Reminder**, dynamic line items editor, and a **print-ready Stripe-style invoice drawer** (`Print / PDF`).
- **Team Directory** — Card Grid & Table views, role/department filters, live assigned pipeline value per owner, and invite/edit workflows.
- **Analytics** — Revenue & gross margin composed chart, sales rep performance stacked bars, inventory valuation by category, and AR aging buckets.
- **Global Command Palette (`⌘K` / `Ctrl+K`)** — Jump to pages, run quick actions, toggle theme, or search live records across all modules.
- **Settings & Persistence** — Workspace currency/tax/terms configuration, Light/Dark theme switcher, Comfortable/Compact table density, JSON backup export/import, Demo Reset, and Clear All Data (for inspecting empty states).

## Backend Integration & Database Notes

- **No backend server or SQL migrations exist in this repository yet** (no Alembic/Prisma/PostgreSQL migrations). Authentication, RBAC, JWT signing/verification, tenant isolation, and ACID database transactions must be implemented on a trusted server. See [docs/BACKEND_AUDIT.md](docs/BACKEND_AUDIT.md) for the full audit report.
- All state mutations flow through the clean async service layer in `src/services/api.ts`:
  - **Default**: Persistent `localStorage` adapter seeded with realistic B2B ERP data (`src/services/seedData.ts`), validated on load and import via `src/services/domainLogic.ts`.
  - **Remote REST Backend**: Set `VITE_API_BASE_URL` in `.env` (see `.env.example`) to wire `src/services/httpAdapter.ts` to your live HTTPS API.

## Development

```bash
npm install
npm run dev
```

## Testing

```bash
# Domain logic, financial integrity, inventory consistency & security regression tests
npm test

# TypeScript strict typecheck
npm run typecheck

# Production build
npm run build

# Playwright end-to-end tests (start `npm run dev` or `npm run preview -- --port 4174` first)
npx playwright install chromium   # one-time if no browser is installed
E2E_BASE_URL=http://127.0.0.1:4174 npm run test:e2e
```

On Windows PowerShell:

```powershell
$env:E2E_BASE_URL="http://127.0.0.1:4174"
# Optional: $env:PLAYWRIGHT_CHROME_PATH="C:\path\to\chrome.exe"
npm run test:e2e
```
