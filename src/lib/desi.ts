/** Paket desisi (K-18): her yönden 1 cm paket payı, cm³ ÷ 3000, yukarı yuvarlanır. */
export const desi = (yukseklik: number, en: number, paketKalinligi: number) =>
  Math.ceil(((yukseklik + 2) * (en + 2) * paketKalinligi) / 3000);
