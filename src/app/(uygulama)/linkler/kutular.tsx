import { Form } from "../form";
import { kutulariKaydet } from "./islemler";

const adlar = ["Ana görsel (salon)", "Genç odası", "Yatak odası", "Ölçü rehberi", "Çalışma odası", "Antre", "Salon 2", "Detay"];

/** Tasarımın 8 görsel linki; her kutu Excel'deki bir Görsel sütunudur. */
export function LinkKutulari({ id, gorseller }: { id: string; gorseller: string[] }) {
  return (
    <Form islem={kutulariKaydet} dugmeler={[{ ad: "Linkleri kaydet" }]}>
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-3 text-sm sm:grid-cols-2">
        {adlar.map((ad, i) => (
          <div key={ad} className="flex items-center gap-3">
            {gorseller[i] ? (
              // eslint-disable-next-line @next/next/no-img-element -- Trendyol'daki görselin küçük önizlemesi
              <img src={gorseller[i]} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-18 w-12 shrink-0 rounded border border-stone-200 object-cover" />
            ) : <span className="h-18 w-12 shrink-0 rounded border border-dashed border-stone-300" />}
            <label className="block min-w-0 flex-1">{i + 1}. {ad}
              <input name={`gorsel${i + 1}`} defaultValue={gorseller[i] ?? ""} placeholder="https://" className="mt-1 block w-full rounded border border-stone-300 bg-white px-2 py-1.5" />
            </label>
          </div>
        ))}
      </div>
    </Form>
  );
}
