import type { zamanla } from "./senaryo.ts";

const HIZ = 48_000;
const KONUSMA_DB = -17;
/** Kullanıcının onayladığı seviye: konuşurken müzik sesin yaklaşık 15 dB altında kalır. */
export const MUZIK_DB = -32;
const MUZIK_YUKSEK_DB = -18;
const TAVAN = 0.94;
const kat = (db: number) => 10 ** (db / 20);

/** Baştaki ve sondaki sessizliği atılmış konuşma. */
export type Konusma = { ses: AudioBuffer; bas: number; sure: number };

export async function sesCoz(dosya: Blob): Promise<AudioBuffer> {
  return new OfflineAudioContext(1, 1, HIZ).decodeAudioData(await dosya.arrayBuffer());
}

export async function konusmaCoz(dosya: Blob): Promise<Konusma> {
  const ses = await sesCoz(dosya);
  const d = ses.getChannelData(0);
  const ilk = d.findIndex((v) => Math.abs(v) >= 0.01);
  if (ilk < 0) throw new Error("Ses boş geldi, tekrar deneyin.");
  const son = d.findLastIndex((v) => Math.abs(v) >= 0.01);
  const bas = Math.max(0, ilk / HIZ - 0.04);
  return { ses, bas, sure: Math.min(ses.duration, son / HIZ + 0.12) - bas };
}

/** Sessiz yerler sayılmadan ortalama ses gücü. */
function guc(ses: AudioBuffer, sure: number) {
  const d = ses.getChannelData(0);
  let toplam = 0;
  let adet = 0;
  for (let i = 0; i < Math.min(d.length, sure * HIZ); i++) {
    if (Math.abs(d[i]) > 0.003) {
      toplam += d[i] ** 2;
      adet++;
    }
  }
  return adet ? Math.sqrt(toplam / adet) : 1;
}

/** Konuşmayı eşit yüksekliğe getirir, altına müziği kısık koyar; girişte ve kapanışta müzik yükselir. */
export async function karistir(konusmalar: Konusma[], muzik: AudioBuffer | null, { bolumler, toplam }: ReturnType<typeof zamanla>): Promise<AudioBuffer> {
  const uzunluk = Math.ceil(toplam * HIZ);
  const a = new OfflineAudioContext(1, uzunluk, HIZ);
  const sikistir = a.createDynamicsCompressor();
  sikistir.threshold.value = -26;
  sikistir.ratio.value = 4;
  sikistir.attack.value = 0.002;
  sikistir.connect(a.destination);
  konusmalar.forEach((k, i) => {
    const s = a.createBufferSource();
    const g = a.createGain();
    const { bas, son } = bolumler[i];
    s.buffer = k.ses;
    g.gain.setValueAtTime(0, bas);
    g.gain.linearRampToValueAtTime(1, bas + 0.02);
    g.gain.setValueAtTime(1, son - 0.05);
    g.gain.linearRampToValueAtTime(0, son);
    s.connect(g).connect(sikistir);
    s.start(bas, k.bas, k.sure);
  });
  const konusma = await a.startRendering();

  const b = new OfflineAudioContext(2, uzunluk, HIZ);
  const kg = b.createGain();
  kg.gain.value = kat(KONUSMA_DB) / guc(konusma, toplam);
  const ks = b.createBufferSource();
  ks.buffer = konusma;
  ks.connect(kg).connect(b.destination);
  ks.start();
  if (muzik) {
    const mg = b.createGain();
    const ms = b.createBufferSource();
    const g = guc(muzik, toplam);
    const [kisik, yuksek] = [kat(MUZIK_DB) / g, kat(MUZIK_YUKSEK_DB) / g];
    const son = bolumler[bolumler.length - 1].son;
    ms.buffer = muzik;
    ms.loop = true;
    mg.gain.setValueAtTime(yuksek, 0);
    mg.gain.linearRampToValueAtTime(kisik, 0.35);
    mg.gain.setValueAtTime(kisik, son);
    mg.gain.linearRampToValueAtTime(yuksek, son + 0.5);
    mg.gain.setValueAtTime(yuksek, toplam - 1.2);
    mg.gain.linearRampToValueAtTime(0, toplam);
    ms.connect(mg).connect(b.destination);
    ms.start();
  }
  const karisim = await b.startRendering();
  // Tepeler kırpılmadan yumuşakça tavana yaslanır.
  for (let k = 0; k < 2; k++) {
    const d = karisim.getChannelData(k);
    for (let i = 0; i < d.length; i++) {
      const m = Math.abs(d[i]);
      if (m > 0.7) d[i] = Math.sign(d[i]) * (0.7 + (TAVAN - 0.7) * Math.tanh((m - 0.7) / (TAVAN - 0.7)));
    }
  }
  return karisim;
}
