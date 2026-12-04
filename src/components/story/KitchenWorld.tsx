"use client";

/* Immersive photo kitchen.
   A real-photo panorama of the JoyJar kitchen you can look around in (drag / swipe,
   pinch or scroll to zoom), with 7 glowing hotspots. Tapping one turns the view
   to that spot and opens a card with a real photo of the step.
   three.js is loaded from a CDN at runtime, so there is no build dependency. */

import React, { useEffect, useRef, useState } from "react";
import { PROCESS } from "@/lib/constants";

const THREE_SRC = "https://cdn.jsdelivr.net/npm/three@0.147.0/build/three.min.js";
const PANO = "/kitchen/panorama.jpg";

/* Where each step sits in the panorama (u = across 0..1, v = down 0..1) + its photo */
const SPOTS = [
  { u: 0.058, v: 0.52, img: "/kitchen/steam.jpg" },  // bamboo steamer on the stove
  { u: 0.384, v: 0.63, img: "/kitchen/ice.jpg" },    // glass bowl of iced water
  { u: 0.47, v: 0.72, img: "/kitchen/prep.jpg" },    // board with dates, longan, beans
  { u: 0.586, v: 0.58, img: "/kitchen/boil.jpg" },   // red stewing pot
  { u: 0.683, v: 0.61, img: "/kitchen/finish.jpg" }, // milk jug + pandan
  { u: 0.775, v: 0.64, img: "/kitchen/seal.jpg" },   // tray of fresh jars
  { u: 0.85, v: 0.43, img: "/kitchen/fridge.jpg" },  // retro fridge
];

