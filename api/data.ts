import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet, jwtVerify } from "jose";

const resources = {"warehouses":{"from":"warehouses","where":"organisation_id = $1","order":"name"},"products":{"from":"products","where":"organisation_id = $1","order":"name"},"customers":{"from":"customers","where":"organisation_id = $1","order":"name"},"sales_orders":{"from":"sales_orders","where":"organisation_id = $1","order":"created_at DESC"},"invoices":{"from":"invoices","where":"organisation_id = $1","order":"invoice_number DESC"}} as const;
const workspaceQuery = "SELECT o.id, o.name, m.role FROM memberships m JOIN organisations o ON o.id = m.organisation_id WHERE m.auth_user_id = $1 ORDER BY o.name";
let remoteKeys: ReturnType<typeof createRemoteJWKSet> | undefined;

export default async function handler(req: any, res: any) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  const connection = process.env.DATABASE_URL;
  const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
  const issuerUrl = process.env.NEON_AUTH_ISSUER;
  if (!connection || !jwksUrl || !issuerUrl) return res.status(503).json({ error: "The secure data service is not configured for this environment." });
  const auth = String(req.headers.authorization || "");
  if (!auth.toLowerCase().startsWith("bearer ")) return res.status(401).json({ error: "Sign in is required." });
  let userId: string;
  try {
    remoteKeys ??= createRemoteJWKSet(new URL(jwksUrl));
    const issuer = new URL(issuerUrl).origin;
    const verified = await jwtVerify(auth.slice(7), remoteKeys, { issuer, audience: issuer, algorithms: ["EdDSA"] });
    if (typeof verified.payload.sub !== "string" || !verified.payload.sub) throw new Error("Missing subject");
    userId = verified.payload.sub;
  } catch {
    return res.status(401).json({ error: "Your session is invalid or has expired. Please sign in again." });
  }
  const sql = neon(connection);
  try {
    const action = String(req.query?.action || "list");
    if (action === "workspaces") {
      const rows = await sql.query(workspaceQuery, [userId]);
      return res.status(200).json({ workspaces: rows });
    }
    const workspaceId = String(req.headers["x-workspace-id"] || "");
    if (!workspaceId) return res.status(400).json({ error: "Select a workspace before accessing business data." });
    const membership = await sql.query("SELECT role FROM memberships WHERE auth_user_id = $1 AND organisation_id = $2 LIMIT 1", [userId, workspaceId]);
    if (!membership.length) return res.status(403).json({ error: "You do not have access to the selected workspace." });
    const resource = String(req.query?.resource || "");
    if (!Object.prototype.hasOwnProperty.call(resources, resource)) return res.status(400).json({ error: "Unknown data resource." });
    const definition = resources[resource as keyof typeof resources];
    const query = `SELECT * FROM ${definition.from} WHERE ${definition.where} ORDER BY ${definition.order} LIMIT 100`;
    const rows = await sql.query(query, [workspaceId]);
    return res.status(200).json({ workspaceId, resource, rows });
  } catch (error) {
    console.error("Workspace data request failed", error);
    return res.status(500).json({ error: "Unable to load workspace data." });
  }
}
