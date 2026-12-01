import { FormEvent, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Plus, Send } from "lucide-react";
import { del, Doc, get, patch, post, readyDocs } from "../api";
import { Empty, Md, NoDocs, Skeleton } from "../components/bits";
import { useAsync, useRun, useUI } from "../ui";

interface Source { document_name: string; page: number; excerpt: string; similarity: number }
interface Msg { role: "user" | "ai" | "err" | "wait"; text: string; sources?: Source[] }
const SUGGEST = ["Summarise the main idea of this document", "What are the key definitions I should know?", "Explain the hardest concept in simple words", "What topics could I be asked about in an exam?"];

function SourceCard({ s, i }: { s: Source; i: number }) {
  const [open, setOpen] = useState(false);
  return <div className={"src" + (open ? " open" : "")} onClick={() => setOpen(o => !o)}><b>[{i + 1}] {s.document_name}</b> · page {s.page} · match {Math.round(s.similarity * 100)}%<div className="ex">{s.excerpt}</div></div>;
}

export default function Chat() {
  const loc = useLocation(), { confirm } = useUI(), run = useRun();
  const docsQ = useAsync(readyDocs);
  const convs = useAsync(() => get<{ conversations: any[] }>("/chat/history"));
  const [sel, setSel] = useState<string[]>(() => (loc.state as any)?.docId ? [(loc.state as any).docId] : []);
  const [cid, setCid] = useState<string | null>(null), [msgs, setMsgs] = useState<Msg[]>([]), [q, setQ] = useState(""), [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);
  if (docsQ.loading) return <Skeleton />;
  const docs: Doc[] = docsQ.data || [];
  if (!docs.length) return <><h2 className="page">AI Chat</h2><NoDocs /></>;
  const toggle = (id: string) => setSel(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]);
  const fresh = () => { setCid(null); setMsgs([]); convs.reload(); };
  const open = (id: string) => run(async () => {
    const c = await get(`/chat/${id}`); setCid(id);
    setMsgs(c.messages.map((m: any) => ({ role: m.role === "user" ? "user" : "ai", text: m.content, sources: m.sources })));
  });
  const send = async (text: string) => {
    text = text.trim(); if (!text || busy) return;
    setQ(""); setBusy(true); setMsgs(m => [...m, { role: "user", text }, { role: "wait", text: "" }]);
    try {
      const r = await post("/chat", { question: text, conversation_id: cid, document_ids: sel.length ? sel : null });
      setCid(r.conversation_id); setMsgs(m => [...m.slice(0, -1), { role: "ai", text: r.answer, sources: r.sources }]); convs.reload();
    } catch (e: any) { setMsgs(m => [...m.slice(0, -1), { role: "err", text: e.message }]); }
    setBusy(false);
  };
  const rename = (id: string) => { const t = window.prompt("Rename conversation"); if (t?.trim()) run(async () => { await patch("/chat/" + id, { title: t.trim() }); convs.reload(); }); };
  const remove = async (id: string) => { if (await confirm("Delete this conversation?", "Delete")) run(async () => { await del("/chat/" + id); if (cid === id) fresh(); else convs.reload(); }); };
  return <>
    <h2 className="page reveal">AI Chat</h2>
    <div className="chatwrap reveal">
      <div>
        <div className="row" style={{ marginBottom: 10 }}><button className="btn sm" onClick={fresh}><Plus />New chat</button></div>
        <div className="convs">{convs.data?.conversations.length ? convs.data.conversations.map(c =>
          <div key={c.id} className={"conv" + (c.id === cid ? " on" : "")} onClick={() => open(c.id)}><span>{c.title}</span>
            <button title="Rename" onClick={e => { e.stopPropagation(); rename(c.id); }}>✎</button><button title="Delete" onClick={e => { e.stopPropagation(); remove(c.id); }}>✕</button></div>)
          : <div style={{ font: "13px var(--sans)", color: "var(--ink3)" }}>No conversations yet.</div>}</div>
      </div>
      <div className="chat">
        <div className="docsel">Search in: {docs.length > 1 && <button className={sel.length ? "" : "on"} onClick={() => setSel([])}>All documents</button>}
          {docs.map(d => <button key={d.id} className={sel.includes(d.id) ? "on" : ""} onClick={() => toggle(d.id)}>{d.name}</button>)}</div>
        <div className="msgs" aria-live="polite">
          {!msgs.length && <Empty>Ask anything about your documents. Answers cite the page they came from.</Empty>}
          {msgs.map((m, i) => <div key={i} className={"msg " + (m.role === "user" ? "user" : m.role === "err" ? "err" : "ai")}>
            {m.role === "user" ? m.text : m.role === "err" ? m.text : m.role === "wait" ? <span className="dots"><span /><span /><span /></span>
              : <><Md text={m.text} />{!!m.sources?.length && <div className="srcs">{m.sources.map((s, j) => <SourceCard key={j} s={s} i={j} />)}</div>}</>}</div>)}
          <div ref={end} />
        </div>
        {!msgs.length && <div className="sugg">{SUGGEST.map(s => <button key={s} type="button" onClick={() => send(s)}>{s}</button>)}</div>}
        <form className="compose" onSubmit={(e: FormEvent) => { e.preventDefault(); send(q); }}>
          <input type="text" placeholder="Ask a question about your documents..." autoComplete="off" maxLength={2000} value={q} onChange={e => setQ(e.target.value)} />
          <button className="btn fill" disabled={busy}><Send />Send</button></form>
      </div>
    </div>
  </>;
}
