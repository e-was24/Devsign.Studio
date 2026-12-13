/* ---------- TEMA MUSIMAN (dipakai Journey & Galery) ----------
   Desember = winter. Bulan lain = tampilan vintage biasa.
   Mau nambah tema lain, cukup tambah kondisi di getTheme
   lalu buat CSS dengan class .theme-<nama>. */

/* ---- UNTUK TES TEMA (tanpa UI) ----
   Isi 1-12 untuk memaksa bulan tertentu (12 = Desember/winter).
   Isi null untuk mengikuti bulan asli. Ingat kembalikan ke null sebelum deploy. */
export const FORCE_MONTH = null;

export function getTheme(month) {
  return month === 11 ? "winter" : "default";
}

export function useSeasonTheme() {
  const month = FORCE_MONTH ? FORCE_MONTH - 1 : new Date().getMonth();
  return getTheme(month);
}