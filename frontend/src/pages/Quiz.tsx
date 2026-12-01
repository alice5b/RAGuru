import { useState } from "react";
import { HelpCircle } from "lucide-react";
import { post, readyDocs } from "../api";
import { DocSelect, NoDocs, Skeleton, Thinking } from "../components/bits";
import { useAsync, useRun, useUI } from "../ui";

interface Q { question: string; options: string[]; page?: number }
interface R { correct: boolean; correct_index: number; explanation: string }
// quiz state lives outside the component so it survives page changes
const saved: { quizId: string; questions: Q[]; picks: (number | undefined)[]; results: (R | undefined)[]; i: number } = { quizId: "", questions: [], picks: [], results: [], i: 0 };

export default function Quiz() {
  const { data: docs, loading } = useAsync(readyDocs), run = useRun(), { toast, burst } = useUI();
  const [doc, setDoc] = useState(""), [n, setN] = useState(5), [diff, setDiff] = useState("medium"), [topic, setTopic] = useState("");
  const [busy, setBusy] = useState(false), [wait, setWait] = useState(false), [, force] = useState(0), [finished, setFinished] = useState(false);
  const rerender = () => force(x => x + 1);
  if (loading) return <Skeleton />;
  if (!docs?.length) return <><h2 className="page">Quiz Generator</h2><NoDocs /></>;
  const id = doc || docs[0].id, total = saved.questions.length;
  const generate = () => run(async () => {
    setWait(true);
    try {
      const r = await post("/quiz/generate", { document_id: id, count: n, difficulty: diff, topic: topic.trim() || null });
      Object.assign(saved, { quizId: r.quiz_id, questions: r.questions, picks: [], results: [], i: 0 }); setFinished(false);
    } finally { setWait(false); }
  }, setBusy);
  if (!total) return <>
    <h2 className="page reveal">Quiz Generator</h2>
    <p className="sub reveal">Multiple-choice questions written from your document. Answers stay hidden until you submit.</p>
    <div className="card reveal"><div className="row"><DocSelect docs={docs} value={id} onChange={setDoc} />
      <label className="f">Questions<input type="number" min={1} max={20} value={n} style={{ width: 100 }} onChange={e => setN(+e.target.value)} /></label>
      <label className="f">Difficulty<select value={diff} onChange={e => setDiff(e.target.value)}><option>easy</option><option>medium</option><option>hard</option></select></label>
      <label className="f">Topic (optional)<input type="text" placeholder="e.g. gradient descent" value={topic} onChange={e => setTopic(e.target.value)} /></label></div>
      <div style={{ marginTop: 20 }}><button className="btn fill" disabled={busy} onClick={generate}><HelpCircle />Generate quiz</button></div></div>
    {wait && <Thinking />}
  </>;
  const reset = () => { Object.assign(saved, { quizId: "", questions: [], picks: [], results: [], i: 0 }); setFinished(false); rerender(); };
  if (finished) {
    const score = saved.results.filter(r => r?.correct).length, pass = score / total >= .6;
    return <div className="stampwrap"><div className="stamp">{pass ? "PASSED" : "KEEP GOING"}</div>
      <div style={{ fontSize: 60, margin: "20px 0 4px" }}>{score} / {total}</div>
      <p className="sub" style={{ margin: "0 auto 22px" }}>{pass ? "Strong result. Try a harder quiz next." : "Review the flashcards and summary, then try again."}</p>
      <div className="row" style={{ justifyContent: "center" }}><button className="btn fill" onClick={() => { Object.assign(saved, { picks: [], results: [], i: 0 }); setFinished(false); }}>Restart this quiz</button><button className="btn" onClick={reset}>New quiz</button></div></div>;
  }
  const i = saved.i, q = saved.questions[i], res = saved.results[i], pick = saved.picks[i];
  const submit = () => {
    if (pick === undefined) return toast("Pick an answer first", true);
    run(async () => { saved.results[i] = await post("/quiz/answer", { quiz_id: saved.quizId, question_index: i, choice: pick }); rerender(); }, setBusy);
  };
  const next = () => { if (i === total - 1) { setFinished(true); if (saved.results.filter(r => r?.correct).length / total >= .6) burst(); } else { saved.i++; rerender(); } };
  return <>
    <h2 className="page">Question {i + 1} of {total}</h2><div className="prog"><i style={{ width: (i / total * 100) + "%" }} /></div>
    <div className="card"><p style={{ font: "22px/1.6 var(--serif)", marginBottom: 22 }}>{q.question}</p>
      {q.options.map((o, k) => <button key={k} disabled={!!res} className={"opt " + (res ? (k === res.correct_index ? "ok" : k === pick ? "no" : "") : k === pick ? "sel" : "")}
        onClick={() => { saved.picks[i] = k; rerender(); }}>{"ABCD"[k]}. {o}</button>)}
      {res && <div className="explain"><b>{res.correct ? "Correct." : "Not quite."}</b> {res.explanation}{q.page ? <i> (page {q.page})</i> : null}</div>}
      <div className="row" style={{ marginTop: 14 }}><button className="btn sm" disabled={i === 0} onClick={() => { saved.i--; rerender(); }}>Previous</button>
        {res ? <button className="btn fill sm" onClick={next}>{i === total - 1 ? "See score" : "Next"}</button> : <button className="btn fill sm" disabled={busy} onClick={submit}>Submit answer</button>}</div></div>
  </>;
}
