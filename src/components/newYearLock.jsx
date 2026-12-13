import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";

// kado terbuka 1 Januari 2027 pukul 00.00 (jam perangkat pengunjung)
export const UNLOCK_AT = new Date(2027, 0, 1, 0, 0, 0).getTime();

export function useRemaining() {
  const [now, setNow] = useState(Date.now);
  const remaining = Math.max(0, UNLOCK_AT - now);
  const locked = remaining > 0;

  useEffect(() => {
    if (!locked) return;
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [locked]);

  return remaining;
}

// pasang di route supaya halamannya tidak bisa dibuka lewat ketik URL
export function NewYearGate({ children, redirectTo = "/journey" }) {
  return useRemaining() > 0 ? <Navigate to={redirectTo} replace /> : children;
}