import { Link } from "react-router-dom";
import { MessageCircle, Upload } from "lucide-react";
import { fmtDate, get } from "../api";
import { Chars, Counter, Empty, Skeleton, Tilt } from "../components/bits";
import { DocCard } from "./Documents";
import { useAsync } from "../ui";

export default function Dashboard() {
  const { data: d, error, loading, reload } = useAsync(() => get("/dashboard"));
  if (loading) return <Skeleton />;
  if (error || !d) return <Empty action={<button className="btn" onClick={reload}>Try again</button>}>{error}</Empty>;
  const ticker = "EXTRACT CHUNK EMBED RETRIEVE GENERATE".split(" ");
  return <>
    <h1 className="big"><Chars text="Study smarter" /><br /><em><Chars text="from your own notes." /></em></h1>
    <p className="sub reveal" style={{ marginTop: 22 }}>Upload your PDFs. Ask questions. RAGuru finds the exact pages, then explains the answer with sources. Everything it says is traced back to your material.</p>
    <div className="row reveal"><Link className="btn fill" to="/documents"><Upload />Upload documents</Link><Link className="btn" to="/chat"><MessageCircle />Start chatting</Link></div>
    <div className="marq reveal" aria-hidden="true"><div>{Array.from({ length: 6 }).flatMap((_, k) => ticker.map(t => <span key={k + t}>{t}<b>◆</b></span>))}</div></div>
    <div className="grid">
      <Tilt className="card reveal"><div className="stat"><Counter to={d.document_count} /><small>Documents ready</small></div></Tilt>
      <Tilt className="card reveal"><div className="stat"><Counter to={d.conversation_count} /><small>Conversations</small></div></Tilt>
      <Link className="card link tilt reveal" to="/quiz"><div className="stat" style={{ fontSize: 34, paddingTop: 18 }}>Quiz me<small>Test what you know</small></div></Link>
      <Link className="card link tilt reveal" to="/exam"><div className="stat" style={{ fontSize: 34, paddingTop: 18 }}>Exam prep<small>Practice questions</small></div></Link>
    </div>
    <h3 className="sec">Recent documents</h3>
    {d.recent_documents.length ? <div className="grid">{d.recent_documents.map((x: any) => <DocCard key={x.id} d={x} onDeleted={reload} />)}</div>
      : <Empty action={<Link className="btn fill" to="/documents"><Upload />Upload your first PDF</Link>}>Nothing here yet. Your uploaded PDFs will appear here.</Empty>}
    <h3 className="sec">Recent study activity</h3>
    {d.recent_activity.length ? <div className="card reveal">{d.recent_activity.map((a: any, i: number) =>
      <div key={i} style={{ display: "flex", gap: 14, padding: "8px 0", font: "14px var(--sans)", borderBottom: "1px solid var(--line)" }}><span className="chip">{a.kind}</span><span style={{ flex: 1 }}>{a.detail}</span><span style={{ color: "var(--ink3)" }}>{fmtDate(a.created_at)}</span></div>)}</div>
      : <Empty>No activity yet. Upload a document or ask a question to get started.</Empty>}
  </>;
}
