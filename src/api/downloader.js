import { supabase } from "../supabaseClient";

const API =
  import.meta.env.VITE_DOWNLOADER_URL ||
  import.meta.env.VITE_DOWNLOADER_API;

async function call(path, body) {
  if (!API) {
    throw new Error("VITE_DOWNLOADER_URL belum dikonfigurasi.");
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  const res = await fetch(`${API.replace(/\/+$/, "")}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.detail || "Permintaan ke downloader gagal.");
  return json;
}

export const importSong = (payload) => call("/api/songs/import", payload);
export const retrySong = (id) => call(`/api/songs/${id}/retry`);