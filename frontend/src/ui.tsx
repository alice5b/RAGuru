import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

type UI = {
  toast: (msg: string, err?: boolean) => void;
  confirm: (msg: string, yes?: string) => Promise<boolean>;
  go: (to: string, x?: number, y?: number) => void;
  burst: () => void;
  setBurst: (fn: () => void) => void;
};
const Ctx = createContext<UI>(null as any);
export const useUI = () => useContext(Ctx);

export function UIProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; msg: string; err?: boolean }[]>([]);
  const [modal, setModal] = useState<{ msg: string; yes: string; res: (v: boolean) => void } | null>(null);
  const wipe = useRef<HTMLDivElement>(null);
  const burstRef = useRef<() => void>(() => {});
  const nav = useNavigate();
  const toast = useCallback((msg: string, err?: boolean) => {
    const id = Date.now() + Math.random();
    setToasts(t => [...t, { id, msg, err }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), err ? 6000 : 3000);
  }, []);
  const confirm = useCallback((msg: string, yes = "Confirm") => new Promise<boolean>(res => setModal({ msg, yes, res })), []);
  const go = useCallback((to: string, x?: number, y?: number) => {
    const w = wipe.current;
    if (w) { w.style.left = (x ?? innerWidth / 2) + "px"; w.style.top = (y ?? innerHeight / 2) + "px"; w.classList.remove("go"); void w.offsetWidth; w.classList.add("go"); }
    setTimeout(() => nav(to), 380);
  }, [nav]);
  const done = (v: boolean) => { modal?.res(v); setModal(null); };
  return (
    <Ctx.Provider value={{ toast, confirm, go, burst: () => burstRef.current(), setBurst: fn => { burstRef.current = fn; } }}>
      {children}
      <div id="wipe" ref={wipe} />
      <div id="toasts">{toasts.map(t => <div key={t.id} className={"toast" + (t.err ? " err" : "")}>{t.msg}</div>)}</div>
      <div className={"modal" + (modal ? " on" : "")}>
        {modal && <div className="mbox"><p>{modal.msg}</p>
          <div className="row" style={{ marginTop: 20 }}><button className="btn fill" onClick={() => done(true)}>{modal.yes}</button><button className="btn" onClick={() => done(false)}>Cancel</button></div></div>}
      </div>
    </Ctx.Provider>
  );
}

/** Run an async action, disable the button while it runs, show errors as toasts. */
export function useRun() {
  const { toast } = useUI();
  return useCallback(async <T,>(fn: () => Promise<T>, setBusy?: (b: boolean) => void): Promise<T | undefined> => {
    setBusy?.(true);
    try { return await fn(); } catch (e: any) { toast(e.message, true); } finally { setBusy?.(false); }
  }, [toast]);
}

export function useAsync<T>(fn: () => Promise<T>, deps: any[] = []) {
  const [state, set] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    set(s => ({ ...s, loading: true }));
    fn().then(data => alive && set({ data, loading: false })).catch(e => alive && set({ error: e.message, loading: false }));
    return () => { alive = false; };
  }, [...deps, tick]);
  return { ...state, reload: () => setTick(t => t + 1) };
}
