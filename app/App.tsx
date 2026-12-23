"use client";
import { useCallback, useEffect, useState } from "react";
import Find from "./Find";
import Library from "./Library";

export type Folder = { id: number; name: string; count: number };
export type Resume = {
  id: number; folder_id: number; folder: string; file_name: string; text_source: string; has_file: boolean; name: string; headline: string | null; phone: string | null; email: string | null;
  linkedin: string | null; location: string | null; years: number | null; latest_role: string | null; employer: string | null; role_dates: string | null; top_skills: string[];
  certifications: string | null; education: string | null; clearance: string | null; notes: string | null; updated_at: string;
};

export async function api<T = any>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, init).catch(() => { throw new Error("Could not reach the server. Check your connection."); });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) { location.reload(); }
  if (!r.ok) throw Object.assign(new Error(r.status === 413 ? "This file is too large. The limit is 4 MB." : data.error ?? "Something went wrong."), { code: data.code });
  return data;
}
export const json = (method: string, body: unknown): RequestInit => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export default function App() {
  const [tab, setTab] = useState<"find" | "library">("find"), [folders, setFolders] = useState<Folder[] | null>(null), [err, setErr] = useState("");
  const load = useCallback(() => api("/api/folders").then((d) => { setFolders(d.folders); setErr(""); }).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);
  const total = folders?.reduce((n, f) => n + f.count, 0) ?? 0;
  return (
    <>
      <header className="bar">
        <strong>Resume Sorter</strong>
        <nav>
          <button aria-current={tab === "find" ? "page" : undefined} onClick={() => setTab("find")}>Find people</button>
          <button aria-current={tab === "library" ? "page" : undefined} onClick={() => setTab("library")}>Resumes{folders && <span className="count">{total}</span>}</button>
        </nav>
        <button className="quiet" onClick={() => api("/api/logout", { method: "POST" }).finally(() => location.reload())}>Sign out</button>
      </header>
      {err && <p className="alert wide" role="alert">{err} <button className="link" onClick={load}>Try again</button></p>}
      {folders && <>
        <div hidden={tab !== "find"}><Find folders={folders} total={total} openLibrary={() => setTab("library")} /></div>
        <div hidden={tab !== "library"}><Library folders={folders} refresh={load} /></div>
      </>}
    </>
  );
}
