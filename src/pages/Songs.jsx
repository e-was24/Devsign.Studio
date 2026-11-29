import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { supabase } from "../supabaseClient";
import { usePlayer } from "../context/PlayerContext";
import { useConnect } from "../context/ConnectContext";
import { ConnectButton } from "../context/ConnectPanel";
import { importSong, retrySong } from "../api/downloader"; // backend downloader
import "./css/songs.css"; // gaya modal, kartu lagu, dan pemutar
import "./css/albums.css"; // rak album, sampul, lirik
import "../components/css/Themes.css"; // BARU: tema halaman album
import "../components/css/Queue.css"; // BARU: antrean lagu
import "../components/css/grove.css";
import { IconFileNote, IconLink, IconUpload, IconTrash } from "./icon/ico";
import QueuePanel from "../components/QueuePanel"; // BARU
import { ThemeSheet, ThemeDeco } from "../components/ThemeSheet"; // BARU
import { toDraft, themeStyle, THEME_BUCKET } from "../components/themes"; // BARU
import DownloadStatus from "../components/DownloadStatus"; // BARU: ikon status unduhan

const COVER_BUCKET = "album-covers";
const coverUrl = (p) =>
  p ? supabase.storage.from(COVER_BUCKET).getPublicUrl(p).data.publicUrl : null;

// potong persegi dari tengah + kecilkan ke maks 600px
const squareCover = (file) =>
  new Promise((res, rej) => {
    const img = new Image(),
      u = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(img.width, img.height),
        c = document.createElement("canvas");
      c.width = c.height = Math.min(600, s);
      c.getContext("2d").drawImage(
        img,
        (img.width - s) / 2,
        (img.height - s) / 2,
        s,
        s,
        0,
        0,
        c.width,
        c.height,
      );
      URL.revokeObjectURL(u);
      c.toBlob(
        (b) => (b ? res(b) : rej(new Error("Gagal memproses gambar"))),
        "image/jpeg",
        0.85,
      );
    };
    img.onerror = () => rej(new Error("Format gambar tidak didukung"));
    img.src = u;
  });

/* ---------- sampul album + piringan hitam yang mengintip ---------- */
function Sleeve({ album, big }) {
  const url = coverUrl(album?.cover_path);
  return (
    <div className={"al-sleeve" + (big ? " big" : "")}>
      <span className="al-vinyl" />
      <span
        className="al-cover"
        style={url ? { backgroundImage: `url("${url}")` } : undefined}
      >
        {!url && <b>{album?.virtual ? "♪" : (album?.name || "?")[0]}</b>}
      </span>
    </div>
  );
}

