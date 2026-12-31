"use server";

import { revalidatePath } from "next/cache";
import { type Iade, REKLAM_TURLERI, type Reklam, type Siparis } from "@/lib/karlilik";
import { oturumZorunlu } from "@/lib/oturum";
import { sayiOku } from "@/lib/sayi";
import type { ReklamSatiri } from "@/lib/trendyol/satis-raporu";
import type { Sonuc } from "../form";

const BAGLANTI: Sonuc = { tamam: false, mesaj: "Bağlantı hatası, tekrar deneyin." };
const tarihMi = (t: unknown): t is string => typeof t === "string" && /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(t));
const sayiMi = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;
const bosVeya = (n: unknown): n is number | null => n === null || sayiMi(n);
const yaziMi = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.length <= 200;

/** Tarayıcıda okunan sipariş satırları. Yalnızca bilinen alanlar yazılır; aynı paket ve barkod yeniden gelirse güncellenir. */
export async function siparisleriKaydet(satirlar: Siparis[]): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  if (!Array.isArray(satirlar) || satirlar.length > 1000 || !satirlar.every((s) => yaziMi(s.paket) && (s.siparis_no === null || yaziMi(s.siparis_no)) && yaziMi(s.barkod) && tarihMi(s.tarih) && yaziMi(s.durum) && yaziMi(s.urun) && Number.isInteger(s.adet) && s.adet > 0 && sayiMi(s.tutar) && sayiMi(s.indirim) && sayiMi(s.komisyon) && s.komisyon < 100 && bosVeya(s.kargo))) {
    return { tamam: false, mesaj: "Sipariş satırları geçersiz; dosyayı Trendyol'dan yeniden indirin." };
  }
  const { error } = await supabase.from("siparisler").upsert(satirlar.map(({ paket, siparis_no, barkod, tarih, durum, urun, adet, tutar, indirim, komisyon, kargo }) => ({ paket, siparis_no, barkod, tarih, durum, urun, adet, tutar, indirim, komisyon, kargo })));
  if (error) return BAGLANTI;
  revalidatePath("/karlilik");
  return { tamam: true, mesaj: `${satirlar.length} sipariş satırı işlendi.` };
}

/** Tarayıcıda okunan iade satırları; müşteri adı ve notu gelmez (K-63). */
export async function iadeleriKaydet(satirlar: Iade[]): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  if (!Array.isArray(satirlar) || satirlar.length > 1000 || !satirlar.every((s) => yaziMi(s.siparis_no) && yaziMi(s.barkod) && tarihMi(s.iade_tarihi) && tarihMi(s.siparis_tarihi) && yaziMi(s.sebep) && yaziMi(s.durum) && yaziMi(s.urun) && Number.isInteger(s.adet) && s.adet > 0 && bosVeya(s.kargo))) {
    return { tamam: false, mesaj: "İade satırları geçersiz; dosyayı Trendyol'dan yeniden indirin." };
  }
  const { error } = await supabase.from("iadeler").upsert(satirlar.map(({ siparis_no, barkod, iade_tarihi, siparis_tarihi, sebep, durum, urun, adet, kargo }) => ({ siparis_no, barkod, iade_tarihi, siparis_tarihi, sebep, durum, urun, adet, kargo })));
  if (error) return BAGLANTI;
  revalidatePath("/karlilik");
  return { tamam: true, mesaj: "" };
}

/** Reklam raporu satırları; elle açılan kayıtla ad ve başlangıç gününden eşleşir, eşleşmeyen eklenir. */
export async function reklamRaporuKaydet(satirlar: ReklamSatiri[]): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  const gecerli = (s: ReklamSatiri) => s.tur in REKLAM_TURLERI && yaziMi(s.ad) && tarihMi(s.baslangic) && (s.bitis === null || (tarihMi(s.bitis) && s.bitis >= s.baslangic)) && bosVeya(s.butce)
    && sayiMi(s.rapor?.harcanan) && sayiMi(s.rapor.satis) && sayiMi(s.rapor.ciro) && bosVeya(s.rapor.gunluk) && bosVeya(s.rapor.tiklama) && bosVeya(s.rapor.goruntulenme) && Array.isArray(s.rapor.icerikler);
  if (!Array.isArray(satirlar) || satirlar.length > 1000 || !satirlar.every(gecerli)) return { tamam: false, mesaj: "Reklam satırları geçersiz; dosyayı Trendyol'dan yeniden indirin." };
  const { data, error } = await supabase.from("reklamlar").select("id, tur, ad, baslangic, bitis, butce, rapor").order("zaman").limit(1000);
  if (error) return BAGLANTI;
  const kayitlar = data as Pick<Reklam, "id" | "tur" | "ad" | "baslangic" | "bitis" | "butce" | "rapor">[];
  const kullanilan = new Set<string>();
  const eslesen = new Map<ReklamSatiri, (typeof kayitlar)[number]>();
  const bul = (s: ReklamSatiri, uygun: (k: (typeof kayitlar)[number]) => boolean) => {
    const adaylar = kayitlar.filter((k) => !kullanilan.has(k.id) && k.tur === s.tur && k.baslangic === s.baslangic && uygun(k));
    if (!eslesen.has(s) && adaylar.length) {
      kullanilan.add(adaylar[0].id);
      eslesen.set(s, adaylar[0]);
    }
  };
  for (const s of satirlar) bul(s, (k) => k.ad === s.ad);
  // Adı farklı yazılmış elle kayıt: aynı gün başlayan, raporu henüz gelmemiş tek reklam.
  for (const s of satirlar) if (kayitlar.filter((k) => !k.rapor && k.tur === s.tur && k.baslangic === s.baslangic).length === 1 && satirlar.filter((x) => x.tur === s.tur && x.baslangic === s.baslangic).length === 1) bul(s, (k) => !k.rapor);

  const rapor_zamani = new Date().toISOString();
  const yeni = satirlar.filter((s) => !eslesen.has(s)).map(({ tur, ad, baslangic, bitis, butce, rapor }) => ({ tur, ad, baslangic, bitis, butce, rapor, rapor_zamani }));
  const yazilan = await Promise.all([
    ...[...eslesen].map(([s, k]) => supabase.from("reklamlar").update({ ad: s.ad, bitis: s.bitis ?? k.bitis, butce: s.butce ?? k.butce, rapor: s.rapor, rapor_zamani }).eq("id", k.id)),
    ...(yeni.length ? [supabase.from("reklamlar").insert(yeni)] : []),
  ]);
  if (yazilan.some((x) => x.error)) return { tamam: false, mesaj: "Reklamların bir kısmı kaydedilemedi; dosyayı yeniden yükleyin." };
  revalidatePath("/karlilik");
  return { tamam: true, mesaj: `${eslesen.size} reklam güncellendi, ${yeni.length} reklam eklendi.` };
}

