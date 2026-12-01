import { useState } from "react";
import { GraduationCap } from "lucide-react";
import { post, readyDocs } from "../api";
import { DocSelect, Md, NoDocs, Seg, Skeleton, Thinking } from "../components/bits";
import { useAsync, useRun } from "../ui";

const KINDS: [string, string][] = [["concepts", "Important concepts"], ["short", "Short-answer questions"], ["long", "Long-answer questions"], ["revision", "Revision points"], ["practice", "Practice questions"]];

export default function Exam() {
  const { data: docs, loading } = useAsync(readyDocs), run = useRun();
  const [doc, setDoc] = useState(""), [kind, setKind] = useState("concepts"), [topic, setTopic] = useState("");
  const [busy, setBusy] = useState(false), [out, setOut] = useState<any>(null), [wait, setWait] = useState(false);
  if (loading) return <Skeleton />;
  if (!docs?.length) return <><h2 className="page">Exam Preparation</h2><NoDocs /></>;
  const id = doc || docs[0].id;
  const go = () => run(async () => {
    setOut(null); setWait(true);
    try { setOut(await post("/exam/generate", { document_id: id, kind, topic: topic.trim() || null })); } finally { setWait(false); }
  }, setBusy);
  return <>
    <h2 className="page reveal">Exam Preparation</h2>
    <p className="sub reveal">Practice material made from your document. These are practice questions only, not predictions of what will appear in an exam.</p>
    <div className="card reveal"><div className="row"><DocSelect docs={docs} value={id} onChange={setDoc} />
      <label className="f">Topic (optional)<input type="text" placeholder="focus on a topic" value={topic} onChange={e => setTopic(e.target.value)} /></label></div>
      <Seg items={KINDS} value={kind} onChange={setKind} /><button className="btn fill" disabled={busy} onClick={go}><GraduationCap />Generate</button></div>
    {wait && <Thinking />}
    {out && <div className="card result reveal"><span className="chip">Practice questions</span><Md text={out.content} />
      <div style={{ font: "12px var(--sans)", color: "var(--ink3)", marginTop: 12 }}>{out.note}</div></div>}
  </>;
}
