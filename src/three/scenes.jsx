import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { createStage, turnable } from "./stage.js";
import { MODELS, box, cyl, house, parcel, van } from "./models.js";

// Draws nothing but the fallback when WebGL is missing.
function useScene(build, deps) {
  const ref = useRef(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cleanup;
    try { cleanup = build(ref.current); } catch (e) { console.warn("3D view unavailable:", e.message); setFailed(true); }
    return () => cleanup?.();
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return [ref, failed];
}

const floor = (scene, size = 40) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShadowMaterial({ opacity: 0.18 }));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true; scene.add(m);
};
const ease = (from, to, dt, still) => (still ? to : from + (to - from) * Math.min(1, dt * 4));

// The home page showroom: products on plinths around a turntable. The camera travels to the chosen one.
export function Showroom({ models, active, onPick, fallback }) {
  const state = useRef({ active, yaw: 0, onPick });
  state.current.onPick = onPick;
  const [ref, failed] = useScene((el) => {
    const n = models.length, radius = 4.6, slot = (Math.PI * 2) / n;
    const ring = new THREE.Group(), items = [];
    let spin = -active * slot, distance = 12, lift = 0;
    const stage = createStage(el, {
      fov: 30,
      onResize: (camera) => { distance = camera.aspect < 1 ? 14.5 : 11.2; },
      onFrame: ({ dt, time, still }) => {
        const s = state.current;
        const goal = -s.active * slot;
        const turns = Math.round((spin - goal) / (Math.PI * 2));
        spin = ease(spin, goal + turns * Math.PI * 2, dt, still);
        lift = ease(lift, Math.min(1, Math.max(0, scrollY / 600)), dt, still);
        ring.rotation.y = spin;
        items.forEach((item, i) => {
          const on = i === s.active;
          item.model.scale.setScalar(ease(item.model.scale.x, on ? 1 : 0.62, dt, still));
          item.model.rotation.y = on ? s.yaw + (still ? -0.35 : Math.sin(time * 0.5) * 0.45) : ease(item.model.rotation.y, 0, dt, still);
          item.model.position.y = item.top + (on && !still ? 0.12 + Math.sin(time * 1.6) * 0.06 : 0);
          item.model.userData.tick?.({ time });
        });
        stage.camera.position.set(0, 4.7 + lift * 2.2, radius + distance);
        stage.camera.lookAt(0, 1.6 - lift * 0.4, radius * 0.55);
      },
    });
    const plinth = new THREE.MeshStandardMaterial({ color: 0xe7e0d2, roughness: 0.75 });
    const trim = new THREE.MeshStandardMaterial({ color: 0xb8430f, roughness: 0.4 });
    models.forEach((name, i) => {
      const spot = new THREE.Group(), a = i * slot;
      spot.position.set(Math.sin(a) * radius, 0, Math.cos(a) * radius);
      spot.rotation.y = a;
      const top = i % 2 ? 0.55 : 0.35;
      cyl(spot, 1.45, 1.45, top, plinth, 0, top / 2, 0, 72);
      cyl(spot, 1.47, 1.47, 0.05, trim, 0, top - 0.08, 0, 72);
      const model = MODELS[name]();
      model.position.y = top;
      model.userData.index = i;
      spot.add(model); ring.add(spot);
      items.push({ model, top });
    });
    stage.scene.add(ring);
    floor(stage.scene);
    turnable(stage.canvas, (dx) => { state.current.yaw += dx; stage.wake(); }, "3D showroom. Drag or use the arrow keys to turn the product.");
    // A click without a drag picks another plinth.
    let down = 0;
    const ray = new THREE.Raycaster();
    stage.canvas.addEventListener("pointerdown", (e) => { down = e.clientX; });
    stage.canvas.addEventListener("pointerup", (e) => {
      if (Math.abs(e.clientX - down) > 6) return;
      const r = stage.canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), stage.camera);
      let hit = ray.intersectObjects(ring.children, true)[0]?.object;
      while (hit && hit.userData.index === undefined) hit = hit.parent;
      if (hit) state.current.onPick(hit.userData.index);
    });
    state.current.wake = stage.wake;
    return () => stage.dispose();
  }, [models.join()]);
  useEffect(() => { state.current.active = active; state.current.yaw = 0; state.current.wake?.(); }, [active]);
  return <div className="canvas" ref={ref}>{failed && fallback}</div>;
}

