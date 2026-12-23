import { fail, guard } from "@/lib/auth";
import { q } from "@/lib/db";

export const GET = guard<{ params: Promise<{ id: string }> }>(async (_req, { params }) => {
  const id = Number((await params).id);
  const [r] = Number.isInteger(id) ? await q(`select file, file_name, file_type from resumes where id = $1`, [id]) : [];
  if (!r?.file) return fail(404, "The original file has not been uploaded.");
  return new Response(new Uint8Array(r.file), { headers: {
    "Content-Type": r.file_type === "pdf" ? "application/pdf" : "application/octet-stream",
    "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(r.file_name).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16))}`,
  } });
});
