import { guard } from "@/lib/auth";
import { q } from "@/lib/db";
import { detectSkills } from "@/lib/skills";

export const maxDuration = 60;

/** Re-reads skills after lib/skills.ts changes, 100 resumes per call. */
export const POST = guard(async (req) => {
  const after = Number((await req.json().catch(() => ({}))).after) || 0;
  const rows = await q(`select id, full_text from resumes where id > $1 order by id limit 100`, [after]);
  for (const r of rows) await q(`update resumes set skills = $1 where id = $2`, [detectSkills(r.full_text).map((s) => s.name), r.id]);
  return Response.json({ done: rows.length, next: rows.length === 100 ? rows[99].id : null });
});