export function ProductViewer({ model, fallback }) {
  const view = useRef({ yaw: -0.5, pitch: 0.25, zoom: 1 });
  const [ref, failed] = useScene((el) => {
    let distance = 9.5, object;
    const stage = createStage(el, {
      onResize: (camera) => { distance = camera.aspect < 0.9 ? 12 : 9.5; },
      onFrame: ({ time, dt, still }) => {
        const v = view.current;
        object.rotation.y = v.yaw;
        const d = distance * v.zoom;
        stage.camera.position.set(0, 1.3 + Math.sin(v.pitch) * d, Math.cos(v.pitch) * d);
        stage.camera.lookAt(0, 1.3, 0);
        if (!v.held && !still) v.yaw += dt * 0.25;
        object.userData.tick?.({ time });
      },
    });
    object = MODELS[model]();
    stage.scene.add(object);
    floor(stage.scene);
    turnable(stage.canvas, (dx, dy) => {
      const v = view.current;
      v.yaw += dx; v.pitch = Math.max(-0.1, Math.min(1.2, v.pitch + dy)); v.held = true; stage.wake();
    }, "3D view of the product. Drag or use the arrow keys to turn it.");
    view.current.wake = stage.wake;
    return () => stage.dispose();
  }, [model]);
  const set = (next) => { Object.assign(view.current, next, { held: true }); view.current.wake?.(); };
  if (failed) return fallback;
  return (
    <div className="viewer">
      <div className="canvas" ref={ref} />
      <div className="views">
        <button onClick={() => set({ yaw: 0, pitch: 0.1 })}>Front</button>
        <button onClick={() => set({ yaw: -Math.PI / 2, pitch: 0.2 })}>Side</button>
        <button onClick={() => set({ yaw: 0, pitch: 1.2 })}>Top</button>
        <button onClick={() => set({ zoom: view.current.zoom < 1 ? 1 : 0.7 })}>Zoom</button>
      </div>
      <p className="hint">3D illustration. Drag to turn. The photo shows the real finish.</p>
    </div>
  );
}

const STOPS = { placed: 0, packed: 0.14, shipped: 0.55, delivered: 1 };

// A parcel's trip from the stockroom to the door, at whichever stage the order has reached.
export function Journey({ status = "placed" }) {
  const target = useRef(status);
  const wake = useRef(null);
  const [ref, failed] = useScene((el) => {
    let t = 0, wide = true, camX = -4;
    const curve = new THREE.CatmullRomCurve3([[-6.2, 0, 1], [-3, 0, 1.6], [0, 0, 0.4], [3, 0, 1.4], [5.6, 0, 1]].map((p) => new THREE.Vector3(...p)));
    const truck = van(), drop = parcel(), packing = parcel();
    const stage = createStage(el, {
      onResize: (camera) => { wide = camera.aspect > 1.6; },
      onFrame: ({ dt, time, still }) => {
        const s = target.current, goal = STOPS[s] ?? 0;
        const before = t;
        t = ease(t, Math.min(0.9, goal), still ? 1 : dt * 0.4, still);
        const p = curve.getPoint(t), dir = curve.getTangent(t);
        truck.position.copy(p);
        truck.rotation.y = Math.atan2(-dir.z, dir.x);
        truck.userData.wheels.forEach((w) => { w.rotation.z -= (t - before) * 40; });
        truck.position.y = !still && s === "shipped" ? Math.abs(Math.sin(time * 9)) * 0.03 : 0;
        packing.visible = s === "placed" || s === "packed";
        packing.position.y = s === "placed" && !still ? 0.5 + Math.sin(time * 2) * 0.15 : 0;
        packing.rotation.y = s === "placed" && !still ? time * 0.6 : 0.3;
        drop.visible = s === "delivered";
        camX = ease(camX, wide ? 0 : p.x * 0.75, dt * 0.6, still);
        const far = wide ? 0.8 : 1.12;
        stage.camera.position.set(camX + (still ? 0 : Math.sin(time * 0.2) * 0.6), 6.2 * far, 14 * far);
        stage.camera.lookAt(camX, 0.5, 0);
      },
    });
    const road = new THREE.MeshStandardMaterial({ color: 0x3a3d40, roughness: 0.9 });
    const paint = new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.6 });
    for (let i = 0; i <= 90; i++) {
      const p = curve.getPoint(i / 90), d = curve.getTangent(i / 90);
      const piece = box(stage.scene, 0.22, 0.04, 1.5, road, p.x, 0.02, p.z, 0.01);
      piece.rotation.y = Math.atan2(-d.z, d.x); piece.castShadow = false;
      if (i % 6 === 0) box(stage.scene, 0.34, 0.02, 0.07, paint, p.x, 0.05, p.z, 0.005).rotation.y = piece.rotation.y;
    }
    const depot = house(0x2f4a40, 0xd9d2c3); depot.scale.set(1.5, 1.15, 1); depot.position.set(-5.4, 0, -1.4);
    const home = house(); home.position.set(5.6, 0, -0.9);
    packing.position.set(-3.6, 0, -0.5); packing.scale.setScalar(0.8);
    drop.position.set(5.9, 0, 0.1); drop.scale.setScalar(0.65);
    const leaf = new THREE.MeshStandardMaterial({ color: 0x4c6b50, roughness: 0.9 });
    const trunk = new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: 0.9 });
    for (const [x, z, s] of [[-2, -1.6, 1], [-0.9, -2.3, 0.75], [1.7, -1.4, 0.9], [3.4, -2, 1.15], [-4, 3.1, 0.7], [2, 3.2, 0.6]]) {
      const tree = new THREE.Group(); tree.position.set(x, 0, z); tree.scale.setScalar(s);
      cyl(tree, 0.09, 0.12, 0.6, trunk, 0, 0.3, 0, 8);
      cyl(tree, 0, 0.6, 1.3, leaf, 0, 1.15, 0, 9);
      stage.scene.add(tree);
    }
    stage.scene.add(truck, depot, home, packing, drop);
    floor(stage.scene);
    wake.current = stage.wake;
    return () => stage.dispose();
  }, []);
  useEffect(() => { target.current = status; wake.current?.(); }, [status]);
  if (failed) return null;
  return <div className="canvas journey" ref={ref} role="img" aria-label={`Delivery route, order ${status}`} />;
}
