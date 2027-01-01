import Link from "next/link";
import { oturumZorunlu } from "@/lib/oturum";
import { para, zaman } from "@/lib/sayi";
import { ortamAl, type Taslak, taslaklariAl } from "@/lib/trendyol/sablon";
import { baslikYaz, EN_UZUN_BASLIK, EN_UZUN_MODEL, sabitSorunlari, tasarimSatirlari } from "@/lib/trendyol/yukleme";
import { Form } from "../form";
import { LinkKutulari } from "../linkler/kutular";
import { OnayDugmesi } from "../urunler/onay";
import { IndirFormu } from "./indir-formu";
import { tasarimKaydet } from "./islemler";
import { MetinKutulari } from "./oneri";

const alan = "mt-1 block w-full rounded border border-stone-300 bg-white px-2 py-1.5";

type Istenen = { model?: string | string[]; seri?: string | string[]; yon?: string | string[] };

export default async function YeniUrun({ searchParams }: { searchParams: Promise<Istenen> }) {
  const { supabase } = await oturumZorunlu();
  const istenen = await searchParams;
  const [ortam, taslaklar, seriler] = await Promise.all([ortamAl(supabase), taslaklariAl(supabase), supabase.from("seriler").select("id, ad").order("sira")]);
  if (!ortam || !taslaklar || seriler.error) return <p role="alert" className="text-sm text-red-700">Veriler okunamadı.</p>;

  const { secenekler } = ortam.sablon;
  const sabitEksik = sabitSorunlari(ortam);
  const liste = taslaklar.map((t) => ({ t, baslik: baslikYaz(t, ortam), ...tasarimSatirlari(t, ortam) }));

  // Mockup sayfasından gelen seçim (K-65); yalnızca kutuları doldurur, kullanıcı Ekle deyince kaydedilir.
  const gelen = {
    model: typeof istenen.model === "string" ? istenen.model.slice(0, EN_UZUN_MODEL) : "",
    seri: seriler.data.find((s) => s.ad === istenen.seri),
    yon: istenen.yon === "yatay" || istenen.yon === "dikey" ? istenen.yon : "",
  };

  const alanlar = (t?: Taslak) => (
    <div className="grid gap-3 text-sm sm:grid-cols-2">
      {t ? <input type="hidden" name="id" value={t.id} /> : (
        <label className="block">Model kodu
          <input name="model_kodu" required maxLength={EN_UZUN_MODEL} defaultValue={gelen.model} placeholder="YILDIZLIGECE" className={alan} />
        </label>
      )}
      <label className="block">Tablo adı (başlığa girer)
        <input name="ad" required defaultValue={t?.ad} placeholder="Van Gogh Yıldızlı Gece" className={alan} />
      </label>
      <label className="block">Seri
        <select name="seri_id" required defaultValue={t ? (t.seri_id ?? "") : (gelen.seri?.id ?? "")} className={alan}>
          <option value="" disabled>Seçin</option>
          {seriler.data.map((s) => <option key={s.id} value={s.id}>{s.ad}</option>)}
        </select>
      </label>
      <label className="block">Yön
        <select name="yon" required defaultValue={t ? (t.dikey ? "dikey" : "yatay") : gelen.yon} className={alan}>
          <option value="" disabled>Seçin</option>
          <option value="yatay">Yatay (ör. 80×120)</option>
          <option value="dikey">Dikey (ör. 120×80)</option>
        </select>
      </label>
      {([["tema", "Tema", secenekler["Tema / Stil"]], ["renk", "Renk", secenekler["Web Color"]]] as const).map(([ad, etiket, degerler]) => (
        <label key={ad} className="block">{etiket}
          <select name={ad} required defaultValue={t?.[ad] ?? ""} className={alan}>
            <option value="" disabled>Seçin</option>
            {degerler.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
      ))}
      <details className="sm:col-span-2" open={Boolean(t?.baslik || t?.aciklama)}>
        <summary className="cursor-pointer text-stone-600">Başlık ve açıklamayı yaz veya yapay zekâya önert (boşsa şablondan gelir)</summary>
        <MetinKutulari baslik={t?.baslik ?? ""} aciklama={t?.aciklama ?? ""} />
      </details>
    </div>
  );

  return (
    <>
      <h1 className="text-xl font-semibold">Yeni ürün</h1>
      <p className="mt-1 max-w-3xl text-sm text-stone-600">
        Tasarımı ekleyin; ölçüler, fiyatlar ve barkodlar seriden gelir. Görsel linklerini tasarımın altındaki kutulara yapıştırın. Eksiği kalmayan tasarımlar tek Excel dosyasında iner.
      </p>
      {sabitEksik.length > 0 && (
        <p role="alert" className="mt-4 rounded-md bg-amber-50 p-3 text-sm"><Link href="/ayarlar" className="underline">Sabit bilgiler</Link> düzeltilmeden dosya inmez: {sabitEksik.join(", ")}.</p>
      )}
      <section className="mt-6 rounded-md border border-stone-200 bg-white p-4">
        <h2 className="mb-3 font-medium">Tasarım ekle</h2>
        {gelen.seri && gelen.yon && <p className="mb-3 text-sm text-stone-600">Model kodu, seri ({gelen.seri.ad}) ve yön ({gelen.yon}) mockuptan geldi; kalanları doldurup ekleyin.</p>}
        <Form key={`${gelen.model}${gelen.seri?.id}${gelen.yon}`} islem={tasarimKaydet} dugmeler={[{ ad: "Ekle", deger: "kaydet" }]}>{alanlar()}</Form>
      </section>

      {liste.length > 0 && <div className="mt-8"><IndirFormu kapali={sabitEksik.length > 0 || liste.every((x) => x.sorunlar.length > 0)} /></div>}
      {([
        ["Taslaklar", "Eksiği olmayanlar işaretli gelir; istediğiniz kadar biriktirip tek dosyada indirebilirsiniz.", liste.filter((x) => !x.t.indirildi)],
        ["Dosyası indirildi, onay bekliyor", "Trendyol onaylayınca ürünün içindeki “Onaylandı”ya basın, buradan çıkar. Yeniden göndermek gerekirse soldaki kutuyu işaretleyin.", liste.filter((x) => x.t.indirildi)],
      ] as const).map(([ad, aciklama, grup], sira) => (sira === 0 || grup.length > 0) && (
      <section key={ad}>
      <h2 className="mt-8 font-medium">{ad} ({grup.length})</h2>
      <p className="mt-1 text-sm text-stone-600">{aciklama}</p>
      {sira === 1 && grup.length > 1 && <div className="mt-2"><OnayDugmesi modeller={grup.map((x) => x.t.model_kodu)} ad={`Hepsi onaylandı (${grup.length})`} /></div>}
      <div className="mt-3 divide-y divide-stone-200 rounded-md border border-stone-200 bg-white empty:hidden">
        {grup.map(({ t, baslik, satirlar, sorunlar }) => (
          <div key={t.id} className="flex items-start gap-3 px-4 py-3 text-sm">
            {/* Hazır olma durumu değişince kutu yeniden kurulur, işaret güncel kalır. */}
            <input key={String(sorunlar.length > 0)} type="checkbox" name="id" value={t.id} form="indir" aria-label={`${t.model_kodu} seç`} disabled={sorunlar.length > 0} defaultChecked={!sorunlar.length && !t.indirildi} className="mt-1" />
            <details className="min-w-0 flex-1">
              <summary className="cursor-pointer">
                <span className="font-medium">{t.model_kodu}</span> · {t.varyantlar.length} ölçü · {t.dikey ? "dikey" : "yatay"} · {t.gorseller.filter(Boolean).length} görsel linki
                <span className="mt-0.5 block text-stone-600">{baslik} ({baslik.length}/{EN_UZUN_BASLIK})</span>
                {sorunlar.length ? <span className="mt-0.5 block text-amber-700">Eksik: {sorunlar.join(", ")}</span> : <span className="mt-0.5 block text-green-700">{t.indirildi ? `Dosyası ${zaman(t.indirildi)} indirildi` : "Dosyaya hazır"}</span>}
              </summary>
              {t.indirildi && <div className="mt-3"><OnayDugmesi modeller={[t.model_kodu]} /></div>}
              {satirlar.length > 0 && (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="text-stone-500"><tr><th className="font-normal">Barkod</th><th className="font-normal">Boyut</th><th className="font-normal">Desi</th><th className="font-normal">Fiyat</th></tr></thead>
                    <tbody>
                      {satirlar.map((s) => (
                        <tr key={s.Barkod}><td className="py-1 pr-3">{s.Barkod}</td><td className="pr-3">{s["Boyut/Ebat"]}</td><td className="pr-3">{s.Desi}</td><td>{para(Number(s["Trendyol'da Satılacak Fiyat (KDV Dahil)"]))}</td></tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-2 text-stone-600">{satirlar[0]["Ürün Açıklaması"]}</p>
                </div>
              )}
              <h3 className="mt-4 mb-2 font-medium">Görsel linkleri</h3>
              <LinkKutulari id={t.id} gorseller={t.gorseller} />
              <h3 className="mt-6 mb-2 font-medium">Tasarım bilgileri</h3>
              <div>
                <Form islem={tasarimKaydet} dugmeler={[{ ad: "Kaydet", deger: "kaydet" }, { ad: "Taslağı sil", deger: "sil", onay: `${t.model_kodu} silinsin mi? Görsel linkleri de silinir.` }]}>{alanlar(t)}</Form>
              </div>
            </details>
          </div>
        ))}
      </div>
      </section>
      ))}
    </>
  );
}