export async function reklamKaydet(_onceki: Sonuc, form: FormData): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  const red = (mesaj: string): Sonuc => ({ tamam: false, mesaj: `${mesaj} Kaydedilmedi.` });
  const al = (k: string) => String(form.get(k) ?? "").trim();
  const [tur, ad, baslangic, bitis, butce] = [al("tur"), al("ad"), al("baslangic"), al("bitis") || null, sayiOku(al("butce"))];
  if (!(tur in REKLAM_TURLERI)) return red("Reklam türünü seçin.");
  if (!yaziMi(ad)) return red("Reklam adını yazın.");
  if (!tarihMi(baslangic) || (bitis !== null && (!tarihMi(bitis) || bitis < baslangic))) return red("Tarihleri kontrol edin.");
  if (butce === undefined) return red("Bütçe okunamadı.");
  const { error } = await supabase.from("reklamlar").insert({ tur, ad, baslangic, bitis, butce, aciklama: al("aciklama").slice(0, 500) });
  if (error) return BAGLANTI;
  revalidatePath("/karlilik");
  return { tamam: true, mesaj: "Kaydedildi. Raporu yükleyince harcaması ve satışı işlenir." };
}

export async function reklamBitisi(id: string, bitis: string): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  if (!tarihMi(bitis)) return { tamam: false, mesaj: "Bitiş tarihi okunamadı." };
  const { error } = await supabase.from("reklamlar").update({ bitis }).eq("id", id);
  if (error) return { tamam: false, mesaj: "Kaydedilemedi; bitiş başlangıçtan önce olamaz." };
  revalidatePath("/karlilik");
  return { tamam: true, mesaj: "Bitiş tarihi kaydedildi." };
}

export async function reklamSil(id: string): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  const { error } = await supabase.from("reklamlar").delete().eq("id", id);
  if (error) return BAGLANTI;
  revalidatePath("/karlilik");
  return { tamam: true, mesaj: "Kayıt silindi." };
}

/** Dönemin siparişlerini, iadelerini ve o dönemde başlayıp raporu gelmiş reklamları siler. Raporu gelmemiş elle kayıt kalır. */
export async function donemiSil(bas: string, bit: string): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  if (!tarihMi(bas) || !tarihMi(bit) || bas > bit) return { tamam: false, mesaj: "Dönem okunamadı; hiçbir şey silinmedi." };
  const sonuclar = await Promise.all([
    supabase.from("siparisler").delete().gte("tarih", bas).lte("tarih", bit),
    supabase.from("iadeler").delete().gte("siparis_tarihi", bas).lte("siparis_tarihi", bit),
    supabase.from("reklamlar").delete().gte("baslangic", bas).lte("baslangic", bit).not("rapor", "is", null),
  ]);
  revalidatePath("/karlilik");
  if (sonuclar.some((s) => s.error)) return { tamam: false, mesaj: "Kayıtların bir kısmı silinemedi, tekrar deneyin." };
  return { tamam: true, mesaj: "Dönemin kayıtları silindi." };
}

/** Dönemden çıkan reklam payını veya iade oranını fiyat ayarına yazar; diğer ayarlara dokunmaz. */
export async function ayaraYaz(alan: "reklam" | "iade", deger: number): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  if ((alan !== "reklam" && alan !== "iade") || !sayiMi(deger) || (alan === "iade" && deger >= 100)) return { tamam: false, mesaj: "Değer geçersiz." };
  const { data, error } = await supabase.from("ayarlar").select("deger").eq("anahtar", "fiyat_ayarlari").maybeSingle();
  if (error) return BAGLANTI;
  const kayit = await supabase.from("ayarlar").upsert([{ anahtar: "fiyat_ayarlari", deger: { ...(data?.deger as object | undefined), [alan]: deger } }]);
  if (kayit.error) return BAGLANTI;
  revalidatePath("/", "layout");
  return { tamam: true, mesaj: "Fiyat hesabına yazıldı." };
}
