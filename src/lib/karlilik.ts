import { type FiyatAyari, karHesapla } from "./fiyat.ts";
import { EN_AZ_KULLANIM } from "./kupon.ts";

/** Sipariş raporundan alınan satır; müşteri bilgisi taşımaz (K-62). Tutarlar KDV dahildir. Kargo, satıra düşen paydır; henüz faturalanmadıysa null. */
export type Siparis = { paket: string; siparis_no: string | null; barkod: string; tarih: string; durum: string; urun: string; adet: number; tutar: number; indirim: number; komisyon: number; kargo: number | null };

/** İade raporundan alınan satır; müşteri adı ve notu taşımaz (K-63). kargo, dönüş kargosudur, KDV dahil. */
export type Iade = { siparis_no: string; barkod: string; iade_tarihi: string; siparis_tarihi: string; sebep: string; durum: string; urun: string; adet: number; kargo: number | null };

export const REKLAM_TURLERI = { magaza: "Mağaza reklamı", urun: "Ürün reklamı", influencer: "Influencer reklamı" } as const;
export type ReklamTuru = keyof typeof REKLAM_TURLERI;
export type ReklamRaporu = { durum: string; harcanan: number; gunluk: number | null; tiklama: number | null; goruntulenme: number | null; satis: number; ciro: number; icerikler: string[] };
export type Reklam = { id: string; tur: ReklamTuru; ad: string; baslangic: string; bitis: string | null; butce: number | null; aciklama: string; rapor: ReklamRaporu | null; rapor_zamani: string | null };

const kurus = (n: number) => Math.round(n * 100) / 100;
const GUN = 86_400_000;
const gunEkle = (t: string, n: number) => new Date(Date.parse(t) + n * GUN).toISOString().slice(0, 10);
const gunSayisi = (bas: string, bit: string) => (Date.parse(bit) - Date.parse(bas)) / GUN + 1;

/** Reklamın harcama yaptığı son gün. Rapor bitişi yazmazsa harcanan ÷ günlük bütçe kadar gün sürdüğü varsayılır. */
export function reklamSonu(r: Pick<Reklam, "baslangic" | "bitis" | "rapor" | "rapor_zamani">): string {
  const raporGunu = r.rapor_zamani?.slice(0, 10);
  const { harcanan = 0, gunluk = null } = r.rapor ?? {};
  const son = r.bitis ?? gunEkle(r.baslangic, gunluk ? Math.max(0, Math.ceil(harcanan / gunluk) - 1) : 0);
  const sinirli = raporGunu && raporGunu < son ? raporGunu : son;
  return sinirli < r.baslangic ? r.baslangic : sinirli;
}

/** Reklam harcamasının döneme düşen kısmı; harcama günlere eşit bölünür. */
export function donemHarcamasi(r: Reklam, bas: string, bit: string): number {
  if (!r.rapor) return 0;
  const son = reklamSonu(r);
  const [b, s] = [r.baslangic > bas ? r.baslangic : bas, son < bit ? son : bit];
  return s < b ? 0 : (r.rapor.harcanan * gunSayisi(b, s)) / gunSayisi(r.baslangic, son);
}

/** Reklamın bütün ürünleri eski ürünse true. Ürünü bilinmeyen reklam ortak gider sayılır (K-64). */
export const eskiReklamMi = (r: Pick<Reklam, "rapor">, eskiIcerikler: Set<string>) => Boolean(r.rapor?.icerikler.length) && r.rapor!.icerikler.every((i) => eskiIcerikler.has(i));

export type SiparisDurumu = "tamam" | "bekliyor" | "iade" | "iptal";
export function siparisDurumu({ durum, kargo }: Pick<Siparis, "durum" | "kargo">): SiparisDurumu {
  const d = durum.toLocaleLowerCase("tr");
  if (d.includes("iptal")) return "iptal";
  if (d.includes("iade")) return "iade";
  return d === "teslim edildi" && kargo !== null ? "tamam" : "bekliyor";
}

