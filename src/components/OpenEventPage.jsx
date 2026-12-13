import { useState, useEffect, useRef, useId } from "react";
import { useNavigate } from "react-router-dom";
import { isGuestSession } from "./AccessGate";
import { useRemaining } from "./newYearLock";
import "./css/gift-fab.css";

const pad = (n) => String(n).padStart(2, "0");

function GiftBox() {
  // useId supaya id gradient unik, walau kado dirender lebih dari sekali
  const uid = useId().replace(/:/g, "");
  const id = (n) => `${n}-${uid}`;

  return (
    <svg className="gift-svg" viewBox="0 0 80 80" aria-hidden="true">
      <defs>
        <linearGradient id={id("body")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#a8202b" />
          <stop offset="0.45" stopColor="#d93a42" />
          <stop offset="1" stopColor="#8f1a24" />
        </linearGradient>
        <linearGradient id={id("lid")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#b92630" />
          <stop offset="0.45" stopColor="#ee4a52" />
          <stop offset="1" stopColor="#a31e29" />
        </linearGradient>
        <linearGradient id={id("gold")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff0a8" />
          <stop offset="0.5" stopColor="#f3c64b" />
          <stop offset="1" stopColor="#c48a17" />
        </linearGradient>
        <linearGradient id={id("goldV")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#d9a02a" />
          <stop offset="0.5" stopColor="#ffe27a" />
          <stop offset="1" stopColor="#d9a02a" />
        </linearGradient>
        <radialGradient id={id("glow")} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff3b0" stopOpacity="0.95" />
          <stop offset="0.5" stopColor="#ffd45c" stopOpacity="0.45" />
          <stop offset="1" stopColor="#ffd45c" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* bayangan di lantai */}
      <ellipse cx="40" cy="75.5" rx="26" ry="3" fill="#000" opacity="0.18" />

      {/* isi kado, baru kelihatan saat tutupnya terbuka */}
      <g className="gift-surprise">
        <circle className="gift-glow" cx="40" cy="30" r="30" fill={`url(#${id("glow")})`} />
        <g className="gift-rays" stroke="#ffe27a" strokeWidth="1.6" strokeLinecap="round">
          <path d="M40 2v7M18 10l4 5M62 10l-4 5M8 28h7M65 28h7" />
        </g>
        <text className="gift-year" x="40" y="35" textAnchor="middle">2027</text>
        <g className="gift-stars">
          <path className="s1" d="M12 20l1.8 4.4 4.4 1.8-4.4 1.8L12 32.4l-1.8-4.4L5.8 26.2l4.4-1.8z" />
          <path className="s2" d="M68 10l1.5 3.6 3.6 1.5-3.6 1.5L68 20.2l-1.5-3.6-3.6-1.5 3.6-1.5z" />
          <path className="s3" d="M66 34l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" />
        </g>
      </g>

      {/* kotak */}
      <rect x="14" y="42" width="52" height="32" rx="4" fill={`url(#${id("body")})`} />
      <rect x="14" y="42" width="52" height="7" fill="#000" opacity="0.22" />
      <g fill="#fff" opacity="0.12">
        <circle cx="21" cy="56" r="1.2" /><circle cx="29" cy="64" r="1.2" />
        <circle cx="21" cy="70" r="1.2" /><circle cx="51" cy="58" r="1.2" />
        <circle cx="59" cy="66" r="1.2" /><circle cx="51" cy="71" r="1.2" />
      </g>
      <rect x="17" y="46" width="3" height="24" rx="1.5" fill="#fff" opacity="0.2" />
      <rect x="34.5" y="42" width="11" height="32" fill={`url(#${id("goldV")})`} />
      <rect x="34.5" y="42" width="11" height="7" fill="#000" opacity="0.18" />

      {/* tutup + pita */}
      <g className="gift-lid">
        <path d="M40 31C33 14 17 15 20 24c2 6 13 8 20 7z"
          fill={`url(#${id("gold")})`} stroke="#a8740f" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M40 31C47 14 63 15 60 24c-2 6-13 8-20 7z"
          fill={`url(#${id("gold")})`} stroke="#a8740f" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M37 28C31 20 25 19 24 22M43 28C49 20 55 19 56 22"
          fill="none" stroke="#a8740f" strokeWidth="0.9" strokeLinecap="round" opacity="0.6" />
        <path d="M38 33l-6 8 5-1 2 3zM42 33l6 8-5-1-2 3z"
          fill="#d9a02a" stroke="#a8740f" strokeWidth="0.8" strokeLinejoin="round" />
        <rect x="9" y="30" width="62" height="14" rx="4" fill={`url(#${id("lid")})`} />
        <rect x="9" y="30" width="62" height="3.5" rx="1.75" fill="#fff" opacity="0.22" />
        <rect x="9" y="41" width="62" height="3" rx="1.5" fill="#000" opacity="0.18" />
        <rect x="33.5" y="30" width="13" height="14" fill={`url(#${id("goldV")})`} />
        <ellipse cx="40" cy="29.5" rx="6" ry="5" fill={`url(#${id("gold")})`} stroke="#a8740f" strokeWidth="1.2" />
        <ellipse cx="38.2" cy="27.8" rx="2" ry="1.3" fill="#fff" opacity="0.7" />
      </g>

      {/* kilau berkelip */}
      <path className="gift-twinkle"
        d="M72 52l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" fill="#fff" />
    </svg>
  );
}

export default function OpenEventPage({ onOpen }) {
  const [visible, setVisible] = useState(false);
  const [hint, setHint] = useState(0); // bertambah tiap kado yang terkunci diketuk
  const [opened, setOpened] = useState(false); // true setelah klik pertama saat kado sudah bisa dibuka
  const remaining = useRemaining();
  const navigate = useNavigate();
  const goTimer = useRef(null);

  useEffect(() => () => clearTimeout(goTimer.current), []);

  useEffect(() => {
    setVisible(!isGuestSession());
  }, []);

  useEffect(() => {
    if (!hint) return;
    const t = setTimeout(() => setHint(0), 2500);
    return () => clearTimeout(t);
  }, [hint]);

  if (!visible) return null;

  const goToEvent = () => {
    clearTimeout(goTimer.current);
    onOpen?.();
    navigate("/new-year-event");
  };

  // klik pertama: buka kado (animasi), lalu pindah halaman otomatis.
  // klik kedua (opsional): langsung pindah tanpa menunggu animasi.
  const handleOpen = () => {
    if (opened) return goToEvent();
    setOpened(true);
    goTimer.current = setTimeout(goToEvent, 2400);
  };

  const seconds = Math.max(0, Math.ceil(remaining / 1000));
  const days = Math.floor(seconds / 86400);
  const clock = [
    Math.floor((seconds % 86400) / 3600),
    Math.floor((seconds % 3600) / 60),
    seconds % 60,
  ]
    .map(pad)
    .join(":");

  return (
    <div className="fab-float musik-float">
      <div className="gift-wrap">
        {seconds > 0 ? (
          <>
            {hint > 0 && (
              <span className="gift-hint" role="status">
                Sabar ya, kadonya baru bisa dibuka 1 Januari 2027 pukul 00.00
              </span>
            )}
            <button
              type="button"
              className="gift-btn"
              onClick={() => setHint((h) => h + 1)}
              aria-label={`Kado terkunci, ${days} hari ${clock} lagi`}
            >
              <span key={hint} className={hint ? "gift-shake" : "gift-idle"}>
                <GiftBox />
              </span>
            </button>
            <span className="gift-timer">
              {days > 0 && <b>{days} hari</b>}
              {clock}
            </span>
          </>
        ) : (
          <>
            <button
              type="button"
              className={`gift-btn${opened ? " is-opened" : ""}`}
              onClick={handleOpen}
              title="Buka kado"
              aria-label="Buka kado"
            >
              <GiftBox />
            </button>
            <span className="gift-timer is-open">{opened ? "Selamat 2027!" : "Ketuk kadonya!"}</span>
          </>
        )}
      </div>
    </div>
  );
}