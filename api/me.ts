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
  const token = typeof authorization === "string" && authorization.startsWith("Bearer ")
    ? authorization.slice(7)
    : "";
  if (!token) return response.status(401).json({ error: "Authentication required." });
  if (!jwks || !issuer || !databaseUrl) {
    return response.status(503).json({ error: "Secure workspace service is not configured." });
  }

  let userId: string;
  try {
    const verified = await jwtVerify(token, jwks, { issuer });
    if (typeof verified.payload.sub !== "string" || !verified.payload.sub) {
      return response.status(401).json({ error: "Invalid session identity." });
    }
    userId = verified.payload.sub;
  } catch {
    return response.status(401).json({ error: "Session is invalid or expired." });
  }

  try {
    const sql = neon(databaseUrl);
    const memberships = await sql`SELECT m.id, m.organisation_id AS scope_id, m.role, o.name AS workspace_name FROM public.memberships m JOIN public.organisations o ON o.id = m.organisation_id WHERE m.auth_user_id = ${userId} ORDER BY o.name LIMIT 50`;
    if (memberships.length === 0) {
      return response.status(403).json({ error: "Your account is verified, but it has not been added to a workspace yet." });
    }
    return response.status(200).json({ userId, memberships });
  } catch {
    return response.status(503).json({ error: "Workspace access could not be checked." });
  }
}
