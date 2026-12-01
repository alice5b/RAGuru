import { ReactNode, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Upload } from "lucide-react";
import { Doc } from "../api";

export function Enso({ spin }: { spin?: boolean }) {
  return <svg className={"enso" + (spin ? " spin" : "")} viewBox="0 0 120 120"><path style={spin ? { animation: "none", strokeDashoffset: 60 } : undefined} d="M60 14C32 14 12 36 14 64c2 28 28 46 54 40 26-6 40-32 34-56C98 32 84 18 62 15" /></svg>;
}
export const Empty = ({ children, action }: { children: ReactNode; action?: ReactNode }) =>
  <div className="empty"><Enso /><div>{children}</div>{action && <div style={{ marginTop: 16 }}>{action}</div>}</div>;
export const Thinking = () => <div className="empty" style={{ marginTop: 24 }}><Enso spin />Reading your notes and asking Gemini...</div>;
export const Skeleton = ({ n = 3 }: { n?: number }) => <div className="grid">{Array.from({ length: n }, (_, i) => <div className="skel" key={i} />)}</div>;
export const NoDocs = () => <Empty action={<Link className="btn fill" to="/documents"><Upload />Upload a PDF</Link>}>No documents yet. Upload a PDF first, then come back here.</Empty>;

export function Chars({ text }: { text: string }) {
  return <>{[...text].map((c, i) => c === " " ? " " : <span className="ch" style={{ "--c": i } as any} key={i}>{c}</span>)}</>;
}

/** Tiny safe markdown: headings, bullets, numbered lists, **bold**, `code`, [1] citations. Text is escaped by React. */
export function Md({ text }: { text: string }) {
  const out: ReactNode[] = []; let list: { type: "ul" | "ol"; items: ReactNode[] } | null = null;
  const inline = (s: string): ReactNode[] => s.split(/(\*\*.+?\*\*|`.+?`|\[\d+\])/g).map((p, i) =>
    /^\*\*.+\*\*$/.test(p) ? <b key={i}>{p.slice(2, -2)}</b> : /^`.+`$/.test(p) ? <code key={i}>{p.slice(1, -1)}</code> : /^\[\d+\]$/.test(p) ? <span className="cite" key={i}>{p}</span> : p);
  const flush = () => { if (list) { out.push(list.type === "ul" ? <ul key={out.length}>{list.items}</ul> : <ol key={out.length}>{list.items}</ol>); list = null; } };
  text.split("\n").forEach(raw => {
    const l = raw.trim(); let m;
    if (!l) { flush(); return; }
    if ((m = l.match(/^(#{1,3})\s+(.*)/))) { flush(); const H = ("h" + m[1].length) as any; out.push(<H key={out.length}>{inline(m[2])}</H>); }
    else if ((m = l.match(/^[-*•]\s+(.*)/))) { if (list?.type !== "ul") { flush(); list = { type: "ul", items: [] }; } list!.items.push(<li key={list!.items.length}>{inline(m[1])}</li>); }
    else if ((m = l.match(/^\d+[.)]\s+(.*)/))) { if (list?.type !== "ol") { flush(); list = { type: "ol", items: [] }; } list!.items.push(<li key={list!.items.length}>{inline(m[1])}</li>); }
    else { flush(); out.push(<p key={out.length}>{inline(l)}</p>); }
  });
  flush();
  return <div className="md">{out}</div>;
}

export function DocSelect({ docs, value, onChange }: { docs: Doc[]; value: string; onChange: (v: string) => void }) {
  return <label className="f">Document<select value={value} onChange={e => onChange(e.target.value)}>{docs.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>;
}
export function Seg({ items, value, onChange }: { items: [string, string][]; value: string; onChange: (v: string) => void }) {
  return <div className="seg" style={{ margin: "20px 0" }}>{items.map(([k, l]) => <button key={k} className={k === value ? "on" : ""} onClick={() => onChange(k)}>{l}</button>)}</div>;
}
export function Tilt({ className = "", children, ...rest }: any) {
  const ref = useRef<HTMLDivElement>(null);
  return <div ref={ref} className={"tilt " + className} {...rest}
    onMouseMove={e => { const el = ref.current!, r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; el.style.transform = `perspective(700px) rotateY(${x * 7}deg) rotateX(${-y * 7}deg) translateY(-4px)`; }}
    onMouseLeave={() => { ref.current!.style.transform = ""; }}>{children}</div>;
}
export function Counter({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => { let i = 0; const t = setInterval(() => { i++; if (ref.current) ref.current.textContent = String(Math.round(to * i / 30)); if (i >= 30) clearInterval(t); }, 25); return () => clearInterval(t); }, [to]);
  return <span ref={ref}>0</span>;
}
