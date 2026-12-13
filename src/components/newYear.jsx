export default function NewYearIcon({ size = 24, className = "" }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <style>{`
        .ny-year-2026, .ny-year-2027 {
          font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          font-size: 7.5px;
          font-weight: 800;
          letter-spacing: -0.3px;
          fill: currentColor;
          transform-origin: 12px 12px;
        }
        .ny-year-2026 {
          animation: nyAnim2026 4.6s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        .ny-year-2027 {
          animation: nyAnim2027 4.6s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        .ny-core-dot {
          fill: currentColor;
          transform-origin: 12px 12px;
          animation: nyCorePulse 4.6s ease-in-out infinite;
        }
        .ny-fw-ray {
          stroke: currentColor;
          stroke-width: 1.7;
          stroke-linecap: round;
          stroke-dasharray: 6;
          stroke-dashoffset: 6;
          animation: nyShootRay 4.6s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        .ny-fw-tip {
          fill: currentColor;
          animation: nyTipBlink 4.6s ease-out infinite;
        }

        @keyframes nyAnim2026 {
          0% { transform: scale(0.8); opacity: 0; }
          8%, 22% { transform: scale(1); opacity: 1; }
          30%, 100% { transform: scale(0.15); opacity: 0; }
        }
        @keyframes nyCorePulse {
          0%, 24% { transform: scale(0); opacity: 0; }
          30% { transform: scale(1.4); opacity: 1; }
          38%, 100% { transform: scale(0); opacity: 0; }
        }
        @keyframes nyShootRay {
          0%, 28% { stroke-dashoffset: 6; opacity: 0; }
          35% { opacity: 1; }
          52% { stroke-dashoffset: 0; opacity: 1; }
          62%, 100% { stroke-dashoffset: -6; opacity: 0; }
        }
        @keyframes nyTipBlink {
          0%, 44% { opacity: 0; }
          52% { opacity: 1; }
          60%, 100% { opacity: 0; }
        }
        @keyframes nyAnim2027 {
          0%, 58% { transform: scale(0.5); opacity: 0; }
          68%, 90% { transform: scale(1); opacity: 1; }
          100% { transform: scale(0.85); opacity: 0; }
        }
      `}</style>

      {/* Teks Awal: 2026 */}
      <text className="ny-year-2026" x="12" y="14.6" textAnchor="middle">
        2026
      </text>

      {/* Titik Inti Transisi */}
      <circle className="ny-core-dot" cx="12" cy="12" r="1.6" />

      {/* Garis Ledakan Kembang Api */}
      <g>
        <line className="ny-fw-ray" x1="12" y1="9" x2="12" y2="3.5" />
        <line className="ny-fw-ray" x1="12" y1="15" x2="12" y2="20.5" />
        <line className="ny-fw-ray" x1="9" y1="12" x2="3.5" y2="12" />
        <line className="ny-fw-ray" x1="15" y1="12" x2="20.5" y2="12" />
        <line className="ny-fw-ray" x1="9.9" y1="9.9" x2="6" y2="6" />
        <line className="ny-fw-ray" x1="14.1" y1="14.1" x2="18" y2="18" />
        <line className="ny-fw-ray" x1="14.1" y1="9.9" x2="18" y2="6" />
        <line className="ny-fw-ray" x1="9.9" y1="14.1" x2="6" y2="18" />
      </g>

      {/* Percikan Ujung */}
      <g className="ny-fw-tip">
        <circle cx="12" cy="1.6" r="0.9" />
        <circle cx="12" cy="22.4" r="0.9" />
        <circle cx="1.6" cy="12" r="0.9" />
        <circle cx="22.4" cy="12" r="0.9" />
        <circle cx="4.5" cy="4.5" r="0.8" />
        <circle cx="19.5" cy="19.5" r="0.8" />
        <circle cx="19.5" cy="4.5" r="0.8" />
        <circle cx="4.5" cy="19.5" r="0.8" />
      </g>

      {/* Teks Akhir: 2027 */}
      <text className="ny-year-2027" x="12" y="14.6" textAnchor="middle">
        2027
      </text>
    </svg>
  );
}