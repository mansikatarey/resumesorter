/** Reads a scanned PDF inside the browser. Nothing is sent to an outside service. */
export async function ocrPdf(file: File, onPage: (page: number, of: number) => void): Promise<string> {
  const [pdfjs, { createWorker, PSM }] = await Promise.all([import("pdfjs-dist"), import("tesseract.js")]);
  pdfjs.GlobalWorkerOptions.workerSrc = "/ocr/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  const worker = await createWorker("eng", 1, { workerPath: "/ocr/worker.min.js", corePath: "/ocr/core", langPath: "/ocr", workerBlobURL: false });
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_COLUMN });
    const out: string[] = [], pages = Math.min(doc.numPages, 15);
    for (let i = 1; i <= pages; i++) {
      onPage(i, pages);
      const page = await doc.getPage(i), viewport = page.getViewport({ scale: 300 / 72 });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport, background: "#fff" }).promise;
      out.push((await worker.recognize(canvas)).data.text);
      canvas.width = canvas.height = 0;
    }
    return out.join("\n\n");
  } finally { await worker.terminate(); await task.destroy(); }
}
