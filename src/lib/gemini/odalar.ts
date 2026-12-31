export const oranlar = { "3:2": [80, 120], "1:2": [60, 120], "3:4": [80, 107] } as const;
export type SeriAdi = keyof typeof oranlar;
export const seriMi = (x: unknown): x is SeriAdi => typeof x === "string" && Object.hasOwn(oranlar, x);

/**
 * kaplama: tablonun karedeki payı; yatayda enin, dikeyde boyun yüzdesi.
 * Her odanın kendi kamera açısı ve kendi renk ailesi var. Dekorlar odalar arasında ortak olmadığı için
 * aynı takımda iki oda birbirine benzemez; yeniden üretince aynı ailenin başka bir dekoru gelebilir.
 */
export const odalar = {
  // Ana görsel: sıcak toprak tonları, tam karşıdan
  salon: {
    kaplama: { yatay: 75, dikey: 62 },
    aci: "Camera exactly straight-on at eye level, symmetrical composition.",
    dekorlar: [
      "Bohemian living room: terracotta limewash wall, rust velvet sofa with patterned kilim cushions, a rattan floor lamp, warm golden late-afternoon sun",
      "Mid-century modern living room: ochre mustard wall, cognac leather sofa on tapered walnut legs, an arched brass floor lamp, warm evening light",
      "Moroccan-inspired living room: warm clay plaster wall, low caramel sofa with woven cushions, a pierced brass lantern on a carved side table, sunlight with soft patterned shadows",
    ],
  },
  // Mor ve canlı tonlar, hafif yukarıdan
  genc: {
    kaplama: { yatay: 70, dikey: 58 },
    aci: "Slightly elevated camera, a little above the centre of the canvas and about 15 degrees off-axis from the right, looking gently down so that the furniture surface below is visible.",
    dekorlar: [
      "Teenager's bedroom: lavender wall, a low white bed with a colourful patterned duvet and playful cushions, a string of warm fairy lights along the headboard, a skateboard leaning beside the bed, cheerful daylight",
      "Young music lover's room: deep violet wall, a daybed with graphic black and white bedding, an acoustic guitar on a stand, a turntable with headphones on a low shelf, soft purple accent light from the side and neutral light on the canvas",
      "Teen study and gaming room: two-tone wall, lilac above and white below, a white desk with a compact keyboard, headphones on a stand and a basketball, a bright orange chair, fresh daylight",
    ],
  },
  // Koyu ve mavi tonlar, soldan
  yatak: {
    kaplama: { yatay: 70, dikey: 60 },
    aci: "Three-quarter view: the camera stands clearly to the left of the canvas, about 35 degrees off-axis, so the left side edge of the canvas and its 3 cm depth are visible and the wall recedes to the right.",
    dekorlar: [
      "Moody boutique-hotel bedroom: deep navy wall, channel-tufted velvet headboard, white bedding with a burgundy throw, a glowing brass bedside lamp, intimate evening light",
      "Coastal bedroom: dusty blue shiplap wall, whitewashed wooden bed, crisp white and striped bedding, a glass lamp, bright airy morning light",
      "Dark contemporary bedroom: charcoal slate-blue wall, black oak bed, layered grey bedding, a slim pendant light with a warm glow, dusk light",
    ],
  },
  // Endüstriyel, alçaktan
  calisma: {
    kaplama: { yatay: 70, dikey: 58 },
    aci: "Low camera at seated desk height, slightly right of centre, looking gently upward to the canvas, with the desk objects large and softly blurred in the near foreground below it.",
    dekorlar: [
      "Industrial loft office: exposed red brick wall, black steel and reclaimed wood desk, a black articulated lamp, a vintage typewriter, crisp daylight from a factory window",
      "Raw concrete studio office: grey concrete wall, black metal desk, a bold red desk lamp, stacked design books, cool overcast daylight",
      "Classic library study: dark walnut panelled wall, antique desk with a green glass banker's lamp, leather-bound books, warm low lamplight",
    ],
  },
  // Açık, klasik, sağdan
  antre: {
    kaplama: { yatay: 65, dikey: 56 },
    aci: "Three-quarter view: the camera stands clearly to the right of the canvas, about 35 degrees off-axis, so the right side edge of the canvas and its 3 cm depth are visible and the wall recedes to the left into the hallway.",
    dekorlar: [
      "Parisian entrance hall: bright white wall with classic plaster mouldings, a marble-topped gilded console with fresh white tulips, herringbone parquet, clear daylight",
      "Mediterranean entrance hall: textured white stucco wall, an arched doorway, a rustic olive-wood bench, a large terracotta pot with an olive branch, strong bright sun with crisp shadows",
      "Scandinavian entrance hall: pure white wall, a pale birch bench with coat pegs beside it, a black umbrella stand, a yellow raincoat hanging well away from the canvas, cool northern daylight",
    ],
  },
  // Yeşil tonlar, biraz geriden
  salon2: {
    kaplama: { yatay: 60, dikey: 52 },
    aci: "Slightly wider, candid lifestyle view from standing height, about 15 degrees off-axis from the left, with furniture on two depth planes and a softly blurred leaf or chair back in the lower foreground corner.",
    dekorlar: [
      "Art Deco lounge: dark emerald green wall, a blush pink velvet armchair, a black lacquer and brass side cabinet, a globe lamp, glamorous evening light",
      "Urban jungle reading corner: olive green wall, a woven rattan armchair, many lush potted plants kept beside and below the canvas, dappled natural sunlight",
      "Japandi tea corner: pale sage green wall, a low black-stained oak bench, a paper lantern, a single branch in a dark ceramic vase, quiet misty morning light",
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
    "Follow this wall colour, furniture, materials and light exactly; do not fall back to a neutral beige room. " +
    `Camera: ${aci} The canvas spans about ${pay}. The only change allowed to the artwork is natural perspective from this viewpoint. ` +
    `The artwork is printed on a frameless stretched canvas, ${en} cm wide and ${boy} cm high (${yon}), 3 cm deep, hanging flat on the wall above the furniture, with the printed image continuing around its edges. ` +
    "The canvas is the clear subject, fully visible and in sharp focus, at a realistic scale relative to the furniture; only the part of the room around it is shown. " +
    "It has a subtle woven texture, receives the same light as the room and casts a natural shadow on the wall. Keep the artwork evenly lit and its colors true. " +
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
