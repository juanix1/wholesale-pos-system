import { authClient } from "./neon-auth";

export type Workspace = { id: string; name: string; role: string };

async function sessionToken(): Promise<string> {
  const result = await authClient.getSession();
  const token = result.data?.session?.token;
  if (!token) throw new Error("Your sign-in session has expired. Please sign in again.");
  return token;
}

async function request<T>(url: string, init: RequestInit = {}, workspaceId?: string): Promise<T> {
  const token = await sessionToken();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (workspaceId) headers.set("x-workspace-id", workspaceId);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(url, { ...init, headers, credentials: "same-origin" });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "The workspace request failed.");
  return payload as T;
}

export function listWorkspaces() {
  return request<{ workspaces: Workspace[] }>("/api/data?action=workspaces");
}

export function createWorkspace(name: string) {
  return request<{ workspace: Workspace }>("/api/data?action=create-workspace", {
    method: "POST", body: JSON.stringify({ name }),
  });
}

export function listWorkspaceResource<T = Record<string, unknown>>(workspaceId: string, resource: string) {
  return request<{ workspaceId: string; resource: string; rows: T[] }>(
    `/api/data?resource=${encodeURIComponent(resource)}`, {}, workspaceId,
  );
}
