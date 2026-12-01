import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { BookOpen, FileText, GraduationCap, HelpCircle, Home, Layers, MessageCircle, Settings, AlignLeft } from "lucide-react";
import { get, watchOnline } from "../api";
import { useUI } from "../ui";
import Background from "./Background";

const NAV = [["/dashboard", "Dashboard", Home], ["/documents", "My Documents", FileText], ["/chat", "AI Chat", MessageCircle], ["/summarizer", "Summarizer", AlignLeft],
  ["/quiz", "Quiz Generator", HelpCircle], ["/flashcards", "Flashcards", Layers], ["/exam", "Exam Preparation", GraduationCap], ["/settings", "Settings", Settings]] as const;

export default function Layout() {
  const [online, setOnline] = useState(true), [open, setOpen] = useState(false), [llm, setLlm] = useState<boolean | null>(null);
  const loc = useLocation(), { go } = useUI();
  useEffect(() => { watchOnline(setOnline); get("/settings").then(s => setLlm(s.llm_configured)).catch(() => setLlm(null)); }, []);
  useEffect(() => { scrollTo(0, 0); }, [loc.pathname]);
  const click = (to: string) => (e: React.MouseEvent) => { e.preventDefault(); setOpen(false); if (loc.pathname !== to) go(to, e.clientX, e.clientY); };
  return <>
    <Background />
    {!online && <div id="offline">Cannot reach the RAGuru backend. Start it with <code>python manage.py runserver</code> in the backend folder.</div>}
    <aside id="side" className={open ? "open" : ""}>
      <Link className="brand" to="/dashboard" onClick={click("/dashboard")}><span className="hanko">R</span><span className="bname">RAGuru<small>STUDY ENGINE</small></span></Link>
      <nav id="nav">{NAV.map(([to, label, Icon]) => <a key={to} href={to} className={loc.pathname === to ? "on" : ""} onClick={click(to)}><Icon size={20} strokeWidth={1.7} /><span>{label}</span></a>)}</nav>
      <div className="sidefoot"><span className={"dot " + (llm === null ? "" : llm ? "ok" : "bad")} /><span>{llm === null ? "Backend offline" : llm ? "Gemini connected" : "Gemini key missing"}</span></div>
    </aside>
    <button id="burger" aria-label="Menu" onClick={() => setOpen(o => !o)}><span /><span /><span /></button>
    <main id="view"><div key={loc.pathname}><Outlet /></div></main>
  </>;
}
