"use client";
import { useState } from "react";
import type { Evidence, Requirement } from "@/lib/match";
import { api, json, type Folder, type Resume } from "./App";

type Person = Resume & { score: number; missingMust: string[]; evidence: Evidence[]; otherFiles: string[] };
type Result = { requirements: Requirement[]; ignored?: string[]; searched: number; results: Person[] };

const label = (r: Requirement) => (r.kind === "years" ? `${r.any[0]}+ years` : r.kind === "location" ? `In ${r.any.join(" or ")}` : r.any.join(" or "));
const STATUS: Record<Evidence["status"], string> = { strong: "Strong", some: "Good", listed: "Listed only", missing: "Missing", unknown: "Not stated" };

export default function Find({ folders, total, openLibrary }: { folders: Folder[]; total: number; openLibrary: () => void }) {
  const [text, setText] = useState(""), [picked, setPicked] = useState<number[]>([]), [limit, setLimit] = useState(8);
  const [res, setRes] = useState<Result | null>(null), [reqs, setReqs] = useState<Requirement[]>([]), [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [extra, setExtra] = useState("");

  async function run(body: object) {
    setBusy(true); setErr("");
    try {
      const d = await api<Result>("/api/search", json("POST", { folderIds: picked, limit, ...body }));
      setRes((old) => ({ ...d, ignored: d.ignored ?? old?.ignored })); setReqs(d.requirements); setDirty(false);
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }
  const edit = (next: Requirement[]) => { setReqs(next); setDirty(true); };
  const toggle = (id: number) => { setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])); if (res) setDirty(true); };

  return (
    <main className="find">
      <form className="ask" onSubmit={(e) => { e.preventDefault(); run({ text }); }}>
        <label htmlFor="req"><h1>Who are you looking for?</h1></label>
        <textarea id="req" rows={9} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Paste a job posting, or type what you need:\n\nSenior business analyst, 8+ years, in the GTA\nDynamics 365 or Salesforce, UAT, user stories\nNice to have: CBAP, Power BI"} />
        <fieldset>
          <legend>Search in</legend>
          <div className="chips">
            <button type="button" className="chip" aria-pressed={!picked.length} onClick={() => { setPicked([]); if (res) setDirty(true); }}>All folders</button>
            {folders.map((f) => <button type="button" key={f.id} className="chip" aria-pressed={picked.includes(f.id)} onClick={() => toggle(f.id)}>{f.name} <span>{f.count}</span></button>)}
          </div>
        </fieldset>
        <div className="row">
          <label className="inline">Show up to <select value={limit} onChange={(e) => { setLimit(+e.target.value); if (res) setDirty(true); }}>{[5, 6, 7, 8, 15].map((n) => <option key={n}>{n}</option>)}</select> people</label>
          <button className="primary" disabled={busy || !text.trim() || !total}>{busy ? "Searching…" : "Find matches"}</button>
        </div>
        {!total && <p className="hint">There are no resumes yet. <button type="button" className="link" onClick={openLibrary}>Add some first</button></p>}
        {err && <p className="alert" role="alert">{err}</p>}

        {res && <section className="checks">
          <h2>What was checked</h2>
          <p className="hint">Must-haves count three times as much. Select a requirement to switch it.</p>
          <ul>{reqs.map((r, i) => (
            <li key={label(r) + i} className={r.must ? "must" : ""}>
              <button type="button" onClick={() => edit(reqs.map((x, j) => (j === i ? { ...x, must: !x.must } : x)))}><span>{label(r)}</span><em>{r.must ? "Must" : "Nice"}</em></button>
              <button type="button" className="x" aria-label={`Remove ${label(r)}`} onClick={() => edit(reqs.filter((_, j) => j !== i))}>×</button>
            </li>))}</ul>
          <div className="row">
            <input aria-label="Add a requirement" placeholder="Add a skill or phrase" value={extra} onChange={(e) => setExtra(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (extra.trim()) { edit([...reqs, { kind: "phrase", any: [extra.trim()], must: true }]); setExtra(""); } } }} />
            <button type="button" disabled={!extra.trim()} onClick={() => { edit([...reqs, { kind: "phrase", any: [extra.trim()], must: true }]); setExtra(""); }}>Add</button>
          </div>
          {dirty && <button type="button" className="primary full" disabled={busy || !reqs.length} onClick={() => run({ requirements: reqs })}>Update results</button>}
          {!!res.ignored?.length && <details><summary>{res.ignored.length} line{res.ignored.length > 1 ? "s" : ""} not used</summary><ul className="ignored">{res.ignored.map((l, i) => <li key={i}>{l}</li>)}</ul></details>}
        </section>}
      </form>

      <section className={"results" + (dirty ? " stale" : "")} aria-live="polite">
        {!res && <div className="empty"><p>Matches appear here with contact details and the resume lines that support each one.</p></div>}
        {res && <p className="summary">{res.results.length ? `${res.results.length} ${res.results.length === 1 ? "person" : "people"} to consider` : "No one matched well enough to suggest"} from {res.searched} resume{res.searched === 1 ? "" : "s"}{res.results.length > 0 && res.results.length < limit ? ". The rest were weak matches." : ""}</p>}
        {res?.results.map((p, i) => <Card key={p.id} p={p} rank={i + 1} />)}
      </section>
    </main>
  );
}

function Card({ p, rank }: { p: Person; rank: number }) {
  const [copied, setCopied] = useState(false);
  const role = [p.latest_role ?? p.headline, p.employer].filter(Boolean).join(", ");
  const contact = [p.phone, p.email].filter(Boolean).join("  ");
  return (
    <article className="card">
      <div className="top">
        <span className="rank" aria-label={`Rank ${rank}`}>{rank}</span>
        <div className="who">
          <h3>{p.name}</h3>
          {role && <p>{role}</p>}
          <p className="meta">{[p.location, p.years != null && `${p.years} years`, p.clearance, p.folder].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="score"><b>{p.score}%</b><span>match</span></div>
      </div>
      <div className="contact">
        {p.phone && <a href={`tel:${p.phone}`}>{p.phone}</a>}
        {p.email && <a href={`mailto:${p.email}`}>{p.email}</a>}
        {p.linkedin && <a href={p.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}
        {!contact && <span className="warn">No phone or email in this resume</span>}
        {contact && <button className="link" onClick={() => navigator.clipboard.writeText(`${p.name}  ${contact}`).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}>{copied ? "Copied" : "Copy"}</button>}
        {p.has_file && <a href={`/api/resumes/${p.id}/file`}>Download resume</a>}
      </div>
      <div className="strip" aria-hidden="true">{p.evidence.map((e, i) => <i key={i} className={e.status} style={{ flexGrow: e.must ? 3 : 1 }} title={`${e.label}: ${STATUS[e.status]}`} />)}</div>
      {p.missingMust.length > 0 && <p className="miss"><b>Not found:</b> {p.missingMust.join(", ")}</p>}
      {p.notes && <p className="note">{p.notes}</p>}
      {p.otherFiles.length > 0 && <p className="note">Also on file for this person: {p.otherFiles.join(", ")}</p>}
      <details><summary>Why this match</summary>
        <dl>{p.evidence.map((e, i) => <div key={i} className={e.status}><dt>{e.label}{!e.must && <small> nice to have</small>}</dt><dd><b>{STATUS[e.status]}</b> {e.note}{e.snippet && <q>{e.snippet}</q>}</dd></div>)}</dl>
      </details>
    </article>
  );
}
