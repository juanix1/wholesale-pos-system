import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet, jwtVerify } from "jose";

const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
const issuer = process.env.NEON_AUTH_ISSUER;
const databaseUrl = process.env.DATABASE_URL;
const jwks = jwksUrl ? createRemoteJWKSet(new URL(jwksUrl)) : null;

export default async function handler(request: any, response: any) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "Method not allowed." });
  }
  const authorization = request.headers.authorization;
  const token = typeof authorization === "string" && authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return response.status(401).json({ error: "Authentication required." });
  if (!jwks || !issuer || !databaseUrl) return response.status(503).json({ error: "Overview is not configured." });
  let userId: string;
  try {
    const verified = await jwtVerify(token, jwks, { issuer });
    if (typeof verified.payload.sub !== "string" || !verified.payload.sub) return response.status(401).json({ error: "Invalid session identity." });
    userId = verified.payload.sub;
  } catch {
    return response.status(401).json({ error: "Session is invalid or expired." });
  }
  const selectedWorkspaceId = typeof request.headers["x-workspace-id"] === "string" ? request.headers["x-workspace-id"] : "";
  if (!selectedWorkspaceId) return response.status(400).json({ error: "Select an active workspace." });
  try {
    const sql = neon(databaseUrl);
    const memberships = await sql`SELECT organisation_id AS scope_id FROM public.memberships WHERE auth_user_id = ${userId} AND organisation_id = ${selectedWorkspaceId} LIMIT 2`;
    if (memberships.length !== 1) return response.status(403).json({ error: "The selected workspace is not available to this account." });
    const scopeId = memberships[0].scope_id;
    const [customers, orders, recent] = await Promise.all([
      sql`SELECT COUNT(*)::int AS total FROM public.customers WHERE organisation_id = ${scopeId} AND is_active = true`,
      sql`SELECT COUNT(*) FILTER (WHERE created_at >= date_trunc('day', now()))::int AS today_count, COUNT(*) FILTER (WHERE status IN ('confirmed','partially_delivered'))::int AS to_fulfil, COALESCE(SUM(total) FILTER (WHERE status IN ('confirmed','partially_delivered')),0)::text AS pipeline FROM public.sales_orders WHERE organisation_id = ${scopeId}`,
      sql`SELECT s.order_number, c.name AS customer, s.total::text AS total, s.status FROM public.sales_orders s JOIN public.customers c ON c.id = s.customer_id WHERE s.organisation_id = ${scopeId} ORDER BY s.created_at DESC LIMIT 6`
    ]);
        const options = await Promise.all([
      sql`SELECT id, name, phone FROM public.customers WHERE organisation_id = ${scopeId} ORDER BY name LIMIT 200`,
      sql`SELECT id, name, code FROM public.warehouses WHERE organisation_id = ${scopeId} ORDER BY name LIMIT 100`,
      sql`SELECT id, sku, name, base_unit FROM public.products WHERE organisation_id = ${scopeId} ORDER BY name LIMIT 200`
    ]);
    const orderQueue = await sql`SELECT s.id, s.order_number, c.name AS customer, s.status, s.total::text AS total FROM public.sales_orders s JOIN public.customers c ON c.id=s.customer_id WHERE s.organisation_id = ${scopeId} AND s.status IN ('draft','confirmed') ORDER BY s.created_at LIMIT 100`;
    return response.status(200).json({ orders: orderQueue, metrics: [["Active customers", String(customers[0].total), "Trade accounts"], ["Orders today", String(orders[0].today_count), "New sales orders"], ["Awaiting fulfilment", String(orders[0].to_fulfil), "KES "+Number(orders[0].pipeline).toLocaleString("en-KE")+" in order value"]], records: recent.map((r:any)=>[r.order_number, r.customer, "KES "+Number(r.total).toLocaleString("en-KE"), r.status]) , customers: options[0], warehouses: options[1], products: options[2]});
  } catch {
    return response.status(503).json({ error: "Workspace overview could not be loaded." });
  }
}
