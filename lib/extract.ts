import { detectSkills, parseSkills } from "./skills";

export type Profile = {
  name: string; headline: string | null; phone: string | null; email: string | null; linkedin: string | null;
  location: string | null; years: number | null; skills: string[]; top_skills: string[];
  certifications: string | null; education: string | null; clearance: string | null;
};

export class NeedsOcr extends Error {}
export class BadFile extends Error {}

export async function fileToText(name: string, buf: Uint8Array): Promise<{ text: string; type: string }> {
  const head = Buffer.from(buf.slice(0, 5)).toString("latin1");
  let text = "", type = "";
  if (head.startsWith("%PDF")) {
    type = "pdf";
    const { getDocumentProxy } = await import("unpdf");
    try {
      const pdf = await getDocumentProxy(new Uint8Array(buf), { verbosity: 0 });
      const pages: string[] = [];
      // Contact details are sometimes typed on top of the PDF as a comment or text box.
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        pages.push(joinItems((await page.getTextContent()).items as Item[]));
        const notes = await page.getAnnotations();
        for (const a of notes) {
          const t = a.contentsObj?.str || (Array.isArray(a.textContent) ? a.textContent.join("\n") : "") || (typeof a.fieldValue === "string" ? a.fieldValue : "");
          if (t && !pages[i - 1].includes(t)) pages[i - 1] += `\n${t}`;
        }
      }
      text = pages.join("\n\n");
    } catch { throw new BadFile("This PDF could not be opened. It may be damaged or password protected."); }
  } else if (head.startsWith("PK") && /\.docx$/i.test(name)) {
    type = "docx";
    const mammoth = (await import("mammoth")).default;
    try { text = htmlToText((await mammoth.convertToHtml({ buffer: Buffer.from(buf) }, { convertImage: mammoth.images.imgElement(async () => ({ src: "" })) })).value); }
    catch { throw new BadFile("This Word file could not be opened."); }
  } else throw new BadFile("Only PDF and Word (.docx) resumes are supported.");
  text = cleanText(text);
  if (text.replace(/\s/g, "").length < 200) {
    if (type === "pdf") throw new NeedsOcr();
    throw new BadFile("No readable text was found in this file.");
  }
  return { text, type };
}

type Item = { str?: string; transform?: number[]; width?: number; height?: number; hasEOL?: boolean };
/** Rebuilds lines from positioned PDF text: a new height on the page means a new line. */
function joinItems(items: Item[]): string {
  let out = "", y: number | null = null, endX = 0;
  for (const it of items) {
    if (it.str === undefined || !it.transform) continue;
    const [, , , , x, ty] = it.transform, h = it.height || 10;
    if (it.str) {
      if (y !== null && Math.abs(ty - y) > h * 0.5) { if (!out.endsWith("\n")) out += "\n"; }
      else if (y !== null && x - endX > h * 0.15 && !/\s$/.test(out)) out += " ";
      out += it.str; y = ty; endX = x + (it.width ?? 0);
    }
    if (it.hasEOL && !out.endsWith("\n")) { out += "\n"; }
  }
  return out;
}

const htmlToText = (h: string) =>
  h.replace(/<(?:br|\/p|\/li|\/h\d|\/tr|\/table)\s*\/?>/gi, "\n").replace(/<\/td>/gi, " ").replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

export const cleanText = (t: string) =>
  t.replace(/\u0000/g, "").replace(/[\u00a0\t ]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 300_000);

export const PLACES = ["Toronto","Ottawa","Mississauga","Brampton","Hamilton","London","Markham","Vaughan","Oakville","Burlington","Oshawa","Kitchener","Waterloo","Guelph","Windsor","Barrie","Kingston","Richmond Hill","Ajax","Pickering","Whitby","Milton","Scarborough","Etobicoke","North York","Cambridge","Niagara Falls","Sudbury","Thunder Bay","Gatineau","Montreal","Montréal","Laval","Quebec City","Vancouver","Burnaby","Surrey","Richmond","Victoria","Calgary","Edmonton","Winnipeg","Regina","Saskatoon","Halifax","Fredericton","Moncton","Saint John","St. John's","Charlottetown"];
export const PROVINCES: Record<string, string> = { ontario: "ON", quebec: "QC", "québec": "QC", "british columbia": "BC", alberta: "AB", manitoba: "MB", saskatchewan: "SK", "nova scotia": "NS", "new brunswick": "NB" };
/** Greater Toronto Area, so a "GTA" requirement works. */
export const GTA = ["Toronto","Mississauga","Brampton","Markham","Vaughan","Oakville","Burlington","Oshawa","Richmond Hill","Ajax","Pickering","Whitby","Milton","Scarborough","Etobicoke","North York"];

export function normPhone(raw: string): string | null {
  let d = raw.replace(/\D/g, "");
  if (d.length === 11 && d[0] === "1") d = d.slice(1);
  if (d.length !== 10 || !/^[2-9]\d\d[2-9]/.test(d)) return null;
  return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
}