const kucuk = (s: string) => s.toLocaleLowerCase("tr");
/** Kargonun kaybettiği veya hasar verdiği ürün; satıcının ürününden kaynaklanmaz. */
export const tazminMi = (i: Pick<Iade, "sebep">) => kucuk(i.sebep).includes("tazmin");
const onayli = (i: Iade) => kucuk(i.durum).includes("onaylandı");
const iadeAnahtari = (x: { siparis_no: string | null; barkod: string }) => `${x.siparis_no}|${x.barkod}`;

/** Sipariş satırını kalan ve iade edilen kısma böler. Dönüş kargosu faturalanmadıysa gidiş kargosu kadar sayılır. */
function iadeleriAyir(siparisler: Siparis[], iadeler: Iade[]) {
  const gecerli = Map.groupBy(iadeler.filter((i) => onayli(i) && !tazminMi(i)), iadeAnahtari);
  return siparisler.map((s) => {
    const kayitlar = s.siparis_no ? (gecerli.get(iadeAnahtari(s)) ?? []) : [];
    const durum = siparisDurumu(s);
    const iadeAdet = durum === "iptal" ? 0 : durum === "iade" ? s.adet : Math.min(s.adet, kayitlar.reduce((t, i) => t + i.adet, 0));
    const oran = (s.adet - iadeAdet) / s.adet;
    const gidis = (s.kargo ?? 0) * (1 - oran);
    const donus = kayitlar.length && kayitlar.every((i) => i.kargo !== null) ? kayitlar.reduce((t, i) => t + i.kargo!, 0) : gidis;
    return { durum, iadeAdet, iadeKargosu: iadeAdet ? gidis + donus : 0, kayitlar, siparis: s, kalan: { ...s, adet: s.adet - iadeAdet, tutar: s.tutar * oran, indirim: s.indirim * oran, kargo: s.kargo === null ? null : s.kargo * oran } };
  });
}

export type UrunSatiri = { ad: string; adet: number; ciro: number; komisyon: number; kargo: number; hizmet: number; reklam: number; kalan: number; maliyet: number | null; kar: number | null };
/** Barkodun ürün adı ve birim maliyeti; sistemde olmayan eski ürün listede yoktur. */
export type BarkodBilgisi = Record<string, { ad: string; tasarim: string; maliyet: number | null }>;

/**
 * Dönemin gerçekleşen kârı. Teslim edilen siparişler gerçek komisyon, indirim ve kargoyla hesaplanır; dönemin reklam gideri adet başına eşit paylaştırılır.
 * Maliyeti bilinmeyen satışta kâr yazılmaz, maliyetten önce kalan para gösterilir.
 */
