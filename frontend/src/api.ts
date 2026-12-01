import axios from "axios";

const http = axios.create({ baseURL: (import.meta.env.VITE_API_URL || "") + "/api" });

let onlineListener: (ok: boolean) => void = () => {};
export const watchOnline = (fn: (ok: boolean) => void) => { onlineListener = fn; };

/** Every call goes through here so errors become plain messages and the offline banner works. */
export async function api<T = any>(method: "get" | "post" | "patch" | "delete", url: string, data?: any, config: any = {}): Promise<T> {
  try {
    const r = await http.request({ method, url, data, ...config });
    onlineListener(true);
    return r.data as T;
  } catch (e: any) {
    if (!e.response) { onlineListener(false); throw new Error("Cannot reach the RAGuru backend. Is it running?"); }
    onlineListener(true);
    throw new Error(e.response.data?.detail || `Request failed (${e.response.status})`);
  }
}

export const get = <T = any>(u: string) => api<T>("get", u);
export const post = <T = any>(u: string, d?: any) => api<T>("post", u, d);
export const patch = <T = any>(u: string, d?: any) => api<T>("patch", u, d);
export const del = <T = any>(u: string) => api<T>("delete", u);

export interface Doc { id: string; name: string; size: number; pages: number; chunks: number; status: string; error: string; created_at: string }
export const readyDocs = async () => (await get<{ documents: Doc[] }>("/documents")).documents.filter(d => d.status === "ready");
export const fmtDate = (s: string) => { try { return new Date(s).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }); } catch { return s; } };
export const fmtSize = (b: number) => b > 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB";

export function uploadFile(file: File, onProgress: (pct: number, phase: "uploading" | "processing") => void): Promise<any> {
  const fd = new FormData();
  fd.append("files", file);
  return http.post("/documents/upload", fd, { onUploadProgress: e => { const p = e.total ? e.loaded / e.total : 0; onProgress(p * 60, p >= 1 ? "processing" : "uploading"); } })
    .then(r => { onlineListener(true); return r.data.results[0]; })
    .catch(e => { if (!e.response) { onlineListener(false); throw new Error("Cannot reach the RAGuru backend."); } throw new Error(e.response.data?.detail || "Upload failed"); });
}
