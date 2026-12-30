export function supabaseAyari() {
  const url = process.env.SUPABASE_URL;
  const anahtar = process.env.SUPABASE_PUBLISHABLE_KEY;
  return url && anahtar ? { url, anahtar } : null;
}
