"use client";

/* Immersive 3D JoyJar kitchen.
   three.js is loaded from a CDN at runtime (no build dependency).
   Inline it shows a slowly turning preview; "Step inside" opens a full-screen,
   fully interactive kitchen: orbit/zoom, fly to each of the 7 stations,
   drag jars, dates, lemons and ginger around the counter, open the fridge,
   lift the pot lid and pop jar lids. */

import React, { useEffect, useRef, useState } from "react";
import { PROCESS } from "@/lib/constants";

const THREE_SRC = "https://cdn.jsdelivr.net/npm/three@0.147.0/build/three.min.js";
const ORBIT_SRC = "https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/controls/OrbitControls.js";
const ROOM_SRC = "https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/environments/RoomEnvironment.js";
const RBOX_SRC = "https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/geometries/RoundedBoxGeometry.js";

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
    s.src = src;
    s.async = true;
    s.dataset.src = src;
    s.onload = () => { s.dataset.loaded = "1"; resolve(); };
    s.onerror = () => reject(new Error("load " + src));
    document.head.appendChild(s);
  });
}

function popSound() {
  try {
    const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(900, t);
    o.frequency.exponentialRampToValueAtTime(180, t + 0.09);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.45, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + 0.14);
    setTimeout(() => ctx.close(), 400);
  } catch {}
}

/* Station x positions along the counter; index = PROCESS step */
const STATION_X = [-5.2, -3.4, -1.6, 0.4, 2.3, 4.2, 6.9];

type Api = {
  flyTo: (i: number) => void;
  overview: () => void;
  setInteractive: (on: boolean) => void;
  resize: () => void;
};

