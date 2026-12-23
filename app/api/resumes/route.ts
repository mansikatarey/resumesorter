import { createHash } from "node:crypto";
import { fail, guard } from "@/lib/auth";
import { RESUME_COLUMNS, fileKey, q } from "@/lib/db";
import { BadFile, NeedsOcr, buildProfile, cleanText, fileToText } from "@/lib/extract";

export const maxDuration = 60;
const PAGE = 50;

export const GET = guard(async (req) => {
  const p = new URL(req.url).searchParams;
  const folder = Number(p.get("folder")) || null, term = (p.get("q") ?? "").trim().slice(0, 100), page = Math.max(0, Number(p.get("page")) || 0);
  const where = `where ($1::int is null or r.folder_id = $1) and ($2 = '' or r.name ilike '%' || $2 || '%' or r.email ilike '%' || $2 || '%' or r.file_name ilike '%' || $2 || '%')`;
  const args = [folder, term.replace(/[\\%_]/g, "\\$&")];
  const [rows, [{ n }]] = await Promise.all([
    q(`select ${RESUME_COLUMNS} from resumes r join folders f on f.id = r.folder_id ${where} order by r.updated_at desc, r.id desc limit ${PAGE} offset ${page * PAGE}`, args),
    q(`select count(*) as n from resumes r ${where}`, args),
  ]);
  return Response.json({ resumes: rows, total: n, pageSize: PAGE });
});

export const POST = guard(async (req) => {
  const form = await req.formData().catch(() => null);
  const file = form?.get("file"), folderId = Number(form?.get("folderId")), ocr = form?.get("ocrText");
  if (!(file instanceof File) || !folderId) return fail(400, "Choose a file and a folder.");
  const [folder] = await q(`select id, name from folders where id = $1`, [folderId]);
  if (!folder) return fail(400, "That folder no longer exists.");

  const buf = Buffer.from(await file.arrayBuffer());
  const sha = createHash("sha256").update(buf).digest("hex");
  const fileName = file.name.replace(/^.*[\\/]/, "").slice(0, 200), key = fileKey(fileName);

  const [dupe] = await q(`select r.id, r.name, f.name as folder from resumes r join folders f on f.id = r.folder_id where r.sha256 = $1 limit 1`, [sha]);
  if (dupe) return Response.json({ status: "unchanged", id: dupe.id, name: dupe.name, folder: dupe.folder });

  let text: string, type: string, source = "text";
  try { ({ text, type } = await fileToText(fileName, buf)); }
  catch (e) {
    if (e instanceof BadFile) return fail(422, e.message);
    if (!(e instanceof NeedsOcr)) throw e;
    if (typeof ocr !== "string") return fail(422, "This is a scanned resume.", { code: "needs_ocr" });
    text = cleanText(ocr); type = "pdf"; source = "ocr";
    if (text.replace(/\s/g, "").length < 100) return fail(422, "No readable text was found in this scan.");
  }

  // A record imported from the JSON file: attach the original and keep its reviewed details.
  const [pending] = await q(`update resumes set file = $1, sha256 = $2, file_name = $3, updated_at = now() where id = (select id from resumes where file_key = $4 and file is null limit 1) returning id, name`, [buf, sha, fileName, key]);
  if (pending) return Response.json({ status: "attached", id: pending.id, name: pending.name });

  const p = buildProfile(text, fileName);
  const vals = [folderId, fileName, key, type, sha, buf, source, text, p.name, p.headline, p.phone, p.email, p.linkedin, p.location, p.years, p.skills, p.top_skills, p.certifications, p.education, p.clearance];
  const cols = ["folder_id", "file_name", "file_key", "file_type", "sha256", "file", "text_source", "full_text", "name", "headline", "phone", "email", "linkedin", "location", "years", "skills", "top_skills", "certifications", "education", "clearance"];
  const [old] = await q(`select id from resumes where folder_id = $1 and file_key = $2`, [folderId, key]);
  if (old) {
    // Newer version of the same file. Details it does not contain keep their earlier value.
    const keep = new Set(["name", "headline", "phone", "email", "linkedin", "location", "years", "certifications", "education", "clearance"]);
    await q(`update resumes set ${cols.map((c, i) => `${c} = ${keep.has(c) ? `coalesce($${i + 1}, ${c})` : `$${i + 1}`}`).join(", ")}, updated_at = now() where id = $${cols.length + 1}`, [...vals, old.id]);
    return Response.json({ status: "updated", id: old.id, name: p.name });
  }
  const [row] = await q(`insert into resumes (${cols.join(", ")}) values (${cols.map((_, i) => `$${i + 1}`).join(", ")}) returning id`, vals);
  return Response.json({ status: "added", id: row.id, name: p.name, missingContact: !p.phone && !p.email });
});
