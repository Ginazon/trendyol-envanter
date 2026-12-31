import type { Parca } from "./kargo-tarifesi";

/** PDF'teki yazıları konumlarıyla okur. Yalnızca tarayıcıda, dosya seçilince yüklenir. */
export async function pdfYazilari(dosya: File): Promise<Parca[][]> {
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const yukleme = pdf.getDocument({ data: new Uint8Array(await dosya.arrayBuffer()) });
  try {
    const belge = await yukleme.promise;
    const sayfalar: Parca[][] = [];
    for (let i = 1; i <= belge.numPages; i++) {
      const { items } = await (await belge.getPage(i)).getTextContent();
      sayfalar.push(items.flatMap((x) => ("str" in x && x.str.trim() ? [{ metin: x.str, x: x.transform[4], y: x.transform[5] }] : [])));
    }
    return sayfalar;
  } finally {
    await yukleme.destroy();
  }
}
