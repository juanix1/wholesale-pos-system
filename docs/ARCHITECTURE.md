# Wholesale POS — Technical Architecture

## Architecture decision
Standalone React + Vite + TypeScript application with Neon-hosted PostgreSQL and server-side API routes/functions. Deploy independently on Vercel. Neon is the database layer, not the authentication or application-backend provider.

## Platform boundaries
- Database: one dedicated Neon project/database for Wholesale POS; use pooled connections for serverless workloads.
- Backend: server-side API routes/functions with transactional business operations.
- Authentication: provider and session strategy remain an explicit implementation decision; enforce permissions server-side.
- File storage: optional for supplier/customer attachments and generated documents; choose a private object-storage provider if needed.
- Hosting/source: dedicated Vercel project and this GitHub repository.

## Application modules
Catalogue and units; customer accounts and price lists; quotations and orders; invoicing and delivery; purchasing and receiving; inventory; credit and collections; reporting.

## Core data domains
Organisations, memberships/roles, warehouses, products, units, unit_conversions, customers, customer_price_lists, price_rules, suppliers, quotations, sales_orders, order_lines, invoices, delivery_notes, purchase_orders, goods_receipts, inventory_movements, credit_limits, payments, allocations, and audit_events.

## Key rules
- Store a canonical base unit per product and validate all conversions.
- Resolve prices through explicit priority: customer-specific, quantity tier, then default; record the applied price on each order line.
- Credit limits and overrides require permissions and audit events.
- Partial fulfilments and returns must be represented explicitly.
- Invoice/payment allocations must be traceable; never silently overwrite balances.
- Use exact decimal or integer-minor-unit money values and organisation-scoped authorisation.
- Use transactions for stock, invoice, and payment allocation operations; never expose database credentials in the browser.

## Integrations
Barcode scanning and printable invoices/delivery notes first. Accounting and M-Pesa integrations remain optional adapters.

## Quality gates
Test unit conversions, price boundaries, partial deliveries, returns, credit overrides, payment allocation, and stock valuation.
