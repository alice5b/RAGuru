import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Trash2, Upload } from "lucide-react";
import { del, Doc, fmtDate, fmtSize, get, uploadFile } from "../api";
import { Empty, Skeleton, Tilt } from "../components/bits";
import { useAsync, useRun, useUI } from "../ui";

export function DocCard({ d, onDeleted }: { d: Doc; onDeleted: () => void }) {
  const { confirm, toast } = useUI(), run = useRun();
  const remove = async () => {
    if (await confirm(`Delete "${d.name}"? Its vectors will be removed too.`, "Delete"))
      run(async () => { await del("/documents/" + d.id); toast("Deleted"); onDeleted(); });
  };
  return <Tilt className="card doc reveal"><h4>{d.name}</h4>
    <div className="m"><span className={"chip " + d.status}>{d.status}</span><br />{d.pages} pages · {d.chunks} chunks · {fmtSize(d.size)}<br />Uploaded {fmtDate(d.created_at)}
      {d.error && <><br /><span style={{ color: "var(--red)" }}>{d.error}</span></>}</div>
    <div className="row">{d.status === "ready" && <Link className="btn sm" to="/chat" state={{ docId: d.id }}>Chat</Link>}
      <button className="btn sm danger" onClick={remove}><Trash2 />Delete</button></div></Tilt>;
}

interface Up { id: number; name: string; phase: string; pct: number; error?: string }

export default function Documents() {
  const [q, setQ] = useState(""), [ups, setUps] = useState<Up[]>([]), [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const { toast } = useUI();
  const { data, loading, reload } = useAsync(() => get<{ documents: Doc[] }>("/documents" + (q ? "?search=" + encodeURIComponent(q) : "")), [q]);
  const patch = (id: number, p: Partial<Up>) => setUps(u => u.map(x => x.id === id ? { ...x, ...p } : x));
  const upload = (files: File[]) => files.forEach(async f => {
    const id = Date.now() + Math.random();
    setUps(u => [...u, { id, name: f.name, phase: "uploading", pct: 0 }]);
    try {
      const r = await uploadFile(f, (pct, phase) => patch(id, { pct: phase === "processing" ? 80 : pct, phase }));
      if (r.ok) { patch(id, { phase: "ready", pct: 100 }); toast("Processed " + f.name); reload(); setTimeout(() => setUps(u => u.filter(x => x.id !== id)), 3500); }
      else { patch(id, { phase: "failed", pct: 100, error: r.error }); toast(r.error, true); }
    } catch (e: any) { patch(id, { phase: "failed", pct: 100, error: e.message }); toast(e.message, true); }
  });
  return <>
    <h2 className="page reveal">My Documents</h2>
    <p className="sub reveal">Upload PDFs with selectable text. Each file is read page by page, split into overlapping chunks, embedded locally, and stored in a persistent vector database.</p>
    <div className={"drop reveal" + (over ? " over" : "")} tabIndex={0} role="button" onClick={() => input.current?.click()}
      onKeyDown={e => e.key === "Enter" && input.current?.click()}
      onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={e => { e.preventDefault(); setOver(false); upload([...e.dataTransfer.files]); }}>
      <Upload size={42} strokeWidth={1.5} /><div><b>Drop PDFs here</b> or click to choose files</div>
      <div style={{ fontSize: 12, marginTop: 6, color: "var(--ink3)" }}>PDF only · up to 25 MB each · scanned images are not supported</div>
      <input ref={input} type="file" accept=".pdf,application/pdf" multiple hidden data-testid="file-input" onChange={e => { upload([...(e.target.files || [])]); e.target.value = ""; }} />
    </div>
    {ups.map(u => <div className="card" style={{ marginTop: 12 }} key={u.id}>
      <div style={{ font: "14px var(--sans)" }}>{u.name} <span className={"chip " + (u.phase === "ready" ? "ready" : u.phase === "failed" ? "failed" : "")} style={{ marginLeft: 8 }}>{u.phase}</span></div>
      <div className="bar"><i style={{ width: u.pct + "%", background: u.phase === "failed" ? "var(--red)" : undefined }} /></div>
      {u.error && <div style={{ color: "var(--red)", font: "13px var(--sans)", marginTop: 8 }}>{u.error}</div>}</div>)}
    <div className="row reveal" style={{ marginTop: 28 }}><input type="text" placeholder="Search documents..." value={q} onChange={e => setQ(e.target.value)} style={{ flex: 1, minWidth: 200 }} /></div>
    <div style={{ marginTop: 18 }}>
      {loading && !data ? <Skeleton /> : data?.documents.length ? <div className="grid">{data.documents.map(d => <DocCard key={d.id} d={d} onDeleted={reload} />)}</div>
        : <Empty>{q ? "No documents match your search." : "No documents yet. Drop a PDF above to begin."}</Empty>}
    </div>
  </>;
}
