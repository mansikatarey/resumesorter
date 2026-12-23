import { GTA, PLACES, PROVINCES } from "./extract";
import { SKILL_BY_NAME, findSkill, parseSkills, termRegex, type Hit } from "./skills";

export type Requirement = {
  kind: "skill" | "phrase" | "years" | "location";
  /** For skills, any one of these satisfies the requirement ("Azure or AWS"). */
  any: string[];
  must: boolean;
};
export type Evidence = {
  label: string; must: boolean; status: "strong" | "some" | "listed" | "missing" | "unknown"; note: string; snippet: string | null;
};
export type Scorable = { full_text: string; years: number | null; location: string | null };

export const reqLabel = (r: Requirement) =>
  r.kind === "years" ? `${r.any[0]}+ years of experience` : r.kind === "location" ? `Based in ${r.any.join(" or ")}` : r.any.join(" or ");

const NICE = /nice[\s-]to[\s-]have|asset\b|preferred|desirable|desired|bonus|a plus\b|considered a plus|optional|good to have|ideally/i;
const MUST = /must[\s-]have|mandatory|required|requirements|must\b|essential|minimum/i;
const STOP = new Set(("a an and the of to in on for with without or by from at as is are be been being will would should can could may must have has had having this that these those it its we you your our they their who which what need needs needed looking seeking want wants someone candidate candidates person people role position job team work working experience experienced years year strong good excellent solid proven ability able knowledge understanding skills skill including include includes such etc e.g i.e using use used well plus minimum least required requirement requirements preferred asset mandatory nice essential desired familiar familiarity hands-on demonstrated background expertise expert proficient proficiency senior junior intermediate other related relevant across within all any new more than based level about also not one two three certification certified certifications certificate know knows knowing great plus who degree bachelor bachelors university college equivalent field").split(" "));

