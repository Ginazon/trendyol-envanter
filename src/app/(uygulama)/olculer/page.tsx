import { oturumZorunlu } from "@/lib/oturum";
import { Form } from "../form";
import { olculeriKaydet } from "./islemler";

const alan = "w-28 rounded border border-stone-300 bg-white px-2 py-1 text-right";
const yaz = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));

export default async function Olculer() {
  const { supabase } = await oturumZorunlu();
  const { data, error } = await supabase
    .from("seriler").select("id, ad, olculer(id, yukseklik, en, maliyet, fiyat)")
    .order("sira").order("yukseklik", { referencedTable: "olculer" });

  return (
    <>
      <h1 className="text-xl font-semibold">Ölçü ve fiyat</h1>
      <p className="mt-1 text-sm text-stone-600">Satış fiyatı KDV dahildir ve bu ölçüdeki bütün tasarımlara uygulanır. İstisna fiyatı olan varyantlar etkilenmez.</p>
      {error && <p role="alert" className="mt-4 text-sm text-red-700">Ölçüler okunamadı.</p>}
      {data?.length === 0 && <p className="mt-4 text-sm">Henüz ölçü yok; Yedek sayfasından başlangıç verisini yükleyin.</p>}
      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        {data?.map((seri) => (
          <section key={seri.id} className="rounded-md border border-stone-200 bg-white p-4">
            <h2 className="mb-3 font-medium">{seri.ad} serisi</h2>
            <Form islem={olculeriKaydet} dugmeler={[{ ad: "Kaydet" }]}>
              <table className="w-full text-sm">
                <thead className="text-left text-stone-500"><tr><th className="font-normal">Yükseklik × en</th><th className="font-normal">Maliyet (TL)</th><th className="font-normal">Satış fiyatı (TL)</th></tr></thead>
                <tbody>
                  {seri.olculer.map((o) => {
                    const ad = `${o.yukseklik} × ${o.en}`;
                    return (
                      <tr key={o.id}>
                        <td className="py-1">{ad} cm<input type="hidden" name="id" value={o.id} /></td>
                        <td><input name="maliyet" inputMode="decimal" defaultValue={yaz(o.maliyet)} aria-label={`${ad} maliyet`} className={alan} /></td>
                        <td><input name="fiyat" inputMode="decimal" defaultValue={yaz(o.fiyat)} aria-label={`${ad} satış fiyatı`} className={alan} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Form>
          </section>
        ))}
      </div>
    </>
  );
}