export function KitchenWorld({ active, onPick, onFail }: {
  active: number; onPick: (i: number) => void; onFail: () => void;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const apiRef = useRef<Api | null>(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(active);

  // keep the step shown inside in sync with the outside panel while closed
  useEffect(() => { if (!open) setStep(active); }, [active, open]);

  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    (async () => {
      try {
        await loadScript(THREE_SRC);
        await loadScript(ORBIT_SRC);
        // nice-to-haves: nicer reflections + rounded edges (scene still works without them)
        await Promise.all([loadScript(ROOM_SRC).catch(() => {}), loadScript(RBOX_SRC).catch(() => {})]);
      } catch {
        if (!disposed) onFail();
        return;
      }
      const THREE = (window as any).THREE;
      if (disposed || !THREE || !THREE.OrbitControls || !hostRef.current) { if (!disposed) onFail(); return; }
      try {
        cleanup = buildScene(THREE, hostRef.current, apiRef, (i) => { setStep(i); pickRef.current(i); });
        setReady(true);
      } catch {
        onFail();
      }
    })();
    return () => { disposed = true; cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // open / close full-screen mode
  useEffect(() => {
    const api = apiRef.current;
    document.body.style.overflow = open ? "hidden" : "";
    if (!api) return;
    api.setInteractive(open);
    requestAnimationFrame(() => api.resize());
    if (open) api.flyTo(step); else api.overview();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    if (open) window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, ready]);

  const go = (i: number) => {
    const n = PROCESS.length;
    const k = ((i % n) + n) % n;
    setStep(k);
    pickRef.current(k);
    apiRef.current?.flyTo(k);
  };
  const s = PROCESS[step];

  return (
    <div className={`kworld ${open ? "is-open" : ""}`} data-nofish="1">
      <div className="kworld-canvas" ref={hostRef} />
      {!ready && <div className="kworld-loading">Warming up the kitchen…</div>}

      {ready && !open && (
        <button type="button" className="kworld-enter" onClick={() => setOpen(true)}>
          <span className="kworld-enter-big">Step inside</span>
          <span>our 3D kitchen · 走进厨房</span>
        </button>
      )}

      {open && (
        <>
          <button type="button" className="kworld-close" onClick={() => setOpen(false)} aria-label="Leave the kitchen">✕</button>
          <p className="kworld-help">Drag to look around · pinch or scroll to zoom · drag the jars, dates, lemons and ginger · tap the fridge, pot lid and jars</p>
          <div className="kworld-card" aria-live="polite">
            <div className="kworld-card-top">
              <span className="kworld-num">{String(step + 1).padStart(2, "0")} / {String(PROCESS.length).padStart(2, "0")}</span>
              <span className="kworld-time">{s.time}</span>
            </div>
            <h3>{s.en} <span>{s.zh}</span></h3>
            <p>{s.text}</p>
            <p className="kworld-zh">{s.textZh}</p>
            <div className="kworld-nav">
              <button type="button" onClick={() => go(step - 1)} aria-label="Previous step">‹</button>
              <button type="button" className="kworld-all" onClick={() => apiRef.current?.overview()}>Whole kitchen</button>
              <button type="button" onClick={() => go(step + 1)} aria-label="Next step">›</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Scene                                                               */
/* ------------------------------------------------------------------ */
function buildScene(THREE: any, host: HTMLDivElement, apiRef: React.MutableRefObject<Api | null>, onStation: (i: number) => void) {
  const C = {
    milk: 0xf7f0e3, milk2: 0xefe4d0, pandan: 0x0b4a29, pandanLight: 0x3f7a4c, chili: 0xc8340f,
    yolk: 0xf5b21b, rose: 0xf3a6be, gold: 0xc99a3b, tile: 0xb5532f, wood: 0xc79a6b, woodDark: 0x8a5a36,
    ink: 0x2c2823, steel: 0xc9c6bf, glass: 0xdfeee8, pudding: 0xf1ead8, date: 0x8e1f16, ginger: 0xd9b26a,
  };

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.physicallyCorrectLights = false;
  host.appendChild(renderer.domElement);
  renderer.domElement.style.display = "block";

  const scene = new THREE.Scene();
  if (THREE.RoomEnvironment) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  }
  scene.background = new THREE.Color(0xf3e6cc);
  scene.fog = new THREE.Fog(0xf3e6cc, 18, 34);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  const OVER_POS = new THREE.Vector3(0.6, 4.6, 10.5);
  const OVER_TGT = new THREE.Vector3(0.8, 1.2, -1.2);
  camera.position.copy(OVER_POS);

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.target.copy(OVER_TGT);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 2.2;
  controls.maxDistance = 14;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = Math.PI / 2.05;
  controls.minAzimuthAngle = -1.05;
  controls.maxAzimuthAngle = 1.05;
  controls.enablePan = false;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.5;
  controls.enabled = false;

  /* ---------- lights ---------- */
  scene.add(new THREE.HemisphereLight(0xfff4dc, 0x8a6a4a, THREE.RoomEnvironment ? 0.35 : 0.75));
  const sun = new THREE.DirectionalLight(0xffe2b0, 1.15);
  sun.position.set(-5, 9, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 4;
  sun.shadow.camera.left = -10; sun.shadow.camera.right = 10;
  sun.shadow.camera.top = 8; sun.shadow.camera.bottom = -6;
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  const warm = new THREE.PointLight(0xffb867, 0.5, 14);
  warm.position.set(0.5, 4, -0.5);
  scene.add(warm);

  const mat = (color: number, extra: any = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0, ...extra });
  const RB = THREE.RoundedBoxGeometry;
  const rbox = (w: number, h: number, d: number, r = 0.06) => (RB ? new RB(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d));
  const add = (geo: any, m: any, x: number, y: number, z: number, parent: any = scene) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  /* ---------- room ---------- */
  const floorTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const g = c.getContext("2d")!;
    g.fillStyle = "#c79a6b"; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? "#be9062" : "#cda274";
      g.fillRect(0, i * 32, 256, 31);
      g.fillStyle = "rgba(90,55,30,.25)"; g.fillRect(0, i * 32 + 31, 256, 1);
      g.fillRect((i * 97) % 256, i * 32, 1, 32);
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); t.encoding = THREE.sRGBEncoding;
    return t;
  })();
  const floor = add(new THREE.PlaneGeometry(30, 20), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 }), 0, 0, 2);
  floor.rotation.x = -Math.PI / 2; floor.castShadow = false;

  const wall = add(new THREE.PlaneGeometry(30, 9), mat(C.milk, { roughness: 0.95 }), 0, 4.5, -3);
  wall.castShadow = false;
  const side = add(new THREE.PlaneGeometry(14, 9), mat(0xf1e3ca, { roughness: 0.95 }), -9, 4.5, 2);
  side.rotation.y = Math.PI / 2; side.castShadow = false;

  // terracotta tile backsplash
  const tileTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d")!;
    g.fillStyle = "#f2e7d4"; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      g.fillStyle = (x + y) % 2 ? "#b5532f" : "#c86a3f";
      g.fillRect(x * 32 + 2, y * 32 + 2, 28, 28);
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(16, 1.2); t.encoding = THREE.sRGBEncoding;
    return t;
  })();
  const splash = add(new THREE.PlaneGeometry(16, 1.6), new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.6 }), -0.4, 1.95, -2.98);
  splash.castShadow = false;

  // window with sunny light
  const win = add(new THREE.PlaneGeometry(3.2, 2), new THREE.MeshBasicMaterial({ color: 0xffe7a8 }), -2.2, 4.3, -2.97);
  win.castShadow = false;
  const frameM = mat(C.pandan);
  add(new THREE.BoxGeometry(3.4, 0.12, 0.1), frameM, -2.2, 5.33, -2.94);
  add(new THREE.BoxGeometry(3.4, 0.12, 0.1), frameM, -2.2, 3.27, -2.94);
  add(new THREE.BoxGeometry(0.12, 2.1, 0.1), frameM, -3.86, 4.3, -2.94);
  add(new THREE.BoxGeometry(0.12, 2.1, 0.1), frameM, -0.54, 4.3, -2.94);
  add(new THREE.BoxGeometry(0.08, 2.0, 0.08), frameM, -2.2, 4.3, -2.93);

  // shelf with jars on the wall
  add(new THREE.BoxGeometry(3.4, 0.1, 0.5), mat(C.woodDark), 3.2, 3.9, -2.75);

  // pendant lamps over the counter
  [-3.2, 0.4, 4.0].forEach((x) => {
    add(new THREE.CylinderGeometry(0.012, 0.012, 1.6, 6), mat(C.ink), x, 5.7, -1.7);
    const shade = add(new THREE.ConeGeometry(0.42, 0.42, 32, 1, true), mat(C.yolk, { roughness: 0.4, side: THREE.DoubleSide }), x, 4.75, -1.7);
    shade.castShadow = false;
    const bulb = add(new THREE.SphereGeometry(0.1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff1c9 }), x, 4.58, -1.7);
    bulb.castShadow = false;
    const pl = new THREE.PointLight(0xffd59a, 0.35, 5);
    pl.position.set(x, 4.4, -1.7);
    scene.add(pl);
  });
  // potted plant in the corner
  add(new THREE.CylinderGeometry(0.38, 0.3, 0.7, 28), mat(C.tile, { roughness: 0.8 }), -7.6, 0.35, -2.0);
  for (let i = 0; i < 9; i++) {
    const lf = add(new THREE.SphereGeometry(0.32, 14, 10).scale(0.45, 1.3, 0.12), mat(i % 2 ? 0x3f7a4c : 0x2f6a3e, { roughness: 0.6 }), -7.6 + Math.cos(i * 0.7) * 0.22, 1.05 + (i % 3) * 0.18, -2.0 + Math.sin(i * 0.7) * 0.22);
    lf.rotation.set(Math.sin(i) * 0.6, i * 0.7, Math.cos(i) * 0.5);
  }

  /* ---------- counter ---------- */
  const TOP = 1.0;
  add(rbox(13.2, 0.95, 1.5, 0.05), mat(C.pandan, { roughness: 0.45 }), -0.4, 0.475, -2.1);
  add(rbox(13.4, 0.1, 1.65, 0.04), mat(0xf4ece0, { roughness: 0.22, metalness: 0.02 }), -0.4, TOP - 0.02, -2.08);
  for (let i = 0; i < 7; i++) {
    add(rbox(1.7, 0.75, 0.05, 0.02), mat(C.pandanLight, { roughness: 0.4 }), -6.2 + i * 1.93, 0.5, -1.33);
    add(new THREE.BoxGeometry(0.5, 0.06, 0.06), mat(C.gold, { metalness: 0.7, roughness: 0.3 }), -6.2 + i * 1.93, 0.78, -1.29);
  }

  /* ---------- interactivity registries ---------- */
  const stationOf = new Map<any, number>();
  const draggables: any[] = [];
  const clickers: any[] = [];
  const tagStation = (obj: any, i: number) => { obj.traverse((o: any) => { if (o.isMesh) { stationOf.set(o, i); clickers.push(o); } }); };

  /* ---------- 1 · Steam: stove + bamboo steamer ---------- */
  const stoveM = mat(C.ink, { roughness: 0.5 });
  const g1 = new THREE.Group(); scene.add(g1);
  add(new THREE.BoxGeometry(1.5, 0.08, 1.1), stoveM, STATION_X[0], TOP + 0.04, -2.05, g1);
  const bamboo = mat(0xd8b27a, { roughness: 0.9 });
  add(new THREE.CylinderGeometry(0.55, 0.55, 0.32, 32), bamboo, STATION_X[0], TOP + 0.26, -2.05, g1);
  add(new THREE.CylinderGeometry(0.55, 0.55, 0.3, 32), bamboo, STATION_X[0], TOP + 0.58, -2.05, g1);
  add(new THREE.CylinderGeometry(0.2, 0.58, 0.18, 32), bamboo, STATION_X[0], TOP + 0.82, -2.05, g1);
  tagStation(g1, 0);

  /* ---------- 2 · Soak: glass bowl, ice, lemons ---------- */
  const g2 = new THREE.Group(); scene.add(g2);
  const bowl = add(new THREE.CylinderGeometry(0.62, 0.45, 0.45, 40, 1, true), new THREE.MeshStandardMaterial({ color: C.glass, transparent: true, opacity: 0.45, roughness: 0.1, side: THREE.DoubleSide }), STATION_X[1], TOP + 0.23, -2.0, g2);
  bowl.castShadow = false;
  const water = add(new THREE.CircleGeometry(0.58, 40), new THREE.MeshStandardMaterial({ color: 0xbfe3d8, transparent: true, opacity: 0.6, roughness: 0.05 }), STATION_X[1], TOP + 0.36, -2.0, g2);
  water.rotation.x = -Math.PI / 2;
  for (let i = 0; i < 5; i++) {
    const ice = add(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, roughness: 0.05 }), STATION_X[1] - 0.3 + i * 0.15, TOP + 0.38, -2.05 + (i % 2) * 0.2, g2);
    ice.rotation.set(i, i * 0.7, 0);
  }
  tagStation(g2, 1);

  /* ---------- 3 · Prep: board, knife, ginger ---------- */
  const g3 = new THREE.Group(); scene.add(g3);
  add(new THREE.BoxGeometry(1.4, 0.08, 0.9), mat(0xd9a86c, { roughness: 0.8 }), STATION_X[2], TOP + 0.04, -2.0, g3);
  add(new THREE.BoxGeometry(0.7, 0.02, 0.12), mat(C.steel, { metalness: 0.8, roughness: 0.25 }), STATION_X[2] + 0.2, TOP + 0.1, -1.85, g3);
  add(new THREE.BoxGeometry(0.3, 0.06, 0.09), mat(C.ink), STATION_X[2] - 0.28, TOP + 0.11, -1.85, g3);
  tagStation(g3, 2);

  /* ---------- 4 · Stew: double-boil pot with lid ---------- */
  const g4 = new THREE.Group(); scene.add(g4);
  add(new THREE.BoxGeometry(1.5, 0.08, 1.1), stoveM, STATION_X[3], TOP + 0.04, -2.05, g4);
  add(new THREE.CylinderGeometry(0.6, 0.55, 0.8, 40), mat(C.chili, { roughness: 0.35, metalness: 0.1 }), STATION_X[3], TOP + 0.48, -2.05, g4);
  add(new THREE.TorusGeometry(0.58, 0.04, 8, 40), mat(C.chili, { roughness: 0.35 }), STATION_X[3], TOP + 0.88, -2.05, g4).rotation.x = Math.PI / 2;
  const lid = new THREE.Group();
  lid.position.set(STATION_X[3], TOP + 0.9, -2.05);
  add(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 40), mat(C.chili, { roughness: 0.35 }), 0, 0, 0, lid);
  add(new THREE.SphereGeometry(0.09, 16, 12), mat(C.gold, { metalness: 0.7, roughness: 0.3 }), 0, 0.08, 0, lid);
  g4.add(lid);
  lid.traverse((o: any) => { if (o.isMesh) o.userData.toggle = "lid"; });
  tagStation(g4, 3);

  /* ---------- 5 · Finish: milk bottle, pandan leaves, coconut sugar ---------- */
  const g5 = new THREE.Group(); scene.add(g5);
  add(new THREE.CylinderGeometry(0.2, 0.22, 0.75, 24), mat(0xffffff, { roughness: 0.3 }), STATION_X[4] - 0.35, TOP + 0.38, -2.15, g5);
  add(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 16), mat(C.pandan), STATION_X[4] - 0.35, TOP + 0.83, -2.15, g5);
  for (let i = 0; i < 5; i++) {
    const leaf = add(new THREE.BoxGeometry(0.9, 0.01, 0.09), mat(0x4f8f3a, { roughness: 0.6 }), STATION_X[4] + 0.35, TOP + 0.02 + i * 0.012, -2.0 + i * 0.06, g5);
    leaf.rotation.y = -0.3 + i * 0.14;
  }
  add(new THREE.CylinderGeometry(0.28, 0.24, 0.22, 24), mat(0x8a5a36, { roughness: 0.8 }), STATION_X[4] + 0.2, TOP + 0.11, -2.5, g5);
  tagStation(g5, 4);

  /* ---------- 6 · Seal: tray of finished jars (draggable, poppable) ---------- */
  const g6 = new THREE.Group(); scene.add(g6);
  add(new THREE.BoxGeometry(1.6, 0.05, 1.0), mat(C.gold, { metalness: 0.5, roughness: 0.35 }), STATION_X[5], TOP + 0.03, -2.05, g6);
  tagStation(g6, 5);

  const linenTex = (flower: string) => {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d")!;
    g.fillStyle = "#efe6d4"; g.fillRect(0, 0, 64, 64);
    g.fillStyle = flower;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc((i * 23) % 64, (i * 37) % 64, 4, 0, Math.PI * 2); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    return t;
  };
  const makeJar = (x: number, z: number, filling: number, flower: string) => {
    const jar = new THREE.Group();
    jar.position.set(x, TOP + 0.06, z);
    const body = add(new THREE.CylinderGeometry(0.22, 0.22, 0.34, 40), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.05 }), 0, 0.17, 0, jar);
    body.castShadow = true;
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.26, 28), mat(filling, { roughness: 0.5 }), 0, 0.14, 0, jar);
    const cap = new THREE.Group(); cap.position.y = 0.35; jar.add(cap);
    add(new THREE.CylinderGeometry(0.235, 0.235, 0.06, 28), mat(C.gold, { metalness: 0.75, roughness: 0.3 }), 0, 0, 0, cap);
    const cloth = add(new THREE.CylinderGeometry(0.25, 0.3, 0.1, 10, 1, true), new THREE.MeshStandardMaterial({ map: linenTex(flower), side: THREE.DoubleSide, roughness: 0.95 }), 0, -0.02, 0, cap);
    cloth.rotation.y = 0.3;
    jar.userData.cap = cap;
    jar.userData.lift = 0.06;
    jar.userData.home = jar.position.clone();
    scene.add(jar);
    draggables.push(jar);
    return jar;
  };
  makeJar(STATION_X[5] - 0.45, -2.25, 0xdcebc4, "#2f8f4f");
  makeJar(STATION_X[5] + 0.05, -2.25, 0xd8cde3, "#c8340f");
  makeJar(STATION_X[5] + 0.55, -2.25, 0xe3eac4, "#2f8f4f");
  makeJar(STATION_X[5] - 0.2, -1.8, 0xf8cdd8, "#c8340f");
  makeJar(STATION_X[5] + 0.3, -1.8, 0xdcebc4, "#2f8f4f");

  /* ---------- draggable ingredients ---------- */
  const makeLoose = (geo: any, color: number, x: number, z: number, lift: number, extra: any = {}) => {
    const g = new THREE.Group();
    g.position.set(x, TOP + lift, z);
    const m = add(geo, mat(color, extra), 0, 0, 0, g);
    m.rotation.set(Math.random(), Math.random(), Math.random());
    g.userData.lift = lift;
    g.userData.home = g.position.clone();
    scene.add(g);
    draggables.push(g);
    return g;
  };
  // red dates near the prep board
  for (let i = 0; i < 5; i++) makeLoose(new THREE.SphereGeometry(0.09, 14, 10).scale(1, 1.35, 1), C.date, STATION_X[2] - 0.4 + i * 0.16, -1.55, 0.1, { roughness: 0.45 });
  // lemons by the soak bowl
  for (let i = 0; i < 2; i++) makeLoose(new THREE.SphereGeometry(0.14, 18, 14).scale(1.25, 1, 1), C.yolk, STATION_X[1] + 0.75, -1.7 - i * 0.3, 0.14, { roughness: 0.55 });
  // ginger on the board
  makeLoose(new THREE.DodecahedronGeometry(0.16, 0).scale(1.6, 0.8, 1), C.ginger, STATION_X[2] - 0.2, -2.15, 0.16, { roughness: 0.9 });

  /* ---------- 7 · Fridge with opening door ---------- */
  const fx = STATION_X[6];
  const fridge = new THREE.Group(); scene.add(fridge);
  // open-front cabinet: back, sides, top, bottom (so the inside is really visible)
  const shellM = mat(0xece7dd, { roughness: 0.28, metalness: 0.05 });
  const innerM = mat(0xf7fbfa, { roughness: 0.35 });
  const FW = 1.6, FH = 3.4, FD = 1.3, FZ = -2.1;
  add(new THREE.BoxGeometry(FW, FH, 0.08), shellM, fx, FH / 2, FZ - FD / 2 + 0.04, fridge);          // back
  add(new THREE.BoxGeometry(0.08, FH, FD), shellM, fx - FW / 2 + 0.04, FH / 2, FZ, fridge);          // left
  add(new THREE.BoxGeometry(0.08, FH, FD), shellM, fx + FW / 2 - 0.04, FH / 2, FZ, fridge);          // right
  add(new THREE.BoxGeometry(FW, 0.1, FD), shellM, fx, FH - 0.05, FZ, fridge);                        // top
  add(new THREE.BoxGeometry(FW, 0.25, FD), shellM, fx, 0.125, FZ, fridge);                           // bottom
  add(new THREE.PlaneGeometry(FW - 0.16, FH - 0.36), innerM, fx, FH / 2 + 0.06, FZ - FD / 2 + 0.085, fridge); // white liner
  const shelfM = new THREE.MeshPhysicalMaterial({ color: 0xe6f4f5, transparent: true, opacity: 0.55, roughness: 0.05, clearcoat: 1 });
  const SHELVES = [0.85, 1.6, 2.35];
  SHELVES.forEach((y) => add(new THREE.BoxGeometry(FW - 0.16, 0.03, FD - 0.12), shelfM, fx, y, FZ + 0.02, fridge));
  const glow = new THREE.PointLight(0xe8f6ff, 0, 3.2);
  glow.position.set(fx, 2.9, FZ + 0.2);
  scene.add(glow);
  // fully stocked: JoyJar jars on every shelf + milk and lemons
  const fillCols = [0xcfe5bd, 0xd8cde3, 0xe3eac4, 0xf8cdd8];
  SHELVES.forEach((y, row) => {
    for (let k = 0; k < 4; k++) {
      const j = new THREE.Group(); j.position.set(fx - 0.5 + k * 0.33, y + 0.015, FZ + (k % 2 ? 0.12 : -0.12));
      add(new THREE.CylinderGeometry(0.13, 0.13, 0.24, 24), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, roughness: 0.05, clearcoat: 1 }), 0, 0.12, 0, j);
      add(new THREE.CylinderGeometry(0.118, 0.118, 0.19, 24), mat(fillCols[(k + row) % 4], { roughness: 0.45 }), 0, 0.1, 0, j);
      add(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 24), mat(C.gold, { metalness: 0.8, roughness: 0.25 }), 0, 0.265, 0, j);
      fridge.add(j);
    }
  });
  add(new THREE.CylinderGeometry(0.11, 0.12, 0.5, 20), mat(0xffffff, { roughness: 0.25 }), fx + 0.52, 0.25 + 0.25, FZ + 0.25, fridge);
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 16), mat(C.pandan), fx + 0.52, 0.8, FZ + 0.25, fridge);
  for (let k = 0; k < 3; k++) add(new THREE.SphereGeometry(0.1, 16, 12).scale(1.25, 1, 1), mat(C.yolk, { roughness: 0.5 }), fx - 0.45 + k * 0.22, 0.36, FZ + 0.2, fridge);
  const door = new THREE.Group();
  door.position.set(fx + 0.8, 1.7, FZ + FD / 2 + 0.06); // hinge on the right edge
  const doorMesh = add(rbox(1.6, 3.4, 0.1, 0.04), mat(0xf1ece2, { roughness: 0.25, metalness: 0.05 }), -0.8, 0, 0, door);
  add(new THREE.PlaneGeometry(1.4, 3.1), mat(0xf7fbfa, { roughness: 0.4 }), -0.8, 0, -0.051, door).rotation.y = Math.PI;
  add(new THREE.BoxGeometry(0.06, 1.1, 0.08), mat(C.gold, { metalness: 0.75, roughness: 0.3 }), -1.45, 0.3, 0.09, door);
  add(new THREE.CircleGeometry(0.28, 24), mat(C.chili), -0.8, 0.8, 0.06, door);
  scene.add(door);
  door.traverse((o: any) => { if (o.isMesh) o.userData.toggle = "fridge"; });
  tagStation(fridge, 6);
  doorMesh.userData.toggle = "fridge";
  door.traverse((o: any) => { if (o.isMesh) { stationOf.set(o, 6); clickers.push(o); } });

  /* ---------- floating numbered hotspots ---------- */
  const hotspots: any[] = [];
  STATION_X.forEach((x, i) => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d")!;
    g.fillStyle = "#2c2823"; g.beginPath(); g.arc(68, 68, 54, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#c8340f"; g.beginPath(); g.arc(62, 62, 54, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fdf1dc"; g.font = "bold 56px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(String(i + 1), 62, 66);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false }));
    sp.scale.set(0.55, 0.55, 0.55);
    sp.position.set(x, i === 6 ? 3.85 : 2.35, -1.6);
    sp.renderOrder = 10;
    sp.userData.baseY = sp.position.y;
    scene.add(sp);
    stationOf.set(sp, i);
    clickers.push(sp);
    hotspots.push(sp);
  });

  /* ---------- steam particles ---------- */
  const steamM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false });
  const steam: any[] = [];
  const sources = [[STATION_X[0], TOP + 0.95, -2.05], [STATION_X[3], TOP + 1.0, -2.05]];
  for (let i = 0; i < 26; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), steamM.clone());
    const src = sources[i % 2];
    p.userData = { src, t: Math.random() };
    scene.add(p);
    steam.push(p);
  }

  /* ---------- camera flights ---------- */
  const fly = { on: false, pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
  const flyTo = (i: number) => {
    const x = STATION_X[i];
    if (i === 6) { fly.pos.set(x - 1.6, 2.6, 3.4); fly.tgt.set(x, 1.8, -2.0); }
    else { fly.pos.set(x + 0.4, 2.55, 1.9); fly.tgt.set(x, TOP + 0.35, -2.0); }
    fly.on = true;
    controls.autoRotate = false;
  };
  const overview = () => { fly.pos.copy(OVER_POS); fly.tgt.copy(OVER_TGT); fly.on = true; };

  /* ---------- toggles ---------- */
  const state = { fridgeOpen: false, lidUp: false };
  const toggle = (what: string) => {
    if (what === "fridge") state.fridgeOpen = !state.fridgeOpen;
    if (what === "lid") state.lidUp = !state.lidUp;
  };

  /* ---------- pointer: drag, click ---------- */
  let interactive = false;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  let dragObj: any = null;
  let downAt: { x: number; y: number } | null = null;
  let downHit: any = null;
  const dragOffset = new THREE.Vector3();

  const setNdc = (e: PointerEvent) => {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    ray.setFromCamera(ndc, camera);
  };
  const rootDraggable = (o: any) => { let p = o; while (p) { if (draggables.includes(p)) return p; p = p.parent; } return null; };

  const onDown = (e: PointerEvent) => {
    if (!interactive) return;
    setNdc(e);
    downAt = { x: e.clientX, y: e.clientY };
    const hits = ray.intersectObjects([...draggables, ...clickers], true);
    downHit = hits[0]?.object || null;
    const d = downHit ? rootDraggable(downHit) : null;
    if (d) {
      dragObj = d;
      controls.enabled = false;
      plane.constant = -(TOP + d.userData.lift);
      if (ray.ray.intersectPlane(plane, hit)) dragOffset.copy(d.position).sub(hit);
      renderer.domElement.setPointerCapture?.(e.pointerId);
    }
  };
  const onMove = (e: PointerEvent) => {
    setNdc(e);
    if (dragObj) {
      if (ray.ray.intersectPlane(plane, hit)) {
        const nx = Math.max(-6.8, Math.min(5.6, hit.x + dragOffset.x));
        const nz = Math.max(-2.75, Math.min(-1.45, hit.z + dragOffset.z));
        dragObj.userData.goal = new THREE.Vector3(nx, TOP + dragObj.userData.lift + 0.18, nz);
      }
      return;
    }
    if (!interactive) return;
    const over = ray.intersectObjects([...draggables, ...clickers], true)[0];
    renderer.domElement.style.cursor = over ? (rootDraggable(over.object) ? "grab" : "pointer") : "";
  };
  const onUp = (e: PointerEvent) => {
    const moved = downAt ? Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) : 99;
    if (dragObj) {
      const d = dragObj;
      d.userData.goal = new THREE.Vector3(d.userData.goal ? d.userData.goal.x : d.position.x, TOP + d.userData.lift, d.userData.goal ? d.userData.goal.z : d.position.z);
      d.userData.bounce = 1;
      if (moved < 6 && d.userData.cap) { d.userData.pop = 1; popSound(); }
      dragObj = null;
      controls.enabled = interactive;
    } else if (interactive && moved < 6 && downHit) {
      if (downHit.userData.toggle) toggle(downHit.userData.toggle);
      const i = stationOf.get(downHit);
      if (i !== undefined) { flyTo(i); onStation(i); }
    }
    downAt = null; downHit = null;
  };
  const el = renderer.domElement;
  el.addEventListener("pointerdown", onDown);
  el.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);

  /* ---------- size ---------- */
  const resize = () => {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = w + "px";
    renderer.domElement.style.height = h + "px";
    camera.aspect = w / h;
    camera.fov = w < 600 ? 55 : 42;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  /* ---------- run only when visible ---------- */
  let visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.01 });
  io.observe(host);

  const clock = new THREE.Clock();
  let raf = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (!visible && !interactive) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    if (fly.on) {
      camera.position.lerp(fly.pos, 0.07);
      controls.target.lerp(fly.tgt, 0.07);
      if (camera.position.distanceTo(fly.pos) < 0.02) fly.on = false;
    }
    controls.update();

    // fridge door + light
    const goalDoor = state.fridgeOpen ? 1.9 : 0;
    door.rotation.y += (goalDoor - door.rotation.y) * 0.1;
    glow.intensity += ((state.fridgeOpen ? 1.2 : 0) - glow.intensity) * 0.1;
    // pot lid
    const goalLid = state.lidUp ? 0.55 : 0;
    lid.position.y += ((TOP + 0.9 + goalLid) - lid.position.y) * 0.12;
    lid.rotation.z += ((state.lidUp ? 0.35 : 0) - lid.rotation.z) * 0.12;

    // draggables glide + bounce + jar pops
    draggables.forEach((d) => {
      const goal = d.userData.goal;
      if (goal) { d.position.lerp(goal, 0.25); if (d !== dragObj && d.position.distanceTo(goal) < 0.002) d.userData.goal = null; }
      if (d.userData.bounce) {
        d.userData.bounce = Math.max(0, d.userData.bounce - dt * 2.5);
        const b = d.userData.bounce;
        d.scale.set(1 + Math.sin(b * 12) * 0.08 * b, 1 - Math.sin(b * 12) * 0.1 * b, 1 + Math.sin(b * 12) * 0.08 * b);
      }
      if (d.userData.cap) {
        const p = d.userData.pop || 0;
        d.userData.cap.position.y = 0.35 + Math.sin(p * Math.PI) * 0.35;
        d.userData.cap.rotation.y += p * 0.3;
        if (p > 0) d.userData.pop = Math.max(0, p - dt * 2.2);
      }
    });

    // hotspots bob
    hotspots.forEach((h, i) => { h.position.y = h.userData.baseY + Math.sin(t * 2 + i) * 0.06; });

    // steam
    steam.forEach((p) => {
      p.userData.t += dt * 0.35;
      if (p.userData.t > 1) p.userData.t = 0;
      const k = p.userData.t;
      const [sx, sy, sz] = p.userData.src;
      const lidBoost = p.userData.src[0] === STATION_X[3] ? (state.lidUp ? 1.4 : 0.5) : 1;
      p.position.set(sx + Math.sin(k * 6 + sx) * 0.18, sy + k * 1.6, sz + Math.cos(k * 5) * 0.1);
      p.scale.setScalar(0.6 + k * 2.2);
      p.material.opacity = (1 - k) * 0.42 * lidBoost;
    });

    renderer.render(scene, camera);
  };
  loop();

  apiRef.current = {
    flyTo,
    overview,
    resize,
    setInteractive: (on: boolean) => {
      interactive = on;
      controls.enabled = on;
      controls.autoRotate = !on;
      el.style.touchAction = on ? "none" : "pan-y";
      if (!on) { state.fridgeOpen = false; state.lidUp = false; el.style.cursor = ""; }
    },
  };
  el.style.touchAction = "pan-y";

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    el.removeEventListener("pointerdown", onDown);
    el.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    controls.dispose();
    scene.traverse((o: any) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach((m: any) => { if (m.map) m.map.dispose(); m.dispose(); });
      }
    });
    renderer.dispose();
    if (el.parentNode) el.parentNode.removeChild(el);
    apiRef.current = null;
  };
}
