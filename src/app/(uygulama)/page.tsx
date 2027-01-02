import Link from "next/link";
import { satisFiyati } from "@/lib/fiyat";
import { bittiMi, guncelFiyat, indirimDurumu, kapsamBelirsiz, type Promosyon, temizTarih } from "@/lib/kampanya";
import { PROMOSYON_ALANLARI, simdiAl } from "@/lib/kampanya-verisi";
import { kuponAdi } from "@/lib/kupon";
import { yonlu } from "@/lib/mockup/yerlesim";
import { oturumZorunlu } from "@/lib/oturum";
import { zaman } from "@/lib/sayi";
import { indirilmeleriAl } from "@/lib/trendyol/sablon";
import { tarihYaz } from "./kampanya/ortak";
import { KarUyarilari } from "./kar-uyarilari";
import { type Kart, UrunKartlari } from "./urun-kartlari";

type Satir = {
  model_kodu: string; ad: string; durum: string; dikey: boolean | null; olusturma: string; gorseller: string[];
  varyantlar: { barkod: string; boyut: string | null; istisna_fiyat: number | null; trendyol_fiyat: number | null; trendyol_stok: number | null; trendyol_link: string | null; olcu: { yukseklik: number; en: number; fiyat: number | null } | null }[];
};
const GUN = 86_400_000;
/** Trendyol bilgisi bundan eskiyse hatırlatılır. */
const ESKI_GUN = 30;
const YAKIN_GUN = 2;

