// Mockup yerleşim hesapları. Çizim ciz.ts içindedir; buradaki fonksiyonlar tarayıcı gerektirmez.
export const EN = 1200;
export const BOY = 1800;

export type Dikdortgen = { x: number; y: number; en: number; boy: number };
export type Olcu = { yukseklik: number; en: number };
/** Ölçüler yatay saklanır (yükseklik < en); dikey tasarımda ikisi yer değiştirir (K-49). */
export const yonlu = <T extends Olcu>(o: T, dikey: boolean | null): T => (dikey ? { ...o, yukseklik: o.en, en: o.yukseklik } : o);
export type Kirpma = { x: number; y: number; yakinlik: number };

/** Kaynağın içinden, verilen en/boy oranında en büyük parça. x ve y 0-1 arası konum, yakinlik >= 1. */
export function kirp(kaynakEn: number, kaynakBoy: number, oran: number, { x, y, yakinlik }: Kirpma = { x: 0.5, y: 0.5, yakinlik: 1 }): Dikdortgen {
  const en = Math.min(kaynakEn, kaynakBoy * oran) / yakinlik;
  const boy = en / oran;
  return { x: (kaynakEn - en) * x, y: (kaynakBoy - boy) * y, en, boy };
}

export type Kanepe = { sol: number; sag: number; ust: number };
export const KANEPE_CM = 220;

/**
 * Kanepeli odanın bir hücreye yerleşimi. Oda hücrenin enine oturur, alttan hizalanır.
 * Tablolar kanepenin ortasında, aynı merkez yüksekliğinde ve kanepeyle aynı ölçektedir.
 */
export function rehberHucresi(oda: { width: number; height: number }, kanepe: Kanepe, hucre: Dikdortgen, olcu: Olcu, enYuksek: number) {
  const k = hucre.en / oda.width;
  const cm = ((kanepe.sag - kanepe.sol) * k) / KANEPE_CM;
  const odaBoy = oda.height * k;
  const tasma = (enYuksek + 20) * cm;
  // Duvar en büyük tabloya yetmiyorsa oda aşağı kaydırılır; üstte kalan boşluk duvarla doldurulur.
  const odaY = Math.max(hucre.y + hucre.boy - odaBoy, hucre.y + tasma - kanepe.ust * k);
  const en = olcu.en * cm;
  const boy = olcu.yukseklik * cm;
  const merkezX = hucre.x + ((kanepe.sol + kanepe.sag) / 2) * k;
  // Yatayda merkezler aynı hizadadır. Dikeyde fark çok büyük; küçük tablolar havada kalmasın diye kanepeye yaklaşır.
  const merkezY = odaY + kanepe.ust * k - (12 + (olcu.yukseklik > olcu.en ? enYuksek / 4 + olcu.yukseklik / 4 : enYuksek / 2)) * cm;
  return { cm, oda: { x: hucre.x, y: odaY, en: hucre.en, boy: odaBoy }, tablo: { x: merkezX - en / 2, y: merkezY - boy / 2, en, boy } };
}

/** Bu oranda kırpınca resmin yüzde kaçı dışarıda kalır. */
export const kesilenYuzde = (kaynakEn: number, kaynakBoy: number, oran: number, kirpma?: Kirpma) => {
  const p = kirp(kaynakEn, kaynakBoy, oran, kirpma);
  return Math.round((1 - (p.en * p.boy) / (kaynakEn * kaynakBoy)) * 100);
};

/** Eni ve boyu %5'ten az farklı resimde yön tahmini güvenilmez. */
export const kareyeYakin = (en: number, boy: number) => Math.max(en, boy) / Math.min(en, boy) < 1.05;

/** Resimden en az parça kesen serinin sırası (oranı en yakın olan); dikey resimde yan çevrilmiş oranına bakılır. */
export function enYakinSeri(oran: number, seriler: { olculer: Olcu[] }[]) {
  const fark = seriler.map(({ olculer: [o] }) => Math.abs(Math.log(Math.max(oran, 1 / oran) / (o.en / o.yukseklik))));
  return fark.indexOf(Math.min(...fark));
}

/**
 * Aydınlatma yüzdesinin gamma karşılığı ve her renk değerinin yenisi (K-68).
 * Gamma eğrisi koyu ve orta tonları açar; siyah siyah, beyaz beyaz kalır, açık yerler patlamaz.
 */
export const gamma = (aydinlik: number) => 1 + aydinlik / 100;
export const aydinlikTablosu = (aydinlik: number) => Uint8ClampedArray.from({ length: 256 }, (_, v) => Math.round(255 * (v / 255) ** (1 / gamma(aydinlik))));

const harfler: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };

/** Trendyol linkinde bozulmayan, tasarıma özel dosya adı kökü. */
export const dosyaKoku = (modelKodu: string) =>
  modelKodu.trim().toLocaleLowerCase("tr-TR").replace(/[çğıöşüâîû]/g, (h) => harfler[h]).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Trendyol'da görsel dosyasının adı uzantısıyla en çok 40 karakter, barkod da en çok 40; ikisine de yer bırakır (K-47). */
export const EN_UZUN_MODEL = 30;

/** Dosya adından model kodu önerir; uzunsa kelime sınırından kısaltır. */
export function modelOner(dosyaAdi: string) {
  const ad = dosyaAdi.replace(/\.[^.]+$/, "");
  const kok = dosyaKoku(ad);
  if (kok.length <= EN_UZUN_MODEL) return ad;
  const kisa = kok.slice(0, EN_UZUN_MODEL + 1);
  return kisa.includes("-") ? kisa.slice(0, kisa.lastIndexOf("-")) : kok.slice(0, EN_UZUN_MODEL);
}