export function donemKari(siparisler: Siparis[], iadeler: Iade[], reklamGideri: number, barkodlar: BarkodBilgisi, ayar: FiyatAyari) {
  const paketSatiri: Record<string, number> = {};
  const sayi: Record<SiparisDurumu, number> = { tamam: 0, bekliyor: 0, iade: 0, iptal: 0 };
  const ayrilmis = iadeleriAyir(siparisler, iadeler);
  for (const { durum, iadeAdet, siparis: s, kalan } of ayrilmis) {
    paketSatiri[s.paket] = (paketSatiri[s.paket] ?? 0) + 1;
    sayi.iade += iadeAdet;
    if (durum !== "iade") sayi[durum] += kalan.adet;
  }
  const kdvsiz = (n: number) => n / (1 + ayar.kdv / 100);
  const reklamPayi = sayi.tamam ? reklamGideri / sayi.tamam : null;
  const urunler = new Map<string, UrunSatiri>();
  let [iadeGideri, bilinenIade, reklamsizKar, bilinenCiro, bilinenAdet, bilinenMaliyet] = [0, 0, 0, 0, 0, 0];
  for (const { durum, iadeKargosu, kalan: s } of ayrilmis) {
    // İade edilen siparişte gidiş ve dönüş kargosu gider olur (K-17).
    iadeGideri += kdvsiz(iadeKargosu);
    if (barkodlar[s.barkod]?.maliyet != null) bilinenIade += kdvsiz(iadeKargosu);
    if (durum !== "tamam" || !s.adet) continue;
    const bilgi = barkodlar[s.barkod];
    const maliyet = bilgi?.maliyet == null ? null : bilgi.maliyet * s.adet;
    const fiyat = s.tutar - s.indirim;
    const h = karHesapla(fiyat, { maliyet: maliyet ?? 0, kargo: kdvsiz(s.kargo ?? 0), komisyon: s.komisyon }, { ...ayar, hizmet: ayar.hizmet / paketSatiri[s.paket], iade: 0, reklam: 0 });
    const ad = bilgi?.ad ?? s.urun;
    const u = urunler.get(`${ad}|${maliyet === null}`) ?? { ad, adet: 0, ciro: 0, komisyon: 0, kargo: 0, hizmet: 0, reklam: 0, kalan: 0, maliyet: maliyet === null ? null : 0, kar: maliyet === null ? null : 0 };
    urunler.set(`${ad}|${maliyet === null}`, u);
    const reklam = reklamPayi! * s.adet;
    u.adet += s.adet;
    u.ciro += fiyat;
    u.komisyon += h.komisyonGideri;
    u.kargo += h.kargo;
    u.hizmet += h.hizmet;
    u.reklam += reklam;
    u.kalan += h.kar + h.maliyet - reklam;
    if (maliyet !== null) {
      u.maliyet! += maliyet;
      u.kar! += h.kar - reklam;
      reklamsizKar += h.kar;
      bilinenCiro += fiyat;
      bilinenAdet += s.adet;
      bilinenMaliyet += maliyet;
    }
  }
  const liste = [...urunler.values()];
  const topla = (k: "ciro" | "komisyon" | "kargo" | "hizmet" | "kalan") => kurus(liste.reduce((t, u) => t + u[k], 0));
  const bilinenKar = liste.reduce((t, u) => t + (u.kar ?? 0), 0) - bilinenIade;
  return {
    sayi,
    reklamPayi: reklamPayi === null ? null : kurus(reklamPayi),
    reklamGideri: kurus(reklamGideri),
    iadeGideri: kurus(iadeGideri),
    ciro: topla("ciro"), komisyon: topla("komisyon"), kargo: topla("kargo"), hizmet: topla("hizmet"),
    /** Bütün satışlardan, ürün maliyeti dışındaki giderlerden sonra kalan. */
    kalan: kurus(topla("kalan") - iadeGideri - (sayi.tamam ? 0 : reklamGideri)),
    /** Yalnızca maliyeti bilinen satışlar. */
    bilinen: { adet: bilinenAdet, ciro: kurus(bilinenCiro), maliyet: kurus(bilinenMaliyet), iade: kurus(bilinenIade), kar: kurus(bilinenKar), oran: bilinenMaliyet > 0 ? (bilinenKar / bilinenMaliyet) * 100 : null },
    /** Reklamdan önceki kârın ciroya oranı; az satışta null. */
    karOrani: bilinenAdet >= EN_AZ_KULLANIM && bilinenCiro > 0 ? (reklamsizKar - bilinenIade) / bilinenCiro : null,
    urunler: liste.map((u) => ({ ...u, ciro: kurus(u.ciro), komisyon: kurus(u.komisyon), kargo: kurus(u.kargo), hizmet: kurus(u.hizmet), reklam: kurus(u.reklam), kalan: kurus(u.kalan), maliyet: u.maliyet === null ? null : kurus(u.maliyet), kar: u.kar === null ? null : kurus(u.kar) }))
      .sort((a, b) => Number(a.kar === null) - Number(b.kar === null) || (b.kar ?? b.kalan) - (a.kar ?? a.kalan)),
  };
}
export type DonemKari = ReturnType<typeof donemKari>;