const titleCase = (s: string) =>
  s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s\-("'.])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : s;

const HEADINGS = /resume|curriculum|vitae|profile|summary|experience|education|skills|contact|page|certification|objective|analyst|architect|manager|developer|consultant|engineer|advisor/i;

export function fileStem(fileName: string) {
  return fileName.replace(/\.[^.]+$/, "").replace(/[_\-.,()]+/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/\s+/g, " ").trim();
}

function guessName(lines: string[], fileName: string): string {
  const stem = new Set(fileStem(fileName).toLowerCase().split(" ").filter((w) => w.length > 2 && !HEADINGS.test(w)));
  const ok = (l: string) => {
    const w = l.split(" ");
    return w.length >= 2 && w.length <= 6 && l.length <= 45 && /^[\p{L}\s.'’"“”()\-]+$/u.test(l) && !HEADINGS.test(l) && !parseSkills(l).length && w.every((x) => /^[("“]*\p{Lu}/u.test(x));
  };
  // A line can carry more than the name ("JANE DOE, MBA" or "Jane Doe | Toronto"), so test its first part too.
  const cands = lines.slice(0, 300).flatMap((l) => [l, l.split(/[,|•·]/)[0].trim()]).filter(ok);
  const overlap = (l: string) => l.toLowerCase().split(/[\s()"'\-.]+/).filter((w) => stem.has(w)).length;
  const best = cands.map((l) => ({ l, n: overlap(l) })).sort((a, b) => b.n - a.n)[0];
  if (best && best.n > 0) return titleCase(best.l.replace(/["“”]/g, ""));
  const early = lines.slice(0, 6).map((l) => l.split(/[,|•·]/)[0].trim()).find(ok);
  return titleCase(early ?? (fileStem(fileName).split(" ").filter((w) => !HEADINGS.test(w) && !/^([A-Z]{1,4}|Fed|Data|Cloud)$/.test(w)).join(" ") || fileStem(fileName)));
}

export function guessYears(text: string): number | null {
  const total = text.match(/total years of experience:?\s*(\d{1,2})/i);
  if (total) return +total[1];
  const found = [...text.slice(0, 4500).matchAll(/(\d{1,2})\s*(\+|plus)?\s*(?:years?|yrs?)\b['’]?(?!\s*(?:\d+\s*mo|program|old|contract|plan))/gi)]
    .map((m) => +m[1]).filter((n) => n >= 1 && n <= 45);
  return found.length ? Math.max(...found) : null;
}

export function buildProfile(text: string, fileName: string): Profile {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const top = text.slice(0, 2500);
  const email = text.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/i)?.[0].toLowerCase() ?? null;
  let phone: string | null = null;
  for (const m of text.matchAll(/(?<![\d.])(?:\+?1[\s.-]*)?\(?\d{3}\)?[\s.\-–]*\d{3}[\s.\-–]*\d{4}(?!\d)/g)) if ((phone = normPhone(m[0]))) break;
  const li = text.match(/(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[\w\-%]+/i)?.[0];

  let location: string | null = null;
  const place = new RegExp(`(?<![\\p{L}])(${PLACES.map((p) => p.replace(/[.]/g, "\\.")).join("|")})\\s*,?\\s*(ON|Ontario|QC|Quebec|Québec|BC|British Columbia|AB|Alberta|MB|Manitoba|SK|Saskatchewan|NS|Nova Scotia|NB|New Brunswick)\\b`, "iu");
  const contactLine = lines.find((l) => l.length < 200 && place.test(l) && (/@|\d{3}[\s.\-]\d{4}/.test(l) || /\b[A-Z]\d[A-Z] ?\d[A-Z]\d\b/.test(l)));
  const pm = top.slice(0, 1200).match(place) ?? contactLine?.match(place) ?? top.match(place);
  if (pm) location = `${titleCase(pm[1])}, ${PROVINCES[pm[2].toLowerCase()] ?? pm[2].toUpperCase()}`;

  const skills = detectSkills(text);
  const pick = (g: string) => skills.filter((s) => s.group === g).map((s) => s.name).join(", ") || null;
  const generic = new Set(["Roles", "Domains", "Certifications", "Clearances", "Languages"]);
  const name = guessName(lines, fileName);
  const headline = lines.slice(0, 14).map((l) => l.split(/\s*\|\s*/)[0]).find((l) =>
    l.length < 80 && l.includes(" ") && !/\bI\b|\d\+|certified .*(–|-) /.test(l) && !/\b(at|of|and|the|to|with|for)$|,$/i.test(l) && /architect|analyst|manager|developer|engineer|consultant|advisor|leader|scrum master|specialist|director/i.test(l) && !l.includes("@") && !/^[•▪●➢\-]/.test(l) && !/[.;]$/.test(l));
  const degrees = [...new Set(lines.filter((l) => l.length < 170 && !/^[•▪●➢]?\s*(led|managed|provided)/i.test(l) &&
    /\b(bachelor|master of|master[’']?s in|m\.?b\.?a\.?,|b\.?\s?sc\b|m\.?\s?sc\b|b\.?\s?tech|m\.?\s?tech|ph\.?d|diploma)/i.test(l)))];
  // Education normally sits after the opening summary, or it is the summary itself on short resumes.
  const education = degrees.slice(-3).map((d) => d.replace(/^[•▪●➢✓\-\s]+/, "")).join("; ") || null;

  return {
    name, headline: headline ? titleCase(headline.replace(/^[^\p{L}]+/u, "")) : null, phone, email,
    linkedin: li ? (li.startsWith("http") ? li : `https://${li}`) : null, location, years: guessYears(text),
    skills: skills.map((s) => s.name),
    top_skills: skills.filter((s) => !generic.has(s.group)).slice(0, 8).map((s) => s.name),
    certifications: pick("Certifications"), education, clearance: pick("Clearances"),
  };
}