export default async function Ozet() {
  const { supabase } = await oturumZorunlu();
  const [tasarimlar, beklemede, olculer, promosyon, aktarma, fiyatDosyasi, gorev, gecmis, indirildi] = await Promise.all([
    supabase.from("tasarimlar").select("model_kodu, ad, durum, dikey, olusturma, gorseller, varyantlar(barkod, boyut, istisna_fiyat, trendyol_fiyat, trendyol_stok, trendyol_link, olcu:olculer(yukseklik, en, fiyat))").neq("durum", "beklemede").order("olusturma", { ascending: false }),
    supabase.from("tasarimlar").select("id", { count: "exact", head: true }).eq("durum", "beklemede"),
    supabase.from("olculer").select("id", { count: "exact", head: true }),
    supabase.from("promosyonlar").select(PROMOSYON_ALANLARI).order("baslangic", { ascending: false }).limit(500),
    supabase.from("dosya_gecmisi").select("zaman").eq("tur", "ice_aktarma").order("zaman", { ascending: false }).limit(1),
    supabase.from("dosya_gecmisi").select("zaman").eq("tur", "stok_fiyat").order("zaman", { ascending: false }).limit(1),
    supabase.from("uyandirma").select("son_calisma").maybeSingle(),
    supabase.from("dosya_gecmisi").select("id, dosya_adi, satir_sayisi, zaman").order("zaman", { ascending: false }).limit(5),
    indirilmeleriAl(supabase),
  ]);
  const hata = [tasarimlar, beklemede, olculer, promosyon, aktarma, fiyatDosyasi, gorev, gecmis].some((s) => s.error) || !indirildi;
  const simdi = simdiAl();
  const bugun = simdi.slice(0, 10);
  const promosyonlar = ((promosyon.data ?? []) as Promosyon[]).map((p) => ({ ...p, ad: kuponAdi(p.ad) }));

  const kartlar = ((tasarimlar.data ?? []) as unknown as Satir[]).map((t): Kart => {
    const durum = t.durum !== "taslak" ? "yayinda" : indirildi?.(t) ? "onay" : "taslak";
    const fiyatlar = t.varyantlar.flatMap((v) => {
      const normal = (durum === "yayinda" ? v.trendyol_fiyat : null) ?? satisFiyati(v);
      const o = v.olcu && yonlu(v.olcu, t.dikey);
      const guncel = normal === null ? null : durum === "yayinda" ? guncelFiyat(v.barkod, normal, promosyonlar, simdi) : { satis: normal, kuponlu: null };
      return normal === null || !guncel ? [] : [{ olcu: o ? `${o.yukseklik} × ${o.en}` : (v.boyut ?? v.barkod), normal, ...guncel }];
    }).toSorted((a, b) => a.normal - b.normal);
    return {
      model: t.model_kodu, ad: t.ad, durum, olcu: t.varyantlar.length,
      gorsel: t.gorseller.find(Boolean) ?? null,
      link: durum === "yayinda" ? (t.varyantlar.find((v) => v.trendyol_link?.startsWith("https://"))?.trendyol_link ?? null) : null,
      fiyatlar,
      biten: durum === "yayinda" ? t.varyantlar.filter((v) => v.trendyol_stok === 0).length : 0,
      ...(durum === "yayinda" ? indirimDurumu(t.varyantlar.map((v) => v.barkod), promosyonlar, simdi) : { etiketler: [], dinlenme: null }),
    };
  });

  const say = (d: Kart["durum"]) => kartlar.filter((k) => k.durum === d).length;
  const yakin = new Date(Date.parse(bugun) + YAKIN_GUN * GUN).toISOString().slice(0, 10);
  // Biten kayıt da kararı verilmedikçe yasal 10 gün hesabına giremez.
  const kararsiz = promosyonlar.filter((p) => p.karar === "bekliyor" && temizTarih(p.bitis) > bugun);
  const aktarmaGunu = aktarma.data?.[0] ? Math.floor((Date.parse(`${simdi}:00+03:00`) - Date.parse(aktarma.data[0].zaman)) / GUN) : null;
  // Yeni fiyat, geçmişe ancak içe aktarmayla girer; 10 günlük önceki fiyat buna dayanır (K-73).
  const fiyatZamani = fiyatDosyasi.data?.[0]?.zaman;
  const fiyatBekliyor = Boolean(fiyatZamani) && Date.parse(fiyatZamani) > Date.parse(aktarma.data?.[0]?.zaman ?? "1970-01-01");
  const yapilacaklar: [string, string, string][] = [
    ...(kararsiz.length ? [["kararsiz", `${kararsiz.length} kampanya veya kuponun kararı işaretlenmemiş: ${kararsiz.map((p) => p.ad).join("; ")}`, "/kampanya/kayitlar"] as [string, string, string]] : []),
    ...promosyonlar.filter((p) => p.karar === "katildi" && p.baslangic <= bugun && p.bitis <= yakin && !bittiMi(p, simdi)).map((p): [string, string, string] => [p.id, `${p.ad}: ${tarihYaz(p.bitis)}${p.ayrinti.bitisSaati ? ` ${p.ayrinti.bitisSaati}` : ""} bitiyor`, "/kampanya/kayitlar"]),
    ...promosyonlar.filter((p) => p.karar === "katildi" && kapsamBelirsiz(p) && !bittiMi(p, simdi)).map((p): [string, string, string] => [`${p.id}-kapsam`, `${p.ad}: raporda hangi ürünlerde olduğu yazmıyor, kartlarda görünmez`, "/kampanya/kayitlar"]),
    ...(say("taslak") ? [["taslak", `${say("taslak")} taslağın yükleme Excel'i indirilmedi`, "/yeni"] as [string, string, string]] : []),
    ...(say("onay") ? [["onay", `${say("onay")} ürün Trendyol onayında; onaylanınca "Onaylandı" olarak işaretleyin`, "/yeni"] as [string, string, string]] : []),
    ...(fiyatBekliyor ? [["fiyat", "Son stok ve fiyat dosyasından sonra içe aktarma yapılmadı; son 10 günün fiyatı eksik kalır", "/ice-aktar"] as [string, string, string]] : []),
    ...(!fiyatBekliyor && aktarmaGunu !== null && aktarmaGunu >= ESKI_GUN ? [["aktarma", `Trendyol stok ve fiyatları ${aktarmaGunu} gün önce alındı; güncel dosyaları içe aktarın`, "/ice-aktar"] as [string, string, string]] : []),
  ];

  return (
    <>
      <h1 className="text-xl font-semibold">Özet</h1>
      {hata && <p role="alert" className="mt-4 text-sm text-red-700">Veriler okunamadı; veritabanı kurulumu eksik olabilir.</p>}
      {!hata && olculer.count === 0 && (
        <p className="mt-4 rounded-md bg-amber-50 p-3 text-sm">
          Ölçüler henüz yok. Önce <Link href="/yedek" className="underline">Yedek</Link> sayfasından başlangıç verisini yükleyin.
        </p>
      )}
      {yapilacaklar.length > 0 && (
        <section className="mt-4 rounded-md border border-amber-300 bg-white p-4 text-sm">
          <h2 className="font-medium">Yapılacaklar</h2>
          <ul className="mt-1 list-disc space-y-1 pl-5">{yapilacaklar.map(([id, metin, yol]) => <li key={id}><Link href={yol} className="underline">{metin}</Link></li>)}</ul>
        </section>
      )}
      {!hata && <UrunKartlari kartlar={kartlar} />}
      {!hata && (beklemede.count ?? 0) > 0 && <p className="mt-4 text-sm text-stone-600">Beklemedeki {beklemede.count} eski tasarım burada gösterilmez; <Link href="/urunler?durum=beklemede" className="underline">Ürünler</Link> sayfasında.</p>}
      <KarUyarilari supabase={supabase} />
      <details className="mt-8 text-sm text-stone-600">
        <summary className="cursor-pointer">Son dosyalar ve günlük görev</summary>
        <ul className="mt-2 space-y-1">
          {gecmis.data?.map((d) => <li key={d.id}>{zaman(d.zaman)} · {d.dosya_adi} · {d.satir_sayisi} satır</li>)}
          {gecmis.data?.length === 0 && <li>Henüz dosya yok.</li>}
        </ul>
        <p className="mt-2">Günlük görevin son çalışması: {gorev.data ? zaman(gorev.data.son_calisma) : "henüz çalışmadı"}</p>
      </details>
    </>
  );
}
