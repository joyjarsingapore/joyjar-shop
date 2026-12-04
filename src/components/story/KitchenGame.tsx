"use client";

/*
  "Make your own jar" — a hands-on kitchen mini-game.
  Every step is drag-and-drop (or tap to auto-move), with animated steam,
  splashes, bubbles, pouring, a twist-on lid and a fridge to close.
  Pure DOM + pointer events + CSS, no extra libraries.
*/

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { PROCESS, TONES } from "@/lib/constants";

type Fx = { id: number; kind: string; x: number; y: number; d?: number };
type Ref = React.RefObject<HTMLDivElement | null>;

const FLAVOURS = [
  { id: "pandan", en: "Pandan", zh: "班兰" },
  { id: "noir", en: "Noir", zh: "墨玉" },
  { id: "calm", en: "Calm", zh: "清心" },
  { id: "rose", en: "Rose", zh: "玫瑰" },
];

/* ---------------- sounds (tiny, generated) ---------------- */
function tone(f1: number, f2: number, dur = 0.12, vol = 0.35, type: OscillatorType = "sine") {
  try {
    const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC(); const t = ctx.currentTime;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur * 0.8);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
    setTimeout(() => ctx.close(), (dur + 0.3) * 1000);
  } catch {}
}
const plop = () => tone(520, 140, 0.14, 0.3);
const pop = () => tone(900, 180, 0.12, 0.45);
const ding = () => { tone(880, 880, 0.18, 0.2, "triangle"); setTimeout(() => tone(1320, 1320, 0.25, 0.2, "triangle"), 120); };

/* ---------------- drag engine ---------------- */
function hits(el: HTMLElement, target: HTMLElement | null, pad = 24) {
  if (!target) return false;
  const a = el.getBoundingClientRect(); const b = target.getBoundingClientRect();
  const cx = a.left + a.width / 2, cy = a.top + a.height / 2;
  return cx > b.left - pad && cx < b.right + pad && cy > b.top - pad && cy < b.bottom + pad;
}

function Drag({ x, y, w, target, onDrop, label, children, className = "" }: {
  x: number; y: number; w: number; target: Ref; onDrop: () => void; label: string; children: React.ReactNode; className?: string;
}) {
  const el = useRef<HTMLButtonElement>(null);
  const s = useRef({ sx: 0, sy: 0, dx: 0, dy: 0, on: false, moved: false, busy: false });
  const base = "translate(-50%,-50%)";

  const setT = (dx: number, dy: number, extra = "") => { if (el.current) el.current.style.transform = `${base} translate(${dx}px,${dy}px) ${extra}`; };

  const flyIn = () => {
    const e = el.current, t = target.current; if (!e || !t) return onDrop();
    const a = e.getBoundingClientRect(), b = t.getBoundingClientRect();
    s.current.busy = true;
    e.style.transition = "transform .45s cubic-bezier(.3,.9,.4,1)";
    setT(b.left + b.width / 2 - (a.left + a.width / 2), b.top + b.height * 0.45 - (a.top + a.height / 2), "scale(.7) rotate(25deg)");
    setTimeout(onDrop, 430);
  };

  return (
    <button
      ref={el} type="button" aria-label={label}
      className={`kg-drag ${className}`}
      style={{ left: x + "%", top: y + "%", width: w + "cqw", transform: base }}
      onPointerDown={(e) => {
        if (s.current.busy) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        s.current = { ...s.current, sx: e.clientX, sy: e.clientY, dx: 0, dy: 0, on: true, moved: false };
        e.currentTarget.style.transition = "none";
        e.currentTarget.classList.add("is-drag");
      }}
      onPointerMove={(e) => {
        const st = s.current; if (!st.on) return;
        st.dx = e.clientX - st.sx; st.dy = e.clientY - st.sy;
        if (Math.abs(st.dx) + Math.abs(st.dy) > 6) st.moved = true;
        setT(st.dx, st.dy, `rotate(${Math.max(-18, Math.min(18, st.dx * 0.06))}deg) scale(1.15)`);
        target.current?.classList.toggle("is-hot", hits(e.currentTarget, target.current));
      }}
      onPointerUp={(e) => {
        const st = s.current; if (!st.on) return; st.on = false;
        e.currentTarget.classList.remove("is-drag");
        target.current?.classList.remove("is-hot");
        if (!st.moved) return flyIn();                       // tap = auto-move
        if (hits(e.currentTarget, target.current)) {
          st.busy = true; e.currentTarget.style.transition = "transform .2s ease-in";
          setT(st.dx, st.dy, "scale(.6)"); setTimeout(onDrop, 180);
        } else {
          e.currentTarget.style.transition = "transform .5s cubic-bezier(.3,1.7,.5,1)";
          setT(0, 0);
        }
      }}
      onPointerCancel={(e) => { s.current.on = false; e.currentTarget.classList.remove("is-drag"); setT(0, 0); }}
    >
      {children}
    </button>
  );
}

