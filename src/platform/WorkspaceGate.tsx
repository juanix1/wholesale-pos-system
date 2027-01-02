import { useEffect, useState, type FormEvent } from "react";
import { createWorkspace, listWorkspaceResource, listWorkspaces, type Workspace } from "./workspace-api";

type Props = { enabled: boolean; resource: string };
export default function WorkspaceGate({ enabled, resource }: Props) {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    listWorkspaces().then(({ workspaces: items }) => {
      if (!current) return;
      setWorkspaces(items);
      const saved = window.localStorage.getItem("workspace-selection");
      const valid = items.some((item) => item.id === saved);
      if (valid) setSelectedId(saved!);
      else if (items.length === 1) setSelectedId(items[0].id);
    }).catch((cause) => current && setError(cause instanceof Error ? cause.message : "Unable to load workspaces."));
    return () => { current = false; };
  }, [enabled]);
  useEffect(() => {
    if (!enabled || !selectedId) { setRows([]); return; }
    let current = true;
    setLoading(true); setError("");
    listWorkspaceResource(selectedId, resource).then(({ rows: data }) => current && setRows(data))
      .catch((cause) => current && setError(cause instanceof Error ? cause.message : "Unable to load records."))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [enabled, selectedId, resource]);
  function selectWorkspace(id: string) {
    setSelectedId(id);
    window.localStorage.setItem("workspace-selection", id);
  }
  async function submitWorkspace(event: FormEvent) {
    event.preventDefault(); setCreating(true); setError("");
    try {
      const result = await createWorkspace(workspaceName);
      const next = result.workspace;
      setWorkspaces((items) => [...items, next]);
      setWorkspaceName(""); selectWorkspace(next.id);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to create workspace."); }
    finally { setCreating(false); }
  }
  if (!enabled) return null;
  return <section className="panel workspace-live" aria-live="polite">
    <div className="panel-head"><div><p className="eyebrow">LIVE WORKSPACE DATA</p><h3>Connected business records</h3></div><span className="demo-label">Protected by your signed-in account</span></div>
    {workspaces.length > 0 ? <label className="workspace-picker">Selected workplace<select value={selectedId} onChange={(event) => selectWorkspace(event.target.value)}><option value="">Choose a workplace…</option>{workspaces.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.role}</option>)}</select></label> : <form className="workspace-create" onSubmit={submitWorkspace}><p>No workplace is linked to this account yet. Create the first workspace to begin.</p><label>Business or workspace name<input value={workspaceName} onChange={(event) => setWorkspaceName(event.target.value)} minLength={2} maxLength={120} required /></label><button disabled={creating}>{creating ? "Creating…" : "Create workspace"}</button></form>}
    {error && <p className="error" role="alert">{error}</p>}
    {selectedId && <div className="table-wrap"><p className="eyebrow">{resource.replaceAll("_", " ").toUpperCase()}</p>{loading ? <p className="muted">Loading records…</p> : rows.length ? <table><thead><tr>{Object.keys(rows[0]).slice(0,5).map((key) => <th key={key}>{key.replaceAll("_", " ").toUpperCase()}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={String(row.id ?? index)}>{Object.keys(rows[0]).slice(0,5).map((key) => <td key={key}>{String(row[key] ?? "—")}</td>)}</tr>)}</tbody></table> : <p className="muted">No records found in this workplace yet.</p>}</div>}
  </section>;
}
