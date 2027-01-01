"use client";

import { useState, useTransition } from "react";
import type { FiyatAyari } from "@/lib/fiyat";
import type { OlcuVerisi } from "@/lib/fiyat-verisi";
import { aralikGecerli, cakisir, enKotuKatmanlar, giderBul, gunEkle, indirimUygula, type Promosyon, SURESIZ, teklifHesapla } from "@/lib/kampanya";
import type { Urun } from "@/lib/kampanya-verisi";
import { HEDEF_KITLELER, KUPON_KURALLARI, KUPON_TURLERI, type KuponKapsami, kuponSorunu, type KuponTuru, YORUM_GUNLERI } from "@/lib/kupon";
import { para, sayiOku } from "@/lib/sayi";
import type { Sonuc } from "../../form";
import { BitisAlani } from "../bitis-alani";
import { promosyonKaydet } from "../islemler";
import { alan, bitisYaz, katmanOku, type KatmanYazisi, koyuDugme, sonrakiKutu, sonuclar, tarihYaz, yuzde } from "../ortak";

const kapsamAdlari: Record<KuponKapsami, string> = { tum: "Tüm Ürünlerime Oluştur", kategori: "Kategori ve / veya Marka Seçerek Oluştur", secili: "Belirli Ürünlerime Oluştur" };

