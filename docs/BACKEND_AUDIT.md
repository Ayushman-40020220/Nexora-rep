# Nexora Backend & Security Audit Report

**Audit Date:** 2026-12-29 (Second-pass comprehensive audit)  
**Scope:** Full repository (`src/`, `tests/`, config files)

> [!IMPORTANT]
> **Critical Architectural Finding:** Nexora currently has **no backend server** in this repository. It is a client-side React + Vite + TypeScript application backed by `localStorage` (`src/services/api.ts`) with a REST adapter (`src/services/httpAdapter.ts`) ready to connect to a real backend. Consequently, **Authentication, RBAC Authorization, JWT Handling, Tenant Isolation, and ACID Database Transactions do NOT exist yet** and cannot be securely enforced in client-side code.

---

## Summary of Findings

### A. Real Vulnerabilities & Integrity Bugs Fixed in This Repo

| ID | Category | Severity | Issue Found | Fix Applied |
|---|---|---|---|---|
| **FIN-01** | Financial Integrity | High | `computeLineItemsTotals()` allowed negative qty/price, negative `taxRate`, `NaN`/`Infinity`, and unrounded IEEE-754 floats. | Replaced with integer-cent `computeSafeLineItemsTotals()` in `src/services/domainLogic.ts` with strict bounds clamping. |
| **FIN-02** | Financial Integrity | High | Document numbers (`SO-YYYY-XXXX`, `INV-YYYY-XXXX`) used array `.length`, colliding after deletions. | Added monotonic `nextDocumentNumber()` scanning existing max sequence per year. |
| **FIN-03** | Financial Integrity | Medium | `convertDealToOrder()` and `generateInvoiceFromOrder()` had no duplicate guards (double orders / double invoicing). | Added `findExistingOrderForDeal()` and `findExistingInvoiceForOrder()` guards in `StoreContext.tsx`. |
| **FIN-04** | Financial Integrity | Medium | `markInvoicePaid()` overwrote original `paidAt` timestamps on already-paid invoices. | Locked `paidAt` once settled and prevented duplicate paid-status activity logs. |
| **INV-01** | Inventory Consistency | High | Order fulfillment used `.find()` so **duplicate SKU lines** in one order only deducted the first line item. | `applyOrderInventoryTransition()` aggregates demand across all line items per `productId`. |
| **INV-02** | Inventory Consistency | High | Fulfillment silently clamped stock to `0` (`Math.max(0, qty - req)`) instead of rejecting oversells atomically. | Added all-or-nothing preflight stock check returning error with zero partial mutation. |
| **INV-03** | Inventory Consistency | Medium | Reversing a `fulfilled` order to `cancelled`/`draft` never restocked deducted units. | Added atomic restock transition when leaving `fulfilled` state. |
| **INV-04** | Inventory Consistency | Medium | `adjustStock()` allowed floats, `NaN`, or negative clamp corruption. | Added `applyStockAdjustment()` rejecting non-integers, `NaN`, and negative stock results. |
| **SEC-01** | Injection (CWE-1236) | High | `exportToCsv()` exported unescaped formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`). | Added `sanitizeCsvCell()` neutralization prefixing dangerous cells with `'`. |
| **SEC-02** | Transport / SSRF | High | `httpAdapter.ts` lacked URL scheme validation, relative-path enforcement, timeouts, bearer token hook, and content-type checks. | Hardened `httpAdapter.ts` (HTTPS-only outside localhost, traversal/CRLF blocking, `AbortController` timeout, Bearer & tenant headers, JSON content-type guard). |
| **SEC-03** | Prototype Pollution / Validation | Medium | JSON backup import and `localStorage` hydration trusted arbitrary objects without stripping `__proto__`/`constructor`/`prototype` or validating bounds. | Added `stripDangerousKeys()` and `validateDatabaseSnapshot()` used in both `importDatabase()` and `api.ts`. |
| **SEC-04** | Weak Randomness | Low | `generateId()` and SKU generator in `InventoryPage.tsx` relied on `Math.random()`. | Replaced with CSPRNG `createSecureId()` (`crypto.randomUUID()` / `crypto.getRandomValues()`). |
| **FIN-05** | Financial Integrity | High | `saveOrder()` and `saveInvoice()` clamped `taxRate` but did not sanitize line-item qty/price/discount, and `roundCents()` was asymmetric for negative numbers. | Added exported `sanitizeLineItems()` wired into `saveOrder()`, `saveInvoice()`, and `validateDatabaseSnapshot()`, plus sign-symmetric `roundCents()`. |
| **FIN-06** | Financial Integrity | High | Paid invoices could have line items/tax/status mutated via `saveInvoice()`, and `markInvoicePaid()` emitted a success toast even when zero invoices changed. | Locked financial fields and status on settled invoices (`isInvoiceSettled()`), cleared dangling `order.invoiceId` on `deleteInvoices()`, and fixed `markInvoicePaid()` toast feedback. |
| **INV-05** | Inventory Consistency | High | Editing line items on a `fulfilled` order bypassed inventory reconciliation, causing stock drift/overselling. | Added atomic `reconcileFulfilledOrderEdit()` delta check (preflight oversell rejection + restock on reduction) wired into `saveOrder()`. |
| **INV-06** | Inventory Consistency | High | `deleteOrders()` allowed deleting `fulfilled` orders without restocking and left dangling `invoice.orderId` links. | Blocked deletion of `fulfilled` orders (must cancel first so stock restocks atomically) and cleared `invoice.orderId` when deleting non-fulfilled orders. |
| **INV-07** | Inventory Consistency | High | Duplicate SKUs were allowed across products, fractional stock quantities passed fulfillment, and deleted `productId` lines were silently skipped. | Added case-insensitive `hasDuplicateSku()` guard in `saveProduct()` and snapshot validation; enforced positive whole-integer stock quantities and existing `productId` checks in `applyOrderInventoryTransition()`. |
| **SEC-05** | Transport / SSRF | High | `validateApiBaseUrl()` accepted embedded credentials, and `validateRelativeApiPath()` missed `%2e%2e`, backslashes, null bytes, and scheme prefixes. | Rejected embedded URL credentials, decoded path segments before traversal checks, and blocked `\`, `\0`, `//`, and scheme-like prefixes. |
| **SEC-06** | HTTP Adapter Hardening | Medium | Caller `options.signal` could bypass timeout cancellation, and bearer tokens / `X-Tenant-Id` lacked CRLF/format validation. | Combined caller `AbortSignal` with timeout, used `Headers` API cleanly, validated token has no whitespace/CRLF, and validated `X-Tenant-Id` format (`^[A-Za-z0-9._-]{1,64}$`). |
| **SEC-07** | Validation / DoS | Medium | `validateDatabaseSnapshot()` crashed on non-object array elements (e.g. `products: [null]`), lacked enum/quota/record-count caps, and `SettingsPage` backup import had no file-size cap. | Added `isPlainObject()` array guards, `MAX_SNAPSHOT_RECORDS` (50,000), enum validation, `team[].quota` clamping, duplicate-SKU rejection, and a 5 MB import limit in `SettingsPage.tsx`. |

