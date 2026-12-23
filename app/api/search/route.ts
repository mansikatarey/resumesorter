import { fail, guard } from "@/lib/auth";
import { RESUME_COLUMNS, q } from "@/lib/db";
import { checkRequirements, parseRequirements, scoreResume } from "@/lib/match";
import { SKILL_BY_NAME } from "@/lib/skills";

export const maxDuration = 30;
const SHORTLIST = 80;

export const POST = guard(async (req) => {
  const body = await req.json().catch(() => ({}));
  const text = typeof body.text === "string" ? body.text.slice(0, 20_000) : "";
  const parsed = parseRequirements(text);
  const reqs = body.requirements ? checkRequirements(body.requirements) : parsed.requirements;
  if (!reqs.length) return fail(400, "No requirements found. Name the skills, tools, certifications or years of experience you need.");
  const folders = (Array.isArray(body.folderIds) ? body.folderIds : []).filter(Number.isInteger);
  const limit = Math.min(20, Math.max(1, Number(body.limit) || 8));

  // Step 1: the database ranks every resume by a quick weighted check.
  const vals: unknown[] = [folders], parts: string[] = [];
  const v = (x: unknown) => `$${vals.push(x)}`;
  for (const r of reqs) {
    const w = r.must ? 3 : 1;
    if (r.kind === "years") parts.push(`case when r.years >= ${v(+r.any[0])}::int then ${w} else 0 end`);
    if (r.kind === "skill" || r.kind === "phrase") {
      const known = r.any.map((a) => SKILL_BY_NAME.get(a.toLowerCase())?.name).filter(Boolean), other = r.any.filter((a) => !SKILL_BY_NAME.has(a.toLowerCase()));
      const tests = [known.length ? `r.skills && ${v(known)}::text[]` : "", ...other.map((a) => `r.tsv @@ plainto_tsquery('english', ${v(a)}::text)`)].filter(Boolean);
      parts.push(`case when ${tests.join(" or ")} then ${w} else 0 end`);
    }
  }
  const rows = await q(`select ${RESUME_COLUMNS}, r.full_text, count(*) over () as searched from resumes r join folders f on f.id = r.folder_id
    where cardinality($1::int[]) = 0 or r.folder_id = any($1::int[])
    order by ${parts.length ? parts.join(" + ") : "0"} desc, r.updated_at desc limit ${SHORTLIST}`, vals);

  // Step 2: the shortlist is read closely, looking at where each skill appears.
  const scored = rows.map((r) => ({ r, ...scoreResume(r, reqs) })).sort((a, b) => b.score - a.score || a.missingMust.length - b.missingMust.length || a.r.id - b.r.id);

  // Two resumes with the same email or phone are one person: keep the better match.
  const seen = new Map<string, any>(), people: any[] = [];
  for (const s of scored) {
    const keys = [s.r.email && "e" + s.r.email.toLowerCase(), s.r.phone && "p" + s.r.phone.replace(/\D/g, "").slice(-10)].filter(Boolean) as string[];
    const first = keys.map((k) => seen.get(k)).find(Boolean);
    if (first) { first.otherFiles.push(s.r.file_name); continue; }
    const { full_text, searched, ...resume } = s.r;
    const person = { ...resume, score: s.score, missingMust: s.missingMust, evidence: s.evidence, otherFiles: [] as string[] };
    keys.forEach((k) => seen.set(k, person));
    people.push(person);
  }
  return Response.json({ requirements: reqs, ignored: body.requirements ? undefined : parsed.ignored, searched: rows[0]?.searched ?? 0, results: people.filter((p) => p.score >= 30).slice(0, limit) });
});
