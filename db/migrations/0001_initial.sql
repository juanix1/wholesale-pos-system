-- Initial domain schema. Applied only to the isolated development branch.
CREATE TABLE organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(trim(name)) > 0),
  slug text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE organization_members (
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  role text NOT NULL CHECK (role IN ('owner','admin','manager','staff','viewer')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('invited','active','suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id,user_id)
);
CREATE TABLE audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actor_user_id text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_events_org_created_idx ON audit_events(organization_id,created_at DESC);

CREATE TABLE warehouses (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES organizations(id), name text NOT NULL, code text NOT NULL, UNIQUE(organization_id,code));
CREATE TABLE trade_products (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES organizations(id), sku text NOT NULL, name text NOT NULL, base_unit text NOT NULL, UNIQUE(organization_id,sku));
CREATE TABLE unit_conversions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid NOT NULL REFERENCES trade_products(id), from_unit text NOT NULL, to_unit text NOT NULL, multiplier numeric(14,4) NOT NULL CHECK(multiplier>0), UNIQUE(product_id,from_unit,to_unit));
CREATE TABLE price_tiers (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES organizations(id), name text NOT NULL, UNIQUE(organization_id,name));
CREATE TABLE tier_prices (product_id uuid NOT NULL REFERENCES trade_products(id), tier_id uuid NOT NULL REFERENCES price_tiers(id), minimum_quantity numeric(14,3) NOT NULL DEFAULT 1 CHECK(minimum_quantity>0), unit_price numeric(14,2) NOT NULL CHECK(unit_price>=0), PRIMARY KEY(product_id,tier_id,minimum_quantity));
CREATE TABLE trade_customers (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES organizations(id), name text NOT NULL, phone text, credit_limit numeric(14,2) NOT NULL DEFAULT 0 CHECK(credit_limit>=0), payment_terms_days integer NOT NULL DEFAULT 0);
CREATE TABLE warehouse_stock (warehouse_id uuid NOT NULL REFERENCES warehouses(id), product_id uuid NOT NULL REFERENCES trade_products(id), quantity numeric(14,3) NOT NULL DEFAULT 0, PRIMARY KEY(warehouse_id,product_id));
CREATE TABLE trade_orders (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES organizations(id), customer_id uuid NOT NULL REFERENCES trade_customers(id), order_number text NOT NULL, status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','confirmed','picked','dispatched','delivered','cancelled')), total numeric(14,2) NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(organization_id,order_number));
CREATE TABLE trade_order_lines (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES trade_orders(id) ON DELETE CASCADE, product_id uuid NOT NULL REFERENCES trade_products(id), quantity numeric(14,3) NOT NULL CHECK(quantity>0), unit_price numeric(14,2) NOT NULL CHECK(unit_price>=0));
CREATE TABLE purchase_receipts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES organizations(id), warehouse_id uuid NOT NULL REFERENCES warehouses(id), supplier_name text NOT NULL, reference text, received_at timestamptz NOT NULL DEFAULT now());
