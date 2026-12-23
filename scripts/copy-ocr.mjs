// Copies the OCR engine into /public so scanned resumes are read in the
// user's browser from this site, with nothing loaded from other servers.
import { cpSync, mkdirSync, readdirSync } from "node:fs";
const out = "public/ocr";
mkdirSync(`${out}/core`, { recursive: true });
cpSync("node_modules/tesseract.js/dist/worker.min.js", `${out}/worker.min.js`);
for (const f of readdirSync("node_modules/tesseract.js-core"))
  if (/lstm\.wasm(\.js)?$/.test(f)) cpSync(`node_modules/tesseract.js-core/${f}`, `${out}/core/${f}`);
cpSync("node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", `${out}/eng.traineddata.gz`);
cpSync("node_modules/pdfjs-dist/build/pdf.worker.min.mjs", `${out}/pdf.worker.min.mjs`);
