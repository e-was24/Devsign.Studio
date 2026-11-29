import { supabase } from "../supabaseClient";

export const THEME_BUCKET = "theme-assets";
export const assetUrl = (p) =>
  p ? supabase.storage.from(THEME_BUCKET).getPublicUrl(p).data.publicUrl : null;

/* swatch = [warna latar, warna aksen] untuk chip pemilih */
export const THEMES = [
  { key: "default", name: "Default", swatch: ["#e8dcc3", "#c8a45e"] },
  { key: "rock", name: "Rock", swatch: ["#121212", "#d11f2f"] },
  { key: "rnb", name: "R&B", swatch: ["#2d1250", "#e8b04a"] },
  { key: "y90s", name: "90s", swatch: ["#fff8e7", "#ff6fb1"] },
  { key: "y2k", name: "2000s", swatch: ["#cfe0ff", "#ff5ec4"] },
  { key: "grove", name: "Green Gang", swatch: ["#0a170d", "#3ddc4f"] },
  { key: "custom", name: "Custom", swatch: ["#ffffff", "#7a5c34"] },
];

/* pilihan font untuk tema custom */
export const FONTS = {
  hand: {
    label: "Scrapbook",
    title: "'Special Elite', monospace",
    body: "'Kalam', cursive",
  },
  rock: {
    label: "Rock",
    title: "'Permanent Marker', cursive",
    body: "'Oswald', sans-serif",
  },
  elegant: {
    label: "Elegan",
    title: "'Playfair Display', serif",
    body: "'Montserrat', sans-serif",
  },
  fun: {
    label: "Ceria",
    title: "'Bungee', cursive",
    body: "'Fredoka', sans-serif",
  },
  techno: {
    label: "Y2K",
    title: "'Audiowide', cursive",
    body: "'Quicksand', sans-serif",
  },
  clean: {
    label: "Polos",
    title: "system-ui, sans-serif",
    body: "system-ui, sans-serif",
  },
};

/* posisi stiker hiasan (maks 6) */
export const SLOTS = [
  { top: "90px", left: "2%", rot: -8 },
  { top: "140px", right: "2%", rot: 10 },
  { top: "45%", left: "1%", rot: -4 },
  { top: "55%", right: "1%", rot: 5 },
  { bottom: "12%", left: "3%", rot: 6 },
  { bottom: "8%", right: "3%", rot: -10 },
];

export const DEFAULT_CUSTOM = {
  bg: "#f3e9d2",
  card: "#fffaf0",
  text: "#3a2f22",
  sub: "#7a6642",
  accent: "#c8a45e",
  font: "hand",
  cardStyle: "tape", // tape | plain | round
  bgImage: null,
  bgMode: "auto", // auto = pas layar (cover, tengah) | manual = zoom & geser sendiri
  bgZoom: 100, // 100-300 (%), relatif terhadap ukuran "pas layar"
  bgX: 50, // 0-100 (%) posisi horizontal
  bgY: 50, // 0-100 (%) posisi vertikal
  bgRatio: 1.78, // lebar/tinggi gambar latar (diisi otomatis saat unggah)
  stickers: [],
};

/* ubah data album (dari DB) jadi draft yang dipakai UI: gambar punya {path, url} */
export function toDraft(album) {
  const c = { ...DEFAULT_CUSTOM, ...(album?.theme_custom || {}) };
  return {
    theme: album?.theme || "default",
    custom: {
      ...c,
      bgImage: c.bgImage ? { path: c.bgImage, url: assetUrl(c.bgImage) } : null,
      stickers: (c.stickers || []).map((p) => ({ path: p, url: assetUrl(p) })),
    },
  };
}

/* teks hitam/putih yang terbaca di atas warna aksen */
function readable(hex) {
  const n = parseInt((hex || "#000000").slice(1), 16);
  const lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 150 ? "#1a1a1a" : "#ffffff";
}

/* variabel CSS inline, hanya untuk tema custom (preset diatur di themes.css) */
export function themeStyle(draft) {
  if (draft.theme !== "custom") return undefined;
  const c = draft.custom;
  const f = FONTS[c.font] || FONTS.hand;
  const manual = !!c.bgImage && c.bgMode === "manual";
  return {
    // manual: lebar = ukuran "cover" (maks dari lebar/tinggi layar) x zoom
    "--t-image-size": manual
      ? `calc(max(100vw, 100vh * ${c.bgRatio}) * ${c.bgZoom / 100}) auto`
      : "cover",
    "--t-image-pos": manual ? `${c.bgX}% ${c.bgY}%` : "center",
    "--t-bg": c.bg,
    "--t-card": c.card,
    "--t-text": c.text,
    "--t-sub": c.sub,
    "--t-accent": c.accent,
    "--t-accent-text": readable(c.accent),
    "--t-line": c.accent,
    "--t-image": c.bgImage ? `url("${c.bgImage.url}")` : "none",
    "--t-font-title": f.title,
    "--t-font-body": f.body,
    "--t-card-shadow": "0 3px 10px rgba(0,0,0,0.25)",
    "--t-radius": c.cardStyle === "round" ? "18px" : "3px",
  };
}

/* kecilkan gambar (png untuk stiker agar transparan tetap ada) */
export function resizeImage(file, max, type, quality) {
  return new Promise((res, rej) => {
    const img = new Image(),
      u = URL.createObjectURL(file);
    img.onload = () => {
      const r = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * r);
      c.height = Math.round(img.height * r);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      c.toBlob(
        (b) => (b ? res(b) : rej(new Error("Gagal memproses gambar"))),
        type,
        quality,
      );
    };
    img.onerror = () => rej(new Error("Format gambar tidak didukung"));
    img.src = u;
  });
}