/* angle-accumulating "twist / stir" gesture */
function useTwist(onTurn: (deg: number) => void) {
  const last = useRef<number | null>(null);
  const center = (el: HTMLElement) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  return {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      const [cx, cy] = center(e.currentTarget); last.current = Math.atan2(e.clientY - cy, e.clientX - cx);
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (last.current == null) return;
      const [cx, cy] = center(e.currentTarget); const a = Math.atan2(e.clientY - cy, e.clientX - cx);
      let d = a - last.current; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
      last.current = a; onTurn(Math.abs(d) * 180 / Math.PI);
    },
    onPointerUp: () => { last.current = null; },
    onPointerCancel: () => { last.current = null; },
  };
}

/* ---------------- art (simple SVG props) ---------------- */
const Maw = () => (
  <svg viewBox="0 0 100 60"><defs><linearGradient id="kgMaw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f8e7b9" /><stop offset="1" stopColor="#d6a352" /></linearGradient></defs>
    <path d="M8 34C10 12 40 6 58 12c20 6 36 10 34 24S66 54 46 50 6 54 8 34Z" fill="url(#kgMaw)" stroke="#b5823a" strokeWidth="2" />
    <path d="M20 30c20-8 44-6 62 2M24 40c16-4 34-3 50 2" stroke="#fff6dc" strokeWidth="2.5" fill="none" opacity=".75" strokeLinecap="round" /></svg>
);
const Ginger = () => (
  <svg viewBox="0 0 80 70"><path d="M14 40c-6-14 8-26 20-22 4-10 20-10 22 2 12-2 18 12 10 20 6 10-4 22-16 18-6 8-22 8-26-2-10 2-16-8-10-16Z" fill="#e8c98c" stroke="#a9813e" strokeWidth="2.5" />
    <path d="M26 40c8-6 20-6 30 0M30 48c6-3 14-3 20 0" stroke="#c9a25c" strokeWidth="2" fill="none" strokeLinecap="round" /></svg>
);
const Lemon = () => (
  <svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="36" fill="#f5c92e" /><circle cx="40" cy="40" r="30" fill="#fff3b4" /><circle cx="40" cy="40" r="27" fill="#fbe36a" />
    {Array.from({ length: 8 }).map((_, i) => { const a = (i * Math.PI) / 4; return <line key={i} x1="40" y1="40" x2={40 + Math.cos(a) * 27} y2={40 + Math.sin(a) * 27} stroke="#fff3b4" strokeWidth="2.5" />; })}
    <circle cx="40" cy="40" r="4" fill="#fff3b4" /></svg>
);
const Date_ = () => (
  <svg viewBox="0 0 80 60"><defs><radialGradient id="kgDate" cx=".35" cy=".3"><stop offset="0" stopColor="#c0392b" /><stop offset="1" stopColor="#6e130d" /></radialGradient></defs>
    <ellipse cx="40" cy="30" rx="34" ry="24" fill="url(#kgDate)" /><path d="M18 26c8 4 14-4 22 2s16-2 22 4M22 38c10 2 18-4 30 0" stroke="#4d0c07" strokeWidth="2" fill="none" opacity=".6" />
    <ellipse cx="28" cy="20" rx="8" ry="4" fill="#fff" opacity=".25" /></svg>
);
const Longan = () => (
  <svg viewBox="0 0 70 70"><circle cx="35" cy="35" r="30" fill="#b9782f" /><circle cx="35" cy="35" r="24" fill="#d9a660" />
    <path d="M22 30c6-8 20-10 28-2M20 42c10 6 22 6 30-2" stroke="#9a5e22" strokeWidth="2" fill="none" /><ellipse cx="27" cy="25" rx="6" ry="3" fill="#fff" opacity=".3" /></svg>
);
const Beans = ({ c, hi }: { c: string; hi: string }) => (
  <svg viewBox="0 0 90 60">{[[22, 34], [40, 24], [58, 34], [34, 42], [52, 44], [70, 26], [20, 18]].map(([x, y], i) => (
    <g key={i} transform={`rotate(${i * 37} ${x} ${y})`}><ellipse cx={x} cy={y} rx="10" ry="7" fill={c} /><ellipse cx={x - 3} cy={y - 2} rx="3" ry="2" fill={hi} opacity=".55" /></g>))}</svg>
);