const words = (s: string) => (s.toLowerCase().match(/[\p{L}\d][\p{L}\d+#.'\-]*/gu) ?? []).map((w) => w.replace(/[.'\-]+$/, ""));

export function parseRequirements(input: string): { requirements: Requirement[]; ignored: string[] } {
  const reqs: Requirement[] = [], ignored: string[] = [];
  const add = (r: Requirement) => {
    const key = (x: Requirement) => x.kind + x.any.map((a) => a.toLowerCase()).sort().join("|");
    const old = reqs.find((x) => key(x) === key(r));
    if (old) old.must ||= r.must; else reqs.push(r);
  };
  let niceSection = false, minYears = 0, yearsMust = false;
  const lines = input.replace(/\r/g, "").split(/\n|;|(?<=[a-z)])\.\s+(?=[A-Z])/).map((l) => l.replace(/^[\s•▪●◦*➢✓\-–]+/, "").trim()).filter(Boolean);

  for (const line of lines) {
    if (line.length < 45 && (/:$/.test(line) || words(line).filter((w) => !STOP.has(w)).length === 0)) {
      if (NICE.test(line)) { niceSection = true; continue; }
      if (MUST.test(line) || /:$/.test(line)) { niceSection = false; if (!parseSkills(line).length) continue; }
    }
    // "Python required, Tableau is an asset": judge each part by its own words.
    const parts = NICE.test(line) && MUST.test(line) ? line.split(/,|\bbut\b/) : [line];
    for (const part of parts) {
      const must = !(niceSection || NICE.test(part));
      let rest = part;
      const blank = (s: number, e: number) => { rest = rest.slice(0, s) + "\u0001".repeat(e - s) + rest.slice(e); };

      const yrs = [...part.matchAll(/(\d{1,2})\s*(?:\+|plus|or more)?\s*(?:-|–|to)?\s*(?:\d{1,2})?\s*\+?\s*(?:years?|yrs?)\b/gi)];
      for (const m of yrs) { if (+m[1] > minYears && +m[1] <= 40) { minYears = +m[1]; yearsMust = must; } blank(m.index!, m.index! + m[0].length); }

      const cities: string[] = [];
      for (const p of PLACES) for (const m of rest.matchAll(new RegExp(`(?<!\\p{L})${p.replace(/\./g, "\\.")}(?!\\p{L})`, "giu"))) { cities.push(p); blank(m.index!, m.index! + m[0].length); }
      for (const m of rest.matchAll(/\bGTA\b|greater toronto area/gi)) { cities.push("GTA"); blank(m.index!, m.index! + m[0].length); }
      for (const m of rest.matchAll(new RegExp(`(?<!\\p{L})(${Object.keys(PROVINCES).join("|")}|ON)(?!\\p{L})`, "gu" + "i"))) {
        if (m[1].length === 2 && m[1] !== "ON") continue;
        const org = /^\s+(?:public|government|provincial|ministry)/i.test(rest.slice(m.index! + m[0].length)); // an employer, not a place
        if (!cities.length && !org) cities.push(PROVINCES[m[1].toLowerCase()] ?? m[1]);
        blank(m.index!, m.index! + m[0].length);
      }
      if (cities.length) add({ kind: "location", any: [...new Set(cities)], must });

      const hits = parseSkills(rest);
      let run: Hit[] = [], hasOr = false;
      const flush = () => {
        // "Python, AWS or Azure": the choice only reaches back over skills of the same type.
        let from = run.length;
        if (hasOr) {
          const type = (h: Hit) => SKILL_BY_NAME.get(h.name.toLowerCase())?.group;
          from = run.length - 2;
          while (from > 0 && type(run[from - 1]) === type(run[from])) from--;
          add({ kind: "skill", any: [...new Set(run.slice(from).map((h) => h.name))], must });
        }
        for (const h of run.slice(0, from)) add({ kind: "skill", any: [h.name], must });
        run = []; hasOr = false;
      };
      for (const h of hits) {
        if (run.length) {
          const gap = rest.slice(run[run.length - 1].end, h.start).trim().toLowerCase();
          if (/^(,?\s*or|\/|and\/or)$/.test(gap)) hasOr = true;
          else if (gap !== "," || hasOr) flush();
        }
        run.push(h);
      }
      flush();
      for (const h of hits) blank(h.start, h.end);

      // Whatever is left: named products and acronyms, or a short phrase as written.
      const before = reqs.length;
      for (const seg of rest.split(/[,|()]|\band\b|\bor\b/i)) {
        const partial = seg.includes("\u0001"); // part of this phrase is already covered
        const kept = words(seg).filter((w) => !STOP.has(w) && !NICE.test(w) && !/^\d+$/.test(w));
        if (!kept.length) continue;
        const short = !partial && kept.length <= 4 && (words(part).length <= 9 || !hits.length && words(seg).length <= 6);
        const named = [...seg.matchAll(/(?<=\S\s+|^)(?:[A-Z][A-Za-z]*[A-Z0-9][A-Za-z0-9]*)(?:\s+[A-Z][A-Za-z0-9]+)*/g)].map((m) => m[0]).filter((n) => !STOP.has(n.toLowerCase()));
        // Capitalised names in an ordinary sentence, such as "experience with Murex".
        const w = part.split(/\s+/), sentence = w.length > 3 && w.filter((x) => /^[A-Z]/.test(x)).length < w.length * 0.5;
        if (sentence && !named.length) for (const m of seg.matchAll(/(?<=\s)[A-Z][a-z]{2,}(?:\s+[A-Z][a-z]+)*/g)) if (!STOP.has(m[0].toLowerCase()) && !MUST.test(m[0]) && part.indexOf(m[0]) > 0) named.push(m[0]);
        if (short) add({ kind: "phrase", any: [kept.join(" ")], must });
        else for (const n of named) add({ kind: "phrase", any: [n], must });
      }
      if (!hits.length && !yrs.length && !cities.length && reqs.length === before && words(part).length > 2) ignored.push(part);
    }
  }
  if (minYears) add({ kind: "years", any: [String(minYears)], must: yearsMust });
  return { requirements: reqs.slice(0, 60), ignored: ignored.slice(0, 20) };
}

const snippetAt = (text: string, s: number, e: number) => {
  let a = Math.max(0, s - 90), b = Math.min(text.length, e + 110);
  while (a > 0 && /\S/.test(text[a - 1])) a--;
  while (b < text.length && /\S/.test(text[b])) b++;
  return (a > 0 ? "… " : "") + text.slice(a, b).replace(/[\u25cf•▪➢✓]/g, " ").replace(/\s+/g, " ").trim() + (b < text.length ? " …" : "");
};

const EXP = /^\W*(?:(?:professional|work|career|relevant|employment|project|consulting)\s+)*(?:work\s+)?(?:experience|history|highlights)\b[^\n]{0,20}$/gim;

const loose = (w: string) => (w.length > 6 ? w.slice(0, -2) : w.length > 4 ? w.replace(/(es|s)$/, "") : w);

export function scoreResume(r: Scorable, reqs: Requirement[]): { score: number; missingMust: string[]; evidence: Evidence[] } {
  const text = r.full_text;
  // First "experience" heading that leaves most of the resume after it.
  // A full heading ("Work Experience") beats a bare "Experience", which can be a table column.
  const heads = [...text.matchAll(EXP)].filter((m) => m.index! < text.length * 0.7);
  const start = (heads.find((m) => /(professional|work|employment)\s+(\w+\s+)?(experience|history)/i.test(m[0])) ?? heads[0])?.index ?? -1;
  const recentEnd = start < 0 ? -1 : start + (text.length - start) * 0.35;
  let got = 0, total = 0;
  const evidence: Evidence[] = reqs.map((q) => {
    const w = q.must ? 3 : 1, label = reqLabel(q);
    const out = (status: Evidence["status"], value: number | null, note: string, snippet: string | null = null): Evidence => {
      if (value !== null) { total += w; got += w * value; }
      return { label, must: q.must, status, note, snippet };
    };
    if (q.kind === "years") {
      const need = +q.any[0];
      if (r.years == null) return out("unknown", null, "Years not stated in resume");
      return r.years >= need ? out("strong", 1, `Resume states ${r.years} years`) : out(r.years >= need * 0.7 ? "some" : "missing", r.years >= need * 0.7 ? 0.5 : 0, `Resume states ${r.years} years`);
    }
    if (q.kind === "location") {
      if (!r.location) return out("unknown", null, "Location not stated in resume");
      const loc = r.location.toLowerCase();
      const ok = q.any.some((p) => (p === "GTA" ? GTA.some((g) => loc.startsWith(g.toLowerCase())) : p.length === 2 ? r.location!.endsWith(p) : loc.startsWith(p.toLowerCase())));
      return ok ? out("strong", 1, r.location) : out("missing", 0, `Based in ${r.location}`);
    }
    let hits: Hit[] = [];
    for (const n of q.any) {
      const s = SKILL_BY_NAME.get(n.toLowerCase());
      hits.push(...(s ? findSkill(s, text) : [...text.matchAll(termRegex(n))].map((m) => ({ name: n, start: m.index!, end: m.index! + m[0].length }))));
    }
    if (!hits.length && q.kind === "phrase") {
      const toks = [...new Set(q.any.flatMap(words))];
      const found = toks.map((t) => text.search(new RegExp(`(?<![A-Za-z0-9])${loose(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i"))).filter((i) => i >= 0);
      if (toks.length > 1 && found.length === toks.length) return out("some", 0.5, "All the words appear, but not together", snippetAt(text, found[0], found[0] + 10));
      return out("missing", 0, "Not mentioned");
    }
    if (!hits.length) return out("missing", 0, "Not mentioned");
    hits = hits.sort((a, b) => a.start - b.start);
    const inWork = hits.filter((h) => start >= 0 && h.start > start), recent = inWork.filter((h) => h.start < recentEnd);
    const which = q.any.length > 1 ? `${[...new Set(hits.map((h) => h.name))].join(", ")}: ` : "";
    const count = new Set(hits.map((h) => h.start)).size, times = `${count} mention${count > 1 ? "s" : ""}`;
    const at = recent[0] ?? inWork[0] ?? hits[0], snip = snippetAt(text, at.start, at.end);
    if (recent.length) return out("strong", 1, `${which}${times}, including early in work history`, snip);
    if (inWork.length) return out("some", 0.8, `${which}${times}, including work history`, snip);
    return start < 0 ? out("some", 0.75, `${which}${times}`, snip) : out("listed", 0.6, `${which}${times}, outside work history`, snip);
  });
  return { score: total ? Math.round((100 * got) / total) : 0, missingMust: evidence.filter((e) => e.must && e.status === "missing").map((e) => e.label), evidence };
}

/** Validates requirements that come back from the browser after editing. */
export function checkRequirements(x: unknown): Requirement[] {
  if (!Array.isArray(x)) return [];
  return x.slice(0, 60).flatMap((r) => {
    if (!r || !["skill", "phrase", "years", "location"].includes(r.kind) || !Array.isArray(r.any)) return [];
    const any = r.any.filter((a: unknown) => typeof a === "string" && a.trim()).map((a: string) => a.trim().slice(0, 100)).slice(0, 15);
    return any.length && !(r.kind === "years" && !/^\d{1,2}$/.test(any[0])) ? [{ kind: r.kind, any, must: !!r.must } as Requirement] : [];
  });
}
