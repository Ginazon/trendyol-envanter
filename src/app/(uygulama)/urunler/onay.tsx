"use client";

import { useState, useTransition } from "react";
import type { Sonuc } from "../form";
import { onayiGeriAl, onayla } from "./islemler";

const dugme = "rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm hover:bg-stone-100 disabled:opacity-50";

function Islem({ ad, soru, is }: { ad: string; soru: string; is: () => Promise<Sonuc> }) {
  const [sonuc, setSonuc] = useState<Sonuc>(null);
  const [bekliyor, baslat] = useTransition();
  return (
    <div>
      <button type="button" disabled={bekliyor} onClick={() => confirm(soru) && baslat(async () => setSonuc(await is()))} className={dugme}>{bekliyor ? "Kaydediliyor…" : ad}</button>
      {sonuc && !sonuc.tamam && <p role="alert" className="mt-1 text-sm text-red-700">{sonuc.mesaj}</p>}
    </div>
  );
}

export const OnayDugmesi = ({ modeller, ad = "Onaylandı" }: { modeller: string[]; ad?: string }) => (
  <Islem ad={ad} soru={`${modeller.join(", ")}: Trendyol'da bütün ölçüleriyle onaylandı mı? "Yayında" olarak işaretlenecek.`} is={() => onayla(modeller)} />
);

export const OnayiGeriAl = ({ model }: { model: string }) => (
  <Islem ad="Onayı geri al" soru={`${model} yeniden "Onay bekliyor" olsun mu?`} is={() => onayiGeriAl(model)} />
);