function Jar({ fill, color, lidDown, lidRot }: { fill: number; color: string; lidDown?: boolean; lidRot?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 100 130" className="kg-jar-svg">
      <defs><clipPath id={`j${id}`}><path d="M18 34h64v80c0 8-6 12-12 12H30c-6 0-12-4-12-12Z" /></clipPath></defs>
      <path d="M18 34h64v80c0 8-6 12-12 12H30c-6 0-12-4-12-12Z" fill="rgba(255,255,255,.35)" stroke="rgba(255,255,255,.9)" strokeWidth="3" />
      <rect x="10" y={126 - 92 * fill} width="80" height="100" fill={color} clipPath={`url(#j${id})`} style={{ transition: "y 1.6s ease-out" }} />
      <rect x="10" y={126 - 92 * fill} width="80" height="5" fill="#fff" opacity=".35" clipPath={`url(#j${id})`} style={{ transition: "y 1.6s ease-out" }} />
      <path d="M26 44v66" stroke="#fff" strokeWidth="5" opacity=".5" strokeLinecap="round" />
      <g className="kg-lid" style={{ transform: `translateY(${lidDown ? 0 : -46}px) rotate(${lidRot || 0}deg)`, transformOrigin: "50px 28px" }}>
        <rect x="14" y="18" width="72" height="18" rx="5" fill="#d9a63c" stroke="#a87a1e" strokeWidth="2" />
        {Array.from({ length: 9 }).map((_, i) => <line key={i} x1={20 + i * 7.5} y1="20" x2={20 + i * 7.5} y2="34" stroke="#b78a2a" strokeWidth="1.5" />)}
        <circle cx="50" cy="20" r="5" fill="#f2cf72" />
      </g>
    </svg>
  );
}

/* ---------------- one level ---------------- */
type LevelProps = {
  lvl: number; flav: string | null; setFlav: (f: string) => void; sugar: string | null; setSugar: (s: string) => void;
  done: () => void; fx: (kind: string, x: number, y: number, n?: number) => void;
};

