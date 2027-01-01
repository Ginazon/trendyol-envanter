import Link from "next/link";
import { type Katman, type Promosyon, SURESIZ } from "@/lib/kampanya";
import { para, sayiOku } from "@/lib/sayi";

export const alan = "mt-1 block w-full rounded border border-stone-300 bg-white px-2 py-2 text-stone-900";
export const koyuDugme = "rounded-md bg-stone-900 px-3 py-2 font-medium text-white hover:bg-stone-700 disabled:opacity-50";
export const acikDugme = "rounded-md border border-stone-300 bg-white px-3 py-1.5 hover:bg-stone-100 disabled:opacity-50";
export const yuzde = (n: number | null) => (n === null ? "—" : `%${n.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}`);
export const tarihYaz = (t: string) => new Date(`${t}T00:00:00Z`).toLocaleDateString("tr-TR", { timeZone: "UTC" });
/** Bitiş günü ve varsa saati; süresiz tekrarlanan kuponda "süresiz". */
export const bitisYaz = (bitis: string, saat?: string | null) => (bitis >= SURESIZ ? "süresiz" : `${tarihYaz(bitis)}${saat ? ` ${saat}` : ""}`);
export const donemYaz = (p: Promosyon) => `${tarihYaz(p.baslangic)} – ${bitisYaz(p.bitis, p.ayrinti.bitisSaati)}${p.ayrinti.tekrar ? " tekrarlanıyor" : ""}`;
export const sonuclar = {
  zarar: ["Zarar", "bg-red-100 text-red-800"],
  asgari: ["Asgari kârın altında", "bg-red-50 text-red-700"],
  hedef: ["Hedefin altında, asgarinin üstünde", "bg-amber-50 text-amber-800"],
  uygun: ["Uygun", "bg-green-50 text-green-800"],
} as const;

/** Enter, formu göndermek yerine sonraki kutuya geçer. */
export function sonrakiKutu(e: React.KeyboardEvent<HTMLElement>) {
  if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement)) return;
  e.preventDefault();
  const kutular = [...e.currentTarget.querySelectorAll("input")];
  kutular[kutular.indexOf(e.target) + 1]?.focus();
}

/** Ekrandaki indirim kutuları. */
export type KatmanYazisi = { tur: Katman["tur"]; deger: string; altLimit: string; trendyolPayi: string; enCok: string };
export const katmanYaz = (k: Katman): KatmanYazisi => {
  const yaz = (n: number) => (n ? String(n).replace(".", ",") : "");
  return { tur: k.tur, deger: yaz(k.deger), altLimit: yaz(k.altLimit), trendyolPayi: yaz(k.trendyolPayi), enCok: yaz(k.enCok ?? 0) };
};
export const katmanOku = (y: KatmanYazisi): Katman => ({ tur: y.tur, deger: sayiOku(y.deger) ?? 0, altLimit: sayiOku(y.altLimit) ?? 0, trendyolPayi: Math.min(100, sayiOku(y.trendyolPayi) ?? 0), enCok: (y.tur === "yuzde" && sayiOku(y.enCok)) || null });
export const katmanMetni = (k: Katman) =>
  `${k.altLimit ? `${para(k.altLimit)} TL üzerine ` : ""}${k.tur === "tl" ? `${para(k.deger)} TL` : yuzde(k.deger)} indirim${k.enCok ? `, en çok ${para(k.enCok)} TL` : ""}${k.trendyolPayi ? `, ${yuzde(k.trendyolPayi)} Trendyol karşılar` : ""}`;

export function KatmanAlanlari({ deger, degistir }: { deger: KatmanYazisi; degistir: (yeni: Partial<KatmanYazisi>) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <label className="text-stone-600">İndirim<input inputMode="decimal" value={deger.deger} onChange={(e) => degistir({ deger: e.target.value })} className={alan} /></label>
      <label className="text-stone-600">Birimi
        <select value={deger.tur} onChange={(e) => degistir({ tur: e.target.value as Katman["tur"] })} className={alan}><option value="tl">TL</option><option value="yuzde">%</option></select>
      </label>
      <label className="text-stone-600">Sepet alt limiti (TL)<input inputMode="decimal" value={deger.altLimit} placeholder="Yok" onChange={(e) => degistir({ altLimit: e.target.value })} className={alan} /></label>
      <label className="text-stone-600">Trendyol&apos;un payı (%)<input inputMode="decimal" value={deger.trendyolPayi} placeholder="0" onChange={(e) => degistir({ trendyolPayi: e.target.value })} className={alan} /></label>
      {deger.tur === "yuzde" && <label className="text-stone-600">En çok indirim (TL)<input inputMode="decimal" value={deger.enCok} placeholder="Yok" onChange={(e) => degistir({ enCok: e.target.value })} className={alan} /></label>}
    </div>
  );
}

const sekmeler = [["/kampanya", "Hesaplayıcı"], ["/kampanya/katilim", "Katılım Excel'i"], ["/kampanya/kupon", "Kupon"], ["/kampanya/rapor", "Kupon sonuçları"], ["/kampanya/kayitlar", "Kayıtlar"]];

export function Baslik({ secili, eksik, children }: { secili: string; eksik: string[]; children: React.ReactNode }) {
  return (
    <>
      <h1 className="text-xl font-semibold">Kampanya</h1>
      <nav className="mt-3 flex flex-wrap gap-4 text-sm">
        {sekmeler.map(([yol, ad]) => <Link key={yol} href={yol} className={yol === secili ? "font-medium underline" : "text-stone-600"}>{ad}</Link>)}
      </nav>
      <p className="mt-3 max-w-3xl text-sm text-stone-600">{children}</p>
      {eksik.length > 0 && <p role="alert" className="mt-4 rounded-md bg-amber-50 p-3 text-sm">Okunamadı: {eksik.join(", ")}. Veritabanı kurulumu eksik olabilir.</p>}
    </>
  );
}