const U_MIN = 0.03, U_MAX = 0.97;          // keep the photo's join out of view
const PITCH_MAX = 0.32;                     // radians, about 18 degrees up/down

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-src="${src}"]`) as HTMLScriptElement | null;
    if (existing) {
      if (existing.dataset.loaded === "1") return resolve();
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("load " + src)));
      return;
    }
    const s = document.createElement("script");
    s.src = src; s.async = true; s.dataset.src = src;
    s.onload = () => { s.dataset.loaded = "1"; resolve(); };
    s.onerror = () => reject(new Error("load " + src));
    document.head.appendChild(s);
  });
}

type Api = { lookAt: (i: number) => void; overview: () => void; setInteractive: (on: boolean) => void; resize: () => void };

export function KitchenWorld({ active, onPick, onFail }: { active: number; onPick: (i: number) => void; onFail: () => void }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const spotRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const steamRefs = useRef<(HTMLDivElement | null)[]>([]);
  const apiRef = useRef<Api | null>(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<number | null>(null);
  void active;

  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    (async () => {
      try { await loadScript(THREE_SRC); } catch { if (!disposed) onFail(); return; }
      const THREE = (window as any).THREE;
      if (disposed || !THREE || !hostRef.current) { if (!disposed) onFail(); return; }
      try {
        cleanup = buildPano(THREE, hostRef.current, spotRefs, steamRefs, apiRef, () => { if (!disposed) setReady(true); });
      } catch { onFail(); }
    })();
    return () => { disposed = true; cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const api = apiRef.current;
    document.body.style.overflow = open ? "hidden" : "";
    if (api) {
      api.setInteractive(open);
      requestAnimationFrame(() => api.resize());
      if (!open) { api.overview(); setStep(null); }
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    if (open) window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open, ready]);

  const go = (i: number) => {
    const n = PROCESS.length;
    const k = ((i % n) + n) % n;
    setStep(k);
    pickRef.current(k);
    apiRef.current?.lookAt(k);
  };
  const s = step !== null ? PROCESS[step] : null;

  return (
    <div className={`kworld kpano ${open ? "is-open" : ""}`} data-nofish="1">
      <div className="kworld-canvas" ref={hostRef} />

      <div className="kpano-spots">
        {[0, 3].map((k, j) => (
          <div key={"st" + k} className="kpano-steam" aria-hidden="true" ref={(el) => { steamRefs.current[j] = el; }}>
            <i /><i /><i /><i />
          </div>
        ))}
        {SPOTS.map((sp, i) => (
          <button key={i} type="button" ref={(el) => { spotRefs.current[i] = el; }}
            className={`kpano-spot ${step === i ? "is-on" : ""}`} tabIndex={open ? 0 : -1}
            onClick={() => go(i)} aria-label={`Step ${i + 1}: ${PROCESS[i]?.en}`}>
            <span>{i + 1}</span>
          </button>
        ))}
      </div>

      {!ready && <div className="kworld-loading">Opening the kitchen door…</div>}

      {ready && !open && (
        <button type="button" className="kworld-enter" onClick={() => setOpen(true)}>
          <span className="kworld-enter-big">Step inside</span>
          <span>our kitchen · 走进厨房</span>
        </button>
      )}

      {open && (
        <>
          <button type="button" className="kworld-close" onClick={() => setOpen(false)} aria-label="Leave the kitchen">✕</button>
          {!s && <p className="kworld-help">Drag to look around · pinch or scroll to zoom · tap a number to make each step yourself</p>}
          {s && step !== null && (
            <div className="kworld-card kpano-card" aria-live="polite">
              <StepPlay i={step} img={SPOTS[step].img} alt={s.en} key={step} />
              <div className="kpano-body">
                <div className="kworld-card-top">
                  <span className="kworld-num">STEP {String(step + 1).padStart(2, "0")} / {String(PROCESS.length).padStart(2, "0")}</span>
                  <span className="kworld-time">{s.time}</span>
                </div>
                <h3>{s.en} <span>{s.zh}</span></h3>
                <p>{s.text}</p>
                <p className="kworld-zh">{s.textZh}</p>
                <div className="kworld-nav">
                  <button type="button" onClick={() => go(step - 1)} aria-label="Previous step">‹</button>
                  <button type="button" className="kworld-all" onClick={() => { setStep(null); apiRef.current?.overview(); }}>Whole kitchen</button>
                  <button type="button" onClick={() => go(step + 1)} aria-label="Next step">›</button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
function buildPano(THREE: any, host: HTMLDivElement, spotRefs: React.MutableRefObject<(HTMLButtonElement | null)[]>,
  steamRefs: React.MutableRefObject<(HTMLDivElement | null)[]>, apiRef: React.MutableRefObject<Api | null>, onLoaded: () => void) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  host.appendChild(renderer.domElement);
  const el = renderer.domElement as HTMLCanvasElement;
  el.style.display = "block";
  el.style.touchAction = "pan-y";

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(68, 1, 0.1, 100);

  const geo = new THREE.SphereGeometry(50, 96, 64);
  geo.scale(-1, 1, 1);
  const mat = new THREE.MeshBasicMaterial({ color: 0xf3e6cc });
  scene.add(new THREE.Mesh(geo, mat));

  new THREE.TextureLoader().load(PANO, (tex: any) => {
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    mat.map = tex; mat.color.set(0xffffff); mat.needsUpdate = true;
    onLoaded();
  });

  // view state: phi = across (radians, matches panorama u * 2PI), pitch = up/down
  const PHI_MIN = U_MIN * Math.PI * 2, PHI_MAX = U_MAX * Math.PI * 2;
  const view = { phi: Math.PI, pitch: -0.08, fov: 68 };
  const goal = { phi: view.phi, pitch: view.pitch, fov: view.fov };
  const vel = { phi: 0, pitch: 0 };
  let interactive = false;
  let t0 = performance.now();

  const clampGoal = () => {
    goal.fov = Math.min(80, Math.max(34, goal.fov));
    const halfW = Math.atan(Math.tan((goal.fov * Math.PI / 180) / 2) * camera.aspect);
    const lo = PHI_MIN + halfW, hi = PHI_MAX - halfW;
    goal.phi = lo < hi ? Math.min(Math.max(goal.phi, lo), hi) : Math.PI;
    goal.pitch = Math.min(PITCH_MAX, Math.max(-PITCH_MAX, goal.pitch));
  };

  const spotDir = (u: number, v: number) => {
    const phi = u * Math.PI * 2, th = v * Math.PI;
    return new THREE.Vector3(Math.cos(phi) * Math.sin(th), Math.cos(th), Math.sin(phi) * Math.sin(th));
  };
  const spotVecs = SPOTS.map((s) => spotDir(s.u, s.v).multiplyScalar(40));
  const steamVecs = [spotDir(SPOTS[0].u, SPOTS[0].v - 0.07).multiplyScalar(40), spotDir(SPOTS[3].u, SPOTS[3].v - 0.06).multiplyScalar(40)];

  const lookAt = (i: number) => {
    const s = SPOTS[i];
    goal.fov = 52;
    goal.phi = s.u * Math.PI * 2;
    goal.pitch = (0.5 - s.v) * Math.PI;
    vel.phi = vel.pitch = 0;
    clampGoal();
  };
  const overview = () => { goal.fov = 68; goal.phi = Math.PI; goal.pitch = -0.08; clampGoal(); };

  /* ---- pointer: drag to look, pinch to zoom ---- */
  const pts = new Map<number, { x: number; y: number }>();
  let pinch0 = 0, fov0 = 68;
  const radPerPx = () => (view.fov * Math.PI / 180) / Math.max(1, host.clientHeight);
  const onDown = (e: PointerEvent) => {
    if (!interactive) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    el.setPointerCapture?.(e.pointerId);
    vel.phi = vel.pitch = 0;
    if (pts.size === 2) { const [a, b] = Array.from(pts.values()); pinch0 = Math.hypot(a.x - b.x, a.y - b.y); fov0 = goal.fov; }
  };
  const onMove = (e: PointerEvent) => {
    if (!interactive || !pts.has(e.pointerId)) return;
    const p = pts.get(e.pointerId)!;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) {
      const [a, b] = Array.from(pts.values());
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch0 > 0 && d > 0) { goal.fov = fov0 * (pinch0 / d); clampGoal(); }
      return;
    }
    const k = radPerPx();
    goal.phi -= dx * k; goal.pitch += dy * k;
    vel.phi = -dx * k; vel.pitch = dy * k;
    clampGoal();
  };
  const onUp = (e: PointerEvent) => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0; };
  const onWheel = (e: WheelEvent) => { if (!interactive) return; e.preventDefault(); goal.fov += e.deltaY * 0.03; clampGoal(); };
  el.addEventListener("pointerdown", onDown);
  el.addEventListener("pointermove", onMove);
  el.addEventListener("pointerup", onUp);
  el.addEventListener("pointercancel", onUp);
  el.addEventListener("wheel", onWheel, { passive: false });

  const resize = () => {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    el.style.width = w + "px"; el.style.height = h + "px";
    camera.aspect = w / h; camera.updateProjectionMatrix();
    clampGoal();
  };
  const ro = new ResizeObserver(resize); ro.observe(host); resize();

  let visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.01 });
  io.observe(host);

  const tgt = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  let raf = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (!visible && !interactive) return;
    const now = performance.now();

    if (!interactive) {
      const t = (now - t0) / 1000;                 // gentle look-around preview
      goal.phi = Math.PI + Math.sin(t * 0.12) * 0.9;
      goal.pitch = -0.08 + Math.sin(t * 0.21) * 0.04;
      clampGoal();
    } else if (pts.size === 0 && (Math.abs(vel.phi) > 1e-4 || Math.abs(vel.pitch) > 1e-4)) {
      goal.phi += vel.phi; goal.pitch += vel.pitch; // glide after a swipe
      vel.phi *= 0.92; vel.pitch *= 0.92;
      clampGoal();
    }
    view.phi += (goal.phi - view.phi) * 0.12;
    view.pitch += (goal.pitch - view.pitch) * 0.12;
    view.fov += (goal.fov - view.fov) * 0.12;
    if (Math.abs(camera.fov - view.fov) > 0.01) { camera.fov = view.fov; camera.updateProjectionMatrix(); }

    tgt.set(Math.cos(view.phi) * Math.cos(view.pitch), Math.sin(view.pitch), Math.sin(view.phi) * Math.cos(view.pitch));
    camera.lookAt(tgt);
    renderer.render(scene, camera);

    // place the HTML hotspots over the photo
    const w = host.clientWidth, h = host.clientHeight;
    spotVecs.forEach((v: any, i: number) => {
      const b = spotRefs.current[i];
      if (!b) return;
      tmp.copy(v).project(camera);
      const show = tmp.z < 1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05;
      b.style.opacity = show ? "1" : "0";
      b.style.pointerEvents = show && interactive ? "auto" : "none";
      b.style.transform = `translate(${((tmp.x + 1) / 2) * w}px, ${((1 - tmp.y) / 2) * h}px) translate(-50%, -50%)`;
    });
  };
  loop();
  const placeSteam = () => {
    const w = host.clientWidth, h = host.clientHeight;
    steamVecs.forEach((v: any, i: number) => {
      const d = steamRefs.current[i];
      if (!d) return;
      tmp.copy(v).project(camera);
      const show = tmp.z < 1 && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1;
      d.style.opacity = show ? "1" : "0";
      d.style.transform = `translate(${((tmp.x + 1) / 2) * w}px, ${((1 - tmp.y) / 2) * h}px) translate(-50%, -100%) scale(${68 / view.fov})`;
    });
    steamRaf = requestAnimationFrame(placeSteam);
  };
  let steamRaf = requestAnimationFrame(placeSteam);

  apiRef.current = {
    lookAt, overview, resize,
    setInteractive: (on: boolean) => {
      interactive = on;
      el.style.touchAction = on ? "none" : "pan-y";
      el.style.cursor = on ? "grab" : "";
      if (!on) t0 = performance.now();
    },
  };

  return () => {
    cancelAnimationFrame(raf);
    cancelAnimationFrame(steamRaf);
    ro.disconnect(); io.disconnect();
    el.removeEventListener("pointerdown", onDown);
    el.removeEventListener("pointermove", onMove);
    el.removeEventListener("pointerup", onUp);
    el.removeEventListener("pointercancel", onUp);
    el.removeEventListener("wheel", onWheel);
    geo.dispose(); if (mat.map) mat.map.dispose(); mat.dispose();
    renderer.dispose();
    if (el.parentNode) el.parentNode.removeChild(el);
    apiRef.current = null;
  };
}

/* ------------------------------------------------------------------ */
/* Hands-on mini moments for each step                                 */
/* ------------------------------------------------------------------ */
function popSound() {
  try {
    const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC(); const t = ctx.currentTime;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(180, t + 0.09);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.45, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.14);
    setTimeout(() => ctx.close(), 400);
  } catch {}
}

const PREP = [
  { k: "mung", en: "Mung beans", c: "#7f9a3a" }, { k: "date", en: "Red dates", c: "#8e1f16" },
  { k: "longan", en: "Longan", c: "#d9b26a" }, { k: "redbean", en: "Red beans", c: "#7a2a22" },
  { k: "oat", en: "Oats", c: "#d8c49a" }, { k: "rice", en: "Purple rice", c: "#3b2140" },
];
const FLAVOURS = [
  { id: "pandan", en: "Pandan", zh: "班兰" }, { id: "noir", en: "Noir", zh: "墨玉" },
  { id: "calm", en: "Calm", zh: "清心" }, { id: "rose", en: "Rose", zh: "玫瑰" },
];

function StepPlay({ i, img, alt }: { i: number; img: string; alt: string }) {
  const [n, setN] = useState(0);                 // generic counter (puffs, ice, pops)
  const [fx, setFx] = useState<{ id: number; x: number; y: number }[]>([]);
  const [added, setAdded] = useState<string[]>([]);
  const [boil, setBoil] = useState(0);           // 0..1
  const [flav, setFlav] = useState<string | null>(null);
  const [sugar, setSugar] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const holdRef = useRef<number | null>(null);
  const mediaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => () => { if (holdRef.current) cancelAnimationFrame(holdRef.current); }, []);

  const burst = (x = 50, y = 50) => {
    const id = Date.now() + Math.random();
    setFx((f) => [...f, { id, x, y }]);
    setTimeout(() => setFx((f) => f.filter((p) => p.id !== id)), 1100);
  };
  const tapMedia = (e: React.MouseEvent<HTMLDivElement>) => {
    if (i !== 1) return;
    const r = e.currentTarget.getBoundingClientRect();
    burst(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
    setN((c) => c + 1);
  };
  const startHold = () => {
    if (boil >= 1) return;
    const tick = () => {
      setBoil((b) => {
        const nb = Math.min(1, b + 0.012);
        if (nb < 1) holdRef.current = requestAnimationFrame(tick); else holdRef.current = null;
        return nb;
      });
    };
    holdRef.current = requestAnimationFrame(tick);
  };
  const stopHold = () => { if (holdRef.current) { cancelAnimationFrame(holdRef.current); holdRef.current = null; } };

  return (
    <div className={`kplay kplay-${i}`}>
      <div className={`kplay-media ${i === 1 ? "is-tappable" : ""}`} ref={mediaRef} onClick={tapMedia}>
        <img className="kpano-photo" src={img} alt={alt} />
        {/* steam puffs: step 1 on tap, step 4 while boiling */}
        {(i === 0 || i === 3) && (
          <div className="kplay-steam" style={{ opacity: i === 0 ? Math.min(1, n * 0.35) : 0.25 + boil * 0.75 }} aria-hidden="true">
            <i /><i /><i /><i /><i />
          </div>
        )}
        {/* ice drops / confetti bursts */}
        {fx.map((p) => (
          <span key={p.id} className={i === 1 ? "kplay-ice" : "kplay-confetti"} style={{ left: p.x + "%", top: p.y + "%" }} aria-hidden="true">
            {i !== 1 && Array.from({ length: 12 }).map((_, k) => <b key={k} style={{ "--a": `${k * 30}deg` } as React.CSSProperties} />)}
          </span>
        ))}
        {/* prep: ingredients land in the frame */}
        {i === 2 && added.map((k, j) => {
          const it = PREP.find((p) => p.k === k)!;
          return <span key={k} className="kplay-drop" style={{ background: it.c, left: 30 + (j % 3) * 18 + "%", top: 55 + Math.floor(j / 3) * 14 + "%" }} aria-hidden="true" />;
        })}
        {/* fridge door */}
        {i === 6 && (
          <button type="button" className={`kplay-door ${open ? "is-open" : ""}`} onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }} aria-label={open ? "Close the fridge" : "Open the fridge"}>
            <span className="kplay-door-handle" /><span className="kplay-door-logo">小胶傲</span>
          </button>
        )}
        {/* seal: the gold lid */}
        {i === 5 && (
          <button type="button" className={`kplay-lid ${n % 2 ? "is-up" : ""}`} onClick={(e) => { e.stopPropagation(); popSound(); burst(50, 40); setN((c) => c + 1); }} aria-label="Twist the lid">
            <span className="kplay-lid-btn" />
          </button>
        )}
      </div>

      <div className="kplay-ctrl">
        {i === 0 && (
          <button type="button" className="kplay-btn" onClick={() => setN((c) => c + 1)}>
            {n === 0 ? "Turn up the heat · 开火" : n < 3 ? "More steam!" : "Perfectly steamed ✓"}
          </button>
        )}
        {i === 1 && <p className="kplay-hint">{n === 0 ? "Tap the bowl to drop in ice · 点一下加冰" : `${n} ice cube${n > 1 ? "s" : ""} in. Zero fishy taste ✓`}</p>}
        {i === 2 && (
          <>
            <p className="kplay-hint">{added.length < PREP.length ? `Tap to toss in the extras · ${added.length}/${PREP.length}` : "All prepped and soaking ✓"}</p>
            <div className="kplay-chips">
              {PREP.map((p) => (
                <button key={p.k} type="button" className="kplay-chip" disabled={added.includes(p.k)} onClick={() => setAdded((a) => [...a, p.k])}>
                  <i style={{ background: p.c }} />{p.en}
                </button>
              ))}
            </div>
          </>
        )}
        {i === 3 && (
          <div className="kplay-boil">
            <button type="button" className="kplay-btn" onPointerDown={startHold} onPointerUp={stopHold} onPointerLeave={stopHold} onPointerCancel={stopHold}
              onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); setBoil((b) => Math.min(1, b + 0.1)); } }}>
              {boil >= 1 ? "Silky and soft ✓" : "Hold to slow-stew · 按住慢炖"}
            </button>
            <div className="kplay-bar" role="progressbar" aria-valuemin={0} aria-valuemax={60} aria-valuenow={Math.round(boil * 60)}>
              <span style={{ width: boil * 100 + "%" }} />
            </div>
            <span className="kplay-min">{Math.round(boil * 60)} / 60 min</span>
          </div>
        )}
        {i === 4 && (
          <>
            <p className="kplay-hint">Make your jar · 选口味和糖度</p>
            <div className="kplay-chips">
              {FLAVOURS.map((f) => (
                <button key={f.id} type="button" className={`kplay-chip ${flav === f.id ? "is-on" : ""}`} onClick={() => setFlav(f.id)}>{f.en} {f.zh}</button>
              ))}
            </div>
            <div className="kplay-chips">
              {["Less sugar", "No sugar"].map((sg) => (
                <button key={sg} type="button" className={`kplay-chip ${sugar === sg ? "is-on" : ""}`} onClick={() => setSugar(sg)}>{sg}</button>
              ))}
            </div>
            {flav && sugar && (
              <a className="kplay-cta" href={`/product/${flav}`}>Get my {FLAVOURS.find((f) => f.id === flav)?.en}, {sugar.toLowerCase()} →</a>
            )}
          </>
        )}
        {i === 5 && <p className="kplay-hint">{n === 0 ? "Tap the gold lid: twist, listen… · 拧开听听" : "POP! That's your opening ceremony ✓"}</p>}
        {i === 6 && <p className="kplay-hint">{open ? "Keep at 0–4°C, enjoy within 6–7 days ✓" : "Tap the fridge door · 打开冰箱"}</p>}
      </div>
    </div>
  );
}
