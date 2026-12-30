/** "1.239,90", "1239,9" ve "1239.9" yazımlarını okur. Boşsa null, sayı değilse undefined döner. */
export function sayiOku(yazi: string): number | null | undefined {
  const s = yazi.replace(/[\s₺]/g, "");
  if (!s) return null;
  if (/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(s)) return Number(s.replaceAll(".", "").replace(",", "."));
  if (/^\d+\.\d{1,2}$/.test(s)) return Number(s);
  return undefined;
}

export const para = (n: number | null) =>
  n === null ? "—" : n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const zaman = (t: string) => new Date(t).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" });