/** Fiyat hesabındaki "beklenen iade"ye yazılabilecek oran için gereken en az satış. */
export const IADE_ORANI_ICIN_SATIS = 30;

/** Tasarım başına iade oranı, sebepleri ve gideri. Oran, siparişi yüklü olan ürünlerden hesaplanır; kargo tazmini sayılmaz (K-63). */
export function iadeOzeti(siparisler: Siparis[], iadeler: Iade[], barkodlar: BarkodBilgisi, kdv: number) {
  const urunler = new Map<string, { ad: string; satilan: number; iade: number; gider: number; sebepler: Record<string, number> }>();
  const eslesen = new Set<Iade>();
  for (const { durum, iadeAdet, iadeKargosu, kayitlar, siparis: s, kalan } of iadeleriAyir(siparisler, iadeler)) {
    kayitlar.forEach((i) => eslesen.add(i));
    const ad = barkodlar[s.barkod]?.tasarim ?? s.urun;
    const u = urunler.get(ad) ?? { ad, satilan: 0, iade: 0, gider: 0, sebepler: {} };
    urunler.set(ad, u);
    u.satilan += iadeAdet + (durum === "tamam" ? kalan.adet : 0);
    u.iade += iadeAdet;
    u.gider += iadeKargosu / (1 + kdv / 100);
    for (const i of kayitlar) u.sebepler[i.sebep] = (u.sebepler[i.sebep] ?? 0) + i.adet;
    const yazili = kayitlar.reduce((t, i) => t + i.adet, 0);
    if (iadeAdet > yazili) u.sebepler["Sebep yüklenmedi"] = (u.sebepler["Sebep yüklenmedi"] ?? 0) + iadeAdet - yazili;
  }
  const topla = (l: Iade[]) => l.reduce((t, i) => t + i.adet, 0);
  const hepsi = [...urunler.values()];
  const [satilan, iade] = [hepsi.reduce((t, u) => t + u.satilan, 0), hepsi.reduce((t, u) => t + u.iade, 0)];
  return {
    satilan, iade,
    oran: satilan ? kurus((iade / satilan) * 100) : null,
    tazmin: topla(iadeler.filter(tazminMi)),
    bekleyen: topla(iadeler.filter((i) => !tazminMi(i) && !onayli(i))),
    /** Siparişi yüklü olmadığı için orana girmeyen iade. */
    siparissiz: topla(iadeler.filter((i) => !tazminMi(i) && onayli(i) && !eslesen.has(i))),
    urunler: hepsi.filter((u) => u.iade > 0).map((u) => {
      const oran = kurus((u.iade / u.satilan) * 100);
      return { ...u, gider: kurus(u.gider), oran, sebepler: Object.entries(u.sebepler).sort((a, b) => b[1] - a[1]), incele: u.satilan >= EN_AZ_KULLANIM && u.iade >= 3 && oran >= 10 };
    }).sort((a, b) => Number(b.incele) - Number(a.incele) || b.iade - a.iade),
  };
}

/** Reklamın kendini ödeyip ödemediği. karOrani, reklamdaki ürünlerin reklam öncesi kâr ÷ ciro oranıdır; bilinmiyorsa null. */
export function reklamSonucu(r: ReklamRaporu, karOrani: number | null) {
  const { harcanan, satis, ciro } = r;
  const kar = karOrani === null ? null : kurus(ciro * karOrani - harcanan);
  const karar =
    harcanan <= 0 ? "harcama yok"
    : ciro <= harcanan ? "zarar"
    : satis < EN_AZ_KULLANIM ? "az satış"
    : kar === null ? "kâr bilinmiyor"
    : kar < 0 ? "zarar" : "kârlı";
  return { karar, kar, getiri: harcanan > 0 ? ciro / harcanan : null, satisBasina: harcanan > 0 && satis > 0 ? kurus(harcanan / satis) : null } as const;
}
