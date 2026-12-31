"use client";

import { useRef, useState } from "react";
import { gonder } from "@/lib/indir";
import type { OneriYaniti } from "./oner/route";

const alan = "mt-1 block w-full rounded border border-stone-300 bg-white px-2 py-1.5";
const EN_BUYUK = 1024;

/** Metin için küçük resim yeter; istek hızlı ve ucuz olur. */
async function kucult(dosya: File): Promise<Blob> {
  const g = await createImageBitmap(dosya).catch(() => {
    throw new Error("Resim açılamadı; JPG veya PNG seçin.");
  });
  const oran = Math.min(1, EN_BUYUK / Math.max(g.width, g.height));
  const c = document.createElement("canvas");
  [c.width, c.height] = [Math.round(g.width * oran), Math.round(g.height * oran)];
  c.getContext("2d")!.drawImage(g, 0, 0, c.width, c.height);
  g.close();
  return new Promise((tamam, hata) => c.toBlob((b) => (b ? tamam(b) : hata(new Error("Resim hazırlanamadı."))), "image/jpeg", 0.88));
}

/** Resimden metin önerir; kullanıcı "Kutulara yaz" demeden hiçbir kutu değişmez, kaydetmeden hiçbir şey saklanmaz (K-11). */
export function MetinOnerisi({ bilgiAl, yaz }: { bilgiAl: () => { ad: string; tema: string }; yaz: (o: { baslik: string; aciklama: string }) => void }) {
  const [resim, setResim] = useState<File | null>(null);
  const [oneri, setOneri] = useState<OneriYaniti | null>(null);
  const [durum, setDurum] = useState<"bos" | "calisiyor" | "yazildi">("bos");
  const [hata, setHata] = useState("");

  async function oner() {
    setDurum("calisiyor");
    setHata("");
    setOneri(null);
    try {
      const form = new FormData();
      const { ad, tema } = bilgiAl();
      if (!ad.trim()) throw new Error("Önce tablo adını yazın.");
      form.set("ad", ad);
      form.set("tema", tema);
      form.set("resim", await kucult(resim!), "tablo.jpg");
      setOneri(await (await gonder("/yeni/oner", form)).json());
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Öneri alınamadı.");
    }
    setDurum("bos");
  }

  return (
    <div className="space-y-2 rounded-md border border-stone-200 bg-stone-50 p-3 text-sm">
      <label className="block">Yapay zekâ ile öner: tablonun resmini seçin
        <input type="file" accept="image/*" className="mt-1 block" onChange={(e) => setResim(e.currentTarget.files?.[0] ?? null)} />
      </label>
      <button type="button" onClick={oner} disabled={!resim || durum === "calisiyor"} className="rounded-md border border-stone-300 bg-white px-3 py-1.5 hover:bg-stone-100 disabled:opacity-50">{durum === "calisiyor" ? "Yazıyor…" : oneri ? "Yeniden öner" : "Başlık ve açıklama öner"}</button>
      {durum === "calisiyor" && <p className="text-stone-500">Genelde 10-30 saniye sürer; ad resme uymuyorsa daha uzun.</p>}
      {hata && <p role="alert" className="text-red-700">{hata}</p>}
      {oneri && (
        <div className="space-y-2">
          <p><span className="text-stone-500">Başlık ({oneri.baslik.length}):</span> {oneri.baslik}</p>
          <p><span className="text-stone-500">Açıklama:</span> {oneri.aciklama}</p>
          {oneri.uyarilar.length > 0 && <p className="text-amber-700">Kontrol edin: {oneri.uyarilar.join("; ")}.</p>}
          <button type="button" onClick={() => { yaz(oneri); setDurum("yazildi"); }} className="rounded-md bg-stone-900 px-3 py-1.5 font-medium text-white hover:bg-stone-700">Kutulara yaz</button>
          {durum === "yazildi" && <p role="status" className="text-green-700">Kutulara yazıldı. Okuyup düzeltin; kaydedene kadar saklanmaz.</p>}
        </div>
      )}
    </div>
  );
}

/** Yeni ürün formundaki başlık ve açıklama kutuları. */
export function MetinKutulari({ baslik, aciklama }: { baslik: string; aciklama: string }) {
  const b = useRef<HTMLInputElement>(null);
  const a = useRef<HTMLTextAreaElement>(null);
  const oku = (ad: string) => String(new FormData(b.current!.form!).get(ad) ?? "");
  return (
    <div className="mt-3 space-y-3">
      <MetinOnerisi
        bilgiAl={() => ({ ad: oku("ad"), tema: oku("tema") })}
        yaz={(o) => {
          b.current!.value = o.baslik;
          a.current!.value = o.aciklama;
        }}
      />
      <label className="block">Başlık<input ref={b} name="baslik" defaultValue={baslik} className={alan} /></label>
      <label className="block">Açıklama<textarea ref={a} name="aciklama" rows={5} defaultValue={aciklama} className={alan} /></label>
    </div>
  );
}
