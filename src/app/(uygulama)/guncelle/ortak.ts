import "server-only";
import { satisFiyati } from "@/lib/fiyat";
import { yonlu } from "@/lib/mockup/yerlesim";
import type { oturumZorunlu } from "@/lib/oturum";
import { DosyaHatasi } from "@/lib/trendyol/ice-aktar";
import { stokFiyatOku } from "@/lib/trendyol/stok-fiyat";

type Istemci = Awaited<ReturnType<typeof oturumZorunlu>>["supabase"];
type Varyant = { barkod: string; istisna_fiyat: number | null; trendyol_fiyat: number | null; olcu: { yukseklik: number; en: number; fiyat: number | null } | null; tasarim: { model_kodu: string; durum: string; dikey: boolean | null } };

/** Yüklenen Stok & Fiyat dosyasını sistemdeki varyantlarla yan yana getirir. */
export async function karsilastir(supabase: Istemci, form: FormData) {
  const yuklenen = form.get("dosya");
  if (!(yuklenen instanceof File) || !yuklenen.size) throw new DosyaHatasi("Stok & Fiyat dosyasını seçin.");
  const dosya = new Uint8Array(await yuklenen.arrayBuffer());
  const { satirlar } = stokFiyatOku(dosya);

  const varyantlar = new Map<string, Varyant>();
  for (let i = 0; ; i += 1000) {
    const { data, error } = await supabase
      .from("varyantlar")
      .select("barkod, istisna_fiyat, trendyol_fiyat, olcu:olculer(yukseklik, en, fiyat), tasarim:tasarimlar(model_kodu, durum, dikey)")
      .order("barkod")
      .range(i, i + 999);
    if (error) throw new DosyaHatasi("Ürünler okunamadı, tekrar deneyin.");
    (data as unknown as Varyant[]).forEach((v) => varyantlar.set(v.barkod, v));
    if (data.length < 1000) break;
  }
  const dosyadakiler = new Set(satirlar.map((s) => s.barkod));
  return {
    dosya,
    satirlar: satirlar.map((s) => {
      const v = varyantlar.get(s.barkod);
      const olcu = v?.olcu && yonlu(v.olcu, v.tasarim.dikey);
      return {
        barkod: s.barkod, model: s.model, ad: s.ad, fiyat: s.fiyat, stok: s.stok,
        olcu: olcu ? `${olcu.yukseklik}×${olcu.en}` : null,
        sistemFiyati: v ? satisFiyati(v) : null,
        durum: v?.tasarim.durum ?? null,
      };
    }),
    /** Daha önce Trendyol'da görülmüş ama bu dosyada olmayanlar. */
    dosyadaOlmayan: [...varyantlar.values()].filter((v) => v.trendyol_fiyat !== null && !dosyadakiler.has(v.barkod)).map((v) => v.barkod),
  };
}
export type Karsilastirma = Omit<Awaited<ReturnType<typeof karsilastir>>, "dosya">;
