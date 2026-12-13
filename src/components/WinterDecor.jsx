import { useMemo } from "react";

const SNOWFLAKES = 46;
const BULBS = 24;

// Salju turun + lampu hias. Gayanya ada di css/winter-theme.css
export default function WinterDecor() {
  const flakes = useMemo(
    () =>
      Array.from({ length: SNOWFLAKES }, () => {
        const dur = 9 + Math.random() * 10;
        return {
          left: `${Math.random() * 100}%`,
          "--size": `${3 + Math.random() * 6}px`,
          "--dur": `${dur}s`,
          "--delay": `${-Math.random() * dur}s`, // negatif: sudah turun saat halaman dibuka
          "--drift": `${(Math.random() - 0.5) * 120}px`,
          opacity: 0.55 + Math.random() * 0.45,
        };
      }),
    [],
  );

  return (
    <>
      <div className="winter-lights" aria-hidden="true">
        {Array.from({ length: BULBS }, (_, i) => <i key={i} />)}
      </div>
      <div className="winter-snow" aria-hidden="true">
        {flakes.map((style, i) => <span key={i} style={style} />)}
      </div>
    </>
  );
}