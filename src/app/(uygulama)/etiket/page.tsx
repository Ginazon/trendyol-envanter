import Link from "next/link";
import { yonlu } from "@/lib/mockup/yerlesim";
import { oturumZorunlu } from "@/lib/oturum";
import { Etiketler } from "./etiketler";

type Satir = { model_kodu: string; ad: string; dikey: boolean | null; varyantlar: { barkod: string; olcu: { yukseklik: number; en: number } | null }[] };

export default async function Etiket() {
  const { supabase } = await oturumZorunlu();
  const [tasarimlar, sabit] = await Promise.all([
    supabase.from("tasarimlar").select("model_kodu, ad, dikey, varyantlar(barkod, olcu:olculer(yukseklik, en))").in("durum", ["taslak", "yayinda", "yeniden_listelenecek"]).order("olusturma", { ascending: false }),
    supabase.from("sabit_bilgiler").select("anahtar, deger"),
  ]);
  if (tasarimlar.error || sabit.error) return <p role="alert" className="text-sm text-red-700">Veriler okunamadı.</p>;

  const s = Object.fromEntries(sabit.data.map((b) => [b.anahtar, b.deger as string]));
  const uretici = { marka: s.marka ?? "", uretici: s.uretici ?? "", adres: s.adres ?? "", mail: s.mail ?? "", mensei: s.mensei ?? "", talimat: s.talimat ?? "" };
  const urunler = (tasarimlar.data as unknown as Satir[]).flatMap((t) => {
    const olculer = t.varyantlar
      .flatMap((v) => (v.olcu ? [{ barkod: v.barkod, ...yonlu({ yukseklik: v.olcu.yukseklik, en: v.olcu.en }, t.dikey) }] : []))
      .toSorted((a, b) => a.en - b.en)
      .map((o) => ({ barkod: o.barkod, olcu: `${o.yukseklik}×${o.en}` }));
    return olculer.length ? [{ model: t.model_kodu, ad: t.ad, olculer }] : [];
  });
  return (
    <>
      <h1 className="text-xl font-semibold">Etiket</h1>
      <p className="mt-1 max-w-3xl text-sm text-stone-600">
        Ürünü seçip ölçülerin yanına kaç etiket istediğinizi yazın. Bir tablo için 2 etiket: biri kasanın arkasına, biri kutuya. Üretici bilgileri <Link href="/ayarlar" className="underline">Ayarlar</Link>&apos;dan gelir.
      </p>
      {Object.values(uretici).some((d) => !d) ? (
        <p role="alert" className="mt-4 rounded-md bg-amber-50 p-3 text-sm">Ayarlar&apos;daki marka, üretici, adres, e-posta, menşei ve kullanım talimatı dolu olmalı.</p>
      ) : (
        <Etiketler uretici={uretici} urunler={urunler} />
      )}
    </>
  );
}
