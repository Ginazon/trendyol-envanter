"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { gonderIndir } from "@/lib/indir";

/** İşaretli taslakların dosyasını indirir; sonra liste yenilenir ve indirilenler ayrılır. */
export function IndirFormu({ kapali }: { kapali: boolean }) {
  const router = useRouter();
  const [bekliyor, setBekliyor] = useState(false);
  const [mesaj, setMesaj] = useState<{ tamam: boolean; metin: string } | null>(null);
  return (
    <form
      id="indir"
      className="mt-2 flex flex-wrap items-center gap-3 text-sm"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        setBekliyor(true);
        setMesaj(null);
        try {
          setMesaj({ tamam: true, metin: `${await gonderIndir("/yeni/indir", form)} indi. Trendyol'a yükleyin; ürünler onaylanınca aşağıda "Onaylandı" olarak işaretleyin.` });
          router.refresh();
        } catch (hata) {
          setMesaj({ tamam: false, metin: hata instanceof Error ? hata.message : "Dosya indirilemedi." });
        }
        setBekliyor(false);
      }}
    >
      <button disabled={kapali || bekliyor} className="rounded-md bg-stone-900 px-3 py-2 font-medium text-white hover:bg-stone-700 disabled:opacity-50">
        {bekliyor ? "Hazırlanıyor…" : "Seçilenlerin Trendyol Excel'ini indir"}
      </button>
      {mesaj && <p role="status" className={`whitespace-pre-line ${mesaj.tamam ? "text-green-700" : "text-red-700"}`}>{mesaj.metin}</p>}
    </form>
  );
}
