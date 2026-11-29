import "./css/download.css";

/*
  Ikon status unduhan (hanya SVG, tanpa teks di layar).
  Keterangan hanya muncul sebagai label tooltip saat di-hover / fokus, dan sebagai aria-label.

    pending / downloading -> ikon unduh (panah turun, beranimasi)
    selesai               -> berubah jadi centang
    gagal                 -> berubah jadi tanda seru (klik untuk coba lagi)

  Tidak dirender sama sekali kalau lagu tidak punya download_status (mis. file yang diunggah langsung).
*/
export default function DownloadStatus({ status, error, onRetry }) {
  if (!status) return null;

  const state =
    status === "pending" || status === "downloading"
      ? "busy"
      : status === "failed"
        ? "fail"
        : "done";

  const label =
    state === "busy"
      ? status === "pending"
        ? "Menunggu giliran unduh"
        : "Sedang diunduh ke server"
      : state === "fail"
        ? `${error || "Unduhan gagal"}. Klik untuk coba lagi`
        : "Unduhan selesai";

  const icon = (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle className="dl-ring" cx="12" cy="12" r="10" strokeWidth="1.5" />
      {/* unduh */}
      <g className="dl-g dl-g-down">
        <g className="dl-arrow">
          <path d="M12 7v7.5" />
          <path d="M8.5 11.5L12 15l3.5-3.5" />
        </g>
        <path d="M8 18h8" />
      </g>
      {/* centang */}
      <g className="dl-g dl-g-done">
        <path className="dl-check" pathLength="1" d="M7.5 12.5l3 3 6-6.5" />
      </g>
      {/* tanda seru */}
      <g className="dl-g dl-g-fail">
        <path d="M12 7v6" />
        <circle cx="12" cy="16.5" r="0.6" fill="currentColor" />
      </g>
    </svg>
  );

  const common = {
    className: `dl is-${state}`,
    "data-label": label,
    "aria-label": label,
  };

  return state === "fail" ? (
    <button type="button" {...common} onClick={onRetry}>
      {icon}
    </button>
  ) : (
    <span role="img" {...common}>
      {icon}
    </span>
  );
}