import { useState } from "react";
import { supabase } from "../supabaseClient";
import { IconUpload, IconTrash } from "../pages/icon/ico";
import { THEMES, FONTS, SLOTS, THEME_BUCKET, toDraft, resizeImage } from "./themes";

/* lapisan stiker hiasan di belakang konten (hanya tema custom) */
export function ThemeDeco({ draft }) {
  if (draft.theme !== "custom" || !draft.custom.stickers.length) return null;
  return (
    <div className="th-deco" aria-hidden="true">
      {draft.custom.stickers.slice(0, SLOTS.length).map((s, i) => {
        const { rot, ...pos } = SLOTS[i];
        return (
          <img
            key={s.url}
            src={s.url}
            alt=""
            style={{ ...pos, transform: `rotate(${rot}deg)` }}
          />
        );
      })}
    </div>
  );
}

/* batas ukuran gambar latar (px) */
const BG_MIN_W = 1280;
const BG_MIN_H = 720;
const BG_MAX = 1600;

const COLORS = [
  ["bg", "Latar"],
  ["card", "Kartu"],
  ["text", "Teks"],
  ["sub", "Teks kecil"],
  ["accent", "Aksen"],
];

/* panel tema di bawah layar: halaman album di belakangnya berubah langsung (live preview) */
export function ThemeSheet({ album, onPreview, onClose, onSaved }) {
  const [d, setD] = useState(() => toDraft(album));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [bgNote, setBgNote] = useState(""); // info ukuran + peringatan gambar latar
  const [vp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight })); // rasio layar untuk pratinjau mini

  const upd = (next) => {
    setD(next);
    onPreview(next);
  };
  const setCustom = (patch) =>
    upd({ ...d, theme: "custom", custom: { ...d.custom, ...patch } });

  // dipanggil sebagai fungsi biasa (bukan <Komponen/>) supaya slider tidak remount saat digeser
  const segStyle = (on) => ({
    background: on ? "#c8a45e" : "#fffdf6",
    color: on ? "#3a2f22" : "#7a6642",
    border: "1px solid " + (on ? "#7a5c34" : "#b0a184"),
    padding: "6px 16px",
    fontFamily: "'Special Elite', monospace",
    fontSize: 12,
    cursor: "pointer",
  });
  const slider = (label, k, min, max, unit) => (
    <label
      className="th-range"
      style={{
        display: "grid",
        gridTemplateColumns: "78px 1fr 46px",
        alignItems: "center",
        gap: 8,
        fontFamily: "'Special Elite', monospace",
        fontSize: 12,
        color: "#7a6642",
      }}
    >
      {label}
      <input
        type="range"
        min={min}
        max={max}
        value={d.custom[k]}
        onChange={(e) => setCustom({ [k]: Number(e.target.value) })}
      />
      <span>
        {d.custom[k]}
        {unit}
      </span>
    </label>
  );

  async function addBg(e) {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      // baca ukuran asli untuk memberi peringatan kalau kurang pas
      const bmp = await createImageBitmap(f);
      const { width: w, height: h } = bmp;
      bmp.close?.();
      const warn = [];
      if (w < BG_MIN_W || h < BG_MIN_H)
        warn.push(`terlalu kecil, bisa terlihat pecah (minimal ${BG_MIN_W}×${BG_MIN_H}px)`);
      if (h > w)
        warn.push("orientasi portrait, di layar lebar akan terpotong banyak");
      setBgNote(
        `Ukuran asli ${w}×${h}px` + (warn.length ? ` — ${warn.join("; ")}.` : " — sudah pas."),
      );
      const b = await resizeImage(f, BG_MAX, "image/jpeg", 0.8);
      // gambar baru selalu mulai dari mode Auto
      setCustom({
        bgImage: { file: b, url: URL.createObjectURL(b) },
        bgMode: "auto",
        bgZoom: 100,
        bgX: 50,
        bgY: 50,
        bgRatio: w / h,
      });
    } catch (err) {
      setError(err.message);
    }
  }

  async function addStickers(e) {
    const room = SLOTS.length - d.custom.stickers.length;
    const files = [...e.target.files].slice(0, room);
    e.target.value = "";
    try {
      const items = [];
      for (const f of files) {
        const b = await resizeImage(f, 400, "image/png");
        items.push({ file: b, url: URL.createObjectURL(b) });
      }
      setCustom({ stickers: [...d.custom.stickers, ...items] });
    } catch (err) {
      setError(err.message);
    }
  }

  async function save() {
    setBusy(true);
    setError("");
    try {
      const old = album.theme_custom || {};
      const oldPaths = [old.bgImage, ...(old.stickers || [])].filter(Boolean);
      const up = async (item, ext, type) => {
        if (!item.file) return item.path;
        const path = `${album.id}/${crypto.randomUUID()}.${ext}`;
        const { error: e } = await supabase.storage
          .from(THEME_BUCKET)
          .upload(path, item.file, { contentType: type, cacheControl: "31536000" });
        if (e) throw e;
        return path;
      };
      const c = d.custom;
      const bgImage = c.bgImage ? await up(c.bgImage, "jpg", "image/jpeg") : null;
      const stickers = [];
      for (const s of c.stickers) stickers.push(await up(s, "png", "image/png"));
      // pengaturan custom selalu disimpan, jadi pindah-pindah tema tidak menghilangkannya
      const theme_custom = {
        bg: c.bg, card: c.card, text: c.text, sub: c.sub, accent: c.accent,
        font: c.font, cardStyle: c.cardStyle, bgImage, stickers,
        bgMode: c.bgMode, bgZoom: c.bgZoom, bgX: c.bgX, bgY: c.bgY, bgRatio: c.bgRatio,
      };
      const { data, error: err } = await supabase
        .from("albums")
        .update({ theme: d.theme, theme_custom })
        .eq("id", album.id)
        .select()
        .single();
      if (err) throw err;
      const keep = new Set([bgImage, ...stickers].filter(Boolean));
      const drop = oldPaths.filter((p) => !keep.has(p));
      if (drop.length) supabase.storage.from(THEME_BUCKET).remove(drop);
      onSaved(data);
    } catch (err) {
      setError(err.message || "Gagal menyimpan tema.");
      setBusy(false);
    }
  }

  const c = d.custom;
  return (
    <div className="th-sheet" role="dialog" aria-label="Pilih tema album">
      <div className="th-head">
        <h3>Tema Album</h3>
        <div className="th-head-actions">
          <button className="cancel-btn" onClick={onClose} disabled={busy}>
            Batal
          </button>
          <button className="submit-btn" onClick={save} disabled={busy}>
            {busy ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      </div>

      <div className="th-chips">
        {THEMES.map((t) => (
          <button
            key={t.key}
            type="button"
            className={"th-chip" + (d.theme === t.key ? " active" : "")}
            onClick={() => upd({ ...d, theme: t.key })}
          >
            <span
              className="th-swatch"
              style={{
                background: `linear-gradient(135deg, ${t.swatch[0]} 50%, ${t.swatch[1]} 50%)`,
              }}
            />
            {t.name}
          </button>
        ))}
      </div>

      {d.theme === "custom" && (
        <div className="th-custom">
          <div className="th-colors">
            {COLORS.map(([k, label]) => (
              <label key={k} className="th-color">
                {label}
                <input
                  type="color"
                  value={c[k]}
                  onChange={(e) => setCustom({ [k]: e.target.value })}
                />
              </label>
            ))}
          </div>

          <div className="th-row">
            <label>
              Font
              <select value={c.font} onChange={(e) => setCustom({ font: e.target.value })}>
                {Object.entries(FONTS).map(([k, f]) => (
                  <option key={k} value={k}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Gaya kartu
              <select
                value={c.cardStyle}
                onChange={(e) => setCustom({ cardStyle: e.target.value })}
              >
                <option value="tape">Kertas + selotip</option>
                <option value="plain">Polos</option>
                <option value="round">Membulat</option>
              </select>
            </label>
          </div>

          <div className="th-upload-row">
            <label htmlFor="th-bg" className="file-input-label">
              <IconUpload />
              {c.bgImage ? "Ganti gambar latar" : "Unggah gambar latar"}
            </label>
            <input
              id="th-bg"
              type="file"
              accept="image/*"
              className="file-input-hidden"
              onChange={addBg}
            />
            {c.bgImage && (
              <button
                type="button"
                className="al-link danger"
                onClick={() => {
                  setBgNote("");
                  setCustom({ bgImage: null });
                }}
              >
                Hapus latar
              </button>
            )}
          </div>
          <p className="al-hint th-hint">
            <b>Ukuran latar:</b> ideal <b>1920×1080px</b> (landscape 16:9),
            minimal {BG_MIN_W}×{BG_MIN_H}px. Otomatis diperkecil ke maks {BG_MAX}px
            lalu disesuaikan otomatis (Auto) atau kamu atur sendiri (Manual). Taruh bagian penting di
            tengah gambar. Format JPG/PNG/WebP, disarankan di bawah 5 MB.
          </p>
          {bgNote && <p className="al-hint th-hint th-note">{bgNote}</p>}

          {c.bgImage && (
            <div
              className="th-bgadj"
              style={{ display: "flex", gap: 14, alignItems: "flex-start", flexWrap: "wrap" }}
            >
              {/* pratinjau mini: rasio sama dengan layar kamu (gaya inline supaya tidak bergantung pada themes.css) */}
              <div
                className="th-bgprev"
                style={{
                  containerType: "size",
                  width: 160,
                  flex: "0 0 auto",
                  aspectRatio: `${vp.w} / ${vp.h}`,
                  border: "3px solid #fffdf6",
                  boxShadow: "0 2px 6px rgba(0,0,0,0.3)",
                  background: "#d8c9a3",
                  overflow: "hidden",
                }}
              >
                <div
                  className="th-bgprev-img"
                  style={{
                    width: "100%",
                    height: "100%",
                    backgroundRepeat: "no-repeat",
                    backgroundImage: `url("${c.bgImage.url}")`,
                    backgroundSize:
                      c.bgMode === "manual"
                        ? `calc(max(100cqw, 100cqh * ${c.bgRatio}) * ${c.bgZoom / 100}) auto`
                        : "cover",
                    backgroundPosition:
                      c.bgMode === "manual" ? `${c.bgX}% ${c.bgY}%` : "center",
                  }}
                />
              </div>
              <div
                className="th-bgctl"
                style={{ flex: "1 1 220px", minWidth: 200, display: "flex", flexDirection: "column", gap: 8 }}
              >
                <div
                  className="th-seg"
                  role="radiogroup"
                  aria-label="Mode latar"
                  style={{ display: "inline-flex", alignSelf: "flex-start" }}
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={c.bgMode !== "manual"}
                    className={c.bgMode !== "manual" ? "active" : ""}
                    style={segStyle(c.bgMode !== "manual")}
                    onClick={() => setCustom({ bgMode: "auto" })}
                  >
                    Auto
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={c.bgMode === "manual"}
                    className={c.bgMode === "manual" ? "active" : ""}
                    style={{ ...segStyle(c.bgMode === "manual"), borderLeft: "none" }}
                    onClick={() => setCustom({ bgMode: "manual" })}
                  >
                    Manual
                  </button>
                </div>
                {c.bgMode === "manual" ? (
                  <>
                    {slider("Zoom", "bgZoom", 100, 300, "%")}
                    {slider("Geser ↔", "bgX", 0, 100, "%")}
                    {slider("Geser ↕", "bgY", 0, 100, "%")}
                    <button
                      type="button"
                      className="al-link"
                      onClick={() =>
                        setCustom({ bgZoom: 100, bgX: 50, bgY: 50 })
                      }
                    >
                      Reset posisi
                    </button>
                  </>
                ) : (
                  <p className="al-hint th-hint">
                    Auto: gambar otomatis memenuhi layar dan dipusatkan.
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="th-stickers">
            {c.stickers.map((s, i) => (
              <div key={s.url} className="th-sticker">
                <img src={s.url} alt="" />
                <button
                  type="button"
                  aria-label="Hapus hiasan"
                  onClick={() =>
                    setCustom({ stickers: c.stickers.filter((_, j) => j !== i) })
                  }
                >
                  <IconTrash />
                </button>
              </div>
            ))}
            {c.stickers.length < SLOTS.length && (
              <>
                <label htmlFor="th-stk" className="th-sticker add">
                  <IconUpload />
                  <span>Hiasan</span>
                </label>
                <input
                  id="th-stk"
                  type="file"
                  accept="image/*"
                  multiple
                  className="file-input-hidden"
                  onChange={addStickers}
                />
              </>
            )}
          </div>
          <p className="al-hint th-hint">
            <b>Ukuran hiasan:</b> ideal <b>400×400px</b> (rasio persegi, PNG
            transparan). Otomatis diperkecil ke maks 400px lalu ditampilkan
            sekitar 50–110px di pinggir halaman. Maks {SLOTS.length} hiasan.
          </p>
        </div>
      )}

      {error && <p className="form-error">{error}</p>}
    </div>
  );
}