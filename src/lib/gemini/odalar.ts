export const oranlar = { "3:2": [80, 120], "1:2": [60, 120], "3:4": [80, 107] } as const;
export type SeriAdi = keyof typeof oranlar;
export const seriMi = (x: unknown): x is SeriAdi => typeof x === "string" && Object.hasOwn(oranlar, x);

/**
 * kaplama: tablonun karedeki payı; yatayda enin, dikeyde boyun yüzdesi.
 * Duvarlar hep açık ve düzdür; odaları mobilya, vurgu rengi ve kamera açısı ayırır (K-69). Dekorlar odalar arasında ortak olmadığı için
 * aynı takımda iki oda birbirine benzemez; yeniden üretince aynı ailenin başka bir dekoru gelebilir.
 */
export const odalar = {
  // Ana görsel: sıcak açık tonlar, tam karşıdan
  salon: {
    kaplama: { yatay: 75, dikey: 62 },
    aci: "Camera exactly straight-on at eye level, symmetrical composition.",
    dekorlar: [
      "Light bohemian living room: smooth warm white wall, cream linen sofa with terracotta and rust cushions, a rattan floor lamp, a light jute rug, bright soft daylight",
      "Light mid-century modern living room: smooth pale cream wall, light oatmeal sofa on tapered oak legs with one mustard cushion, an arched brass floor lamp, bright soft daylight",
      "Light Mediterranean living room: smooth pale sand wall, low ivory sofa with woven caramel cushions, a light oak side table with a ceramic vase, bright soft daylight",
    ],
  },
  // Pastel ve canlı tonlar, hafif yukarıdan
  genc: {
    kaplama: { yatay: 70, dikey: 58 },
    aci: "Slightly elevated camera, a little above the centre of the canvas and about 15 degrees off-axis from the right, looking gently down so that the furniture surface below is visible.",
    dekorlar: [
      "Teenager's bedroom: smooth very pale lavender wall, a low white bed with a colourful patterned duvet and playful cushions, a skateboard leaning beside the bed, cheerful daylight",
      "Young music lover's room: smooth white wall, a light wood daybed with lilac and white bedding, an acoustic guitar on a stand, a turntable with headphones on a low white shelf, fresh daylight",
      "Teen study room: smooth pale lilac-white wall, a white desk with a compact keyboard, headphones on a stand and a basketball, a bright orange chair, fresh daylight",
    ],
  },
  // Açık mavi ve beyaz tonlar, soldan
  yatak: {
    kaplama: { yatay: 70, dikey: 60 },
    aci: "Three-quarter view: the camera stands clearly to the left of the canvas, about 35 degrees off-axis, so the left side edge of the canvas and its 3 cm depth are visible and the wall recedes to the right.",
    dekorlar: [
      "Boutique-hotel bedroom: smooth soft ivory wall, channel-tufted powder blue velvet headboard, white bedding with a burgundy throw, a brass bedside lamp, bright morning light",
      "Coastal bedroom: smooth very pale blue wall, whitewashed wooden bed, crisp white and striped bedding, a glass lamp, bright airy morning light",
      "Contemporary bedroom: smooth pale pearl grey wall, light ash wood bed, layered white and dusty blue bedding, a slim white pendant light, bright airy morning light",
    ],
  },
  // Açık zeminde siyah metal ve ahşap, alçaktan
  calisma: {
    kaplama: { yatay: 70, dikey: 58 },
    aci: "Low camera at seated desk height, slightly right of centre, looking gently upward to the canvas, with the desk objects large and softly blurred in the near foreground below it.",
    dekorlar: [
      "Light loft office: smooth clean white wall, black steel and natural wood desk, a black articulated lamp, a vintage typewriter, bright daylight",
      "Modern studio office: smooth very light grey wall, white desk with black metal legs, a bold red desk lamp, stacked design books, bright daylight",
      "Light classic study: smooth pale cream wall, a honey oak desk with a green glass banker's lamp, leather-bound books, bright daylight",
    ],
  },
  // Açık, klasik, sağdan
  antre: {
    kaplama: { yatay: 65, dikey: 56 },
    aci: "Three-quarter view: the camera stands clearly to the right of the canvas, about 35 degrees off-axis, so the right side edge of the canvas and its 3 cm depth are visible and the wall recedes to the left into the hallway.",
    dekorlar: [
      "Parisian entrance hall: bright white wall with classic plaster mouldings, a marble-topped gilded console with fresh white tulips, herringbone parquet, clear daylight",
      "Mediterranean entrance hall: smooth bright white wall, an arched doorway, a light olive-wood bench, a large terracotta pot with an olive branch, bright soft daylight",
      "Scandinavian entrance hall: smooth pure white wall, a pale birch bench with coat pegs beside it, a light umbrella stand, a yellow raincoat hanging well away from the canvas, bright northern daylight",
    ],
  },
  // Açık yeşil ve bitkiler, biraz geriden
  salon2: {
    kaplama: { yatay: 60, dikey: 52 },
    aci: "Slightly wider, candid lifestyle view from standing height, about 15 degrees off-axis from the left, with furniture on two depth planes and a softly blurred leaf or chair back in the lower foreground corner.",
    dekorlar: [
      "Light Art Deco lounge: smooth off-white wall, a blush pink velvet armchair, a white and brass side cabinet, a globe lamp, bright soft daylight",
      "Plant lover's reading corner: smooth white wall, a woven rattan armchair, many lush potted plants kept beside and below the canvas, bright soft daylight",
      "Japandi tea corner: smooth very pale sage green wall, a low light oak bench, a paper lantern, a single branch in a ceramic vase, bright soft morning light",
    ],
  },
} as const;
export type OdaTuru = keyof typeof odalar;
export type Tur = OdaTuru | "detay";
export const turMu = (x: unknown): x is Tur => x === "detay" || (typeof x === "string" && Object.hasOwn(odalar, x));

