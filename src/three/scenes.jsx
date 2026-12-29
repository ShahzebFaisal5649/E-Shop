import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { coloursFor } from "../../server/options.js";
import { contactShadow, createStage, disposeTree, hasModel, loadModel, texture, turnable } from "./studio.js";

// Draws nothing but the fallback when WebGL is missing or a model cannot be read.
function useScene(build, deps) {
  const ref = useRef(null);
  const [state, setState] = useState("loading");
  useEffect(() => {
    let cleanup, live = true;
    setState("loading");
    // Models and lighting are only fetched once the view is about to be seen.
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watch.disconnect();
      try { cleanup = build(ref.current, (s) => live && setState(s)); }
      catch (e) { console.warn("3D view unavailable:", e.message); setState("failed"); }
    }, { rootMargin: "250px" });
    watch.observe(ref.current);
    return () => { live = false; watch.disconnect(); cleanup?.(); };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return [ref, state];
}

const ease = (from, to, dt, still, speed = 5) => (still ? to : from + (to - from) * Math.min(1, dt * speed));

function sunlight(scene, size = 5) {
  const sun = new THREE.DirectionalLight(0xfff0dd, 1.5);
  sun.position.set(-4, 7, 4.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size });
  scene.add(sun);
}

const oak = (repeat, roughness = 1) => new THREE.MeshStandardMaterial({
  map: texture("/textures/oak_diff.jpg", { repeat, color: true }),
  normalMap: texture("/textures/oak_nor.jpg", { repeat }),
  roughnessMap: texture("/textures/oak_rough.jpg", { repeat }), roughness,
});

// A round oak display table with its top at y = 0.
function table(scene, radius = 2.1) {
  const top = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.2, 96), [oak([6, 0.25]), oak([1.6, 1.6], 0.9), oak([1.6, 1.6])]);
  top.position.y = -0.1;
  top.receiveShadow = top.castShadow = true;
  scene.add(top);
  return top;
}

const colourIndex = (model, name) => coloursFor(model).find((c) => c.name === name)?.variant;
async function paint(object, model, name) {
  const index = colourIndex(model, name);
  if (index !== undefined) await object.userData.setVariant(index);
}

// The home page still life: one product at a time on an oak table, turning gently.
export function Showroom({ items, active, fallback }) {
  const view = useRef({ active, yaw: 0 });
  const [ref, state] = useScene((el, report) => {
    const cache = new Map(), pending = new Map();
    let shown = null, next = null, t = 1, stage, shadow;
    stage = createStage(el, {
      fov: 24,
      onResize: (camera) => {
        const tan = Math.tan((camera.fov * Math.PI) / 360);
        const d = Math.max(4.5 / (2 * tan), 4.8 / (2 * tan * camera.aspect));
        camera.position.set(0, 1 + d * 0.3, d * 0.96);
        camera.lookAt(0, 1, 0);
      },
      onFrame: ({ dt, time, still }) => {
        const v = view.current, item = items[v.active];
        const wanted = cache.get(item.id);
        if (wanted && wanted !== shown && next !== wanted) { next = wanted; t = still || !shown ? 1 : 0; }
        if (next) {
          // The old product leaves to one side as the new one arrives from the other.
          t = Math.min(1, t + dt * 1.9);
          const k = 1 - (1 - t) ** 3;
          next.visible = true;
          next.position.x = (1 - k) * 1.6; next.scale.setScalar(0.75 + 0.25 * k);
          if (shown) { shown.position.x = -k * 2.4; shown.scale.setScalar(1 - k); }
          if (t >= 1) { if (shown) shown.visible = false; shown = next; next = null; }
        }
        const current = next || shown;
        if (current) current.rotation.y = v.yaw + (still ? 0 : Math.sin(time * 0.35) * 0.5);
        if (current) shadow.update([tabletop]);
      },
    });
    const tabletop = table(stage.scene);
    sunlight(stage.scene);
    shadow = contactShadow(stage.renderer, stage.scene, { width: 4.5, height: 1.2, blur: 2.4, opacity: 0.6 });
    turnable(stage.canvas, (dx) => { view.current.yaw += dx; stage.wake(); }, "3D view of the featured product. Drag or use the arrow keys to turn it.");

    view.current.load = async (index) => {
      const item = items[index];
      // The request is remembered, so two calls for the same product add it once.
      if (!pending.has(item.id)) {
        pending.set(item.id, loadModel(item.model).then((model) => {
          model.visible = false;
          cache.set(item.id, model);
          stage.scene.add(model);
        }));
      }
      await pending.get(item.id);
      stage.wake();
    };
    Promise.all([stage.lit, view.current.load(view.current.active)])
      .then(() => { stage.start(); report("ready"); })
      .catch((e) => { console.warn("3D view unavailable:", e.message); report("failed"); });
    return () => { shadow.dispose(); stage.dispose(); };
  }, [items.map((i) => i.id).join()]);

  useEffect(() => {
    view.current.active = active; view.current.yaw = 0;
    view.current.load?.(active).catch(() => {});
  }, [active]);

  return (
    <div className="canvas stage" ref={ref}>
      {state === "loading" && <div className="loading" role="status"><span />Setting up the display</div>}
      {state === "failed" && fallback}
    </div>
  );
}

