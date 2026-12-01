import { useEffect, useRef } from "react";
import { useUI } from "../ui";

/** Sun, hills, falling sakura petals (canvas) and a fading ink trail that follows the cursor. */
export default function Background() {
  const petals = useRef<HTMLCanvasElement>(null), ink = useRef<HTMLCanvasElement>(null), sun = useRef<HTMLDivElement>(null);
  const { setBurst } = useUI();
  useEffect(() => {
    const cv = petals.current!, cx = cv.getContext("2d")!, ik = ink.current!, ix = ik.getContext("2d")!;
    let W = 0, H = 0, P: any[] = [], trail: any[] = [], raf = 0;
    const rs = () => { W = cv.width = ik.width = innerWidth; H = cv.height = ik.height = innerHeight; };
    rs();
    const petal = (b?: boolean) => ({ x: b ? innerWidth / 2 : Math.random() * W, y: b ? innerHeight / 2 : -20, s: 6 + Math.random() * 9, vx: b ? (Math.random() - .5) * 16 : .3 + Math.random() * .7, vy: b ? -5 - Math.random() * 9 : .5 + Math.random() * 1.2, r: Math.random() * 6, vr: (Math.random() - .5) * .05, sw: Math.random() * 6, a: .5 + Math.random() * .4, b });
    for (let i = 0; i < 22; i++) { const p = petal(); p.y = Math.random() * H; P.push(p); }
    setBurst(() => { for (let i = 0; i < 70; i++) P.push(petal(true)); });
    const move = (e: MouseEvent) => trail.push({ x: e.clientX, y: e.clientY, a: 1, r: 2 + Math.random() * 4 });
    const click = (e: MouseEvent) => { for (let i = 0; i < 8; i++) trail.push({ x: e.clientX + (Math.random() - .5) * 30, y: e.clientY + (Math.random() - .5) * 30, a: 1, r: 3 + Math.random() * 8 }); };
    const scroll = () => { if (sun.current) sun.current.style.transform = `translateY(${scrollY * .25}px)`; };
    addEventListener("resize", rs); addEventListener("mousemove", move); addEventListener("click", click); addEventListener("scroll", scroll);
    const frame = () => {
      cx.clearRect(0, 0, W, H);
      P.forEach(p => {
        p.sw += .02; p.x += p.vx + Math.sin(p.sw) * .6; p.y += p.vy; p.r += p.vr; if (p.b) { p.vy += .18; p.vx *= .99; }
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.globalAlpha = p.a;
        const g = cx.createLinearGradient(0, -p.s, 0, p.s); g.addColorStop(0, "#f7c6cf"); g.addColorStop(1, "#e98fa3"); cx.fillStyle = g;
        cx.beginPath(); cx.moveTo(0, -p.s); cx.bezierCurveTo(p.s, -p.s * .6, p.s * .8, p.s * .7, 0, p.s); cx.bezierCurveTo(-p.s * .8, p.s * .7, -p.s, -p.s * .6, 0, -p.s); cx.fill(); cx.restore();
      });
      P = P.filter(p => p.y < H + 30 && p.x > -40 && p.x < W + 40);
      while (P.filter(p => !p.b).length < 22) P.push(petal());
      ix.clearRect(0, 0, W, H);
      trail.forEach(t => { t.a -= .03; ix.globalAlpha = Math.max(t.a, 0) * .55; ix.fillStyle = "#1d1c1a"; ix.beginPath(); ix.arc(t.x, t.y, t.r * t.a + .5, 0, 7); ix.fill(); });
      trail = trail.filter(t => t.a > 0); if (trail.length > 120) trail.splice(0, trail.length - 120);
      raf = requestAnimationFrame(frame);
    };
    frame();
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", rs); removeEventListener("mousemove", move); removeEventListener("click", click); removeEventListener("scroll", scroll); };
  }, []);
  return <>
    <div className="sun" ref={sun} />
    <svg className="hills" viewBox="0 0 1200 300" preserveAspectRatio="none" aria-hidden="true"><path d="M0 300V190C120 120 220 150 330 190S520 90 640 130 880 210 1000 150 1130 120 1200 160V300Z" className="h1" /><path d="M0 300V230C150 180 260 210 380 235S620 170 760 205 1040 250 1200 200V300Z" className="h2" /></svg>
    <canvas id="petals" ref={petals} aria-hidden="true" /><canvas id="ink" ref={ink} aria-hidden="true" />
  </>;
}
