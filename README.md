# TradeDesk — Wholesale POS

A wholesale order and warehouse operations system for trade customers, product pricing, stock receiving, sales-order confirmation and dispatch.

## Current capabilities
- Neon Auth sign-in and server-side JWT verification.
- Tenant-scoped customers, products, warehouses and sales orders.
- Customer creation for authorised sales/accounts roles.
- Draft sales orders with customer-specific or general price rules.
- Server-side price resolution; the browser cannot set unit prices.
- Product base-unit validation.
- Stock receiving through positive inventory movements.
- Draft order confirmation.
- Dispatch of confirmed orders with product/warehouse ownership checks.
- Stock availability checks, duplicate-line aggregation and row locking before dispatch.
- Inventory movements and delivered status recorded during dispatch.

## Typical workflow
1. Add trade customers and maintain products and price rules.
2. Record incoming stock against the correct warehouse.
3. Create a draft customer sales order.
4. Confirm the order after review.
5. Dispatch the confirmed order; the API checks stock and records inventory movements.

Partial dispatch, proof of delivery and credit-control workflows are not yet complete.

## Roles and security
Current role checks include owner, sales, accounts and storekeeper permissions for relevant operations. Protected APIs verify Neon Auth tokens and scope business data to the user's organisation. Ambiguous multiple-organisation membership fails closed pending an explicit selector.

## Technology
React, TypeScript, Vite, serverless TypeScript API routes, Neon Postgres and Neon Auth. PostgreSQL transactions, row locks and an inventory movement ledger support stock integrity.

## Local development
Requirements: Node.js 22+ and npm.

```bash
git clone https://github.com/juanix1/wholesale-pos-system.git
cd wholesale-pos-system
npm install
npm run dev
npm run build
```

## Environment variables
- `VITE_NEON_AUTH_URL` — browser-facing Neon Auth endpoint.
- `DATABASE_URL` — server-only Neon Postgres connection string.
- `NEON_AUTH_JWKS_URL` — token verification JWKS URL.
- `NEON_AUTH_ISSUER` — expected JWT issuer.

Use the Wholesale POS project's dedicated Neon development branch. Never commit credentials or expose `DATABASE_URL` to the browser.

## API overview
- `POST /api/create-record` — create supported records, including trade customers.
- `POST /api/create-sales-order` — create a draft order with server-resolved pricing.
- `POST /api/receive-stock` — record incoming stock.
- `POST /api/confirm-sales-order` — confirm a draft order.
- `POST /api/dispatch-sales-order` — dispatch a confirmed order and write stock movements.

Protected endpoints require a valid bearer token and verify role, tenant and record ownership.

## Verification and limitations
Development source has passed production build checks and selected SQL planning checks. Authenticated browser tests and live stock-operation tests remain necessary. This system is not yet declared production-ready.

## Planned work
Supplier purchase orders and supplier management; stock reservation, picking and partial dispatch; driver/delivery proof; customer credit limits and accounts receivable; explicit organisation selection; automated permission/cross-tenant tests; end-to-end warehouse testing.

## Project status
Active development on `development`; deployment is pending.

## Workspace selection and automated checks

After sign-in, the application loads the user's workspace memberships and displays a workspace selector with each workspace name and role. Protected interface requests send the active workspace in the `x-workspace-id` header. Protected API handlers verify the bearer token, require exactly one membership matching the selected workspace, and use the verified membership scope for tenant-owned data operations. Missing or non-member workspace selections fail closed.

GitHub Actions runs on pushes to `development` and pull requests targeting `development`. It runs the workspace security regression checks, the TypeScript/Vite production build, and a local built-application HTTP smoke test. These automated checks do not replace authenticated end-to-end tests against a live Neon database.
