import { neon } from "@neondatabase/serverless";

export default async function handler(_request: any, response: any) {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    return response.status(503).json({ ok: false, error: "Database connection is not configured." });
  }
  try {
    const sql = neon(connectionString);
    const rows = await sql`select current_database() as database, now() as checked_at`;
    return response.status(200).json({ ok: true, database: rows[0]?.database, checkedAt: rows[0]?.checked_at });
  } catch {
    return response.status(503).json({ ok: false, error: "Database health check failed." });
  }
}
