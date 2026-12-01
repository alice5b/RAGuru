import { useState } from "react";
import { AlignLeft } from "lucide-react";
import { post, readyDocs } from "../api";
import { DocSelect, Md, NoDocs, Seg, Skeleton, Thinking } from "../components/bits";
import { useAsync, useRun, useUI } from "../ui";

const STYLES: [string, string][] = [["short", "Short summary"], ["detailed", "Detailed summary"], ["exam", "Exam-oriented"], ["beginner", "Beginner-friendly"], ["points", "Important points"]];

export default function Summarizer() {
  const { data: docs, loading } = useAsync(readyDocs), run = useRun(), { toast } = useUI();
  const [doc, setDoc] = useState(""), [style, setStyle] = useState("short"), [pf, setPf] = useState(""), [pt, setPt] = useState("");
  const [busy, setBusy] = useState(false), [out, setOut] = useState<any>(null), [wait, setWait] = useState(false);
  if (loading) return <Skeleton />;
  if (!docs?.length) return <><h2 className="page">Summarizer</h2><NoDocs /></>;
  const id = doc || docs[0].id;
  const go = () => run(async () => {
    setOut(null); setWait(true);
    try { setOut(await post("/summarize", { document_id: id, style, page_from: +pf || null, page_to: +pt || null })); } finally { setWait(false); }
  }, setBusy);
  return <>
    <h2 className="page reveal">Summarizer</h2>
    <p className="sub reveal">Summaries use only the text of your document. Long documents are summarised in parts and then combined, so nothing is silently cut.</p>
    <div className="card reveal"><div className="row"><DocSelect docs={docs} value={id} onChange={setDoc} />
      <label className="f">From page<input type="number" min={1} placeholder="start" style={{ width: 100 }} value={pf} onChange={e => setPf(e.target.value)} /></label>
      <label className="f">To page<input type="number" min={1} placeholder="end" style={{ width: 100 }} value={pt} onChange={e => setPt(e.target.value)} /></label></div>
      <Seg items={STYLES} value={style} onChange={setStyle} /><button className="btn fill" disabled={busy} onClick={go}><AlignLeft />Generate summary</button></div>
    {wait && <Thinking />}
    {out && <div className="card result reveal"><Md text={out.summary} />
      {out.parts > 1 && <div style={{ font: "12px var(--sans)", color: "var(--ink3)", marginTop: 14 }}>Long document: summarised in {out.parts} parts and combined.</div>}
      <button className="btn sm" style={{ marginTop: 12 }} onClick={() => navigator.clipboard.writeText(out.summary).then(() => toast("Copied"))}>Copy</button></div>}
  </>;
}