export function ProductViewer({ model, colour, fallback }) {
  const view = useRef({ yaw: 0, pitch: 0.28, zoom: 1, colour });
  const [ref, state] = useScene((el, report) => {
    let distance = 10, object, shadow, height = 2;
    const stage = createStage(el, {
      fov: 24,
      onResize: (camera) => {
        const tan = Math.tan((camera.fov * Math.PI) / 360);
        distance = Math.max(4.2 / (2 * tan), 4.4 / (2 * tan * camera.aspect));
      },
      onFrame: ({ dt, still }) => {
        const v = view.current;
        object.rotation.y = v.yaw;
        v.near = ease(v.near ?? v.zoom, v.zoom, dt, still);
        const d = distance * v.near, mid = height * 0.48;
        stage.camera.position.set(0, mid + Math.sin(v.pitch) * d, Math.cos(v.pitch) * d);
        stage.camera.lookAt(0, mid, 0);
        if (!v.held && !still) v.yaw += dt * 0.25;
        shadow.update([floor]);
      },
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.13 }));
    floor.receiveShadow = true;
    stage.scene.add(floor);
    sunlight(stage.scene);
    shadow = contactShadow(stage.renderer, stage.scene, { width: 5, height: 1.1, blur: 2.6 });
    turnable(stage.canvas, (dx, dy) => {
      const v = view.current;
      v.yaw += dx; v.pitch = Math.max(0, Math.min(1.25, v.pitch + dy)); v.held = true; stage.wake();
    }, "3D view of the product. Drag or use the arrow keys to turn it.");
    Promise.all([stage.lit, loadModel(model)]).then(async ([, loaded]) => {
      object = loaded; height = loaded.userData.height;
      await paint(object, model, view.current.colour);
      stage.scene.add(object);
      view.current.object = object;
      stage.start(); report("ready");
    }).catch((e) => { console.warn("3D view unavailable:", e.message); report("failed"); });
    view.current.wake = stage.wake;
    return () => { view.current.object = null; shadow.dispose(); stage.dispose(); };
  }, [model]);

  useEffect(() => {
    view.current.colour = colour;
    if (view.current.object) paint(view.current.object, model, colour).then(() => view.current.wake?.());
  }, [colour, model]);

  const set = (next) => { Object.assign(view.current, next, { held: true }); view.current.wake?.(); };
  if (state === "failed") return fallback;
  return (
    <div className="viewer">
      <div className="canvas" ref={ref}>{state === "loading" && <div className="loading" role="status"><span />Loading the 3D model</div>}</div>
      <div className="views">
        <button onClick={() => set({ yaw: 0, pitch: 0.12 })}>Front</button>
        <button onClick={() => set({ yaw: -Math.PI / 2, pitch: 0.2 })}>Side</button>
        <button onClick={() => set({ yaw: Math.PI, pitch: 0.2 })}>Back</button>
        <button onClick={() => set({ yaw: 0, pitch: 1.2 })}>Top</button>
        <button onClick={() => set({ zoom: view.current.zoom < 1 ? 1 : 0.65 })}>Zoom</button>
      </div>
      <p className="hint">Drag to turn. The product photo is rendered from this same model.</p>
    </div>
  );
}

// The shipping label stuck to the top of the parcel.
function label(number, stamp) {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 320;
  const g = c.getContext("2d");
  g.fillStyle = "#fbf9f4"; g.fillRect(0, 0, 512, 320);
  g.fillStyle = "#2a1d16"; g.font = "700 54px system-ui, sans-serif"; g.fillText("E-Shop", 34, 72);
  g.font = "500 26px system-ui, sans-serif"; g.fillText("Cash on delivery", 34, 112);
  g.fillRect(34, 134, 444, 3);
  g.font = "700 46px ui-monospace, monospace"; g.fillText(number || "ES-000000", 34, 196);
  let x = 34;
  for (let i = 0; x < 474; i++) { const w = 2 + ((i * 7 + (number || "").length) % 4) * 2; g.fillRect(x, 222, w, 66); x += w + 4; }
  if (stamp) {
    g.save(); g.translate(330, 100); g.rotate(-0.18);
    g.strokeStyle = g.fillStyle = "#1f5c3f"; g.lineWidth = 6; g.strokeRect(-130, -40, 260, 72);
    g.font = "800 42px system-ui, sans-serif"; g.textAlign = "center"; g.fillText(stamp, 0, 12);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// A woven coir doormat, drawn as fibres.
function coir() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#6b4c2c"; g.fillRect(0, 0, 512, 512);
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26000; i++) {
    g.strokeStyle = ["#8a6638", "#4d341d", "#a27b47", "#5d4126"][i % 4];
    const x = rand() * 512, y = rand() * 512;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rand() - 0.5) * 9, y + rand() * 7); g.stroke();
  }
  g.strokeStyle = "#2f2012"; g.lineWidth = 14; g.strokeRect(34, 34, 444, 444);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const STAGE = { placed: 0, packed: 1, shipped: 2, delivered: 3 };