function Level({ lvl, flav, setFlav, sugar, setSugar, done, fx }: LevelProps) {
  const tgt = useRef<HTMLDivElement>(null);
  const tgt2 = useRef<HTMLDivElement>(null);
  const [inside, setInside] = useState<string[]>([]);
  const [heat, setHeat] = useState(0);         // 0..1 (stove knob / steamer)
  const [stir, setStir] = useState(0);         // 0..1 (boil progress)
  const [pour, setPour] = useState(0);         // 0 none, 1 pouring, 2 full
  const [twist, setTwist] = useState(0);       // degrees on lid
  const [shut, setShut] = useState(false);
  const fin = useRef(false);
  const finish = useCallback(() => { if (!fin.current) { fin.current = true; ding(); done(); } }, [done]);
  const color = flav ? TONES[flav].dessert : "#efe3c8";

  const add = (k: string, total: number, at: [number, number], kind = "splash") => {
    plop(); fx(kind, at[0], at[1], 6);
    setInside((p) => { const n = [...p, k]; if (n.length >= total) setTimeout(finish, 500); return n; });
  };
  const has = (k: string) => inside.includes(k);

  /* boil: stirring fills the timer */
  const stirG = useTwist((d) => {
    if (heat < 1) return;
    setStir((v) => { const n = Math.min(1, v + d / 1440); if (n >= 1 && v < 1) setTimeout(finish, 300); return n; });
    if (Math.random() < 0.25) fx("bubble", 50 + (Math.random() - 0.5) * 16, 46, 1);
  });
  const knobG = useTwist((d) => setHeat((h) => Math.min(1, h + d / 220)));
  const lidG = useTwist((d) => {
    if (pour < 2) return;
    setTwist((t) => { const n = t + d; if (n >= 540 && t < 540) { pop(); fx("confetti", 50, 34, 26); setTimeout(finish, 700); } return n; });
  });

  // ambient steam
  useEffect(() => {
    const on = (lvl === 0 && inside.length >= 4) || (lvl >= 3 && lvl <= 4 && heat > 0.2) || (lvl === 5 && pour > 0 && twist < 540);
    if (!on) return;
    const t = setInterval(() => fx("steam", lvl === 5 ? 50 : 50 + (Math.random() - 0.5) * 14, lvl === 5 ? 38 : 30, 1), 380);
    return () => clearInterval(t);
  }, [lvl, inside.length, heat, pour, twist, fx]);

  /* ---- level layouts ---- */
  if (lvl === 0) return (
    <>
      <div ref={tgt} className={`kg-target kg-steamer ${inside.length >= 4 ? "is-cooking" : ""}`} style={{ left: "50%", top: "40%" }}>
        <div className="kg-steamer-lid" /><div className="kg-steamer-body" />
        <div className="kg-steamer-in">{inside.map((k, i) => <span key={k} className="kg-in" style={{ left: 18 + i * 18 + "%" }}>{k === "g" ? <Ginger /> : <Maw />}</span>)}</div>
      </div>
      {!has("m1") && <Drag x={16} y={80} w={17} target={tgt} label="Dried fish maw" onDrop={() => add("m1", 4, [50, 40], "puff")}><Maw /></Drag>}
      {!has("m2") && <Drag x={38} y={84} w={17} target={tgt} label="Dried fish maw" onDrop={() => add("m2", 4, [50, 40], "puff")}><Maw /></Drag>}
      {!has("m3") && <Drag x={62} y={80} w={17} target={tgt} label="Dried fish maw" onDrop={() => add("m3", 4, [50, 40], "puff")}><Maw /></Drag>}
      {!has("g") && <Drag x={84} y={84} w={12} target={tgt} label="Ginger" onDrop={() => add("g", 4, [50, 40], "puff")}><Ginger /></Drag>}
    </>
  );

  if (lvl === 1) return (
    <>
      <div ref={tgt} className="kg-target kg-bowl" style={{ left: "50%", top: "42%" }}>
        <div className="kg-bowl-water">
          {["i1", "i2", "i3", "i4"].map((k, i) => <span key={k} className="kg-ice" style={{ left: 14 + i * 20 + "%", animationDelay: i * 0.4 + "s" }} />)}
          {inside.map((k, i) => <span key={k} className="kg-in kg-float" style={{ left: 10 + i * 17 + "%", animationDelay: i * 0.3 + "s" }}>{k === "g" ? <Ginger /> : k === "l" ? <Lemon /> : <Maw />}</span>)}
        </div>
      </div>
      {!has("m1") && <Drag x={14} y={82} w={16} target={tgt} label="Steamed fish maw" onDrop={() => add("m1", 5, [50, 40])}><Maw /></Drag>}
      {!has("m2") && <Drag x={33} y={86} w={16} target={tgt} label="Steamed fish maw" onDrop={() => add("m2", 5, [50, 40])}><Maw /></Drag>}
      {!has("m3") && <Drag x={52} y={82} w={16} target={tgt} label="Steamed fish maw" onDrop={() => add("m3", 5, [50, 40])}><Maw /></Drag>}
      {!has("l") && <Drag x={70} y={86} w={12} target={tgt} label="Lemon slice" onDrop={() => add("l", 5, [50, 40])}><Lemon /></Drag>}
      {!has("g") && <Drag x={87} y={82} w={11} target={tgt} label="Ginger" onDrop={() => add("g", 5, [50, 40])}><Ginger /></Drag>}
    </>
  );

  if (lvl === 2) {
    const items: [string, string, React.ReactNode, number, number, number][] = [
      ["d", "Red dates", <Date_ key="d" />, 14, 82, 13], ["lg", "Longan", <Longan key="l" />, 34, 86, 11],
      ["rb", "Red beans", <Beans key="r" c="#7a2a22" hi="#e08a7a" />, 55, 82, 14], ["mb", "Mung beans", <Beans key="m" c="#6f8f2e" hi="#d8f0a0" />, 77, 86, 14],
    ];
    return (
      <>
        <div ref={tgt} className="kg-target kg-claypot" style={{ left: "50%", top: "40%" }}>
          <div className="kg-claypot-in">
            <span className="kg-in kg-float" style={{ left: "16%" }}><Maw /></span>
            {inside.map((k, i) => { const it = items.find((x) => x[0] === k)!; return <span key={k} className="kg-in kg-float" style={{ left: 30 + i * 14 + "%", width: "30%", animationDelay: i * 0.3 + "s" }}>{it[2]}</span>; })}
          </div>
        </div>
        {items.map(([k, l, art, x, y, w]) => !has(k) && <Drag key={k} x={x} y={y} w={w} target={tgt} label={l} onDrop={() => add(k, 4, [50, 36])}>{art}</Drag>)}
      </>
    );
  }

  if (lvl === 3) return (
    <>
      <div className="kg-stove" style={{ left: "50%", top: "52%" }}>
        <div className="kg-flames" style={{ opacity: heat, transform: `translateX(-50%) scaleY(${0.4 + heat * 0.8})` }}>{[0, 1, 2, 3, 4].map((i) => <span key={i} style={{ animationDelay: i * 0.12 + "s" }} />)}</div>
        <div className="kg-bigpot" {...stirG} aria-label="Stir the pot in circles">
          <div className={`kg-bigpot-water ${heat > 0.5 ? "is-boil" : ""}`} />
          <div className="kg-claypot kg-claypot-sm"><div className="kg-claypot-in" style={{ background: "#efe3c8" }} /></div>
          <div className="kg-spoon" style={{ transform: `rotate(${stir * 1440}deg)` }}><i /></div>
        </div>
      </div>
      <button type="button" className="kg-knob" {...knobG} aria-label="Turn the stove knob" style={{ left: "84%", top: "80%" }}>
        <i style={{ transform: `rotate(${heat * 220}deg)` }} />
      </button>
      <div className="kg-timer"><b style={{ width: stir * 100 + "%" }} /><span>{Math.round(stir * 60)} / 60 min</span></div>
    </>
  );

  if (lvl === 4) return (
    <>
      <div ref={tgt} className="kg-target kg-claypot kg-claypot-open" style={{ left: "50%", top: "38%" }}>
        <div className="kg-claypot-in" style={{ background: color, transition: "background 1s" }} />
      </div>
      {!flav ? FLAVOURS.map((f, i) => (
        <Drag key={f.id} x={14 + i * 24} y={82} w={13} target={tgt} label={`${f.en} flavour`} className="kg-bottle-wrap"
          onDrop={() => { plop(); setFlav(f.id); fx("splash", 50, 36, 8); }}>
          <span className="kg-bottle" style={{ ["--c" as any]: TONES[f.id].swatch }}><i /><b>{f.en}<small>{f.zh}</small></b></span>
        </Drag>
      )) : (
        <div className="kg-sugar">
          <p>Sugar? 糖度</p>
          {["Less sugar", "No sugar"].map((s) => (
            <button key={s} type="button" className={sugar === s ? "is-on" : ""} onClick={() => { setSugar(s); plop(); fx("sparkle", 50, 36, 8); setTimeout(finish, 300); }}>{s}</button>
          ))}
        </div>
      )}
    </>
  );

  if (lvl === 5) return (
    <>
      <div ref={tgt} className="kg-target kg-jarspot" style={{ left: "50%", top: "52%" }} {...(pour >= 2 ? lidG : {})}>
        <Jar fill={pour >= 1 ? 0.82 : 0} color={color} lidDown={twist > 0} lidRot={twist} />
        {pour === 1 && <div className="kg-stream" style={{ background: color }} />}
      </div>
      {pour === 0 && (
        <Drag x={20} y={34} w={24} target={tgt} label="Pour the pot into the jar"
          onDrop={() => { setPour(1); setTimeout(() => setPour(2), 1700); }}>
          <div className="kg-claypot kg-claypot-mini"><div className="kg-claypot-in" style={{ background: color }} /></div>
        </Drag>
      )}
      {pour === 1 && <div className="kg-pouring"><div className="kg-claypot kg-claypot-mini"><div className="kg-claypot-in" style={{ background: color }} /></div></div>}
      {pour === 2 && twist < 540 && <div className="kg-twist-hint">↻</div>}
    </>
  );

  // lvl 6 — fridge
  return (
    <>
      <div ref={tgt} className={`kg-target kg-fridge ${shut ? "is-shut" : ""}`} style={{ left: "62%", top: "46%" }}>
        <div className="kg-fridge-in">
          {[0, 1, 2].map((r) => <div key={r} className="kg-shelf">{[0, 1, 2].map((c) => (r === 1 && c === 1 && !has("j")) ? <span key={c} className="kg-slot" /> : <span key={c} className="kg-mini"><Jar fill={0.82} color={r === 1 && c === 1 ? color : TONES[FLAVOURS[(r * 3 + c) % 4].id].dessert} lidDown /></span>)}</div>)}
        </div>
        <div className="kg-fridge-door"><i /></div>
      </div>
      {!has("j") && (
        <Drag x={20} y={66} w={16} target={tgt} label="Put your jar in the fridge"
          onDrop={() => { setInside(["j"]); plop(); setTimeout(() => { setShut(true); tone(160, 90, 0.2, 0.4); }, 500); setTimeout(finish, 1200); }}>
          <Jar fill={0.82} color={color} lidDown />
        </Drag>
      )}
    </>
  );
}

