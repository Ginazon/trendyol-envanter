import { BOY, EN } from "./kamera.ts";
import type { Sahne } from "./ciz.ts";

const KARE_HIZI = 30;

/** Videoyu tarayıcıda MP4 (H.264 + AAC) olarak hazırlar. */
export async function videoYap(sahne: Sahne, ses: AudioBuffer, ilerleme: (yuzde: number) => void, iptal: AbortSignal): Promise<Blob> {
  const M = await import("mediabunny");
  if (!(await M.canEncodeVideo("avc", { width: EN, height: BOY })) || !(await M.canEncodeAudio("aac"))) throw new Error("Bu tarayıcı video hazırlayamıyor; bilgisayarda güncel Chrome veya Edge kullanın.");
  const tuval = document.createElement("canvas");
  tuval.width = EN;
  tuval.height = BOY;
  const c = tuval.getContext("2d", { alpha: false })!;
  const hedef = new M.BufferTarget();
  const cikti = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: "in-memory" }), target: hedef });
  const goruntu = new M.CanvasSource(tuval, { codec: "avc", bitrate: 8_000_000, keyFrameInterval: 2 });
  const sesKaynagi = new M.AudioBufferSource({ codec: "aac", bitrate: 160_000 });
  cikti.addVideoTrack(goruntu, { frameRate: KARE_HIZI });
  cikti.addAudioTrack(sesKaynagi);
  await cikti.start();
  await sesKaynagi.add(ses);
  sesKaynagi.close();
  const adet = Math.floor(sahne.toplam * KARE_HIZI);
  for (let n = 0; n < adet; n++) {
    if (iptal.aborted) {
      await cikti.cancel();
      throw new DOMException("İptal edildi", "AbortError");
    }
    sahne.ciz(c, n / KARE_HIZI);
    await goruntu.add(n / KARE_HIZI, 1 / KARE_HIZI);
    if (n % 15 === 0) ilerleme(Math.round((n / adet) * 100));
  }
  await cikti.finalize();
  return new Blob([hedef.buffer!], { type: "video/mp4" });
}
