import { IADE_ORANI_ICIN_SATIS } from "@/lib/karlilik";
import { karlilikVerisi } from "@/lib/karlilik-verisi";
import { EN_AZ_KULLANIM } from "@/lib/kupon";
import { oturumZorunlu } from "@/lib/oturum";
import { para } from "@/lib/sayi";
import { alan, koyuDugme, tarihYaz, yuzde } from "../kampanya/ortak";
import { AyarDugmesi, DonemiSil, Raporlar } from "./raporlar";
import { Reklamlar } from "./reklamlar";

export default async function Karlilik({ searchParams }: { searchParams: Promise<{ bas?: string; bit?: string; tum?: string }> }) {
  const { supabase } = await oturumZorunlu();
  const veri = await karlilikVerisi(supabase, await searchParams);
  if (!veri || veri === "kurulum") return <p role="alert" className="text-sm text-red-700">{veri ? "Kârlılık tabloları henüz kurulmadı (0007 ve 0008)." : "Veriler okunamadı."}</p>;
  const { donem: d, iadeler: ia, bas, bit, tum, yuklu } = veri;
  const b = d.bilinen;
  const eksi = (n: number) => (n ? `−${para(n)}` : para(0));
  return (
    <>
      <h1 className="text-xl font-semibold">Kârlılık</h1>
      <p className="mt-1 max-w-3xl text-sm text-stone-600">Trendyol&apos;dan indirdiğiniz sipariş, iade ve reklam raporlarıyla gerçek kâr. Reklam gideri, satılan bütün ürünlere eşit paylaştırılır.</p>
      <div className="mt-6 space-y-6 text-sm">
        <Raporlar bas={bas} bit={bit} tum={tum} yorumlanir={d.sayi.tamam > 0 || veri.reklamlar.some((r) => r.rapor)} />

        <section className="space-y-4 rounded-md border border-stone-200 bg-white p-4">
          <form key={`${bas}${bit}${tum}`} className="flex flex-wrap items-end gap-3">
            <label className="text-stone-600">Dönem başı<input type="date" name="bas" defaultValue={bas} required className={alan} /></label>
            <label className="text-stone-600">Dönem sonu<input type="date" name="bit" defaultValue={bit} required className={alan} /></label>
            <label className="flex items-center gap-2 py-2"><input type="checkbox" name="tum" value="1" defaultChecked={tum} /> Eski ürünleri de kat</label>
            <button className={koyuDugme}>Göster</button>
            <span className="py-2 text-stone-500">{yuklu ? `Yüklü siparişler: ${tarihYaz(yuklu.ilk)} – ${tarihYaz(yuklu.son)}` : "Henüz sipariş raporu yüklenmedi."}</span>
          </form>
          {veri.gizlenen > 0 && <p className="text-stone-600">Yalnızca yeni ürünler hesaplandı; eski ürünlere ait {veri.gizlenen} sipariş satırı katılmadı.</p>}
          {yuklu && (bas < yuklu.ilk || bit > yuklu.son) && <p className="text-amber-800">Bu dönemin bir kısmında yüklü sipariş yok; sonuç eksik olabilir.</p>}
          <div className="grid gap-6 sm:grid-cols-2">
            <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1">
              <dt className="col-span-2 font-medium">Teslim edilen {d.sayi.tamam} ürün</dt>
              {([["Satış (indirimden sonra, KDV dahil)", para(d.ciro)], ["Komisyon", eksi(d.komisyon)], ["Kargo", eksi(d.kargo)], ["Hizmet bedeli", eksi(d.hizmet)], ["Reklam", eksi(d.reklamGideri)], ["İade kargosu", eksi(d.iadeGideri)]] as const).map(([k, v]) => <div key={k} className="contents"><dt className="text-stone-600">{k}</dt><dd className="text-right">{v}</dd></div>)}
              <dt className="font-medium">Ürün maliyetinden önce kalan</dt><dd className="text-right font-medium">{para(d.kalan)}</dd>
              <dt className="col-span-2 text-stone-500">Giderler KDV hariçtir; satıştaki KDV de düşülmüştür.</dt>
            </dl>
            <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 self-start">
              <dt className="col-span-2 font-medium">Maliyeti bilinen {b.adet} ürün</dt>
              {b.adet > 0 ? (
                <>
                  <dt className="text-stone-600">Satış</dt><dd className="text-right">{para(b.ciro)}</dd>
                  <dt className="text-stone-600">Ürün maliyeti</dt><dd className="text-right">{eksi(b.maliyet)}</dd>
                  {b.iade > 0 && <><dt className="text-stone-600">İade kargosu</dt><dd className="text-right">{eksi(b.iade)}</dd></>}
                  <dt className="font-medium">Net kâr</dt><dd className={`text-right font-medium ${b.kar < 0 ? "text-red-700" : "text-green-700"}`}>{para(b.kar)}</dd>
                  <dt className="text-stone-600">Maliyete göre</dt><dd className="text-right">{yuzde(b.oran)}</dd>
                  <dt className="col-span-2 text-stone-500">Komisyon, kargo, hizmet bedeli ve reklam payı da düşülmüştür. Bugünkü maliyetlerle, gelir vergisinden önce.</dt>
                </>
              ) : <dd className="col-span-2 text-stone-600">Bu dönemde maliyeti bilinen ürün teslim edilmedi; net kâr yazılamaz.</dd>}
            </dl>
          </div>
          {(d.sayi.bekliyor > 0 || d.sayi.iade > 0 || d.sayi.iptal > 0) && <p className="text-stone-600">Hesaba girmeyenler: {[d.sayi.bekliyor && `${d.sayi.bekliyor} teslim edilmemiş veya kargosu faturalanmamış`, d.sayi.iade && `${d.sayi.iade} iade`, d.sayi.iptal && `${d.sayi.iptal} iptal`].filter(Boolean).join(", ")} ürün.</p>}
          {d.reklamPayi !== null && (
            <div className="flex flex-wrap items-center gap-3 border-t border-stone-100 pt-4">
              <p>Adet başına reklam gideri <b>{para(d.reklamPayi)} TL</b>. Fiyat hesabında kayıtlı pay {para(veri.kayitliPay)} TL.</p>
              {d.sayi.tamam < EN_AZ_KULLANIM ? <span className="text-stone-500">Güvenilir pay için en az {EN_AZ_KULLANIM} teslimat gerekir.</span> : d.reklamPayi !== veri.kayitliPay && <AyarDugmesi key={`reklam${bas}${bit}`} alan="reklam" deger={d.reklamPayi} />}
            </div>
          )}
        </section>

        {d.urunler.length > 0 && (
          <section>
            <h2 className="font-medium">Ürünlere göre</h2>
            <div className="mt-2 overflow-x-auto rounded-md border border-stone-200 bg-white">
              <table className="w-full whitespace-nowrap text-right">
                <thead className="border-b border-stone-200 text-stone-500"><tr>{["Ürün", "Adet", "Satış", "Komisyon", "Kargo", "Reklam payı", "Maliyetten önce", "Maliyet", "Net kâr"].map((x, i) => <th key={x} className={`px-3 py-2 font-normal ${i ? "" : "text-left"}`}>{x}</th>)}</tr></thead>
                <tbody>
                  {d.urunler.map((u) => (
                    <tr key={`${u.ad}${u.kar === null}`} className="border-t border-stone-100">
                      <td className="max-w-64 truncate px-3 py-1.5 text-left" title={u.ad}>{u.ad}</td><td className="px-3">{u.adet}</td><td className="px-3">{para(u.ciro)}</td><td className="px-3">{para(u.komisyon)}</td><td className="px-3">{para(u.kargo)}</td><td className="px-3">{para(u.reklam)}</td><td className="px-3">{para(u.kalan)}</td><td className="px-3">{para(u.maliyet)}</td>
                      <td className={`px-3 font-medium ${u.kar === null ? "" : u.kar < 0 ? "text-red-700" : "text-green-700"}`}>{para(u.kar)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
        <section className="space-y-3 rounded-md border border-stone-200 bg-white p-4">
          <h2 className="font-medium">İadeler</h2>
          {ia.satilan > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <p>{ia.satilan} üründen {ia.iade} iade: <b>{yuzde(ia.oran)}</b>. Fiyat hesabında beklenen iade {yuzde(veri.kayitliIade)}.</p>
              {ia.satilan < IADE_ORANI_ICIN_SATIS ? <span className="text-stone-500">Güvenilir oran için en az {IADE_ORANI_ICIN_SATIS} satış gerekir.</span> : ia.oran !== null && ia.oran < 100 && ia.oran !== veri.kayitliIade && <AyarDugmesi key={`iade${bas}${bit}`} alan="iade" deger={ia.oran} />}
            </div>
          )}
          {ia.urunler.length > 0 ? (
            <ul className="space-y-2">
              {ia.urunler.map((u) => (
                <li key={u.ad} className="border-t border-stone-100 pt-2">
                  <p><span className="font-medium">{u.ad}</span>{u.incele && <span className="ml-2 rounded bg-red-50 px-2 py-0.5 text-red-700">incele</span>}</p>
                  <p>{u.satilan} satıştan {u.iade} iade ({yuzde(u.oran)}) · kargo gideri {para(u.gider)} TL · {u.sebepler.map(([s, n]) => `${s}: ${n}`).join(", ")}</p>
                  {u.satilan < EN_AZ_KULLANIM && <p className="text-stone-500">Karar için az satış; en az {EN_AZ_KULLANIM} satış bekleyin.</p>}
                </li>
              ))}
            </ul>
          ) : <p className="text-stone-600">Bu dönemin siparişlerinde iade yok veya iade raporu yüklenmedi.</p>}
          {(ia.tazmin > 0 || ia.bekleyen > 0 || ia.siparissiz > 0) && <p className="text-stone-600">Orana girmeyenler: {[ia.tazmin && `${ia.tazmin} kargo tazmini`, ia.bekleyen && `${ia.bekleyen} onaylanmamış`, ia.siparissiz && `${ia.siparissiz} siparişi yüklü olmayan`].filter(Boolean).join(", ")} iade.</p>}
        </section>
        <Reklamlar reklamlar={veri.reklamlar} />
        <DonemiSil key={`sil${bas}${bit}`} bas={bas} bit={bit} donem={`${tarihYaz(bas)} – ${tarihYaz(bit)}`} silinecek={veri.silinecek} />
      </div>
    </>
  );
}
