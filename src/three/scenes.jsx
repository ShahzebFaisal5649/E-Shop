import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { coloursFor } from "../../server/options.js";
import { contactShadow, createStage, loadModel, softShadow, texture, turnable } from "./studio.js";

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

// Resolves once the page has not been scrolled for a moment, so preparing a model never stutters a scroll.
let scrolledAt = 0;
addEventListener("scroll", () => { scrolledAt = performance.now(); }, { passive: true, capture: true });
const quiet = () => new Promise((done) => {
  const check = () => (performance.now() - scrolledAt > 900 ? done() : setTimeout(check, 300));
  setTimeout(check, 700);
});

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
    softShadow(stage.scene, 5.6, -0.205);
    sunlight(stage.scene);
    shadow = contactShadow(stage.renderer, stage.scene, { width: 4.5, height: 1.2, blur: 2.4, opacity: 0.6 });
    turnable(stage.canvas, (dx) => { view.current.yaw += dx; stage.wake(); }, "3D view of the featured product. Drag or use the arrow keys to turn it.");

    view.current.load = async (index) => {
      const item = items[index];
      // The request is remembered, so two calls for the same product add it once.
      if (!pending.has(item.id)) {
        pending.set(item.id, Promise.all([loadModel(item.model), stage.lit]).then(async ([model]) => {
          await stage.renderer.compileAsync(model, stage.camera, stage.scene);
          model.traverse((o) => [o.material].flat().forEach((m) => m && Object.values(m).forEach((t) => t?.isTexture && stage.renderer.initTexture(t))));
          model.visible = false;
          cache.set(item.id, model);
          stage.scene.add(model);
        }));
      }
      await pending.get(item.id);
      stage.wake();
    };
    Promise.all([stage.lit, view.current.load(view.current.active)])
      .then(async () => {
        await stage.renderer.compileAsync(stage.scene, stage.camera);
        stage.start(); report("ready");
        // Fetch the other featured products quietly, one at a time, so picking one is instant.
        for (let i = 0; i < items.length && !stage.gone(); i++) {
          // Only while the display is on screen: preparing a model must never stall another part of the page.
          do await quiet(); while (!stage.gone() && !stage.onScreen());
          if (!stage.gone()) await view.current.load(i).catch(() => {});
        }
      })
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
      await stage.renderer.compileAsync(stage.scene, stage.camera);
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
