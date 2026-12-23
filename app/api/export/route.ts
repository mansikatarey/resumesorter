import writeExcelFile from "write-excel-file/node";
import { guard } from "@/lib/auth";
import { RESUME_COLUMNS, q } from "@/lib/db";

export const maxDuration = 60;

const COLS: [string, number, (r: any) => string | number | null][] = [
  ["ID", 6, (r) => r.id], ["Name", 25, (r) => r.name], ["Folder", 14, (r) => r.folder], ["Phone", 16, (r) => r.phone], ["Email", 34, (r) => r.email],
  ["Top skills", 46, (r) => r.top_skills.join(", ")], ["Headline", 32, (r) => r.headline], ["Most recent role", 32, (r) => r.latest_role], ["Employer", 28, (r) => r.employer],
  ["Role dates", 20, (r) => r.role_dates], ["Location", 18, (r) => r.location], ["Experience (years)", 12, (r) => r.years], ["Certifications", 40, (r) => r.certifications],
  ["Education", 44, (r) => r.education], ["Security clearance", 22, (r) => r.clearance], ["LinkedIn", 34, (r) => r.linkedin], ["Notes", 40, (r) => r.notes],
  ["Resume file", 40, (r) => r.file_name], ["Last updated", 13, (r) => r.updated_at.toISOString().slice(0, 10)],
];

/** Built from the database on every download, so it always includes the latest uploads and edits. */
export const GET = guard(async (req) => {
  const folder = Number(new URL(req.url).searchParams.get("folder")) || null;
  const rows = await q(`select ${RESUME_COLUMNS} from resumes r join folders f on f.id = r.folder_id where $1::int is null or r.folder_id = $1 order by lower(r.name)`, [folder]);
  const header = COLS.map(([value]) => ({ value, type: String, fontWeight: "bold" as const, textColor: "#FFFFFF", backgroundColor: "#1F3864", wrap: true, alignVertical: "center" as const }));
  const data = rows.map((r) => COLS.map(([title, , get]) => {
    const v = get(r), base = { wrap: true, alignVertical: "top" as const, align: "left" as const };
    if ((title === "Phone" || title === "Email") && !v) return { ...base, value: "Missing", type: String, backgroundColor: "#FFF2CC" };
    if (v === null || v === "") return null;
    return typeof v === "number" ? { ...base, value: v, type: Number } : { ...base, value: String(v).slice(0, 32000), type: String };
  }));
  const buf = await writeExcelFile([header, ...data] as any, { sheet: "Candidates", columns: COLS.map(([, width]) => ({ width })), autoFilter: { from: { row: 1, column: 1 }, to: { row: data.length + 1, column: COLS.length } }, stickyRowsCount: 1, stickyColumnsCount: 2, fontFamily: "Arial", fontSize: 10 } as any).toBuffer();
  return new Response(new Uint8Array(buf), { headers: {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="candidates-${new Date().toISOString().slice(0, 10)}.xlsx"`,
  } });
});