const SADAKAT =
  "The attached image is the finished artwork of a real product. Reproduce it on the canvas exactly as it is: same composition, lines, lettering, calligraphy, colors and proportions. " +
  "Do not redraw, restyle, simplify, mirror, rotate, crop or add anything to it. ";

export function istem(tur: Tur, cesit: number, seri: SeriAdi, dikey: boolean) {
  const [kisa, uzun] = oranlar[seri];
  const [boy, en] = dikey ? [uzun, kisa] : [kisa, uzun];
  const yon = dikey ? `portrait, ${(boy / en).toFixed(2)} times taller than wide` : `landscape, ${(en / boy).toFixed(2)} times wider than tall`;
  if (tur === "detay") {
    return (
      SADAKAT +
      "Create a vertical 2:3 product detail sheet on a plain off-white background (#F5F4EF) with three equal, wide photo panels stacked from top to bottom, aligned, with even margins, and one centered Turkish caption in a clean dark grey sans-serif font under each panel. " +
      "All panels are photorealistic macro studio photos of the same frameless stretched canvas print (" + yon + ") lying on a white surface, seen from a low three-quarter angle toward one corner, with visible fine canvas weave and soft natural shadows. " +
      'Panel 1: front corner with part of the artwork visible, the printed image continues around the edges; a thin grey dimension arrow marks the side depth with the label "3 cm". Caption: "Kalınlık". ' +
      'Panel 2: closer view of another front corner showing the neat folded canvas corner, with part of the artwork visible. Caption: "Köşe Katlaması". ' +
      'Panel 3: the back corner, showing the unprinted canvas back, the natural pine wooden stretcher frame with a mitred joint, and the canvas folded over and stapled to the wood. Caption: "Arka Yüz". ' +
      "Write the captions exactly as given, with correct Turkish letters. No other text, logo, watermark, hanging hardware or person."
    );
  }
  const { aci, dekorlar, kaplama } = odalar[tur];
  // Dikey tabloda eni değil boyu sınırlanır; yoksa tablo kareyi doldurur, mobilyaya yer kalmaz.
  const pay = dikey ? `${kaplama.dikey}% of the image height` : `${kaplama.yatay}% of the image width`;
  return (
    SADAKAT +
    `Photorealistic interior magazine photograph, vertical 2:3 frame. Setting: ${dekorlar[cesit % dekorlar.length]}. ` +
    "Follow this wall colour, furniture, materials and light exactly, and keep its accent colours. " +
    "The room is bright and airy. The wall is light, freshly painted in one even colour and clean: no stains, blotches, patches, cracks, limewash or rough plaster texture, and no shadows of windows, blinds, leaves or lamps on it. " +
    `Camera: ${aci} The canvas spans about ${pay}. The only change allowed to the artwork is natural perspective from this viewpoint. ` +
    `The artwork is printed on a frameless stretched canvas, ${en} cm wide and ${boy} cm high (${yon}), 3 cm deep, hanging flat on the wall above the furniture, with the printed image continuing around its edges. ` +
    "The canvas is the clear subject, fully visible and in sharp focus, at a realistic scale relative to the furniture; only the part of the room around it is shown. " +
    "It has a subtle woven texture, receives the same light as the room and casts only a small, soft shadow on the wall right beside it. Keep the artwork evenly lit and its colors true. " +
    "Nothing overlaps the canvas. No other pictures, no frame around the canvas, no added text, logo, watermark or person."
  );
}

/** Ölçü rehberinin boş odası; kanepenin eni koddan ölçülür (kanepe.ts), bu yüzden duvar düz ve kanepe tek başına olmalı. */
export const kanepeIstemi =
  "Photorealistic straight-on interior photograph, horizontal 3:2 frame, camera perfectly level. " +
  "One 220 cm wide two-seat sofa in deep forest green fabric (clearly green, about #2F4F3A) with two matching green cushions, exactly centered against a plain, warm off-white wall. " +
  "The whole sofa is visible and spans exactly 55% of the image width. The sofa back starts at about 65% of the image height from the top; light oak floor is visible at the bottom 10%. " +
  "The wall is evenly lit, smooth and completely empty from edge to edge. " +
  "The sofa is the only green object. Nothing else in the room: no pictures, lamps, plants, tables, rugs, curtains, windows, text or people.";
