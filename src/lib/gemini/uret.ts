import "server-only";

export class GeminiHatasi extends Error {}

type Icerik = { type: string; data?: string; mime_type?: string };
type Yanit = { steps?: { type: string; content?: Icerik[] }[]; error?: { message?: string } };

/** Tek görsel üretir. Her çağrı ücretlidir; kendiliğinden tekrar denemez. */
export async function gorselUret(istem: string, secenek: { oran: "2:3" | "3:2"; boyut: "1K" | "2K"; kaynak?: Buffer }): Promise<Buffer> {
  const anahtar = process.env.GEMINI_API_KEY;
  if (!anahtar) throw new GeminiHatasi("GEMINI_API_KEY tanımlı değil.");

  const girdi: (Icerik | { type: "text"; text: string })[] = [{ type: "text", text: istem }];
  if (secenek.kaynak) girdi.push({ type: "image", data: secenek.kaynak.toString("base64"), mime_type: "image/jpeg" });

  let yanit: Response;
  try {
    yanit = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: { "x-goog-api-key": anahtar, "content-type": "application/json", "api-revision": "2026-05-20" },
      body: JSON.stringify({
        model: "gemini-nano-banana-3",
        input: girdi,
        store: false,
        response_format: { type: "image", mime_type: "image/jpeg", aspect_ratio: secenek.oran, image_size: secenek.boyut },
      }),
      signal: AbortSignal.timeout(240_000),
    });
  } catch {
    throw new GeminiHatasi("Gemini yanıt vermedi, tekrar deneyin.");
  }

  const veri: Yanit = await yanit.json().catch(() => ({}));
  if (!yanit.ok) {
    console.error("Gemini:", yanit.status, veri.error?.message);
    if (yanit.status === 429) throw new GeminiHatasi("Gemini kullanım sınırı veya bakiyesi doldu.");
    if (/api key/i.test(veri.error?.message ?? "") || yanit.status === 401 || yanit.status === 403) throw new GeminiHatasi("Gemini anahtarı geçersiz veya yetkisiz.");
    throw new GeminiHatasi(`Gemini hata verdi (${yanit.status}).`);
  }
  const gorsel = veri.steps?.filter((s) => s.type === "model_output").flatMap((s) => s.content ?? []).findLast((c) => c.type === "image" && c.data);
  if (!gorsel?.data) throw new GeminiHatasi("Gemini görsel döndürmedi, tekrar deneyin.");
  return Buffer.from(gorsel.data, "base64");
}
