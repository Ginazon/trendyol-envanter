/** Tarayıcıda dosya indirme. */
export function indir(blob: Blob, ad: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = ad;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Formu gönderir; sunucunun hata mesajını Error olarak verir. */
export async function gonder(yol: string, form: FormData) {
  const yanit = await fetch(yol, { method: "POST", body: form });
  if (!yanit.ok) throw new Error((await yanit.json().catch(() => null))?.hata ?? "Sunucu yanıt vermedi, tekrar deneyin.");
  return yanit;
}

/** Sunucunun hazırladığı dosyayı indirir, adını döndürür. */
export async function gonderIndir(yol: string, form: FormData) {
  const yanit = await gonder(yol, form);
  const ad = yanit.headers.get("content-disposition")?.match(/filename="(.+)"/)?.[1] ?? "woodretro.xlsx";
  indir(await yanit.blob(), ad);
  return ad;
}
