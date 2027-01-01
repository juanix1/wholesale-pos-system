import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";

const apiDir = new URL("../api/", import.meta.url);
const publicRoutes = new Set(["me.ts", "create-workspace.ts", "health.ts", "public-menu.ts", "submit-qr-order.ts"]);

test("every protected API requires and verifies the selected workspace", async () => {
  const entries = await readdir(apiDir, { withFileTypes: true });
  const protectedRoutes = entries.filter(entry => entry.isFile() && entry.name.endsWith(".ts") && !publicRoutes.has(entry.name));
  assert.ok(protectedRoutes.length > 0, "protected API routes should be present");
  for (const route of protectedRoutes) {
    const source = await readFile(new URL(route.name, apiDir), "utf8");
    assert.match(source, /req\.headers\["x-workspace-id"\]/, `${route.name} must read the selected workspace from the request`);
    assert.doesNotMatch(source, /request\.headers\["x-workspace-id"\]/, `${route.name} must not reference an undefined request variable`);
    assert.match(source, /selectedWorkspaceId/, `${route.name} must validate the selected workspace`);
    assert.match(source, /public\.memberships/, `${route.name} must verify workspace membership`);
    assert.match(source, /(?:organisation_id|workspace_id)\s*=\s*\$\{selectedWorkspaceId\}/, `${route.name} must scope membership lookup to the selected workspace`);
  }
});
