import { Pool, types } from "pg";

types.setTypeParser(20, Number); // bigint counts

const g = globalThis as unknown as { _pool?: Pool; _ready?: Promise<void> };

export function pool(): Pool {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return (g._pool ??= new Pool({ connectionString: url, max: 5, idleTimeoutMillis: 10_000 }));
}

const SCHEMA = `
create table if not exists folders (
  id serial primary key, name text not null, created_at timestamptz not null default now());
create unique index if not exists folders_name on folders (lower(name));
create table if not exists resumes (
  id serial primary key,
  folder_id int not null references folders(id),
  file_name text not null, file_key text not null, file_type text not null, sha256 text, file bytea,
  text_source text not null default 'text', full_text text not null,
  name text not null, headline text, phone text, email text, linkedin text, location text, years int,
  latest_role text, employer text, role_dates text,
  skills text[] not null default '{}', top_skills text[] not null default '{}',
  certifications text, education text, clearance text, notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  tsv tsvector generated always as (to_tsvector('english', full_text)) stored);
create index if not exists resumes_folder on resumes (folder_id);
create index if not exists resumes_key on resumes (file_key);
create index if not exists resumes_sha on resumes (sha256);
create index if not exists resumes_skills on resumes using gin (skills);
create index if not exists resumes_tsv on resumes using gin (tsv);
create table if not exists login_failures (ip text not null, at timestamptz not null default now());
`;

/** Creates the tables on first use, so there is no separate migration step. */
async function ready() {
  g._ready ??= (async () => {
    const c = await pool().connect();
    try {
      await c.query("begin");
      await c.query("select pg_advisory_xact_lock(724519)");
      await c.query(SCHEMA);
      await c.query("commit");
    } catch (e) { await c.query("rollback").catch(() => {}); throw e; } finally { c.release(); }
  })().catch((e) => { g._ready = undefined; throw e; });
  return g._ready;
}

export async function q<T = any>(sql: string, params: unknown[] = []): Promise<T[]> {
  await ready();
  return (await pool().query(sql, params)).rows as T[];
}

/** Compares file names loosely, since browsers and mail tools swap spaces, "&" and "_". */
export const fileKey = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, "");

export async function folderByName(name: string): Promise<number> {
  const n = name.trim().slice(0, 80);
  const [row] = await q(`insert into folders (name) values ($1) on conflict (lower(name)) do update set name = folders.name returning id`, [n]);
  return row.id;
}

export const RESUME_COLUMNS = `r.id, r.folder_id, f.name as folder, r.file_name, r.text_source, r.file is not null as has_file, r.name, r.headline, r.phone, r.email,
  r.linkedin, r.location, r.years, r.latest_role, r.employer, r.role_dates, r.top_skills, r.certifications, r.education, r.clearance, r.notes, r.updated_at`;
