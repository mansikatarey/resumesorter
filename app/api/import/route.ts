import { fail, guard } from "@/lib/auth";
import { fileKey, folderByName, q } from "@/lib/db";
import { cleanText } from "@/lib/extract";
import { detectSkills } from "@/lib/skills";

export const maxDuration = 60;
const s = (v: unknown, n = 2000) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);

/** Loads resumes.json, keeping its reviewed details. Its category becomes the folder. */
export const POST = guard(async (req) => {
  const body = await req.json().catch(() => null);
  if (!Array.isArray(body?.resumes)) return fail(400, "This does not look like a resumes.json file.");
  let added = 0, skipped = 0;
  for (const r of body.resumes.slice(0, 5000)) {
    const text = s(r?.full_text, 300_000), file = s(r?.file_name, 200), name = s(r?.name, 200);
    if (!text || !file || !name || (await q(`select 1 from resumes where file_key = $1 limit 1`, [fileKey(file)])).length) { skipped++; continue; }
    const folder = await folderByName(s(r.category, 80) ?? "Imported");
    const y = String(r.years_experience ?? "").match(/^\d{1,2}/), clean = cleanText(text);
    const li = s(r.linkedin, 300);
    await q(`insert into resumes (folder_id, file_name, file_key, file_type, text_source, full_text, name, headline, phone, email, linkedin, location, years, latest_role, employer, role_dates, skills, top_skills, certifications, education, clearance, notes)
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)`,
      [folder, file, fileKey(file), s(r.file_type, 10) ?? "pdf", /ocr/i.test(r.text_source ?? "") ? "ocr" : "text", clean, name, s(r.headline), s(r.phone, 40), s(r.email, 200), li && /^https?:\/\//i.test(li) ? li : null,
       s(r.location)?.replace(/\s*\(.*\)$/, "") ?? null, y ? +y[0] : null, s(r.latest_role), s(r.employer), s(r.role_dates), detectSkills(clean).map((k) => k.name),
       Array.isArray(r.top_skills) ? r.top_skills.filter((k: unknown) => typeof k === "string").slice(0, 20) : [], s(r.certifications), s(r.education), s(r.security_clearance), s(r.notes)]);
    added++;
  }
  return Response.json({ added, skipped });
});
