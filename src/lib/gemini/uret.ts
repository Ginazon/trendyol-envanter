import "server-only";

export class GeminiHatasi extends Error {}

type Icerik = { type: string; text?: string; data?: string; mime_type?: string };
type Yanit = { steps?: { type: string; content?: Icerik[] }[]; error?: { message?: string } };

/** Tek istek gönderir, modelin çıktı parçalarını döndürür. Her çağrı ücretlidir; kendiliğinden tekrar denemez. */
async function iste(model: string, istem: string, kaynak: Buffer | undefined, response_format: object, sure: number): Promise<Icerik[]> {
  const anahtar = process.env.GEMINI_API_KEY;
  if (!anahtar) throw new GeminiHatasi("GEMINI_API_KEY tanımlı değil.");

  const input: Icerik[] = [{ type: "text", text: istem }];
  if (kaynak) input.push({ type: "image", data: kaynak.toString("base64"), mime_type: "image/jpeg" });

  let yanit: Response;
  try {
    yanit = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: { "x-goog-api-key": anahtar, "content-type": "application/json", "api-revision": "2026-05-20" },
      body: JSON.stringify({ model, input, store: false, response_format }),
      signal: AbortSignal.timeout(sure),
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
  return veri.steps?.filter((s) => s.type === "model_output").flatMap((s) => s.content ?? []) ?? [];
}

export async function gorselUret(istem: string, secenek: { oran: "2:3" | "3:2"; boyut: "1K" | "2K"; kaynak?: Buffer }): Promise<Buffer> {
  const bicim = { type: "image", mime_type: "image/jpeg", aspect_ratio: secenek.oran, image_size: secenek.boyut };
  const gorsel = (await iste("gemini-nano-banana-3", istem, secenek.kaynak, bicim, 240_000)).findLast((c) => c.type === "image" && c.data);
  if (!gorsel?.data) throw new GeminiHatasi("Gemini görsel döndürmedi, tekrar deneyin.");
  return Buffer.from(gorsel.data, "base64");
}

/** Varsa resme bakıp verilen JSON şemasına uyan yanıt üretir (K-58). */
export async function metinUret(istem: string, kaynak: Buffer | undefined, schema: object): Promise<unknown> {
  const parcalar = await iste("gemini-3.8-flash", istem, kaynak, { type: "text", mime_type: "application/json", schema }, 120_000);
  try {
    return JSON.parse(parcalar.map((c) => c.text ?? "").join(""));
  } catch {
    throw new GeminiHatasi("Gemini metni eksik döndü, tekrar deneyin.");
  }
}
