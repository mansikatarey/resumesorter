import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const COOKIE = "rs_session";
const DAYS = 7;

export const passwordReady = () => (process.env.APP_PASSWORD ?? "").length >= 12;

// Signed with a key made from the password, so changing the password signs everyone out.
const sign = (v: string) => createHmac("sha256", createHash("sha256").update("resume-sorter:" + process.env.APP_PASSWORD).digest()).update(v).digest("base64url");
const same = (a: string, b: string) => {
  const x = createHash("sha256").update(a).digest(), y = createHash("sha256").update(b).digest();
  return timingSafeEqual(x, y);
};

export const checkPassword = (p: string) => passwordReady() && same(p, process.env.APP_PASSWORD!);
export function newSession() {
  const exp = String(Date.now() + DAYS * 864e5);
  return { value: `${exp}.${sign(exp)}`, maxAge: DAYS * 86400 };
}
export async function signedIn(): Promise<boolean> {
  if (!passwordReady()) return false;
  const [exp, sig] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  return !!exp && !!sig && same(sig, sign(exp)) && +exp > Date.now();
}

export const fail = (status: number, error: string, extra: object = {}) => Response.json({ error, ...extra }, { status });

/** Every data route goes through this: signed-in users only, and errors never leak details. */
export function guard<C>(fn: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    if (!(await signedIn())) return fail(401, "Please sign in again.");
    try {
      const res = await fn(req, ctx);
      res.headers.set("Cache-Control", "private, no-store");
      return res;
    } catch (e) {
      console.error(e instanceof Error ? e.message : "Unknown error");
      return fail(500, "Something went wrong on the server. Please try again.");
    }
  };
}
