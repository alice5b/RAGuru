import { Trash2 } from "lucide-react";
import { del, get } from "../api";
import { Empty, Skeleton } from "../components/bits";
import { useAsync, useRun, useUI } from "../ui";

export default function Settings() {
  const { data: s, error, loading, reload } = useAsync(() => get("/settings")), { confirm, toast } = useUI(), run = useRun();
  if (loading) return <Skeleton />;
  if (error || !s) return <Empty>{error}</Empty>;
  const dark = document.body.classList.contains("dark");
  const row = (k: string, v: any) => <><dt>{k}</dt><dd>{v}</dd></>;
  const theme = () => { document.body.classList.toggle("dark"); localStorage.setItem("raguru-theme", document.body.classList.contains("dark") ? "dark" : "light"); reload(); };
  const clear = async () => { if (await confirm("Delete ALL documents, chats and vectors?", "Delete everything")) run(async () => { await del("/data"); toast("All data cleared"); reload(); }); };
  return <>
    <h2 className="page reveal">Settings</h2>
    <p className="sub reveal">Status of the backend and the AI connection. API keys are never shown here.</p>
    <div className="card reveal"><dl className="kv">
      {row("Application", "RAGuru v" + s.version)}{row("Backend connection", <span className="chip ready">connected</span>)}
      {row("Gemini API key", s.llm_configured ? <span className="chip ready">configured</span> : <><span className="chip failed">missing</span> Add GEMINI_API_KEY to backend/.env and restart.</>)}
      {row("Gemini model", s.llm_model)}{row("Embedding model", s.embedding_model + " (runs locally)")}
      {row("Vector database", s.vector_db_ok ? <><span className="chip ready">ok</span> {s.stored_chunks} chunks stored</> : <span className="chip failed">error</span>)}
      {row("Chunk size / overlap", `${s.chunk_size} / ${s.chunk_overlap} characters`)}{row("Top-K retrieval", s.top_k)}{row("Minimum relevance", s.min_relevance + " (cosine similarity)")}{row("Max upload", s.max_upload_mb + " MB")}
    </dl></div>
    <h3 className="sec">Appearance</h3><div className="card reveal"><button className="btn" onClick={theme}>{dark ? "Switch to light theme" : "Switch to dark theme"}</button></div>
    <h3 className="sec">Danger zone</h3><div className="card reveal"><p style={{ font: "14px var(--sans)", marginBottom: 14 }}>Delete every document, vector, chat and quiz stored by RAGuru. This cannot be undone.</p>
      <button className="btn danger" onClick={clear}><Trash2 />Clear all application data</button></div>
  </>;
}