export function Kupon({ ayar, olculer, urunler, promosyonlar, bugun }: { ayar: FiyatAyari; olculer: OlcuVerisi[]; urunler: Urun[]; promosyonlar: Promosyon[]; bugun: string }) {
  const [yazi, setYazi] = useState({
    tur: "urun" as KuponTuru, plus: false, kitle: HEDEF_KITLELER[0], yorumGun: YORUM_GUNLERI[0], tekrar: false, tekrarBitis: "", adet: "",
    baslangic: bugun, bitis: gunEkle(bugun, KUPON_KURALLARI.urun.gun), bitisSaati: null as string | null,
  });
  const [kapsam, setKapsam] = useState<KuponKapsami>("tum");
  const [kategori, setKategori] = useState("");
  const [modeller, setModeller] = useState<string[]>([]);
  const [katmanYazisi, setKatman] = useState<KatmanYazisi>({ tur: "tl", deger: "", altLimit: "", trendyolPayi: "", enCok: "" });
  const [mesaj, setMesaj] = useState<Sonuc>(null);
  const [bekliyor, baslat] = useTransition();
  const degistir = (yeni: Partial<typeof yazi>) => setYazi((y) => ({ ...y, ...yeni }));

  const kural = KUPON_KURALLARI[yazi.tur];
  const yuzdeVar = kural.yuzde && !yazi.plus;
  // Türün sormadığı kutuda önceden yazılı kalan değer hesaba girmez.
  const katman = katmanOku({ ...katmanYazisi, tur: yuzdeVar ? katmanYazisi.tur : "tl", altLimit: kural.sinirli ? katmanYazisi.altLimit : "", trendyolPayi: "" });
  const adet = (kural.sinirli && sayiOku(yazi.adet)) || null;
  const butceSorunu = kuponSorunu(yazi.tur, katman, adet);
  const gecerli = katman.deger > 0 && !(katman.altLimit > 0 && katman.tur === "tl" && katman.deger >= katman.altLimit) && katman.deger <= (katman.tur === "yuzde" ? 80 : Infinity);
  const isaretli = urunler.filter((u) => modeller.includes(u.model));
  // Yorum kuponunda seçilen ürünler yalnızca yorum istenenlerdir; kupon bütün ürünlerde geçer.
  const secili = kapsam === "secili" && yazi.tur !== "yorum" ? isaretli : null;
  const tekrar = yazi.tur === "takip" && yazi.tekrar;
  const sonBitis = tekrar ? yazi.tekrarBitis || SURESIZ : yazi.bitis;
  const aralik = { baslangic: yazi.baslangic, bitis: sonBitis || yazi.baslangic };
  const kampanyalar = promosyonlar.filter((p) => p.tur === "kampanya" && p.karar !== "katilmadi" && cakisir(p, aralik));
  const sorun = !aralikGecerli(yazi) ? "Başlangıç ve bitiş tarihini girin."
    : tekrar && yazi.tekrarBitis && yazi.tekrarBitis < yazi.bitis ? "Tekrarlama, ilk kuponun bitişinden önce bitemez."
    : kapsam === "kategori" && !kategori.trim() ? "Kategori veya markayı yazın."
    : kapsam === "secili" && !isaretli.length ? "Ürünleri seçin."
    : butceSorunu;

  function turSec(tur: KuponTuru, plus = false) {
    const yeni = KUPON_KURALLARI[tur];
    degistir({ tur, plus, bitis: gunEkle(yazi.baslangic || bugun, yeni.gun), bitisSaati: null });
    if (!yeni.kapsamlar.includes(kapsam)) setKapsam("tum");
  }

  const satirlar = olculer.flatMap((o) => {
    // Aynı ölçünün fiyatı veya komisyonu tasarımlar arasında farklıysa her biri ayrı satırdır.
    const gruplar = new Map<string, { fiyat: number; komisyon: number; modeller: string[]; barkodlar: Set<string> }>();
    for (const u of secili ?? []) {
      const v = u.varyantlar[o.id];
      const fiyat = v?.fiyat ?? o.fiyat;
      if (!v || fiyat === null) continue;
      const komisyon = o.istisna.komisyon ?? v.komisyon ?? ayar.komisyon;
      const anahtar = `${fiyat}|${komisyon}`;
      const grup = gruplar.get(anahtar) ?? { fiyat, komisyon, modeller: [], barkodlar: new Set() };
      grup.modeller.push(u.model);
      grup.barkodlar.add(v.barkod);
      gruplar.set(anahtar, grup);
    }
    if (!secili && o.fiyat !== null) gruplar.set("", { fiyat: o.fiyat, komisyon: o.istisna.komisyon ?? ayar.komisyon, modeller: [], barkodlar: new Set(urunler.flatMap((u) => u.varyantlar[o.id]?.barkod ?? [])) });
    return [...gruplar].flatMap(([anahtar, g]) => {
      const gider = giderBul(o, g.komisyon, ayar);
      if (!gider) return [];
      const binen = kampanyalar.filter((p) => p.urunler.some((u) => g.barkodlar.has(u.barkod)));
      const kupon = gecerli ? [katman] : [];
      return [{
        o, fiyat: g.fiyat, anahtar: `${o.id}|${anahtar}`, modeller: gruplar.size > 1 ? g.modeller.join(", ") : null,
        yuk: g.fiyat - indirimUygula(g.fiyat, kupon).satici,
        tek: teklifHesapla(g.fiyat, gider, kupon, ayar),
        birlikte: binen.length ? teklifHesapla(g.fiyat, gider, [...enKotuKatmanlar(g.fiyat, binen), ...kupon], ayar) : null,
      }];
    });
  });
  const modelYaz = (liste: Urun[]) => (liste.length > 1 ? `${liste.length} tasarım: ` : "") + liste.map((u) => u.model).join(", ");
  const kapsamYazisi = [
    secili ? modelYaz(secili) : kapsam === "kategori" ? `Kategori / marka: ${kategori.trim()}` : "Tüm ürünler",
    yazi.tur === "hedef" && yazi.kitle,
    yazi.tur === "yorum" && `son ${yazi.yorumGun} günde teslim alanlar`,
    yazi.tur === "yorum" && kapsam === "secili" && `yorum istenen ${modelYaz(isaretli)}`,
  ].filter(Boolean).join(" · ");
  const enUcuz = satirlar.length ? Math.min(...satirlar.map((s) => s.fiyat)) : null;
  const kuponTutari = katman.tur === "tl" ? katman.deger : (katman.enCok ?? null);
  const enCokYuk = Math.max(0, ...satirlar.map((s) => s.yuk));
  const kotu = satirlar.filter((s) => ["zarar", "asgari"].includes((s.birlikte ?? s.tek).sonuc)).length;

  const kaydet = () =>
    baslat(async () => {
      setMesaj(await promosyonKaydet({
        tur: "kupon", ad: KUPON_TURLERI[yazi.tur], baslangic: yazi.baslangic, bitis: sonBitis, katman,
        ayrinti: { bitisSaati: kural.saat ? yazi.bitisSaati : null, adet, plus: yazi.plus, kapsam: kapsamYazisi, ...(tekrar && { tekrar: { ilkBitis: yazi.bitis } }) },
        urunler: (secili ?? []).flatMap((u) => olculer.flatMap((o) => {
          const v = u.varyantlar[o.id];
          const fiyat = v?.fiyat ?? o.fiyat;
          return v && fiyat !== null ? [{ barkod: v.barkod, fiyat, musteri: Math.round(indirimUygula(fiyat, [katman]).musteri * 100) / 100 }] : [];
        })),
      }));
    });

  return (
    <div className="mt-6 space-y-6 text-sm" onKeyDown={sonrakiKutu}>
      <section className="space-y-3 rounded-md border border-stone-200 bg-white p-4">
        <h2 className="font-medium">1. Kupon bilgileri</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-stone-600">Kupon tipi
            <select value={yazi.plus ? "plus" : ""} onChange={(e) => (e.target.value ? turSec("urun", true) : degistir({ plus: false }))} className={alan}>
              <option value="">Kupon Oluştur</option>
              <option value="plus">trendyolplus&apos;a Özel</option>
            </select>
          </label>
          <label className="text-stone-600">Kupon türü
            <select value={yazi.tur} onChange={(e) => turSec(e.target.value as KuponTuru)} className={alan}>
              {Object.entries(KUPON_TURLERI).filter(([t]) => !yazi.plus || t === "urun").map(([t, ad]) => <option key={t} value={t}>{ad}</option>)}
            </select>
          </label>
          {yazi.tur === "hedef" && (
            <label className="text-stone-600">Hedef kitle
              <select value={yazi.kitle} onChange={(e) => degistir({ kitle: e.target.value })} className={alan}>{HEDEF_KITLELER.map((k) => <option key={k}>{k}</option>)}</select>
            </label>
          )}
          {yazi.tur === "yorum" && (
            <label className="text-stone-600">Ürünü teslim alanlar
              <select value={yazi.yorumGun} onChange={(e) => degistir({ yorumGun: Number(e.target.value) })} className={alan}>{YORUM_GUNLERI.map((g) => <option key={g} value={g}>Son {g} gün</option>)}</select>
            </label>
          )}
        </div>
        <p className="text-stone-500">{kural.aciklama}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-stone-600">{yazi.tur === "yorum" ? "Kuponu oluşturduğunuz gün" : "Başlangıç"}<input type="date" value={yazi.baslangic} onChange={(e) => degistir({ baslangic: e.target.value })} className={alan} /></label>
          {kural.saat ? <BitisAlani key={yazi.tur} ilk={{ bitis: yazi.bitis, bitisSaati: yazi.bitisSaati }} enAz={yazi.baslangic} degisti={degistir} /> : (
            <label className="text-stone-600">{yazi.tur === "yorum" ? "Tahmini bitiş" : "Bitiş"}<input type="date" value={yazi.bitis} min={yazi.baslangic} onChange={(e) => degistir({ bitis: e.target.value })} className={alan} />
              <span className="mt-1 block text-stone-500">{yazi.tur === "yorum" ? "Trendyol bu kuponda tarih sormuyor; önceki kuponlarınız 24 gün sürmüş. Rapor yükleyince gerçek bitiş yazılır." : "Saat 23:59'da biter."}</span>
            </label>
          )}
        </div>
        {yazi.tur === "takip" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-stone-600">Kupon tekrarı
              <select value={yazi.tekrar ? "1" : ""} onChange={(e) => degistir({ tekrar: Boolean(e.target.value) })} className={alan}><option value="">Tekrarlanmasın</option><option value="1">Tekrarlansın</option></select>
            </label>
            {yazi.tekrar && <label className="text-stone-600">Tekrarlama bitiş tarihi (boşsa süresiz)<input type="date" value={yazi.tekrarBitis} min={yazi.bitis} onChange={(e) => degistir({ tekrarBitis: e.target.value })} className={alan} /></label>}
            <p className={`sm:col-span-2 ${yazi.tekrar ? "text-amber-700" : "text-stone-500"}`}>{yazi.tekrar ? "Kupon tekrarlandıkça bütün ürünlerinizin önceki fiyatı düşük kalır; kampanyaya girerken sorun olur." : "Trendyol ekranında da \"Tekrarlanmasın\" seçili olduğuna bakın."}</p>
          </div>
        )}
      </section>

      <section className="space-y-3 rounded-md border border-stone-200 bg-white p-4">
        <h2 className="font-medium">2. {yazi.tur === "yorum" ? "Yorum isteyeceğiniz ürünler" : "Kupon kapsamı"}</h2>
        <label className="block text-stone-600">Kapsam
          <select value={kapsam} onChange={(e) => setKapsam(e.target.value as KuponKapsami)} className={alan}>{kural.kapsamlar.map((k) => <option key={k} value={k}>{kapsamAdlari[k]}</option>)}</select>
        </label>
        {yazi.tur === "yorum" && <p className="text-stone-500">Kazanılan kupon bütün ürünlerinizde geçer; burada yalnızca hangi ürünlere yorum istediğinizi seçersiniz.</p>}
        {kapsam === "kategori" && (
          <label className="block text-stone-600">Trendyol&apos;da seçeceğiniz kategori veya marka<input value={kategori} maxLength={100} placeholder="Kanvas Tablo" onChange={(e) => setKategori(e.target.value)} className={alan} />
            <span className="mt-1 block text-stone-500">Kanvas ürünlerinizin hepsi kupona giriyor sayılır.</span>
          </label>
        )}
        {kapsam === "secili" && (
          <fieldset>
            <legend className="text-stone-600">Tasarımlar ({isaretli.length} seçili)</legend>
            <ul className="mt-1 max-h-64 overflow-y-auto rounded border border-stone-300 px-2 py-1">
              {urunler.map((u) => (
                <li key={u.model}>
                  <label className="flex items-start gap-2 py-1.5">
                    <input type="checkbox" className="mt-1" checked={modeller.includes(u.model)} onChange={(e) => setModeller(e.target.checked ? [...modeller, u.model] : modeller.filter((m) => m !== u.model))} />
                    <span>{u.model} · {Object.keys(u.varyantlar).length} ölçü<span className="block text-stone-500">{u.ad}</span></span>
                  </label>
                </li>
              ))}
            </ul>
            {yazi.tur !== "yorum" && <p className="mt-1 text-stone-500">Seçilen tasarımın bütün ölçüleri kupona girer. Trendyol&apos;da model koduyla aynı ürünleri işaretleyin.</p>}
          </fieldset>
        )}
        {kapsam === "tum" && yazi.tur !== "yorum" && <p className="text-stone-500">Mağazanızdaki eski ürünler de kupona girer; aşağıdaki kâr hesabında onlar yok.</p>}
      </section>

      <section className="space-y-3 rounded-md border border-stone-200 bg-white p-4">
        <h2 className="font-medium">3. Kupon bütçesi</h2>
        <div className="grid grid-cols-2 gap-3">
          {yuzdeVar && (
            <label className="col-span-2 text-stone-600">Kupon indirim türü
              <select value={katman.tur} onChange={(e) => setKatman((k) => ({ ...k, tur: e.target.value as KatmanYazisi["tur"], deger: "" }))} className={alan}><option value="tl">Tutar</option><option value="yuzde">Yüzde</option></select>
            </label>
          )}
          {kural.sinirli && <label className="text-stone-600">Alışveriş alt limiti (TL)<input inputMode="decimal" value={katmanYazisi.altLimit} placeholder="0" onChange={(e) => setKatman((k) => ({ ...k, altLimit: e.target.value }))} className={alan} /></label>}
          <label className="text-stone-600">{katman.tur === "yuzde" ? "Yüzde indirimi (en fazla 80)" : "Kupon tutarı (TL)"}<input inputMode="decimal" value={katmanYazisi.deger} onChange={(e) => setKatman((k) => ({ ...k, deger: e.target.value }))} className={alan} /></label>
          {kural.sinirli && <label className="text-stone-600">Kupon adedi (10 – 5.000)<input inputMode="numeric" value={yazi.adet} onChange={(e) => degistir({ adet: e.target.value })} className={alan} /></label>}
          {katman.tur === "yuzde" && <label className="text-stone-600">Maksimum kupon tutarı (TL)<input inputMode="decimal" value={katmanYazisi.enCok} onChange={(e) => setKatman((k) => ({ ...k, enCok: e.target.value }))} className={alan} /></label>}
        </div>
        {kural.sinirli && <p className="text-stone-500">Trendyol alt limite ve maksimum tutara mağazanızın ortalama sepetine göre üst sınır koyar; sınır Trendyol ekranında kutunun altında yazar.</p>}
        {gecerli && katman.altLimit > 0 && enUcuz !== null && katman.altLimit <= enUcuz && <p className="text-amber-700">Alt limit, kupona giren en ucuz ölçünün ({para(enUcuz)} TL) üstünde değil; kupon tek ürünlük her siparişte kullanılabilir.</p>}
        {katman.tur === "yuzde" && katman.deger > 0 && !katman.enCok && <p className="text-amber-700">Maksimum tutar boş; pahalı ölçülerde indirim çok büyüyebilir.</p>}
      </section>

      <section className="space-y-3 rounded-md border border-stone-200 bg-white p-4">
        <h2 className="font-medium">4. Kupon özeti</h2>
        <p className="text-stone-500">Trendyol&apos;daki son ekranla karşılaştırın; sonra orada &quot;Onayla ve Bitir&quot;e basın.</p>
        <dl className="divide-y divide-stone-100">
          {[
            ["Kupon", `${KUPON_TURLERI[yazi.tur]}${yazi.plus ? " (trendyolplus'a Özel)" : ""}`],
            ["Kapsam", kapsamYazisi],
            kural.sinirli && ["Kupon bütçesi", adet && kuponTutari ? `${para(adet * kuponTutari)} TL` : "—"],
            [katman.tur === "yuzde" ? "Yüzde indirimi" : "Kupon tutarı", !katman.deger ? "—" : katman.tur === "yuzde" ? `${yuzde(katman.deger)}${katman.enCok ? `, en çok ${para(katman.enCok)} TL` : ""}` : `${para(katman.deger)} TL`],
            kural.sinirli && ["Alışveriş alt limiti", `${para(katman.altLimit)} TL`],
            kural.sinirli && ["Kupon adedi", adet ? adet.toLocaleString("tr-TR") : "—"],
            ["Geçerlilik", yazi.baslangic && yazi.bitis ? `${tarihYaz(yazi.baslangic)} – ${bitisYaz(yazi.bitis, kural.saat ? yazi.bitisSaati : null)}${yazi.tur === "yorum" ? " (tahmini)" : ""}` : "—"],
            tekrar && ["Tekrarlama bitişi", bitisYaz(sonBitis)],
          ].filter((x): x is [string, string] => Array.isArray(x)).map(([ad, deger]) => <div key={ad} className="flex justify-between gap-4 py-1.5"><dt className="text-stone-600">{ad}</dt><dd className="text-right">{deger}</dd></div>)}
        </dl>
        <p className="text-stone-500">{kural.iptal}</p>
        <button type="button" onClick={kaydet} disabled={bekliyor || sorun !== null} className={koyuDugme}>Kuponu kaydet</button>
        {sorun && <p className="text-stone-600">{sorun}</p>}
        {mesaj && <p role="status" className={mesaj.tamam ? "text-green-700" : "text-red-700"}>{mesaj.mesaj}</p>}
      </section>
      <section>
        <h2 className="font-medium">Kupon kullanılan siparişte kâr</h2>
        {secili && !satirlar.length ? <p className="mt-1 text-stone-600">Kupona girecek tasarımları seçin.</p> : !gecerli ? <p className="mt-1 text-stone-600">İndirimi yazın; TL indirimi alt limitten küçük olmalı.</p> : (
          <>
            <p className={`mt-1 ${kotu ? "text-red-700" : "text-green-700"}`}>{kotu ? `${kotu} ölçüde ${ayar.asgari === null ? "zarar var" : "kâr asgarinin altında"}.` : `Bütün ölçüler ${ayar.asgari === null ? "kârda" : "asgari kârın üstünde"}.`}</p>
            <p className="mt-1 text-stone-600">
              Ürün başına size yükü en çok {para(enCokYuk)} TL. {adet ? `${adet} kupon tek ürünlük siparişlerde kullanılırsa toplam en çok ${para(enCokYuk * adet)} TL.` : kural.sinirli ? "Toplam yük için kupon adedini yazın." : "Bu kuponda adet sınırı yok; toplam yükün üst sınırı da yok."}
              {katman.altLimit > 0 && " Alt limitin altındaki ölçülerde, indirimin sepetten o ürüne düşen payı alınır."}
            </p>
          </>
        )}
        {kampanyalar.length > 0 && <p className="mt-1 text-stone-600">Aynı tarihlerdeki kampanyalar: {kampanyalar.map((k) => k.ad).join("; ")}.</p>}
        <div className="mt-2 overflow-x-auto rounded-md border border-stone-200 bg-white">
          <table className="w-full whitespace-nowrap text-right">
            <thead className="border-b border-stone-200 text-stone-500"><tr>{["Ölçü", "Fiyat", "Müşteri öder", "Net kâr", "Kampanyayla birlikte"].map((b, i) => <th key={b} className={`px-3 py-2 font-normal ${i ? "" : "text-left"}`}>{b}</th>)}</tr></thead>
            <tbody>
              {satirlar.map(({ o, fiyat, anahtar, modeller: ayri, tek, birlikte }) => (
                <tr key={anahtar} className="border-t border-stone-100">
                  <td className="px-3 py-1.5 text-left">{o.yukseklik} × {o.en}{ayri && <span className="block max-w-56 whitespace-normal text-stone-500">{ayri}</span>}</td><td className="px-3">{para(fiyat)}</td><td className="px-3">{para(tek.musteri)}</td>
                  {[tek, birlikte].map((h, i) => <td key={i} className="px-3">{h ? <span className={`rounded px-1.5 py-0.5 ${sonuclar[h.sonuc][1]}`}>{para(h.kar)} ({yuzde(h.maliyetOrani)})</span> : "—"}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
