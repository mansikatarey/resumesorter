"use client";
import { useState } from "react";
export default function Login({ ready }: { ready: boolean }) {
  const [pw, setPw] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) }).catch(() => null);
    if (r?.ok) return location.reload();
    setErr((await r?.json().catch(() => null))?.error ?? "Could not reach the server."); setBusy(false);
  }
  return (
    <main className="login">
      <form onSubmit={go}>
        <h1>Resume Sorter</h1>
        {!ready && <p className="alert" role="alert">Set APP_PASSWORD (12 characters or more) in the Vercel project settings, then redeploy.</p>}
        <label htmlFor="pw">Team password</label>
        <input id="pw" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
        {err && <p className="alert" role="alert">{err}</p>}
        <button className="primary" disabled={busy || !pw}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </main>
  );
}
