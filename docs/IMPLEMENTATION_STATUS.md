# First operational implementation

TradeDesk — live dashboard reads customers and sales orders; authorized users can create trade customers. Create endpoint: `POST /api/create-record` (customers). Roles: owner, sales, accounts.

## Shared security controls

- Browser requests carry the signed-in user's Neon Auth bearer token.
- Server routes verify the token signature and issuer against the project's Neon Auth JWKS.
- The server resolves the user's membership in the product's own Neon development database.
- Queries and inserts are scoped to that membership's organisation or workspace.
- Create routes enforce product-specific membership roles and validate submitted fields.
- Database credentials remain server-side; no database secret is sent to the browser.

## Verification status

SQL query shapes and insert column sets were checked against the existing development-branch PostgreSQL schemas with non-executing EXPLAIN statements. The newest frontend and API changes still require a successful Vercel preview build and authenticated browser testing before they can be called deployed or end-to-end verified.

## Next-stage operational endpoint

`POST /api/create-sales-order` creates a draft order and its lines after checking customer, warehouse and product ownership. Credit checks, stock reservation, dispatch and delivery confirmation remain to be added.

The new endpoint is committed on the development branch. It has not yet been deployed or browser-tested; the current verification is limited to schema inspection and non-executing SQL planning checks.

## Interface connection

The dashboard now includes a draft sales-order form using live customer, warehouse and product options. The server selects customer-specific or general price rules; the browser cannot set the sale price.

The form and API are committed to the development branch. The current deployment quota still prevents a fresh preview build, so this interface change has not yet been browser-tested.

## Additional safeguards

Order pricing is now resolved on the server from active customer-specific or general `price_rules`, and the submitted unit must match the product's `base_unit`. The browser cannot choose or override the order price.


## Warehouse receiving

`POST /api/receive-stock` records positive receipt movements after checking that the product and warehouse belong to the signed-in organisation. Owners and storekeepers may receive stock. Reservation, picking, dispatch and delivery confirmation remain outstanding; the endpoint is not yet connected to a receiving UI or browser-tested.


## Warehouse receiving interface
- Owners and storekeepers can record incoming stock against a warehouse and product from the live tenant-scoped options.
- The UI posts to `POST /api/receive-stock`, which records a positive inventory movement after verifying product, warehouse and organisation ownership.
- The wholesale overview now fails closed for multiple organisation memberships pending a membership selector.
- Stock reservations, picking, dispatch, delivery proof and customer credit checks remain future workflow stages.


## Build verification (1 January 2027)
- The current development-branch frontend completed its production build in an isolated Node 22 build sandbox.
- This confirms frontend compilation and bundling only; authenticated browser workflows, API runtime behaviour and provider integrations still require separate verification.
- The latest source is committed on `development`. A fresh Vercel preview deployment remains subject to the team's daily deployment quota; no new deployment is claimed here.


## Order confirmation and dispatch workflow
- `POST /api/confirm-sales-order` lets owners and sales users confirm a draft order in their organisation.
- `POST /api/dispatch-sales-order` lets owners and storekeepers dispatch confirmed orders. It locks the order and product rows, aggregates duplicate product lines, checks available warehouse stock, records negative inventory movements and marks the order delivered in one SQL statement.
- The workspace overview now exposes draft/confirmed orders and the UI provides Confirm and Dispatch actions.
- Non-executing PostgreSQL EXPLAIN succeeded for the dispatch CTE. This is a query-plan/syntax check, not a live stock movement test. Partial dispatch, picking, delivery proof and credit checks remain outstanding.
- Latest changes are committed on `development`; Vercel preview deployment is blocked by the daily deployment quota, so this revision is not yet browser-verified.

- Dispatch stock checks now lock each distinct product exactly once, aggregate repeated order lines by product for availability, and verify the selected warehouse belongs to the same organisation. The updated CTE passed another non-executing EXPLAIN check.


## Latest development build verification (1 January 2027)
- After dispatch safeguards, `npm install --no-audit --no-fund` and `npm run build` passed in a Node 22 sandbox. This confirms frontend compilation and bundling only.


## Organisation membership safety audit (1 January 2027)
- The operational record-creation endpoint now rejects ambiguous multi-organisation membership with HTTP 409 rather than silently choosing the first membership.
- Protected operational endpoints were reviewed for first-membership selection. The remaining `LIMIT 1` uses are limited to the workspace-creation existence guard and the `/api/me` membership-list response; neither is used to select an organisation for a business operation.
- Multi-workspace accounts now require an explicit active-workspace choice; protected requests are scoped to that selected workspace and the API verifies membership on every protected request.


## Final workspace and infrastructure verification — 2 January 2027

- Multi-workspace accounts now require an explicit active-workspace choice when more than one membership exists. The choice is persisted in browser storage, changing it updates the active selection, and protected interface requests send the selected workspace ID.
- Every protected API route is covered by the workspace-security test: bearer-token verification, selected-workspace header, membership validation, tenant-scoped lookup, and fail-closed handling unless exactly one membership matches.
- The development security/build workflow passed after the explicit selector change: security tests, production build, and runtime smoke test.
- The production Neon branch has its product migration applied and the public application tables verified. Production Neon Auth is provisioned, localhost origins are disabled, and the production Vercel origin is trusted.
- Production-only database and Neon Auth environment variables are saved in the matching Vercel project. This does not mean a new production deployment has occurred.
- Fresh Vercel deployments are currently blocked by the team's daily deployment API quota. The tested code remains on the `development` branch; production `main` has not been replaced.
