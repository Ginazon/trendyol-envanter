import type { Kanepe } from "./yerlesim";

/**
 * Koyu yeşil kanepeyi renginden bulur. Duvar ve ahşap zemin sıcak tonlu olduğu için (kırmızı ≥ yeşil)
 * ışık ve gölgeden etkilenmez. Kanepe kadraja beklendiği gibi oturmuyorsa null.
 */
export function kanepeyiBul({ data, width: w, height: h }: { data: Uint8ClampedArray; width: number; height: number }): Kanepe | null {
  const yesil = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    return data[i + 1] - data[i] > 10;
  };
  const sutun = new Uint32Array(w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (yesil(x, y)) sutun[x]++;

  // Ortadan dışa doğru, kolçakların bittiği yere kadar.
  const esik = Math.max(...sutun) * 0.3;
  if (esik < h * 0.03) return null;
  const bosluk = Math.round(w * 0.015);
  const uc = (yon: 1 | -1) => {
    let son = Math.round(w / 2);
    for (let x = son; x >= 0 && x < w && Math.abs(x - son) <= bosluk; x += yon) if (sutun[x] > esik) son = x;
    return son;
  };
  const sol = uc(-1);
  const sag = uc(1) + 1;
  const en = sag - sol;

  // Sırtlığın üstü: orta bölümün yarısından çoğunun kanepe olduğu ilk satır.
  const x0 = Math.round(sol + en * 0.25), x1 = Math.round(sol + en * 0.75);
  let ust = -1;
  for (let y = 0; y < h && ust < 0; y++) {
    let n = 0;
    for (let x = x0; x < x1; x++) if (yesil(x, y)) n++;
    if (n > (x1 - x0) / 2) ust = y;
  }

  const ortada = Math.abs((sol + sag) / 2 / w - 0.5) < 0.08;
  return ust > h * 0.3 && en > w * 0.4 && en < w * 0.8 && ortada ? { sol, sag, ust } : null;
}
