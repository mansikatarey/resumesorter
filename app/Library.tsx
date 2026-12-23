"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, json, type Folder, type Resume } from "./App";

type Job = { key: string; name: string; state: "waiting" | "working" | "done" | "error"; note: string };
const MAX = 4 * 1024 * 1024;
const DONE: Record<string, string> = { added: "Added", updated: "Replaced the earlier version", attached: "Original file attached" };

export default function Library({ folders, refresh }: { folders: Folder[]; refresh: () => Promise<void> }) {
  const [folder, setFolder] = useState(0), [term, setTerm] = useState(""), [page, setPage] = useState(0);
  const [data, setData] = useState<{ resumes: Resume[]; total: number; pageSize: number } | null>(null), [err, setErr] = useState(""), [msg, setMsg] = useState("");
  const [target, setTarget] = useState(0), [newName, setNewName] = useState(""), [jobs, setJobs] = useState<Job[]>([]), [busy, setBusy] = useState(false), [drag, setDrag] = useState(false);
  const [open, setOpen] = useState<Resume | null>(null);
  const files = useRef<HTMLInputElement>(null), dir = useRef<HTMLInputElement>(null), imp = useRef<HTMLInputElement>(null);

  const load = useCallback(() => api(`/api/resumes?folder=${folder || ""}&q=${encodeURIComponent(term)}&page=${page}`).then((d) => { setData(d); setErr(""); }).catch((e) => setErr(e.message)), [folder, term, page]);
  useEffect(() => { const t = setTimeout(load, term ? 250 : 0); return () => clearTimeout(t); }, [load, term]);
  useEffect(() => { dir.current?.setAttribute("webkitdirectory", ""); }, []);
  const changed = () => Promise.all([load(), refresh()]);

  async function upload(list: File[], fromFolder = false) {
    const good = list.filter((f) => /\.(pdf|docx)$/i.test(f.name) && !f.name.startsWith("~$"));
    setErr(""); setMsg("");
    if (!good.length) return setErr("No PDF or Word (.docx) resumes were found in that selection.");
    let folderId = target;
    try {
      const name = target === -1 ? newName.trim() : fromFolder && !target ? good[0].webkitRelativePath.split("/")[0] : "";
      if (name) { folderId = (await api("/api/folders", json("POST", { name }))).id; setTarget(folderId); setNewName(""); }
    } catch (e: any) { return setErr(e.message); }
    if (folderId <= 0) return setErr("Choose which folder these go in, or name a new one.");
    const q: Job[] = good.map((f, i) => ({ key: Date.now() + "-" + i, name: f.name, state: "waiting", note: "Waiting" }));
    setJobs(q); setBusy(true);
    const set = (i: number, p: Partial<Job>) => setJobs((js) => js.map((j) => (j.key === q[i].key ? { ...j, ...p } : j)));
    let next = 0, ocrLine: Promise<unknown> = Promise.resolve();
    const lane = async () => {
      while (next < good.length) {
        const i = next++, f = good[i];
        try {
          if (f.size > MAX) throw new Error("Too large. The limit is 4 MB.");
          set(i, { state: "working", note: "Reading" });
          const send = (ocrText?: string) => { const fd = new FormData(); fd.set("file", f); fd.set("folderId", String(folderId)); if (ocrText) fd.set("ocrText", ocrText); return api("/api/resumes", { method: "POST", body: fd }); };
          let r;
          try { r = await send(); } catch (e: any) {
            if (e.code !== "needs_ocr") throw e;
            set(i, { note: "Scanned resume, reading the pages" });
            const text = ocrLine.then(async () => (await import("./ocr")).ocrPdf(f, (p, n) => set(i, { note: `Scanned resume, reading page ${p} of ${n}` })));
            ocrLine = text.catch(() => {});
            r = await send(await text);
          }
          set(i, { state: "done", note: r.status === "unchanged" ? `Already saved in ${r.folder}` : `${DONE[r.status]}: ${r.name}${r.missingContact ? ". No contact details found" : ""}` });
        } catch (e: any) { set(i, { state: "error", note: e.message }); }
      }
    };
    await Promise.all([lane(), lane(), lane()]);
    setBusy(false); changed();
  }

  async function importJson(f?: File) {
    if (!f) return; setErr(""); setMsg(""); setBusy(true);
    try {
      const all = JSON.parse(await f.text()).resumes; if (!Array.isArray(all)) throw 0;
      let added = 0, skipped = 0;
      for (let i = 0; i < all.length; i += 25) { const d = await api("/api/import", json("POST", { resumes: all.slice(i, i + 25) })); added += d.added; skipped += d.skipped; }
      setMsg(`${added} resumes imported${skipped ? `, ${skipped} already there` : ""}. Upload the original files too if you want them downloadable.`);
      await changed();
    } catch (e: any) { setErr(e?.message && !(e instanceof SyntaxError) ? e.message : "This does not look like a resumes.json file."); }
    setBusy(false);
  }
  async function rescan() {
    setBusy(true); setErr(""); let after: number | null = 0, n = 0;
    try { while (after !== null) { const d: any = await api("/api/reindex", json("POST", { after })); n += d.done; after = d.next; } setMsg(`Skills re-scanned for ${n} resumes.`); } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }

  const doneCount = jobs.filter((j) => j.state === "done" || j.state === "error").length;
  return (
    <main className="library">
      <section className={"drop" + (drag ? " over" : "")} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); if (!busy) upload([...e.dataTransfer.files]); }}>
        <div>
          <h1>Add resumes</h1>
          <p className="hint">Drop PDF or Word files here, up to 4 MB each. They are searchable and in the Excel file as soon as they finish.</p>
        </div>
        <div className="row">
          <label className="inline">Save to <select value={target} onChange={(e) => setTarget(+e.target.value)}><option value={0}>Choose a folder</option>{folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}<option value={-1}>New folder…</option></select></label>
          {target === -1 && <input aria-label="New folder name" placeholder="Folder name" value={newName} onChange={(e) => setNewName(e.target.value)} />}
          <button className="primary" disabled={busy} onClick={() => files.current?.click()}>Choose files</button>
          <button disabled={busy} onClick={() => dir.current?.click()}>Choose a whole folder</button>
        </div>
        <input ref={files} type="file" hidden multiple accept=".pdf,.docx" data-testid="files" onChange={(e) => { upload([...(e.target.files ?? [])]); e.target.value = ""; }} />
        <input ref={dir} type="file" hidden multiple data-testid="dir" onChange={(e) => { upload([...(e.target.files ?? [])], true); e.target.value = ""; }} />
        {jobs.length > 0 && <details className="jobs" open={busy || jobs.some((j) => j.state === "error") || jobs.length < 6}><summary>{doneCount} of {jobs.length} finished</summary><ul>{jobs.map((j) => <li key={j.key} className={j.state}><span>{j.name}</span><em>{j.note}</em></li>)}</ul></details>}
      </section>
      {err && <p className="alert" role="alert">{err}</p>}
      {msg && <p className="ok" role="status">{msg}</p>}

      <div className="tools">
        <input type="search" aria-label="Search by name, email or file" placeholder="Search by name, email or file" value={term} onChange={(e) => { setTerm(e.target.value); setPage(0); }} />
        <select aria-label="Folder" value={folder} onChange={(e) => { setFolder(+e.target.value); setPage(0); }}><option value={0}>All folders</option>{folders.map((f) => <option key={f.id} value={f.id}>{f.name} ({f.count})</option>)}</select>
        <a className="button" href={`/api/export?folder=${folder || ""}`}>Download Excel</a>
        <span className="grow" />
        <button className="link" disabled={busy} onClick={() => imp.current?.click()}>Import resumes.json</button>
        <button className="link" disabled={busy} onClick={rescan}>Re-scan skills</button>
        <input ref={imp} type="file" hidden accept=".json" data-testid="import" onChange={(e) => { importJson(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      <div className="tablewrap"><table>
        <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Top skills</th><th>Folder</th><th><span className="sr">Actions</span></th></tr></thead>
        <tbody>{data?.resumes.map((r) => (
          <tr key={r.id}>
            <td><b>{r.name}</b><small>{r.latest_role ?? r.headline}</small></td>
            <td>{r.phone ?? <span className="warn">Missing</span>}</td><td>{r.email ?? <span className="warn">Missing</span>}</td>
            <td className="skills">{r.top_skills.join(", ")}</td><td>{r.folder}</td>
            <td><button onClick={() => setOpen(r)} aria-label={`Edit ${r.name}`}>Edit</button></td>
          </tr>))}</tbody>
      </table>{data && !data.resumes.length && <p className="empty">{term || folder ? "Nothing matches that filter." : "No resumes yet. Add your first files above."}</p>}</div>
      {data && data.total > data.pageSize && <div className="row pager"><button disabled={!page} onClick={() => setPage(page - 1)}>Previous</button><span>{page * data.pageSize + 1}–{Math.min(data.total, (page + 1) * data.pageSize)} of {data.total}</span><button disabled={(page + 1) * data.pageSize >= data.total} onClick={() => setPage(page + 1)}>Next</button></div>}
      {open && <Edit r={open} folders={folders} close={() => setOpen(null)} saved={() => { setOpen(null); changed(); }} />}
    </main>
  );
}

const FIELDS: [keyof Resume, string][] = [["name", "Name"], ["phone", "Phone"], ["email", "Email"], ["linkedin", "LinkedIn"], ["location", "Location"], ["years", "Years of experience"], ["latest_role", "Most recent role"], ["employer", "Employer"], ["certifications", "Certifications"], ["clearance", "Security clearance"], ["education", "Education"]];

function Edit({ r, folders, close, saved }: { r: Resume; folders: Folder[]; close: () => void; saved: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [sure, setSure] = useState(false);
  useEffect(() => { ref.current?.showModal(); }, []);
  async function act(fn: () => Promise<unknown>) { setBusy(true); setErr(""); try { await fn(); saved(); } catch (e: any) { setErr(e.message); setBusy(false); } }
  return (
    <dialog ref={ref} onClose={close} aria-labelledby="edit-title">
      <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); act(() => api(`/api/resumes/${r.id}`, json("PATCH", { ...Object.fromEntries(FIELDS.map(([k]) => [k, f.get(k)])), notes: f.get("notes"), top_skills: String(f.get("top_skills")).split(","), folder_id: Number(f.get("folder_id")) }))); }}>
        <h2 id="edit-title">{r.name}</h2>
        <p className="hint">{r.file_name}{r.text_source === "ocr" && ". Read from a scan, so check the details."} {r.has_file && <a href={`/api/resumes/${r.id}/file`}>Download</a>}</p>
        <div className="grid">
          {FIELDS.map(([k, l]) => <label key={k}>{l}<input name={k} defaultValue={String(r[k] ?? "")} inputMode={k === "years" ? "numeric" : undefined} /></label>)}
          <label>Folder<select name="folder_id" defaultValue={r.folder_id}>{folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
          <label className="span">Top skills, separated by commas<input name="top_skills" defaultValue={r.top_skills.join(", ")} /></label>
          <label className="span">Notes<textarea name="notes" rows={3} defaultValue={r.notes ?? ""} /></label>
        </div>
        {err && <p className="alert" role="alert">{err}</p>}
        <div className="row">
          {sure ? <><button type="button" className="danger" disabled={busy} onClick={() => act(() => api(`/api/resumes/${r.id}`, { method: "DELETE" }))}>Delete permanently</button><button type="button" onClick={() => setSure(false)}>Keep</button></>
            : <button type="button" className="link danger" onClick={() => setSure(true)}>Delete resume</button>}
          <span className="grow" /><button type="button" onClick={() => ref.current?.close()}>Cancel</button><button className="primary" disabled={busy}>Save</button>
        </div>
      </form>
    </dialog>
  );
}
