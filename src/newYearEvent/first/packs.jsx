import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../supabaseClient"; // sesuaikan path-nya
import "./css/packs.css";

/* ============ SETTING ============ */
const YEAR = 2026;
const CALENDAR_BUCKET = "memory-photos"; // foto dari halaman Kalender (tabel photos)
const JOURNEY_BUCKET = "galeri"; // foto/video dari halaman Journey (tabel gallery_items)
const MAX_SIDE = 1280; // foto besar dikecilkan supaya ringan diputar
const SONG_FOLDER = /recap/i; // lagu hanya diambil dari folder (album) "recap songs"
const REWIND_MUSIC = "/rewind-music.mp3"; // musik khusus rewind, taruh di folder public/

const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli",
  "Agustus", "September", "Oktober", "November", "Desember"];

/* ============ DATA ============ */
const pad = (n) => String(n).padStart(2, "0");
const isVideo = (url) => /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url);
const prettyDate = (k) => `${Number(k.slice(8, 10))} ${MONTHS[Number(k.slice(5, 7)) - 1]}`;

function publicUrl(path, bucket) {
  if (!path) return "";
  if (/^(https?:|data:|blob:|\/)/.test(path)) return path;
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

// tanggal foto Journey, aturannya sama dengan halaman Kalender
const MONTH_ID = { januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6, juli: 7, agustus: 8, september: 9, oktober: 10, november: 11, desember: 12, jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, agu: 8, agt: 8, ags: 8, sep: 9, okt: 10, nov: 11, des: 12 };
const toKey = (y, m, d) => (y > 1900 && m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${pad(m)}-${pad(d)}` : null);
function journeyDate(it) {
  const t = String(it.date_label || "").trim().toLowerCase();
  let r;
  if ((r = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) return toKey(+r[1], +r[2], +r[3]);
  if ((r = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/))) return toKey(+r[3], +r[2], +r[1]);
  if ((r = t.match(/^(\d{1,2})\s+([a-z]+)\.?\s+(\d{4})/)) && MONTH_ID[r[2]]) return toKey(+r[3], MONTH_ID[r[2]], +r[1]);
  const c = it.created_at ? new Date(it.created_at) : null;
  return c && !isNaN(c) ? toKey(c.getFullYear(), c.getMonth() + 1, c.getDate()) : null;
}

// Supabase membatasi 1000 baris per permintaan, jadi diambil bertahap
async function fetchAll(query) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await query().range(from, from + 999);
    if (error) return { data: rows, error };
    rows.push(...data);
    if (data.length < 1000) return { data: rows };
  }
}

function toItem({ path, thumbPath, bucket, date, caption = "", type, journeyId = null }) {
  const src = publicUrl(path, bucket);
  const video = String(type || "").startsWith("video") || isVideo(src);
  const thumb = publicUrl(thumbPath, bucket);
  return {
    src,
    video,
    thumb: thumb && !isVideo(thumb) ? thumb : video ? "" : src,
    date,
    caption,
    journeyId,
  };
}

async function loadData() {
  const range = (q) => q.gte("date", `${YEAR}-01-01`).lte("date", `${YEAR}-12-31`);
  const [calendar, journey, journeys, notes] = await Promise.all([
    fetchAll(() => range(supabase.from("photos").select("id,date,path,thumb_path"))
      .order("date").order("id")),
    fetchAll(() => supabase.from("gallery_items")
      .select("id,journey_id,media_url,media_type,name,date_label,created_at")
      .or("is_active.is.null,is_active.eq.true")
      .order("id")),
    fetchAll(() => supabase.from("journeys").select("id,title").order("id")),
    fetchAll(() => range(supabase.from("memories").select("date,note")).order("date")),
  ]);
  if (calendar.error && journey.error) throw new Error(calendar.error.message);

  const list = [
    ...calendar.data.map((p) => toItem({
      path: p.path, thumbPath: p.thumb_path, bucket: CALENDAR_BUCKET, date: p.date,
    })),
    ...journey.data.map((g) => toItem({
      path: g.media_url, bucket: JOURNEY_BUCKET, date: journeyDate(g), caption: g.name || "",
      type: g.media_type, journeyId: g.journey_id,
    })),
  ].filter((m) => m.src && m.date?.startsWith(String(YEAR)));

  const media = [...new Map(list.map((m) => [m.src, m])).values()]
    .sort((a, b) => a.date.localeCompare(b.date));
  return {
    media,
    journeys: journeys.data,
    notes: notes.data.filter((n) => n.note?.trim()),
  };
}

// hanya lagu di folder recap; lagu "recap 2026" jadi pilihan awal
async function loadSongs() {
  const [albums, songs] = await Promise.all([
    supabase.from("albums").select("*"),
    fetchAll(() => supabase.from("songs")
      .select("id,title,artist,file_url,file_path,album_id")
      .eq("download_status", "ready")
      .order("position").order("id")),
  ]);
  if (songs.error) throw new Error(songs.error.message);

  // nama kolom folder bisa "name" / "title", jadi semua teksnya diperiksa
  const textOf = (album) => Object.values(album || {}).filter((v) => typeof v === "string").join(" ");
  const folders = (albums.data || []).filter((a) => SONG_FOLDER.test(textOf(a)));
  const ids = new Set(folders.map((a) => a.id));
  const list = songs.data.filter(
    (s) => s.file_url && (ids.has(s.album_id) || SONG_FOLDER.test(s.file_path || ""))
  );

  const isThisYear = (s) =>
    [s.title, s.file_path, textOf(folders.find((a) => a.id === s.album_id))]
      .some((t) => String(t || "").includes(String(YEAR)));
  const first = list.find((s) => s.title.includes(String(YEAR))) || list.find(isThisYear) || list[0];
  return { list, defaultId: first?.id ?? "" };
}

/* ============ SIAPKAN SEMUA FILE SEBELUM DIPUTAR ============ */
function waitFor(el, event, src) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("terlalu lama")), 30000);
    el.addEventListener(event, () => { clearTimeout(timer); resolve(el); }, { once: true });
    el.addEventListener("error", () => { clearTimeout(timer); reject(new Error("gagal dibuka")); }, { once: true });
    el.src = src;
  });
}

// gambar (atau frame video) -> JPEG kecil
async function shrink(source, width, height, urls) {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  const url = URL.createObjectURL(blob);
  urls.push(url);
  return url;
}

async function prepareItem(item, urls) {
  let src = item.src;
  try {
    const res = await fetch(item.src, { signal: AbortSignal.timeout(60000) });
    if (res.ok) {
      src = URL.createObjectURL(await res.blob());
      urls.push(src);
    }
  } catch {
    // diblokir CORS / jaringan: coba dibuka langsung di bawah
  }

  if (!item.video) {
    const img = await waitFor(new Image(), "load", src);
    await img.decode().catch(() => {});
    let small = src;
    if (src.startsWith("blob:")) small = await shrink(img, img.naturalWidth, img.naturalHeight, urls);
    return { ...item, src: small, thumb: small };
  }

  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  await waitFor(video, "loadeddata", src);
  let thumb = item.thumb;
  if (src.startsWith("blob:") && video.videoWidth) {
    thumb = await shrink(video, video.videoWidth, video.videoHeight, urls);
  }
  video.removeAttribute("src");
  video.load();
  return { ...item, src, thumb };
}

async function prepareAll(media, urls, onProgress) {
  const results = new Array(media.length);
  const failed = [];
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < media.length) {
      const i = next++;
      try {
        results[i] = await prepareItem(media[i], urls);
      } catch (e) {
        failed.push(media[i].src);
        console.warn("Gagal dimuat:", media[i].src, e.message);
      }
      onProgress(++done);
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  return { items: results.filter(Boolean), failed };
}

/* ============ STATISTIK ============ */
function countBy(list, key) {
  const map = new Map();
  list.forEach((item) => {
    const k = key(item);
    if (k !== null && k !== undefined) map.set(k, [...(map.get(k) || []), item]);
  });
  return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
}

function getStats(media, journeys, notes) {
  const videos = media.filter((m) => m.video).length;
  const months = MONTHS.map((_, i) => media.filter((m) => Number(m.date.slice(5, 7)) === i + 1).length);
  const days = countBy(media, (m) => m.date);
  const titles = new Map(journeys.map((j) => [j.id, j.title]));
  return {
    total: media.length,
    videos,
    photos: media.length - videos,
    months,
    topMonth: months.indexOf(Math.max(...months)),
    activeDays: days.length,
    topDay: days[0],
    topJourneys: countBy(media, (m) => (titles.has(m.journeyId) ? m.journeyId : null))
      .slice(0, 5)
      .map(([id, items]) => ({ title: titles.get(id), items })),
    notes,
    longestNote: [...notes].sort((a, b) => b.note.length - a.note.length)[0],
  };
}

/* ============ KOMPONEN KECIL ============ */
function CountUp({ to }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const begin = performance.now();
    let raf;
    const tick = (now) => {
      const p = Math.min(1, (now - begin) / 1400);
      setN(Math.round(to * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return n.toLocaleString("id-ID");
}

function Video({ src, poster, paused }) {
  const ref = useRef(null);
  useEffect(() => {
    if (paused) ref.current.pause();
    else ref.current.play().catch(() => {});
  }, [paused]);
  return <video ref={ref} className="rc-media" src={src} poster={poster || undefined} muted loop playsInline />;
}

// foto/video tampil utuh, sisa ruang diisi versi buramnya
function Tile({ item, paused }) {
  return (
    <div className="rc-tile">
      {item.thumb && <img className="rc-backdrop" src={item.thumb} alt="" />}
      {item.video
        ? <Video src={item.src} poster={item.thumb} paused={paused} />
        : <img className="rc-media" src={item.src} alt={item.caption} />}
    </div>
  );
}

const Grid = ({ items, paused }) => (
  <div className={`rc-grid rc-n${items.length}`}>
    {items.map((m) => <Tile key={m.src} item={m} paused={paused} />)}
  </div>
);

/* ============ DAFTAR SLIDE ============ */
function pickEvenly(arr, n) {
  return arr.length <= n ? arr : Array.from({ length: n }, (_, i) => arr[Math.floor((i * arr.length) / n)]);
}

/* ============ KILAS BALIK (REWIND) ============ */
// waktu potong (detik) diambil dari video referensi, pas dengan beat lagunya
const CUTS_A = [3.17, 3.5, 3.83, 4.2, 4.53, 4.87, 5.2, 5.57, 5.9, 6.3, 6.67, 7.0, 7.33, 8.7, 9.03,
  9.37, 9.7, 10.03, 10.37, 10.73, 11.07, 11.47, 11.8, 12.1, 12.47, 12.8, 13.07, 13.37];
const GRID_AT = 14.07;
const CUTS_B = [17.07, 17.67, 18.43, 19.17, 19.77, 20.43, 21.1, 21.8, 22.47, 23.13, 23.83, 24.57,
  25.27, 27.27, 27.93, 28.6, 29.3, 29.97, 30.63, 31.4, 32.17, 32.8, 33.47, 34.17, 34.83, 35.5, 35.83];
const OUTRO_AT = 36.13;
const REWIND_SECONDS = 39.4;

// kotak 3x3: [kolom, baris, waktu muncul]
const GRID = [[0, 0, 14.3], [1, 1, 14.47], [2, 2, 14.6], [2, 0, 14.83], [0, 2, 15.1],
  [1, 0, 15.47], [1, 2, 15.8], [0, 1, 16.0], [2, 1, 16.13]];
const CENTER_AT = 16.37;

// 32 potongan yang membentuk angka 2026 (koordinat kanvas 1024x576)
const MOSAIC = [
  "124,150 154,121 184,121 184,217 124,217", "184,121 264,121 292,150 292,173 235,176 184,176",
  "236,173 292,173 292,256 236,256", "216,256 292,256 292,290 264,319 216,319",
  "124,292 153,264 216,264 216,316 124,316", "124,316 181,316 181,400 124,400",
  "124,400 235,400 235,456 124,456", "235,369 292,369 292,456 235,456",
  "328,150 358,121 389,121 389,211 328,211", "389,121 466,121 496,150 496,176 389,176",
  "439,176 496,176 496,286 439,286", "439,286 496,286 496,394 439,394",
  "423,394 496,394 496,427 466,456 423,456", "328,400 423,400 423,456 358,456 328,427",
  "328,321 384,321 384,400 328,400", "328,211 384,211 384,321 328,321",
  "531,150 560,121 592,121 592,217 531,217", "592,121 670,121 699,150 699,174 592,174",
  "643,174 699,174 699,258 643,258", "623,258 699,258 699,290 669,319 623,319",
  "531,292 560,264 623,264 623,317 531,317", "531,317 590,317 590,399 531,399",
  "531,399 642,399 642,456 531,456", "642,369 699,369 699,456 642,456",
  "848,121 870,121 899,150 899,217 844,217 844,175 848,175", "732,150 761,121 848,121 848,176 732,180",
  "732,180 788,180 788,285 732,285", "732,285 788,285 788,397 732,397",
  "732,397 808,397 808,456 761,456 732,427", "808,401 844,401 844,413 899,413 899,427 870,456 808,456",
  "844,320 899,320 899,413 844,413", "792,259 870,259 899,288 899,320 792,320",
];

function buildRewind(media) {
  const stills = media.filter((m) => m.thumb);
  const need = MOSAIC.length + CUTS_A.length + 11 + CUTS_B.length; // 98 potongan
  const pool = media.length > need ? pickEvenly(media, need) : media;
  let used = 0;
  const take = (n) => Array.from({ length: n }, () => pool[used++ % pool.length]);
  const mosaicItems = Array.from({ length: MOSAIC.length }, (_, i) =>
    (stills.length ? stills : media)[i % (stills.length || media.length)]);
  used = MOSAIC.length;

  const list = [{ type: "mosaic", start: 0, items: mosaicItems }];
  CUTS_A.forEach((start) => list.push({ type: "shot", start, items: take(1) }));
  list.push({ type: "grid", start: GRID_AT, items: take(11) });
  CUTS_B.forEach((start) => list.push({ type: "shot", start, items: take(1) }));
  list.push({ type: "outro", start: OUTRO_AT, items: mosaicItems });

  return list.map((seg, id) => ({ ...seg, id, end: list[id + 1]?.start ?? REWIND_SECONDS }));
}

function Mosaic({ items, step, id }) {
  return (
    <svg className="rc-mosaic" viewBox="100 101 824 375">
      {MOSAIC.map((points, i) => {
        const xy = points.split(" ").map((p) => p.split(",").map(Number));
        const x = Math.min(...xy.map((p) => p[0]));
        const y = Math.min(...xy.map((p) => p[1]));
        const width = Math.max(...xy.map((p) => p[0])) - x;
        const height = Math.max(...xy.map((p) => p[1])) - y;
        const item = items[i];
        return (
          <g key={i} style={{ animationDelay: `${i * step}s` }}>
            <clipPath id={`${id}-${i}`}><polygon points={points} /></clipPath>
            <image href={item.thumb || item.src} x={x} y={y} width={width} height={height}
              preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id}-${i})`} />
          </g>
        );
      })}
    </svg>
  );
}

