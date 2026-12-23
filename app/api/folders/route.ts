import { fail, guard } from "@/lib/auth";
import { folderByName, q } from "@/lib/db";

export const GET = guard(async () =>
  Response.json({ folders: await q(`select f.id, f.name, count(r.id) as count from folders f left join resumes r on r.folder_id = f.id group by f.id order by lower(f.name)`) }));

export const POST = guard(async (req) => {
  const { name } = await req.json().catch(() => ({}));
  if (typeof name !== "string" || !name.trim()) return fail(400, "Give the folder a name.");
  return Response.json({ id: await folderByName(name) });
});
