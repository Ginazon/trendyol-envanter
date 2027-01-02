import "server-only";

export class GeminiHatasi extends Error {
  /** Dakikalık istek sınırı doldu; bir dakika sonra yeniden denenebilir. */
  bekle = false;
}

type Icerik = { type: string; text?: string; data?: string; mime_type?: string; annotations?: { type: string; url?: string; title?: string; style?: string }[] };
type Yanit = { steps?: { type: string; content?: Icerik[] }[]; error?: { message?: string } };

/** Tek istek gönderir, modelin çıktı parçalarını döndürür. Her çağrı ücretlidir; kendiliğinden tekrar denemez. */
async function iste(model: string, input: object[], ek: object, sure: number): Promise<Icerik[]> {
  const anahtar = process.env.GEMINI_API_KEY;
  if (!anahtar) throw new GeminiHatasi("GEMINI_API_KEY tanımlı değil.");

  let yanit: Response;
  try {
    yanit = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: { "x-goog-api-key": anahtar, "content-type": "application/json", "api-revision": "2026-05-20" },
      body: JSON.stringify({ model, input, store: false, ...ek }),
      signal: AbortSignal.timeout(sure),
    });
  } catch {
    throw new GeminiHatasi("Gemini yanıt vermedi, tekrar deneyin.");
  }

  const veri: Yanit = await yanit.json().catch(() => ({}));
  if (!yanit.ok) {
    console.error("Gemini:", yanit.status, veri.error?.message);
    if (yanit.status === 429 && /per minute/i.test(veri.error?.message ?? "")) throw Object.assign(new GeminiHatasi("Gemini dakikalık sınırı doldu, bir dakika bekleyin."), { bekle: true });
    if (yanit.status === 429) throw new GeminiHatasi("Gemini kullanım sınırı veya bakiyesi doldu.");
    if (/api key/i.test(veri.error?.message ?? "") || yanit.status === 401 || yanit.status === 403) throw new GeminiHatasi("Gemini anahtarı geçersiz veya yetkisiz.");
    throw new GeminiHatasi(`Gemini hata verdi (${yanit.status}).`);
  }
  return veri.steps?.filter((s) => s.type === "model_output").flatMap((s) => s.content ?? []) ?? [];
}

const girdi = (istem: string, kaynak?: Buffer): Icerik[] => [
  { type: "text", text: istem },
  ...(kaynak ? [{ type: "image", data: kaynak.toString("base64"), mime_type: "image/jpeg" }] : []),
];
const metni = (parcalar: Icerik[]) => parcalar.map((c) => c.text ?? "").join("");

export async function gorselUret(istem: string, secenek: { oran: "2:3" | "3:2"; boyut: "1K" | "2K"; kaynak?: Buffer }): Promise<Buffer> {
  const bicim = { type: "image", mime_type: "image/jpeg", aspect_ratio: secenek.oran, image_size: secenek.boyut };
  const gorsel = (await iste("gemini-nano-banana-3", girdi(istem, secenek.kaynak), { response_format: bicim }, 240_000)).findLast((c) => c.type === "image" && c.data);
  if (!gorsel?.data) throw new GeminiHatasi("Gemini görsel döndürmedi, tekrar deneyin.");
  return Buffer.from(gorsel.data, "base64");
}

/** Varsa resme bakıp verilen JSON şemasına uyan yanıt üretir (K-58). */
export async function metinUret(istem: string, kaynak: Buffer | undefined, schema: object): Promise<unknown> {
  const parcalar = await iste("gemini-3.8-flash", girdi(istem, kaynak), { response_format: { type: "text", mime_type: "application/json", schema } }, 120_000);
  try {
    return JSON.parse(metni(parcalar));
  } catch {
    throw new GeminiHatasi("Gemini metni eksik döndü, tekrar deneyin.");
  }
}

/** Google aramasıyla araştırır; kullanılan sayfaları da döndürür (K-78). */
export async function arastir(istem: string, kaynak: Buffer): Promise<{ metin: string; kaynaklar: { ad: string; url: string }[] }> {
  const parcalar = await iste("gemini-3.8-flash", girdi(istem, kaynak), { tools: [{ type: "google_search" }] }, 120_000);
  const kaynaklar = new Map(parcalar.flatMap((c) => c.annotations ?? []).flatMap((a) => (a.type === "url_citation" && a.url?.startsWith("https://") ? [[a.title || a.url, { ad: a.title || a.url, url: a.url }] as const] : [])));
  return { metin: metni(parcalar).trim(), kaynaklar: [...kaynaklar.values()] };
}

/** Metni seslendirir, WAV döndürür (K-78). */
export async function seslendir(metin: string, voice: string, style: string): Promise<Buffer> {
  const input = [{ type: "user_input", content: [{ type: "text", text: metin, annotations: [{ type: "speech_metadata", style }] }] }];
  const ses = (await iste("gemini-3.8-flash-tts", input, { response_format: { type: "audio" }, generation_config: { speech_config: [{ voice }] } }, 60_000)).findLast((c) => c.type === "audio" && c.data);
  if (!ses?.data) throw new GeminiHatasi("Gemini ses döndürmedi, tekrar deneyin.");
  return Buffer.from(ses.data, "base64");
}
