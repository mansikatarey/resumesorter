import { fail, guard } from "@/lib/auth";
import { RESUME_COLUMNS, q } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };
const TEXT = ["name", "headline", "phone", "email", "linkedin", "location", "latest_role", "employer", "role_dates", "certifications", "education", "clearance", "notes"];

export const PATCH = guard<Ctx>(async (req, { params }) => {
  const id = Number((await params).id), body = await req.json().catch(() => null);
  if (!Number.isInteger(id) || !body || typeof body !== "object") return fail(400, "Nothing to save.");
  const set: string[] = [], vals: unknown[] = [];
  const put = (c: string, v: unknown) => { vals.push(v); set.push(`${c} = $${vals.length}`); };
  for (const c of TEXT) if (typeof body[c] === "string") {
    const v = body[c].trim().slice(0, 2000) || null;
    if (c === "name" && !v) return fail(400, "A name is needed.");
    if (c === "linkedin" && v && !/^https?:\/\//i.test(v)) return fail(400, "The LinkedIn link should start with https://");
    put(c, v);
  }
  if ("years" in body) { const y = body.years === "" || body.years === null ? null : Number(body.years); if (y !== null && !(Number.isInteger(y) && y >= 0 && y <= 70)) return fail(400, "Years should be a whole number."); put("years", y); }
  if (Array.isArray(body.top_skills)) put("top_skills", body.top_skills.filter((s: unknown) => typeof s === "string" && s.trim()).map((s: string) => s.trim().slice(0, 60)).slice(0, 20));
  if (Number.isInteger(body.folder_id)) {
    if (!(await q(`select 1 from folders where id = $1`, [body.folder_id])).length) return fail(400, "That folder no longer exists.");
    put("folder_id", body.folder_id);
  }
  if (!set.length) return fail(400, "Nothing to save.");
  await q(`update resumes set ${set.join(", ")}, updated_at = now() where id = $${vals.length + 1}`, [...vals, id]);
  const [row] = await q(`select ${RESUME_COLUMNS} from resumes r join folders f on f.id = r.folder_id where r.id = $1`, [id]);
  return row ? Response.json({ resume: row }) : fail(404, "That resume was deleted.");
});

export const DELETE = guard<Ctx>(async (_req, { params }) => {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return fail(400, "Unknown resume.");
  await q(`delete from resumes where id = $1`, [id]);
  return Response.json({ ok: true });
});
