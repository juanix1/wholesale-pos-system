import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet, jwtVerify } from "jose";

const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
const issuer = process.env.NEON_AUTH_ISSUER;
const databaseUrl = process.env.DATABASE_URL;
const jwks = jwksUrl ? createRemoteJWKSet(new URL(jwksUrl)) : null;

export default async function handler(request: any, response: any) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return response.status(405).json({ error: "Method not allowed." });
  }
  const authorization = request.headers.authorization;
  const token = typeof authorization === "string" && authorization.startsWith("Bearer ")
    ? authorization.slice(7)
    : "";
  if (!token) return response.status(401).json({ error: "Authentication required." });
  if (!jwks || !issuer || !databaseUrl) return response.status(503).json({ error: "Workspace setup is not configured." });

  let userId: string;
  try {
    const verified = await jwtVerify(token, jwks, { issuer });
    if (typeof verified.payload.sub !== "string" || !verified.payload.sub) return response.status(401).json({ error: "Invalid session identity." });
    userId = verified.payload.sub;
  } catch {
    return response.status(401).json({ error: "Session is invalid or expired." });
  }

  const name = typeof request.body?.name === "string" ? request.body.name.trim() : "";
  if (name.length < 2 || name.length > 100) return response.status(400).json({ error: "Workspace name must be between 2 and 100 characters." });
  try {
    const sql = neon(databaseUrl);
    const created = await sql`WITH lock AS MATERIALIZED (SELECT pg_advisory_xact_lock(hashtextextended(${userId}, 0))), existing AS MATERIALIZED (SELECT m.id FROM public.memberships m CROSS JOIN lock WHERE m.auth_user_id = ${userId} LIMIT 1), new_scope AS (INSERT INTO public.organisations (name) SELECT ${name} WHERE NOT EXISTS (SELECT 1 FROM existing) RETURNING id), created AS (INSERT INTO public.memberships (organisation_id, auth_user_id, role) SELECT id, ${userId}, 'owner' FROM new_scope RETURNING id, organisation_id AS scope_id, role) SELECT * FROM created`;
    if (!created.length) return response.status(409).json({ error: "Your account already belongs to a workspace." });
    return response.status(201).json({ membership: created[0] });
  } catch {
    return response.status(503).json({ error: "Workspace could not be created. Please try again." });
  }
}
