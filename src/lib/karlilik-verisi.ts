import "server-only";
import { karHesapla } from "./fiyat";
import { fiyatVerisi } from "./fiyat-verisi";
import { giderBul } from "./kampanya";
import { type BarkodBilgisi, donemHarcamasi, donemKari, eskiReklamMi, type Iade, iadeOzeti, type Reklam, reklamSonu, reklamSonucu, type Siparis } from "./karlilik";
import type { sunucuIstemcisi } from "./supabase/sunucu";

type Istemci = Awaited<ReturnType<typeof sunucuIstemcisi>>;
type VaryantSatiri = { barkod: string; olcu_id: string | null; trendyol_link: string | null; tasarimlar: { ad: string } };
const TARIH = /^\d{4}-\d{2}-\d{2}$/;
const gecerli = (t: unknown): t is string => typeof t === "string" && TARIH.test(t) && !Number.isNaN(Date.parse(t));

/** Sunucu bir istekte en çok 1000 satır verir. */
async function hepsi<T>(sorgu: (bas: number, son: number) => PromiseLike<{ data: unknown[] | null; error: unknown }>): Promise<T[] | null> {
  const satirlar: T[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await sorgu(i, i + 999);
    if (error || !data) return null;
    satirlar.push(...(data as T[]));
    if (data.length < 1000) return satirlar;
  }
}

/** Kârlılık ekranının verisi. Dönem verilmezse son siparişin ayı alınır. tum: "1" değilse eski ürünler hesaba girmez (K-64). "kurulum": tablolar henüz yok. */
export async function karlilikVerisi(supabase: Istemci, istenen: { bas?: unknown; bit?: unknown; tum?: unknown }) {
  const [veri, varyantlar, reklamlar, ilk, son] = await Promise.all([
    fiyatVerisi(supabase),
    hepsi<VaryantSatiri>((a, b) => supabase.from("varyantlar").select("barkod, olcu_id, trendyol_link, tasarimlar(ad)").order("barkod").range(a, b)),
    hepsi<Reklam>((a, b) => supabase.from("reklamlar").select("id, tur, ad, baslangic, bitis, butce, aciklama, rapor, rapor_zamani").order("baslangic", { ascending: false }).order("id").range(a, b)),
    supabase.from("siparisler").select("tarih").order("tarih").limit(1),
    supabase.from("siparisler").select("tarih").order("tarih", { ascending: false }).limit(1),
  ]);
  if (!veri || !varyantlar) return null;
  if (!reklamlar || ilk.error || son.error) return "kurulum" as const;

  const yuklu = ilk.data[0] ? { ilk: ilk.data[0].tarih as string, son: son.data![0].tarih as string } : null;
  const ay = (yuklu?.son ?? new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" })).slice(0, 7);
  const [y, a] = ay.split("-").map(Number);
  const secili = gecerli(istenen.bas) && gecerli(istenen.bit) && istenen.bas <= istenen.bit;
  const bas = secili ? (istenen.bas as string) : `${ay}-01`;
  const bit = secili ? (istenen.bit as string) : new Date(Date.UTC(y, a, 0)).toISOString().slice(0, 10);
  const [butunSiparisler, butunIadeler] = await Promise.all([
    hepsi<Siparis>((x, z) => supabase.from("siparisler").select("paket, siparis_no, barkod, tarih, durum, urun, adet, tutar, indirim, komisyon, kargo").gte("tarih", bas).lte("tarih", bit).order("paket").order("barkod").range(x, z)),
    hepsi<Iade>((x, z) => supabase.from("iadeler").select("siparis_no, barkod, iade_tarihi, siparis_tarihi, sebep, durum, urun, adet, kargo").gte("siparis_tarihi", bas).lte("siparis_tarihi", bit).order("siparis_no").order("barkod").order("iade_tarihi").range(x, z)),
  ]);
  // 0008 çalışmadıysa iade tablosu ve sipariş numarası sütunu yoktur.
  if (!butunSiparisler || !butunIadeler) return "kurulum" as const;

  const olcu = Object.fromEntries(veri.olculer.map((o) => [o.id, o]));
  const barkodlar: BarkodBilgisi = {};
  // Eski ürünler de içe aktarılmıştır; yeni ürünü kanvas ölçüsüne bağlı olması ayırır.
  const [yeniBarkodlar, bizim, eski] = [new Set<string>(), new Set<string>(), new Set<string>()];
  for (const v of varyantlar) {
    const o = v.olcu_id ? olcu[v.olcu_id] : undefined;
    barkodlar[v.barkod] = { ad: `${v.tasarimlar.ad}${o ? ` ${o.yukseklik} × ${o.en}` : ""}`, tasarim: v.tasarimlar.ad, maliyet: o?.maliyet ?? null };
    const icerik = v.trendyol_link?.match(/-p-(\d+)/)?.[1];
    if (v.olcu_id) yeniBarkodlar.add(v.barkod);
    if (icerik) (v.olcu_id ? bizim : eski).add(icerik);
  }
  const tum = istenen.tum === "1";
  const [siparisler, iadeler] = tum ? [butunSiparisler, butunIadeler] : [butunSiparisler.filter((s) => yeniBarkodlar.has(s.barkod)), butunIadeler.filter((i) => yeniBarkodlar.has(i.barkod))];
  const sayilan = (r: Reklam) => (tum || !eskiReklamMi(r, eski) ? donemHarcamasi(r, bas, bit) : 0);
  const reklamGideri = reklamlar.reduce((t, r) => t + sayilan(r), 0);
  const donem = donemKari(siparisler, iadeler, reklamGideri, barkodlar, veri.ayar);

  // Yeterli satış yoksa kâr oranı bugünkü fiyat ve giderlerden tahmin edilir.
  const planli = veri.olculer.flatMap((o) => {
    const gider = giderBul(o, o.istisna.komisyon ?? veri.ayar.komisyon, veri.ayar);
    return gider && o.fiyat ? [karHesapla(o.fiyat, gider, { ...veri.ayar, reklam: 0 }).kar / o.fiyat] : [];
  });
  const karOrani = donem.karOrani ?? (planli.length ? planli.reduce((t, n) => t + n, 0) / planli.length : null);
  return {
    bas, bit, tum, yuklu, donem,
    gizlenen: butunSiparisler.length - siparisler.length,
    /** "Bu dönemin kayıtlarını sil" ile silinecekler; eski ürünler de dahildir. */
    silinecek: { siparis: butunSiparisler.length, iade: butunIadeler.length, reklam: reklamlar.filter((r) => r.rapor && r.baslangic >= bas && r.baslangic <= bit).length },
    iadeler: iadeOzeti(siparisler, iadeler, barkodlar, veri.ayar.kdv),
    kayitliPay: veri.ayar.reklam,
    kayitliIade: veri.ayar.iade,
    reklamlar: reklamlar.map((r) => {
      // Kâr yalnızca reklamdaki bütün ürünler kanvas listesindeyse tahmin edilir.
      const tanidik = Boolean(r.rapor?.icerikler.length) && r.rapor!.icerikler.every((i) => bizim.has(i));
      return { ...r, sonGun: reklamSonu(r), donemde: Math.round(sayilan(r) * 100) / 100, sonuc: r.rapor && reklamSonucu(r.rapor, tanidik ? karOrani : null) };
    }),
  };
}
export type KarlilikVerisi = Exclude<Awaited<ReturnType<typeof karlilikVerisi>>, null | "kurulum">;