function Rewind({ timeline, elapsed, paused }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (paused) return;
    let raf;
    const tick = () => {
      const i = timeline.findIndex((s) => elapsed.current < s.end);
      setIndex(i < 0 ? timeline.length - 1 : i);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, timeline, elapsed]);

  return (
    <div className="rc-reel">
      {/* dua potongan berikutnya sudah disiapkan tersembunyi */}
      {timeline.slice(index, index + 3).map((seg) => {
        const waiting = seg.id > index;
        return (
          <div key={seg.id} className={`rc-cut rc-cut-${seg.type} ${waiting ? "rc-next" : ""}`}>
            {seg.type === "mosaic" && <Mosaic id="rc-in" items={seg.items} step={0.093} />}
            {seg.type === "outro" && <Mosaic id="rc-out" items={seg.items} step={0.088} />}
            {seg.type === "shot" && <Tile item={seg.items[0]} paused={paused || waiting} />}
            {seg.type === "grid" && (
              <>
                <Tile item={seg.items[0]} paused={paused || waiting} />
                {GRID.map(([col, row, at], i) => (
                  <div key={i} className="rc-box" style={{
                    left: `${col * 33.333}%`, top: `${row * 33.333}%`, animationDelay: `${at - GRID_AT}s`,
                  }}>
                    <Tile item={seg.items[i + 1]} paused={paused || waiting} />
                  </div>
                ))}
                <div className="rc-center" style={{ animationDelay: `${CENTER_AT - GRID_AT}s` }}>
                  <Tile item={seg.items[10]} paused={paused || waiting} />
                </div>
                <div className="rc-flash" />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

function buildSlides(media, stats, song, elapsed) {
  const stills = media.filter((m) => !m.video);
  const covers = stills.length ? stills : media;
  const slides = [];
  const add = (chapter, color, seconds, render) =>
    slides.push({ id: slides.length, chapter, color, seconds, render });

  add("intro", "lime", 5, () => (
    <>
      <p className="rc-kicker">Sudah siap?</p>
      <h1 className="rc-huge">{YEAR}<br />Recap</h1>
      <div className="rc-stack">
        {pickEvenly(covers, 3).map((m, i) => <img key={m.src} src={m.thumb || m.src} alt="" style={{ "--i": i }} />)}
      </div>
    </>
  ));

  add("total", "pink", 6, () => (
    <>
      <p className="rc-lead">Tahun ini kamu menyimpan</p>
      <strong className="rc-number"><CountUp to={stats.total} /></strong>
      <p className="rc-lead">kenangan</p>
      <p className="rc-chips"><span>{stats.photos} foto</span><span>{stats.videos} video</span></p>
    </>
  ));

  add("hari", "blue", 6, () => (
    <>
      <p className="rc-lead">Ada</p>
      <strong className="rc-number"><CountUp to={stats.activeDays} /></strong>
      <p className="rc-lead">hari yang kamu abadikan</p>
      <p className="rc-small">
        Dimulai {prettyDate(media[0].date)}, terakhir {prettyDate(media[media.length - 1].date)}.
      </p>
    </>
  ));

  add("bulan", "orange", 7, () => (
    <>
      <p className="rc-lead">Bulan paling ramai</p>
      <h1 className="rc-big">{MONTHS[stats.topMonth]}</h1>
      <p className="rc-small">{stats.months[stats.topMonth]} kenangan dalam satu bulan</p>
      <div className="rc-bars">
        {stats.months.map((n, i) => (
          <div key={i} className={i === stats.topMonth ? "rc-top" : ""}>
            <span style={{ height: `${(n / stats.months[stats.topMonth]) * 100}%`, animationDelay: `${i * 0.07}s` }} />
            <small>{MONTHS[i][0]}</small>
          </div>
        ))}
      </div>
    </>
  ));

  const [day, dayItems] = stats.topDay;
  add("tanggal", "purple", 7, ({ paused }) => (
    <>
      <p className="rc-lead">Hari yang paling berkesan</p>
      <h1 className="rc-big">{prettyDate(day)}</h1>
      <Grid items={pickEvenly(dayItems, 4)} paused={paused} />
      <p className="rc-small">{dayItems.length} kenangan dalam sehari</p>
    </>
  ));

  if (stats.topJourneys.length) {
    add("journey", "lime", 8, () => (
      <>
        <p className="rc-lead">Top journey kamu</p>
        <ol className="rc-rank">
          {stats.topJourneys.map((j, i) => (
            <li key={i} style={{ animationDelay: `${0.3 + i * 0.25}s` }}>
              <b>{i + 1}</b>
              {j.items[0].thumb ? <img src={j.items[0].thumb} alt="" /> : <i />}
              <span>{j.title}<small>{j.items.length} kenangan</small></span>
            </li>
          ))}
        </ol>
      </>
    ));
  }

  if (stats.longestNote) {
    add("catatan", "pink", 8, () => (
      <>
        <p className="rc-lead">Kamu menulis {stats.notes.length} catatan</p>
        <blockquote>“{stats.longestNote.note}”</blockquote>
        <p className="rc-small">Catatan terpanjangmu, {prettyDate(stats.longestNote.date)}</p>
      </>
    ));
  }

  add("pengantar", "dark rc-film", 0, ({ onRewind }) => (
    <div className="rc-opening">
      <span>Sudah siap untuk</span>
      <strong>Rewind?</strong>
      <i />
      <button className="rc-btn rc-solid" onClick={onRewind}
        onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
        ▶ Mulai rewind
      </button>
    </div>
  ));

  // kilas balik bergaya template TikTok, tepat sebelum ringkasan
  const rewind = buildRewind(media);
  add("rewind", "dark rc-film", REWIND_SECONDS, ({ paused }) => (
    <Rewind timeline={rewind} elapsed={elapsed} paused={paused} />
  ));

  add("ringkasan", "lime", 0, ({ onSave, onClose }) => (
    <>
      <h1 className="rc-big">{YEAR} Recap</h1>
      <img className="rc-cover" src={dayItems.find((x) => x.thumb)?.thumb || covers[0].thumb} alt="" />
      <dl className="rc-summary">
        <div><dt>Kenangan</dt><dd>{stats.total}</dd></div>
        <div><dt>Hari diabadikan</dt><dd>{stats.activeDays}</dd></div>
        <div><dt>Bulan teramai</dt><dd>{MONTHS[stats.topMonth]}</dd></div>
        <div><dt>Top journey</dt><dd>{stats.topJourneys[0]?.title || "-"}</dd></div>
      </dl>
      <div className="rc-actions" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
        <button className="rc-btn rc-solid" onClick={onSave}>Simpan gambar</button>
        <button className="rc-btn" onClick={onClose}>Selesai</button>
      </div>
    </>
  ));

  return slides;
}

/* ============ KARTU RINGKASAN UNTUK DIUNDUH ============ */
async function saveCard(stats, coverUrl) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const g = canvas.getContext("2d");
  await document.fonts.ready;
  g.fillStyle = "#08080c";
  g.fillRect(0, 0, 1080, 1920);
  [[0, 0, "#7c5cff"], [1080, 1920, "#22d3ee"]].forEach(([x, y, color]) => {
    const glow = g.createRadialGradient(x, y, 0, x, y, 1100);
    glow.addColorStop(0, `${color}88`);
    glow.addColorStop(1, `${color}00`);
    g.fillStyle = glow;
    g.fillRect(0, 0, 1080, 1920);
  });
  g.fillStyle = "#f5f5fa";
  g.textAlign = "center";
  g.font = "800 96px 'Plus Jakarta Sans', sans-serif";
  g.fillText(`${YEAR} Recap`, 540, 190);

  if (coverUrl?.startsWith("blob:")) {
    const img = new Image();
    img.src = coverUrl;
    await img.decode();
    const side = Math.min(img.width, img.height);
    g.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 140, 280, 800, 800);
  }

  const rows = [
    ["Kenangan", stats.total],
    ["Hari diabadikan", stats.activeDays],
    ["Bulan teramai", MONTHS[stats.topMonth]],
    ["Top journey", stats.topJourneys[0]?.title || "-"],
  ];
  rows.forEach(([label, value], i) => {
    const y = 1210 + i * 170;
    g.font = "500 36px 'Plus Jakarta Sans', sans-serif";
    g.fillText(label, 540, y);
    g.font = "800 60px 'Plus Jakarta Sans', sans-serif";
    g.fillText(String(value), 540, y + 76, 900);
  });

  canvas.toBlob((blob) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `recap-${YEAR}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
}

/* ============ HALAMAN ============ */
export default function Packs() {
  const [data, setData] = useState({ media: [], journeys: [], notes: [] });
  const [status, setStatus] = useState("Memuat kenangan...");
  const [songs, setSongs] = useState([]);
  const [songId, setSongId] = useState("");
  const [ready, setReady] = useState(null); // foto & video yang sudah siap
  const [progress, setProgress] = useState(null);
  const [failed, setFailed] = useState([]);
  const [playing, setPlaying] = useState(false);
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false); // ditahan = jeda
  const rewindRef = useRef(null); // musik khusus rewind
  const [songStatus, setSongStatus] = useState("Memuat lagu...");

  const audioRef = useRef(null);
  const barRef = useRef(null);
  const elapsed = useRef(0);
  const pressedAt = useRef(0);
  const urlsRef = useRef([]); // blob URL yang harus dibersihkan

  const song = songs.find((s) => String(s.id) === String(songId));

  useEffect(() => {
    loadData()
      .then((d) => {
        setData(d);
        setStatus(d.media.length ? "" : `Belum ada foto/video di tahun ${YEAR}`);
      })
      .catch((e) => setStatus(`Gagal memuat galeri: ${e.message}`));
    loadSongs()
      .then(({ list, defaultId }) => {
        setSongs(list);
        setSongId(defaultId);
        setSongStatus(list.length ? "" : "Belum ada lagu di folder recap songs");
      })
      .catch((e) => setSongStatus(`Gagal memuat lagu: ${e.message}`));
    return () => urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const stats = useMemo(
    () => (ready ? getStats(ready, data.journeys, data.notes) : null),
    [ready, data]
  );
  const slides = useMemo(
    () => (ready ? buildSlides(ready, stats, song, elapsed) : []),
    [ready, stats, song]
  );

  const clearAssets = () => {
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    urlsRef.current = [];
    setReady(null);
  };

  const prepare = async () => {
    clearAssets();
    setFailed([]);
    setProgress(0);
    const result = await prepareAll(data.media, urlsRef.current, setProgress);
    setFailed(result.failed);
    setReady(result.items.length ? result.items : null);
    if (!result.items.length) setStatus("Semua file gagal dimuat, cek nama bucket-nya");
    setProgress(null);
  };

  const go = (next) => {
    elapsed.current = 0;
    if (rewindRef.current) rewindRef.current.currentTime = 0;
    setIndex(Math.max(0, Math.min(slides.length - 1, next)));
  };

  const start = () => {
    go(0);
    setPlaying(true);
    if (song) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
    }
  };

  // selesai: kembali ke menu dan bersihkan semua file dari memori
  const finish = () => {
    audioRef.current.pause();
    rewindRef.current.pause();
    setPlaying(false);
    setHeld(false);
    setIndex(0);
    clearAssets();
  };

  // saat rewind, lagu biasa berhenti dan diganti musik rewind
  const inRewind = playing && slides[index]?.chapter === "rewind";
  useEffect(() => {
    if (!playing) return;
    const reel = rewindRef.current;
    const main = audioRef.current;
    const [on, off] = inRewind ? [reel, main] : [main, reel];
    off.pause();
    if (held) on.pause();
    else if (inRewind || song) on.play().catch(() => {});
  }, [playing, held, inRewind, song]);

  // diputar langsung dari klik tombol supaya tidak diblokir browser
  const startRewind = () => {
    rewindRef.current.currentTime = 0;
    rewindRef.current.play().catch(() => {});
    go(index + 1);
  };

  // ketuk kanan tidak melewati layar yang menunggu tombol
  const forward = () => {
    if (slides[index]?.chapter !== "pengantar") go(index + 1);
  };

  // pewaktu slide
  useEffect(() => {
    const slide = slides[index];
    if (!playing || held || !slide) return;
    let raf;
    let last = performance.now();
    const tick = (now) => {
      // waktu rewind mengikuti musiknya supaya potongannya pas dengan beat
      // waktu rewind mengikuti musiknya supaya potongannya pas dengan beat
      const time = rewindRef.current.currentTime;
      if (slide.chapter === "rewind" && time > 0) elapsed.current = time;
      else elapsed.current += (now - last) / 1000;
      last = now;
      const sameChapter = slides.filter((s) => s.chapter === slide.chapter);
      const before = sameChapter.indexOf(slide);
      const part = slide.seconds ? Math.min(1, elapsed.current / slide.seconds) : 1;
      barRef.current?.style.setProperty("--p", (before + part) / sameChapter.length);
      if (slide.seconds && elapsed.current >= slide.seconds) go(index + 1);
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, held, index, slides]);

  useEffect(() => {
    if (!playing) return;
    const onKey = (e) => {
      if (e.key === "ArrowRight") forward();
      else if (e.key === "ArrowLeft") go(index - 1);
      else if (e.key === "Escape") finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // ketuk kiri = mundur, ketuk kanan = lanjut, tahan = jeda
  const press = () => {
    pressedAt.current = Date.now();
    setHeld(true);
  };
  const release = (e) => {
    setHeld(false);
    if (Date.now() - pressedAt.current > 250) return;
    const box = e.currentTarget.getBoundingClientRect();
    if (e.clientX - box.left < box.width * 0.3) go(index - 1);
    else forward();
  };

  const slide = playing ? slides[index] : null;
  const chapters = [...new Set(slides.map((s) => s.chapter))];
  const chapterAt = slide ? chapters.indexOf(slide.chapter) : 0;

  return (
    <div className="rc-page">
      <div className={`rc-stage ${held ? "rc-held" : ""} ${inRewind ? "rc-wide" : ""}`}>
        {slide ? (
          <>
            <div className="rc-touch" onPointerDown={press} onPointerUp={release}
              onPointerCancel={() => setHeld(false)} onPointerLeave={() => setHeld(false)}>
              {/* slide berikutnya sudah dirender tersembunyi supaya tidak render dadakan */}
              {slides.slice(index, index + 2).map((s, i) => (
                <section key={s.id} className={`rc-slide rc-${s.color} ${i ? "rc-next" : ""}`}>
                  <div className="rc-content">
                    {s.render({
                      paused: held || i > 0,
                      onClose: finish,
                      onRewind: startRewind,
                      onSave: () => saveCard(stats, stats.topDay[1].find((x) => x.thumb)?.thumb),
                    })}
                  </div>
                </section>
              ))}
            </div>
            <div className="rc-bars-top">
              {chapters.map((c, i) => (
                <span key={c}>
                  <i ref={i === chapterAt ? barRef : null} key={i === chapterAt ? "now" : "other"}
                    style={i === chapterAt ? undefined : { "--p": i < chapterAt ? 1 : 0 }} />
                </span>
              ))}
            </div>
            <button className="rc-close" onClick={finish} aria-label="Tutup">×</button>
          </>
        ) : (
          <section className="rc-slide rc-dark rc-home">
            <div className="rc-content">
              <p className="rc-kicker">Kilas balik</p>
              <h1 className="rc-huge">{YEAR}<br />Recap</h1>
              {progress !== null ? (
                <>
                  <p className="rc-small">Menyiapkan kenangan {progress} / {data.media.length}</p>
                  <progress value={progress} max={data.media.length} />
                </>
              ) : (
                <>
                  <p className="rc-small">{status || songStatus || `${(ready || data.media).length} foto & video ${ready ? "siap" : "ditemukan"}`}</p>
                  {failed.length > 0 && (
                    <p className="rc-small">
                      {failed.length} file gagal dimuat.{" "}
                      <a href={failed[0]} target="_blank" rel="noreferrer">Cek contoh link</a>
                    </p>
                  )}
                  <select className="rc-btn" aria-label="Pilih lagu" value={songId}
                    onChange={(e) => setSongId(e.target.value)} disabled={!songs.length}>
                    {!songs.length && <option value="">Tanpa lagu</option>}
                    {songs.map((s) => <option key={s.id} value={s.id}>{s.title} - {s.artist}</option>)}
                  </select>
                  <button className="rc-btn rc-solid" disabled={!data.media.length}
                    onClick={ready ? start : prepare}>
                    {ready ? "▶ Putar" : "Siapkan recap"}
                  </button>
                </>
              )}
            </div>
          </section>
        )}
      </div>
      <audio ref={rewindRef} src={REWIND_MUSIC} preload="auto" />
      <audio ref={audioRef} src={song?.file_url} loop preload="auto" />
    </div>
  );
}