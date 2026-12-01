import { useState } from "react";
import { Layers } from "lucide-react";
import { post, readyDocs } from "../api";
import { DocSelect, NoDocs, Skeleton, Thinking } from "../components/bits";
import { useAsync, useRun, useUI } from "../ui";

interface Card { question: string; answer: string; page?: number }
const keep: { cards: Card[] } = { cards: [] };

export default function Flashcards() {
  const { data: docs, loading } = useAsync(readyDocs), run = useRun(), { toast, burst } = useUI();
  const [doc, setDoc] = useState(""), [n, setN] = useState(8), [topic, setTopic] = useState(""), [busy, setBusy] = useState(false), [wait, setWait] = useState(false);
  const [cards, setCardsState] = useState<Card[]>(keep.cards), [i, setI] = useState(0), [flip, setFlip] = useState(false), [known, setKnown] = useState<number[]>([]);
  const setCards = (c: Card[]) => { keep.cards = c; setCardsState(c); };
  if (loading) return <Skeleton />;
  if (!docs?.length) return <><h2 className="page">Flashcards</h2><NoDocs /></>;
  const id = doc || docs[0].id;
  const generate = () => run(async () => {
    setWait(true);
    try { const r = await post("/flashcards/generate", { document_id: id, count: n, topic: topic.trim() || null }); setCards(r.flashcards); setI(0); setKnown([]); setFlip(false); } finally { setWait(false); }
  }, setBusy);
  if (!cards.length) return <>
    <h2 className="page reveal">Flashcards</h2><p className="sub reveal">Cards are generated from your document. Click a card to flip it.</p>
    <div className="card reveal"><div className="row"><DocSelect docs={docs} value={id} onChange={setDoc} />
      <label className="f">Cards<input type="number" min={1} max={20} value={n} style={{ width: 100 }} onChange={e => setN(+e.target.value)} /></label>
      <label className="f">Topic (optional)<input type="text" value={topic} onChange={e => setTopic(e.target.value)} /></label></div>
      <div style={{ marginTop: 20 }}><button className="btn fill" disabled={busy} onClick={generate}><Layers />Generate flashcards</button></div></div>
    {wait && <Thinking />}
  </>;
  const c = cards[i], total = cards.length, go = (k: number) => { setFlip(false); setI((k + total) % total); };
  const markKnown = () => { const k = known.includes(i) ? known : [...known, i]; setKnown(k); if (k.length === total) { toast("Every card known. Nice work."); burst(); } go(i + 1); };
  const shuffle = () => { setCards([...cards].sort(() => Math.random() - .5)); setI(0); setKnown([]); setFlip(false); };
  return <>
    <h2 className="page">Card {i + 1} of {total}</h2><div className="prog"><i style={{ width: (known.length / total * 100) + "%" }} /></div>
    <div style={{ font: "13px var(--sans)", color: "var(--ink3)" }}>{known.length} of {total} marked as known</div>
    <div className="deck"><div className={"flip" + (flip ? " f" : "")} tabIndex={0} onClick={() => setFlip(f => !f)} onKeyDown={e => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setFlip(f => !f))}>
      <div className="face">{c.question}<small>Question · click to flip</small></div><div className="face back">{c.answer}<small>Answer{c.page ? " · page " + c.page : ""}</small></div></div></div>
    <div className="row" style={{ justifyContent: "center" }}>
      <button className="btn sm" onClick={() => go(i - 1)}>Previous</button><button className="btn sm" onClick={markKnown}>Know it</button><button className="btn fill sm" onClick={() => go(i + 1)}>Next</button>
      <button className="btn sm" onClick={shuffle}>Shuffle</button><button className="btn sm" onClick={() => { setI(0); setKnown([]); setFlip(false); }}>Restart</button><button className="btn sm" onClick={() => setCards([])}>New set</button></div>
  </>;
}
