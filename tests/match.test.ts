import assert from "node:assert/strict";
import { test } from "node:test";
import { buildProfile, normPhone } from "../lib/extract";
import { parseRequirements, reqLabel, scoreResume } from "../lib/match";

const labels = (t: string) => parseRequirements(t).requirements.map((r) => (r.must ? "must " : "nice ") + reqLabel(r));
const RESUME = `JANE Q SAMPLE
Senior Business Analyst
Toronto, ON | (416) 555-0123 | jane.sample@example.com
Summary
Business analyst with 12+ years of experience. Knows Java and Tableau.
Skills
Experience
SQL, Terraform
Work Experience
Example Bank, 2021 - Present
Wrote user stories and ran user acceptance testing for a Dynamics 365 rollout.
Earlier Co, 2012 - 2021
Reporting work, including dashboards and many other things over several years for a number of teams.
Built reports in SQL for finance.`;

test("reads must-haves, nice-to-haves, years and place", () => {
  assert.deepEqual(labels("Must have:\n- 8+ years of experience\n- UAT\n- Based in the GTA\nNice to have:\n- CBAP"),
    ["must UAT", "must Based in GTA", "nice CBAP", "must 8+ years of experience"]);
});
test("'or' makes a choice only between similar skills", () => assert.deepEqual(labels("python, aws or azure"), ["must AWS or Azure", "must Python"]));
test("similar names stay separate", () => {
  assert.deepEqual(labels("JavaScript"), ["must JavaScript"]);
  const { evidence } = scoreResume({ full_text: RESUME, years: 12, location: "Toronto, ON" }, parseRequirements("JavaScript, Java").requirements);
  assert.deepEqual(evidence.map((e) => e.status), ["missing", "listed"]);
});
test("reads names not in the skill list", () => assert.ok(labels("Looking for a consultant with Murex experience in our trading team").includes("must Murex")));
test("a table column called Experience is not work history", () => {
  const { evidence } = scoreResume({ full_text: RESUME, years: 12, location: null }, parseRequirements("Terraform, user stories, in Ottawa").requirements);
  const by = Object.fromEntries(evidence.map((e) => [e.label, e.status]));
  assert.equal(by["Terraform"], "listed"); assert.equal(by["User Stories"], "strong"); assert.equal(by["Based in Ottawa"], "unknown");
});
test("pulls contact details", () => {
  const p = buildProfile(RESUME, "BA_Jane-Sample.pdf");
  assert.equal(p.name, "Jane Q Sample"); assert.equal(p.phone, "416-555-0123"); assert.equal(p.email, "jane.sample@example.com"); assert.equal(p.years, 12); assert.equal(p.location, "Toronto, ON");
  assert.equal(normPhone("+14165550123"), "416-555-0123"); assert.equal(normPhone("2012 - 2018"), null);
});