---

### B. Backend Controls NOT Yet Implemented (Require a Real Server)

Because no backend service exists in this repository, the following areas **fail closed** as missing and must be built on a trusted server (e.g., Node/Express, Fastify, or FastAPI + PostgreSQL):

1. **Authentication**
   - Password hashing with `argon2id` or `bcrypt` (cost ≥ 12), MFA/TOTP support, login rate limiting & lockout, verified email invites.
2. **JWT Handling**
   - Sign short-lived access tokens (`10–15 min`) with pinned asymmetric key (`RS256`/`EdDSA`), strictly reject `alg: none` and algorithm confusion, validate `iss`/`aud`/`exp`/`nbf`, store refresh tokens in `HttpOnly; Secure; SameSite=Strict` cookies with rotation and server-side revocation lists.
3. **Authorization (RBAC)**
   - Enforce `Admin` / `Manager` / `Member` / `Viewer` permissions on every API route server-side. Hide/disable UI actions only as UX.
4. **Tenant Isolation**
   - Never trust `X-Tenant-Id` from the client alone; derive `tenant_id` strictly from the verified JWT/session. Enforce PostgreSQL Row-Level Security (RLS) or mandatory scoped queries on every table, plus cross-tenant negative integration tests.
5. **Database Transactions**
   - Wrap `convertDealToOrder`, `fulfillOrder` (using `SELECT ... FOR UPDATE` on inventory rows), `generateInvoiceFromOrder`, and `markInvoicePaid` inside real ACID SQL transactions with unique constraints on `(tenant_id, order_number)`, `(tenant_id, invoice_number)`, and `(tenant_id, sku)`.
6. **API Security Controls**
   - Zod/Pydantic request schema validation, CSRF protection (if cookie auth), strict CORS allowlist, security headers (`CSP`, `HSTS`, `X-Content-Type-Options`, `X-Frame-Options`), structured immutable audit logs, and request-size limits.

---

## Regression Tests

Automated tests run via Node 22's built-in test runner with zero extra dependencies:

```bash
npm test
```

Suite location: [tests/regression.test.ts](file:///c:/Users/Ayushmansahani/Downloads/NEXORA/tests/regression.test.ts) (16 tests across 3 suites) covering integer-cent rounding (positive/negative/`-0`), line-item sanitization, settled-invoice detection, negative/NaN/Infinity bounds, monotonic numbering, duplicate conversion/invoicing guards, atomic duplicate-SKU deduction, fractional-qty/missing-SKU rejection, fulfilled-order edit reconciliation, oversell rejection, fulfillment restocking, duplicate SKU detection, stock delta validation, CSV formula injection, CSPRNG IDs, API URL/credential/path traversal (`%2e%2e`, `\`, `\0`, scheme prefix) validation, prototype-pollution stripping, and strict snapshot validation.