const HINTS = [
  "Drag the fish maw and ginger into the steamer",
  "Drag everything into the ice bath. Lemon and ginger take away the fishy smell",
  "Drag the extras into the stewing pot",
  "Turn the knob to light the fire, then stir in circles until 60 min",
  "Drag a flavour into the pot, then pick your sugar",
  "Drag the pot over the jar to pour, then twist the gold lid ↻",
  "Drag your jar into the fridge",
];
const DONE = ["Softened and curled ✓", "Zero fishy taste ✓", "All prepped ✓", "Silky and soft ✓", "Flavour in ✓", "POP! Sealed ✓", "Chilled ✓"];

/* ---------------- main ---------------- */
export function KitchenGame({ onStep }: { onStep?: (i: number) => void }) {
  const [lvl, setLvl] = useState(0);
  const [clear, setClear] = useState(false);
  const [flav, setFlav] = useState<string | null>(null);
  const [sugar, setSugar] = useState<string | null>(null);
  const [fxs, setFxs] = useState<Fx[]>([]);
  const [run, setRun] = useState(0);
  const won = lvl >= 7;

  useEffect(() => { if (!won) onStep?.(lvl); }, [lvl, won, onStep]);

  const fx = useCallback((kind: string, x: number, y: number, n = 6) => {
    const now = Date.now() + Math.random();
    const add: Fx[] = Array.from({ length: n }).map((_, i) => ({ id: now + i / 100, kind, x: x + (kind === "steam" || kind === "bubble" ? 0 : (Math.random() - 0.5) * 18), y: y + (Math.random() - 0.5) * 8, d: Math.random() }));
    setFxs((p) => [...p.slice(-60), ...add]);
    setTimeout(() => setFxs((p) => p.filter((f) => !add.includes(f))), 1800);
  }, []);

  const next = () => { setClear(false); setLvl((l) => l + 1); if (lvl === 6) { fx("confetti", 50, 30, 40); pop(); } };
  const reset = () => { setLvl(0); setClear(false); setFlav(null); setSugar(null); setRun((r) => r + 1); };
  const f = FLAVOURS.find((x) => x.id === flav);

  return (
    <div className="kg" role="application" aria-label="Make your own JoyJar game">
      <div className="kg-bg" />
      <div className="kg-counter" />

      {!won && (
        <div className="kg-top">
          <span className="kg-chip">{lvl + 1}/7 · {PROCESS[lvl].en} <em>{PROCESS[lvl].zh}</em></span>
          <p className="kg-hint">{clear ? DONE[lvl] : HINTS[lvl]}</p>
        </div>
      )}

      {!won && <Level key={`${run}-${lvl}`} lvl={lvl} flav={flav} setFlav={setFlav} sugar={sugar} setSugar={setSugar} done={() => setClear(true)} fx={fx} />}

      {fxs.map((p) => <span key={p.id} className={`kg-fx kg-fx-${p.kind}`} style={{ left: p.x + "%", top: p.y + "%", ["--d" as any]: p.d }} aria-hidden="true" />)}

      {!won && (
        <div className="kg-bottom">
          {lvl > 0 && <button type="button" className="kg-ghost" onClick={() => { setClear(false); setLvl((l) => l - 1); }}>‹ Back</button>}
          {clear
            ? <button type="button" className="kg-next" onClick={next}>{lvl === 6 ? "Finish 🎉" : "Next step →"}</button>
            : <button type="button" className="kg-ghost" onClick={() => { setClear(true); }}>Skip ›</button>}
        </div>
      )}

      {won && (
        <div className="kg-win">
          <div className="kg-win-jar"><Jar fill={0.82} color={flav ? TONES[flav].dessert : "#efe3c8"} lidDown /></div>
          <h3>Your {f?.en || "JoyJar"} jar is ready! <span>做好啦</span></h3>
          <p>That&apos;s two days of slow work, done in two minutes. We do it for real, every batch.</p>
          <div className="kg-win-btns">
            <a className="kg-next" href={`/product/${flav || "pandan"}`}>Get a real one{sugar ? `, ${sugar.toLowerCase()}` : ""} →</a>
            <button type="button" className="kg-ghost" onClick={reset}>Play again ↻</button>
          </div>
        </div>
      )}
    </div>
  );
}
