import { useState } from "react";

/* tombol melayang + panel antrean lagu */
export default function QueuePanel({
  queue,
  currentSong,
  isPlaying,
  onPlay,
  onPlayAll,
  onRemove,
  onMove,
  onClear,
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="qp-fab"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        ♫ Antrean{queue.length ? ` (${queue.length})` : ""}
      </button>

      {open && (
        <aside className="qp-panel" aria-label="Antrean lagu">
          <div className="qp-head">
            <h3>Antrean</h3>
            <div className="qp-head-actions">
              {queue.length > 0 && (
                <>
                  <button type="button" className="qp-btn" onClick={onPlayAll}>
                    ▶ Putar
                  </button>
                  <button type="button" className="qp-btn" onClick={onClear}>
                    Kosongkan
                  </button>
                </>
              )}
              <button
                type="button"
                className="qp-btn"
                onClick={() => setOpen(false)}
                aria-label="Tutup"
              >
                ✕
              </button>
            </div>
          </div>

          {queue.length === 0 ? (
            <p className="qp-empty">
              Antrean kosong. Tekan “+ Antre” di lagu mana pun.
            </p>
          ) : (
            <ol className="qp-list">
              {queue.map((s, i) => {
                const active = currentSong?.id === s.id;
                return (
                  <li key={s.id} className={"qp-item" + (active ? " active" : "")}>
                    <button
                      type="button"
                      className="qp-play"
                      onClick={() => onPlay(s)}
                      title="Putar dari sini"
                    >
                      {active && isPlaying ? "⏸" : "▶"}
                    </button>
                    <div className="qp-info">
                      <p className="qp-title">{s.title}</p>
                      <p className="qp-artist">by {s.artist}</p>
                    </div>
                    <button
                      type="button"
                      className="qp-btn"
                      onClick={() => onMove(i, -1)}
                      disabled={i === 0}
                      aria-label="Naik"
                    >
                      ▲
                    </button>
                    <button
                      type="button"
                      className="qp-btn"
                      onClick={() => onMove(i, 1)}
                      disabled={i === queue.length - 1}
                      aria-label="Turun"
                    >
                      ▼
                    </button>
                    <button
                      type="button"
                      className="qp-btn"
                      onClick={() => onRemove(s.id)}
                      aria-label="Hapus dari antrean"
                    >
                      ✕
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </aside>
      )}
    </>
  );
}