# Development database inventory

**Environment:** Neon development branch `wholesale-pos-system-dev`  
**Database:** `neondb`  
**Status:** Existing schema inspected; no schema changes made during this inventory.

## Existing application tables

- `audit_events`
- `customers`
- `inventory_movements`
- `invoices`
- `memberships`
- `order_lines`
- `organisations`
- `payments`
- `price_rules`
- `products`
- `sales_orders`
- `warehouses`

## Membership roles observed

`owner`, `sales`, `storekeeper`, `accounts`, `driver`.

## Verified order model details

- `sales_orders` is organisation-scoped and references a customer and warehouse.
- Order numbers are unique within an organisation.
- Observed statuses: `draft`, `confirmed`, `partially_delivered`, `delivered`, `cancelled`.

## Baseline notes

- Confirm exact columns and constraints for related tables before implementing pricing, unit conversions, credit, dispatch, and receiving.
- Managed Auth tables live in `neon_auth`; do not manually alter them.
- This is an observed baseline, not a migration. Make future changes additive and versioned.