// Each entry of `models` is a model name, or "name:Colour" for the colour that was ordered.
// An order's parcel on a wooden table: the goods wait beside it, go in, get labelled, travel and arrive.
export function Journey({ status = "placed", number = "", models = [] }) {
  const target = useRef(status);
  const api = useRef({});
  const wanted = models.filter((m) => hasModel(m.split(":")[0])).slice(0, 3);
  const [ref, state] = useScene((el, report) => {
    let stage, shadow, box, packed = STAGE[target.current] ? 1 : 0, drift = 0;
    const goods = [];
    const floor = new THREE.Mesh(new RoundedBoxGeometry(8.2, 0.3, 4.4, 3, 0.07), oak([2.2, 1.2], 0.9));
    floor.position.y = -0.15; floor.receiveShadow = true;
    const mat = new THREE.Mesh(new RoundedBoxGeometry(4.2, 0.09, 3, 2, 0.04), new THREE.MeshStandardMaterial({ map: coir(), roughness: 1 }));
    mat.position.set(0, 0.03, 0.15); mat.receiveShadow = true;
    const parcel = new THREE.Group();
    const sticker = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.78).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }));
    stage = createStage(el, {
      fov: 22,
      onResize: (camera) => {
        const tan = Math.tan((camera.fov * Math.PI) / 360);
        api.current.distance = Math.max(4.4 / (2 * tan), 9 / (2 * tan * camera.aspect));
      },
      onFrame: ({ dt, time, still }) => {
        const at = STAGE[target.current] ?? 0;
        packed = ease(packed, at ? 1 : 0, dt, still, 2.6);
        goods.forEach((g, i) => {
          const [x, z] = [[-2.6, 0.3], [2.6, 0.3], [-1, -1.4]][i];
          g.position.set(x * (1 - packed), Math.sin(packed * Math.PI) * 1.6, z * (1 - packed));
          g.scale.setScalar(g.userData.fit * Math.max(0.001, 1 - packed * packed));
          g.visible = packed < 0.98;
        });
        sticker.visible = packed > 0.6 && at > 0;
        mat.visible = at === 3;
        drift = ease(drift, at === 2 ? 1 : 0, dt, still, 2);
        parcel.position.set(still ? 0 : Math.sin(time * 0.7) * 1.1 * drift, at === 3 ? 0.075 : 0, 0);
        parcel.rotation.z = still ? 0 : Math.sin(time * 5.5) * 0.008 * drift;
        const d = api.current.distance || 14, lift = at === 3 ? 0.5 : at === 2 ? 0.36 : 0.46;
        api.current.lift = ease(api.current.lift ?? lift, lift, dt, still, 2);
        const sway = still ? 0 : Math.sin(time * 0.25) * 0.08;
        stage.camera.position.set(Math.sin(sway) * d, 0.7 + Math.sin(api.current.lift) * d, Math.cos(sway) * Math.cos(api.current.lift) * d);
        stage.camera.lookAt(0, 0.45, 0);
        shadow.update([floor, mat]);
      },
    });
    stage.scene.add(floor, mat, parcel);
    sunlight(stage.scene, 6);
    shadow = contactShadow(stage.renderer, stage.scene, { width: 9, height: 0.9, blur: 1.5, opacity: 0.6 });
    shadow.group.position.y = 0.005;

    const setLabel = () => {
      sticker.material.map?.dispose();
      sticker.material.map = label(number, target.current === "delivered" ? "DELIVERED" : "");
      sticker.material.needsUpdate = true;
    };
    api.current.update = () => { setLabel(); stage.wake(); };
    Promise.all([stage.lit, loadModel("parcel"), ...wanted.map(async (spec) => {
      const [model, colour] = spec.split(":");
      const object = await loadModel(model);
      await paint(object, model, colour);
      return object;
    })]).then(([, loaded, ...items]) => {
      box = loaded;
      parcel.add(box);
      // Stick the label where the top of the box really is.
      box.updateMatrixWorld(true);
      const hit = new THREE.Raycaster(new THREE.Vector3(0.1, 5, 0.1), new THREE.Vector3(0, -1, 0)).intersectObject(box, true)[0];
      sticker.position.set(0.1, (hit?.point.y ?? box.userData.height) + 0.012, 0.1);
      sticker.rotation.y = 0.5;
      parcel.add(sticker);
      setLabel();
      items.forEach((g) => { g.userData.fit = 0.62; goods.push(g); stage.scene.add(g); });
      stage.start(); report("ready");
    }).catch((e) => { console.warn("3D view unavailable:", e.message); report("failed"); });
    return () => { shadow.dispose(); disposeTree(sticker); stage.dispose(); };
  }, [number, wanted.join()]);

  useEffect(() => { target.current = status; api.current.update?.(); }, [status]);
  if (state === "failed") return null;
  return (
    <div className="canvas journey" ref={ref} role="img" aria-label={`The parcel for this order, ${status}`}>
      {state === "loading" && <div className="loading" role="status"><span />Loading the parcel</div>}
    </div>
  );
}