/* ---------- form album (baru / ubah) ---------- */
function AlbumForm({ album, nextPos, onClose, onSaved }) {
  const [name, setName] = useState(album?.name || "");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(coverUrl(album?.cover_path));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(e) {
    e.preventDefault();
    if (!name.trim()) return setError("Nama album wajib diisi.");
    setBusy(true);
    setError("");
    try {
      let cover_path = album?.cover_path || null;
      if (file) {
        const path = `${crypto.randomUUID()}.jpg`;
        const { error: upErr } = await supabase.storage
          .from(COVER_BUCKET)
          .upload(path, await squareCover(file), {
            contentType: "image/jpeg",
            cacheControl: "31536000",
          });
        if (upErr) throw upErr;
        if (cover_path)
          supabase.storage.from(COVER_BUCKET).remove([cover_path]);
        cover_path = path;
      }
      const row = { name: name.trim(), cover_path };
      const q = album
        ? supabase.from("albums").update(row).eq("id", album.id)
        : supabase.from("albums").insert({ ...row, position: nextPos });
      const { data, error: err } = await q.select().single();
      if (err) throw err;
      onSaved(data);
    } catch (err) {
      setError(err.message || "Gagal menyimpan album.");
      setBusy(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={() => !busy && onClose()}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>{album ? "Ubah Album" : "Album Baru"}</h3>
        <form onSubmit={save}>
          <label>
            Nama album
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Judul album"
              autoFocus
            />
          </label>
          <div className="al-cover-pick">
            <div
              className="al-prev"
              style={
                preview ? { backgroundImage: `url("${preview}")` } : undefined
              }
            >
              {!preview && "♪"}
            </div>
            <div>
              <label htmlFor="album-cover" className="file-input-label">
                <IconUpload />
                {preview ? "Ganti foto" : "Pilih foto album"}
              </label>
              <input
                id="album-cover"
                type="file"
                accept="image/*"
                className="file-input-hidden"
                onChange={(e) => {
                  const f = e.target.files[0];
                  if (f) {
                    setFile(f);
                    setPreview(URL.createObjectURL(f));
                  }
                }}
              />
              <p className="al-hint">Dipotong persegi otomatis.</p>
            </div>
          </div>
          {error && <p className="form-error">{error}</p>}
          <div className="modal-actions">
            <button
              type="button"
              className="cancel-btn"
              onClick={onClose}
              disabled={busy}
            >
              Batal
            </button>
            <button type="submit" className="submit-btn" disabled={busy}>
              {busy ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ---------- form lagu (tambah / ubah) + lirik ---------- */
function SongModal({ song, albums, defaultAlbum, nextPos, onClose, onSaved }) {
  const edit = !!song;
  const [title, setTitle] = useState(song?.title || "");
  const [artist, setArtist] = useState(song?.artist || "");
  const [albumId, setAlbumId] = useState(
    String(song ? (song.album_id ?? "") : defaultAlbum),
  );
  const [type, setType] = useState("file");
  const [file, setFile] = useState(null);
  const [link, setLink] = useState("");
  const [lyrics, setLyrics] = useState(song?.lyrics || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // lewat link, judul & artist boleh kosong (diisi otomatis oleh backend)
  const autoFill = !edit && type === "link";

  async function save(e) {
    e.preventDefault();
    if (
      (!autoFill && (!title || !artist)) ||
      (!edit && ((type === "file" && !file) || (type === "link" && !link)))
    ) {
      return setError("Judul, artist, dan sumber lagu wajib diisi.");
    }
    setBusy(true);
    setError("");
    try {
      const base = {
        title: title.trim(),
        artist: artist.trim(),
        lyrics: lyrics.trim() || null,
        album_id: albumId === "" ? null : Number(albumId),
      };

      // link -> backend mengunduh audio & menyimpannya ke bucket
      if (!edit && type === "link") {
        try {
          const row = await importSong({
            url: link.trim(),
            title: base.title || undefined,
            artist: base.artist || undefined,
            album_id: base.album_id,
            lyrics: base.lyrics,
          });
          onSaved(row, false);
          return;
        } catch (dlErr) {
          // FALLBACK: server unduhan tidak bisa dihubungi / belum dikonfigurasi.
          // Tetap simpan lagunya (link jadi sumber), tandai "failed" supaya
          // tombol ulangi unduhan muncul dan bisa dicoba lagi nanti.
          const { data, error: insErr } = await supabase
            .from("songs")
            .insert({
              ...base,
              title: base.title || link.trim(),
              artist: base.artist || "Tanpa artist",
              file_url: link.trim(),
              source_url: link.trim(),
              file_path: null,
              position: nextPos,
              download_status: "failed",
              download_error:
                dlErr?.message || "Server unduhan tidak bisa dihubungi.",
            })
            .select()
            .single();
          if (insErr) throw insErr;
          onSaved(data, false);
          return;
        }
      }

      let q;
      if (edit) {
        q = supabase.from("songs").update(base).eq("id", song.id);
      } else {
        let file_url = link,
          file_path = null;
        if (type === "file") {
          const ext = file.name.split(".").pop();
          file_path = `${Date.now()}-${crypto.randomUUID()}.${ext}`;
          const { error: upErr } = await supabase.storage
            .from("music")
            .upload(file_path, file, {
              upsert: false,
              contentType: file.type || "audio/mpeg",
            });
          if (upErr) throw upErr;
          file_url = supabase.storage.from("music").getPublicUrl(file_path)
            .data.publicUrl;
        }
        q = supabase
          .from("songs")
          .insert({ ...base, file_url, file_path, position: nextPos });
      }
      const { data, error: err } = await q.select().single();
      if (err) throw err;
      onSaved(data, edit);
    } catch (err) {
      setError(err.message || "Gagal menyimpan lagu.");
      setBusy(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={() => !busy && onClose()}>
      <div className="modal wide" onClick={(e) => e.stopPropagation()}>
        <h3>{edit ? "Ubah Lagu" : "Tambah Lagu"}</h3>
        <form onSubmit={save}>
          <label>
            Nama lagu
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                autoFill ? "Kosongkan untuk isi otomatis" : "Judul lagu"
              }
            />
          </label>
          <label>
            by
            <input
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              placeholder={
                autoFill ? "Kosongkan untuk isi otomatis" : "Nama artist"
              }
            />
          </label>
          <label>
            Album
            <select
              value={albumId}
              onChange={(e) => setAlbumId(e.target.value)}
            >
              <option value="">Tanpa album</option>
              {albums.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>

          {!edit && (
            <>
              <div
                className="input-type-toggle"
                role="radiogroup"
                aria-label="Tipe input lagu"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={type === "file"}
                  className={`type-option ${type === "file" ? "active" : ""}`}
                  onClick={() => setType("file")}
                >
                  <IconUpload />
                  <span>Upload File</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={type === "link"}
                  className={`type-option ${type === "link" ? "active" : ""}`}
                  onClick={() => setType("link")}
                >
                  <IconLink />
                  <span>Link URL</span>
                </button>
              </div>
              {type === "file" ? (
                <div className="file-input-wrapper">
                  <label htmlFor="song-file" className="file-input-label">
                    <IconUpload />
                    Pilih file lagu
                  </label>
                  <input
                    id="song-file"
                    type="file"
                    accept="audio/*"
                    className="file-input-hidden"
                    onChange={(e) => setFile(e.target.files[0] || null)}
                  />
                  <span className="file-name-display">
                    {file ? (
                      <>
                        <IconFileNote /> {file.name}
                      </>
                    ) : (
                      "Belum ada file dipilih"
                    )}
                  </span>
                </div>
              ) : (
                <label>
                  Link YouTube / SoundCloud
                  <input
                    type="url"
                    value={link}
                    onChange={(e) => setLink(e.target.value)}
                    placeholder="https://..."
                  />
                </label>
              )}
            </>
          )}

          <label>
            Lirik (opsional)
            <textarea
              className="al-text"
              rows={6}
              value={lyrics}
              onChange={(e) => setLyrics(e.target.value)}
              placeholder="Tempel lirik di sini, atau unggah file .txt"
            />
          </label>
          <div>
            <label htmlFor="lyr-file" className="file-input-label">
              <IconFileNote />
              Unggah lirik (.txt / .lrc)
            </label>
            <input
              id="lyr-file"
              type="file"
              accept=".txt,.lrc,text/plain"
              className="file-input-hidden"
              onChange={async (e) => {
                const f = e.target.files[0];
                if (f) setLyrics(await f.text());
                e.target.value = "";
              }}
            />
          </div>

          {error && <p className="form-error">{error}</p>}
          <div className="modal-actions">
            <button
              type="button"
              className="cancel-btn"
              onClick={onClose}
              disabled={busy}
            >
              Batal
            </button>
            <button type="submit" className="submit-btn" disabled={busy}>
              {busy ? "Menyimpan..." : edit ? "Simpan" : "Post"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ---------- halaman ---------- */
export default function Songs() {
  const [albums, setAlbums] = useState([]);
  const [songs, setSongs] = useState([]);
  const [open, setOpen] = useState(null); // null = rak album, "none" = tanpa album, angka = id album
  const [albumForm, setAlbumForm] = useState(null); // null | {} (baru) | album (ubah)
  const [songForm, setSongForm] = useState(null); // null | {} (baru) | lagu (ubah)
  const [lyricsOf, setLyricsOf] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [dragId, setDragId] = useState(null);
  const [overId, setOverId] = useState(null);
  const [menuId, setMenuId] = useState(null); // BARU: id lagu yang popup menu ⋮-nya terbuka
  const cardRefs = useRef([]),
    dragFrom = useRef(null),
    dragTo = useRef(null);
  const { stopPlayer } = usePlayer();
  // currentSong / isPlaying / playSong ikut mode: lokal, atau remote (kontrol perangkat lain)
  const { currentSong, isPlaying, playSong, role } = useConnect();
  const palet = (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="#e3e3e3"><path d="M12,22q-2.05,0-3.88-0.79Q6.3,20.43 4.94,19.06Q3.58,17.7 2.79,15.88T2,12Q2,9.92 2.81,8.1q0.81-1.83 2.2-3.17Q6.4,3.57 8.25,2.79T12.2,2q2,0 3.78,0.69t3.11,1.9t2.13,2.88Q22,9.13 22,11.05q0,2.88-1.75,4.41T16,17H14.15q-0.22,0-0.31,0.13T13.75,17.4q0,0.3 0.38,0.86t0.38,1.29q0,1.25-0.69,1.85T12,22Zm0-10ZM7.58,12.58Q8,12.15 8,11.5T7.58,10.43T6.5,10T5.43,10.43T5,11.5t0.43,1.07T6.5,13t1.08-0.43Zm3-4Q11,8.15 11,7.5T10.58,6.43T9.5,6T8.43,6.43T8,7.5T8.43,8.57T9.5,9t1.08-0.43Zm5,0Q16,8.15 16,7.5T15.58,6.43T14.5,6T13.43,6.43T13,7.5t0.43,1.07T14.5,9t1.08-0.43Zm3,4Q19,12.15 19,11.5t-0.43-1.08T17.5,10t-1.07,0.42T16,11.5t0.43,1.07T17.5,13t1.07-0.43ZM12,20q0.23,0 0.36-0.13t0.14-0.32q0-0.35-0.38-0.82T11.75,17.3q0-1.05 0.73-1.68T14.25,15H16q1.65,0 2.82-0.96T20,11.05q0-3.03-2.31-5.04T12.2,4Q8.8,4 6.4,6.32T4,12q0,3.32 2.34,5.66T12,20Z"/></svg>
  );

  useEffect(() => {
    (async () => {
      const [a, s] = await Promise.all([
        supabase.from("albums").select("*").order("position").order("id"),
        supabase.from("songs").select("*").order("position"),
      ]);
      if (!a.error) setAlbums(a.data);
      if (!s.error) setSongs(s.data);
    })();
  }, []);

  // selama ada lagu yang masih diunduh backend, cek statusnya tiap 3 detik
  useEffect(() => {
    const busy = songs.filter(
      (s) =>
        s.download_status === "pending" || s.download_status === "downloading",
    );
    if (!busy.length) return;
    const t = setInterval(async () => {
      const { data } = await supabase
        .from("songs")
        .select("*")
        .in(
          "id",
          busy.map((s) => s.id),
        );
      if (data?.length)
        setSongs((p) => p.map((s) => data.find((d) => d.id === s.id) || s));
    }, 3000);
    return () => clearInterval(t);
  }, [songs]);

  // BARU: tutup popup menu lagu saat klik di luar menu
  useEffect(() => {
    if (menuId === null) return;
    const close = (e) => {
      if (!e.target.closest(".song-more")) setMenuId(null);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [menuId]);

  const album =
    typeof open === "number"
      ? albums.find((a) => a.id === open)
      : open === "none"
        ? { id: null, name: "Tanpa album", virtual: true }
        : null;
  const inAlbum = (s, id) => (id === null ? !s.album_id : s.album_id === id);
  const tracks = album
    ? songs
        .filter((s) => inAlbum(s, album.id))
        .sort((a, b) => a.position - b.position)
    : [];
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const nextPos = songs.length
    ? Math.max(...songs.map((s) => s.position || 0)) + 1
    : 1;
  const loose = songs.filter((s) => !s.album_id).length;

  /* ---- BARU: antrean (disimpan di localStorage, tetap ada setelah refresh) ---- */
  const [queueIds, setQueueIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("songs_queue") || "[]");
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("songs_queue", JSON.stringify(queueIds));
    } catch {}
  }, [queueIds]);
  const queue = queueIds
    .map((id) => songs.find((s) => s.id === id))
    .filter(Boolean);
  const notReady = (s) =>
    s.download_status === "pending" ||
    s.download_status === "downloading" ||
    s.download_status === "failed";
  const addToQueue = (s) =>
    setQueueIds((q) => (q.includes(s.id) ? q : [...q, s.id]));
  // "Berikutnya": taruh tepat setelah lagu yang sedang diputar (atau di depan)
  const playNextInQueue = (s) =>
    setQueueIds((q) => {
      const rest = q.filter((id) => id !== s.id);
      const ci = currentSong ? rest.indexOf(currentSong.id) : -1;
      rest.splice(ci + 1, 0, s.id);
      return rest;
    });
  const removeFromQueue = (id) => setQueueIds((q) => q.filter((x) => x !== id));
  const moveInQueue = (i, d) =>
    setQueueIds((q) => {
      const j = i + d;
      if (j < 0 || j >= q.length) return q;
      const n = [...q];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });

  /* ---- BARU: tema album ---- */
  const [themeSheet, setThemeSheet] = useState(false);
  const [draft, setDraft] = useState(null); // preview sementara selama panel tema terbuka
  const saved = useMemo(
    () => toDraft(album),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [album?.id, album?.theme, album?.theme_custom],
  );
  const active = draft || saved;
  useEffect(() => {
    setThemeSheet(false);
    setDraft(null);
    setMenuId(null);
  }, [open]);
  // salin tema ke <html> supaya elemen di luar halaman ini (mis. tombol akses tamu) ikut bertema
  useEffect(() => {
    if (!album || active.theme === "default") return;
    const el = document.documentElement;
    const vars = themeStyle(active) || {};
    el.setAttribute("data-album-theme", active.theme);
    Object.entries(vars).forEach(([k, v]) => el.style.setProperty(k, v));
    return () => {
      el.removeAttribute("data-album-theme");
      Object.keys(vars).forEach((k) => el.style.removeProperty(k));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [album?.id, active]);

  /* ---- hapus ---- */
  async function deleteSong(song) {
    if (
      !window.confirm(
        `Hapus "${song.title}" dari daftar lagu? Tindakan ini tidak bisa dibatalkan.`,
      )
    )
      return;
    setDeletingId(song.id);
    try {
      // hanya hentikan pemutar lokal; saat jadi remote, jangan ganggu perangkat lain
      if (role !== "remote" && currentSong?.id === song.id) stopPlayer();
      if (song.file_path)
        await supabase.storage.from("music").remove([song.file_path]);
      const { data, error } = await supabase
        .from("songs")
        .delete()
        .eq("id", song.id)
        .select();
      if (error) throw error;
      if (!data?.length)
        throw new Error(
          "Lagu gagal terhapus. Kemungkinan policy RLS di tabel 'songs' memblokir DELETE.",
        );
      setSongs((p) => p.filter((s) => s.id !== song.id));
      setQueueIds((q) => q.filter((id) => id !== song.id));
    } catch (e) {
      alert(e.message || "Gagal menghapus lagu.");
    } finally {
      setDeletingId(null);
    }
  }
  async function deleteAlbum(a) {
    if (
      !window.confirm(
        `Hapus album "${a.name}"? Lagunya tidak ikut terhapus, hanya pindah ke "Tanpa album".`,
      )
    )
      return;
    if (a.cover_path)
      await supabase.storage.from(COVER_BUCKET).remove([a.cover_path]);
    // BARU: bersihkan gambar tema (latar + hiasan)
    const tc = a.theme_custom;
    const themePaths = tc
      ? [tc.bgImage, ...(tc.stickers || [])].filter(Boolean)
      : [];
    if (themePaths.length)
      await supabase.storage.from(THEME_BUCKET).remove(themePaths);
    const { error } = await supabase.from("albums").delete().eq("id", a.id);
    if (error) return alert(error.message);
    setSongs((p) =>
      p.map((s) => (s.album_id === a.id ? { ...s, album_id: null } : s)),
    );
    setAlbums((p) => p.filter((x) => x.id !== a.id));
    setOpen(null);
  }

  // ulangi unduhan yang gagal
  async function retryDownload(s) {
    try {
      await retrySong(s.id);
      setSongs((p) =>
        p.map((x) =>
          x.id === s.id
            ? { ...x, download_status: "pending", download_error: null }
            : x,
        ),
      );
    } catch (e) {
      alert(e.message || "Gagal mengulang unduhan.");
    }
  }

  /* ---- drag & drop urutan lagu dalam satu album (Pointer Events: mouse & touch) ---- */
  const onMove = useCallback((e) => {
    if (dragFrom.current === null) return;
    e.preventDefault();
    const i = cardRefs.current.findIndex((n) => {
      if (!n) return false;
      const r = n.getBoundingClientRect();
      return e.clientY >= r.top && e.clientY <= r.bottom;
    });
    if (i === -1 || i === dragTo.current) return;
    dragTo.current = i;
    setOverId(tracksRef.current[i]?.id ?? null);
  }, []);
  const onUp = useCallback(() => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    const from = dragFrom.current,
      to = dragTo.current;
    dragFrom.current = dragTo.current = null;
    setDragId(null);
    setOverId(null);
    if (from === null || to === null || from === to) return;
    const list = [...tracksRef.current];
    const slots = list.map((s) => s.position).sort((a, b) => a - b); // pakai ulang nomor posisi yang sama
    const [m] = list.splice(from, 1);
    list.splice(to, 0, m);
    const next = new Map(list.map((s, i) => [s.id, slots[i]]));
    setSongs((p) =>
      p.map((s) => (next.has(s.id) ? { ...s, position: next.get(s.id) } : s)),
    );
    list.forEach((s, i) =>
      supabase
        .from("songs")
        .update({ position: slots[i] })
        .eq("id", s.id)
        .then(() => {}),
    );
  }, [onMove]);
  function dragStart(e, i) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    dragFrom.current = dragTo.current = i;
    setDragId(tracks[i].id);
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }
  useEffect(
    () => () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    },
    [onMove, onUp],
  );

  return (
    <>
      <div
        className={"songs-section" + (themeSheet ? " th-editing" : "")}
        data-theme={
          album && active.theme !== "default" ? active.theme : undefined
        }
        data-card={
          album && active.theme === "custom"
            ? active.custom.cardStyle
            : undefined
        }
        style={album ? themeStyle(active) : undefined}
      >
        {album && <ThemeDeco draft={active} />}
        {!album ? (
          /* ===== RAK ALBUM ===== */
          <>
            <div className="songs-header">
              <h2>Our Songs</h2>
              <div className="cn-actions">
                <ConnectButton />
                <button className="upload-btn" onClick={() => setAlbumForm({})}>
                  + Buat Album
                </button>
              </div>
            </div>
            {albums.length === 0 && loose === 0 && (
              <p className="empty-state">
                Belum ada album. Buat album pertamamu.
              </p>
            )}
            <div className="al-shelf">
              {albums.map((a) => (
                <button
                  key={a.id}
                  className="al-item"
                  onClick={() => setOpen(a.id)}
                >
                  <Sleeve album={a} />
                  <span className="al-name">{a.name}</span>
                  <span className="al-count">
                    {songs.filter((s) => s.album_id === a.id).length} lagu
                  </span>
                </button>
              ))}
              {loose > 0 && (
                <button className="al-item" onClick={() => setOpen("none")}>
                  <Sleeve album={{ virtual: true }} />
                  <span className="al-name">Tanpa album</span>
                  <span className="al-count">{loose} lagu</span>
                </button>
              )}
            </div>
          </>
        ) : (
          /* ===== ISI ALBUM ===== */
          <>
            <div className="songs-header">
              <button className="al-link" onClick={() => setOpen(null)}>
                ← Semua album
              </button>
              <div className="cn-actions">
                <ConnectButton />
                {!album.virtual && (
                  <button
                    className="upload-btn"
                    onClick={() => setThemeSheet(true)}
                  >
                    {palet} Tema
                  </button>
                )}
                <button
                  className="upload-btn"
                  onClick={() => setSongForm({ new: true })}
                >
                  + Tambah Lagu
                </button>
              </div>
            </div>
            <section className="al-hero">
              <div className="al-hero-cover">
                <Sleeve album={album} big />
              </div>
              <div className="al-hero-info">
                <h2>{album.name}</h2>
                <p className="al-count">{tracks.length} lagu</p>
                {!album.virtual && (
                  <div className="al-actions">
                    <button
                      className="al-link"
                      onClick={() => setAlbumForm(album)}
                    >
                      Ubah album & foto
                    </button>
                    <button
                      className="al-link danger"
                      onClick={() => deleteAlbum(album)}
                    >
                      Hapus album
                    </button>
                  </div>
                )}
              </div>
            </section>

            <ol className="album">
              {tracks.length === 0 && (
                <p className="empty-state">
                  Album ini masih kosong. Tambahkan lagu pertamamu.
                </p>
              )}
              {tracks.map((s, i) => {
                const active = currentSong?.id === s.id;
                const queued = queueIds.includes(s.id);
                // BARU: daftar aksi, dipakai bersama oleh tombol (layar besar) dan popup menu (tablet/HP)
                const acts = [
                  {
                    key: "lyr",
                    label: s.lyrics ? "Lirik" : "+ Lirik",
                    has: !!s.lyrics,
                    onClick: () => (s.lyrics ? setLyricsOf(s) : setSongForm(s)),
                  },
                  { key: "edit", label: "Ubah", onClick: () => setSongForm(s) },
                  {
                    key: "queue",
                    label: queued ? "⤴ Berikutnya" : "+ Antre",
                    disabled: notReady(s),
                    title: queued
                      ? "Pindah ke urutan berikutnya"
                      : "Tambah ke antrean",
                    onClick: () =>
                      queued ? playNextInQueue(s) : addToQueue(s),
                  },
                ];
                // lagu paling bawah: popup dibuka ke atas supaya tidak keluar layar
                const openUp = tracks.length > 2 && i >= tracks.length - 2;
                return (
                  <li
                    key={s.id}
                    ref={(n) => {
                      cardRefs.current[i] = n;
                    }}
                    className={`song-card ${dragId === s.id ? "dragging" : ""} ${overId === s.id && dragId !== s.id ? "drag-over" : ""} ${active ? "active" : ""} ${deletingId === s.id ? "deleting" : ""}`}
                  >
                    <div
                      className="drag-handle"
                      style={{ touchAction: "none", userSelect: "none" }}
                      onPointerDown={(e) => dragStart(e, i)}
                    >
                      ⠿
                    </div>
                    <span className="al-num">{i + 1}</span>
                    <button
                      className="song-cover"
                      onClick={() => playSong(s, tracks)}
                      aria-label={active && isPlaying ? "Pause" : "Play"}
                    >
                      <span className="cover-icon">🎵</span>
                      <span className="cover-play-overlay">
                        {active && isPlaying ? "⏸" : "▶"}
                      </span>
                    </button>
                    <div className="song-info">
                      <p className="song-title">{s.title}</p>
                      <p className="song-artist">by {s.artist}</p>
                    </div>
                    {/* status unduhan dari backend: ikon saja, keterangan jadi label tooltip */}
                    <DownloadStatus
                      status={s.download_status}
                      error={s.download_error}
                      onRetry={() => retryDownload(s)}
                    />

                    {/* layar besar: tombol seperti biasa */}
                    <div className="song-actions">
                      {acts.map((a) => (
                        <button
                          key={a.key}
                          className={"al-lyr" + (a.has ? " has" : "")}
                          disabled={a.disabled}
                          title={a.title}
                          onClick={a.onClick}
                        >
                          {a.label}
                        </button>
                      ))}
                      <button
                        className="song-delete"
                        onClick={() => deleteSong(s)}
                        disabled={deletingId === s.id}
                        aria-label={`Hapus ${s.title}`}
                        title="Hapus lagu"
                      >
                        <IconTrash />
                      </button>
                    </div>

                    {/* tablet / HP: popup menu */}
                    <div className="song-more">
                      <button
                        className="song-more-btn"
                        aria-label="Menu lagu"
                        aria-haspopup="menu"
                        aria-expanded={menuId === s.id}
                        onClick={() => setMenuId(menuId === s.id ? null : s.id)}
                      >
                        ⋮
                      </button>
                      {menuId === s.id && (
                        <div
                          className={"song-menu" + (openUp ? " up" : "")}
                          role="menu"
                        >
                          {acts.map((a) => (
                            <button
                              key={a.key}
                              role="menuitem"
                              disabled={a.disabled}
                              onClick={() => {
                                setMenuId(null);
                                a.onClick();
                              }}
                            >
                              {a.label}
                            </button>
                          ))}
                          <button
                            role="menuitem"
                            className="danger"
                            disabled={deletingId === s.id}
                            onClick={() => {
                              setMenuId(null);
                              deleteSong(s);
                            }}
                          >
                            Hapus
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </>
        )}

        {/* BARU: panel antrean (di dalam section supaya ikut warna tema) */}
        <QueuePanel
          queue={queue}
          currentSong={currentSong}
          isPlaying={isPlaying}
          onPlay={(s) => playSong(s, queue)}
          onPlayAll={() => queue[0] && playSong(queue[0], queue)}
          onRemove={removeFromQueue}
          onMove={moveInQueue}
          onClear={() => setQueueIds([])}
        />

        {/* modal ada DI DALAM .songs-section supaya ikut tema album */}
        {albumForm && (
          <AlbumForm
            album={albumForm.id ? albumForm : null}
            nextPos={
              albums.length
                ? Math.max(...albums.map((a) => a.position || 0)) + 1
                : 1
            }
            onClose={() => setAlbumForm(null)}
            onSaved={(row) => {
              setAlbums((p) =>
                p.some((a) => a.id === row.id)
                  ? p.map((a) => (a.id === row.id ? row : a))
                  : [...p, row],
              );
              setAlbumForm(null);
            }}
          />
        )}
        {songForm && (
          <SongModal
            song={songForm.id ? songForm : null}
            albums={albums}
            defaultAlbum={typeof open === "number" ? open : ""}
            nextPos={nextPos}
            onClose={() => setSongForm(null)}
            onSaved={(row, edit) => {
              setSongs((p) =>
                edit ? p.map((s) => (s.id === row.id ? row : s)) : [...p, row],
              );
              setSongForm(null);
            }}
          />
        )}
        {lyricsOf && (
          <div className="modal-overlay" onClick={() => setLyricsOf(null)}>
            <div className="modal wide" onClick={(e) => e.stopPropagation()}>
              <h3>{lyricsOf.title}</h3>
              <p className="al-lyr-artist">by {lyricsOf.artist}</p>
              <div className="al-lyrics">{lyricsOf.lyrics}</div>
              <div className="modal-actions">
                <button
                  className="cancel-btn"
                  onClick={() => setLyricsOf(null)}
                >
                  Tutup
                </button>
                <button
                  className="submit-btn"
                  onClick={() => {
                    setSongForm(lyricsOf);
                    setLyricsOf(null);
                  }}
                >
                  Ubah lirik
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      {/* akhir .songs-section */}

      {/* BARU: panel pemilih tema */}
      {themeSheet && album && !album.virtual && (
        <ThemeSheet
          key={album.id}
          album={album}
          onPreview={setDraft}
          onClose={() => {
            setThemeSheet(false);
            setDraft(null);
          }}
          onSaved={(row) => {
            setAlbums((p) => p.map((a) => (a.id === row.id ? row : a)));
            setThemeSheet(false);
            setDraft(null);
          }}
        />
      )}
    </>
  );
}