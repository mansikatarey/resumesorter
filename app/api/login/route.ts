import { cookies } from "next/headers";
import { COOKIE, checkPassword, fail, newSession, passwordReady } from "@/lib/auth";
import { q } from "@/lib/db";

export async function POST(req: Request) {
  if (!passwordReady()) return fail(503, "Set APP_PASSWORD (12 characters or more) in the Vercel project settings, then redeploy.");
  try {
    const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim().slice(0, 64);
    const [{ n }] = await q(`select count(*) as n from login_failures where ip = $1 and at > now() - interval '15 minutes'`, [ip]);
    if (n >= 10) return fail(429, "Too many attempts. Wait 15 minutes and try again.");
    const body = await req.json().catch(() => ({}));
    if (typeof body.password !== "string" || !checkPassword(body.password)) {
      await q(`insert into login_failures (ip) values ($1)`, [ip]);
      await q(`delete from login_failures where at < now() - interval '1 day'`);
      return fail(401, "That password is not right.");
    }
  } catch (e) {
    console.error(e instanceof Error ? e.message : "login error");
    return fail(500, "The database could not be reached. Check that DATABASE_URL is set.");
  }
  const s = newSession();
  (await cookies()).set(COOKIE, s.value, { httpOnly: true, secure: process.env.NODE_ENV === "production" && !process.env.ALLOW_HTTP, sameSite: "strict", path: "/", maxAge: s.maxAge });
  return Response.json({ ok: true });
}
