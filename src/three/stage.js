// Shared three.js setup: studio lighting, soft shadows, pause when off screen, reduced motion, cleanup.
import * as THREE from "three";

export function createStage(el, { fov = 30, onFrame, onResize }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);

  // A small studio of light panels so metal and plastic have something to reflect.
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x6f6c66);
  for (const [x, y, z, s] of [[-6, 4, 4, 5], [6, 1, 3, 3], [0, 7, -2, 6], [0, -5, 6, 2]]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    panel.position.set(x, y, z); panel.lookAt(0, 0, 0); studio.add(panel);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(studio, 0.04);
  scene.environment = env.texture;
  const sun = new THREE.DirectionalLight(0xfff3e4, 2);
  sun.position.set(-4, 8, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 });
  scene.add(sun);

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = renderer.domElement;
  el.append(canvas);
  let raf = 0, visible = true, last = 0, time = 0, dead = false;

  const draw = (now = performance.now()) => {
    const dt = still ? 1 : Math.min(0.05, (now - (last || now)) / 1000);
    last = now; time += dt;
    onFrame?.({ dt, time, still });
    renderer.render(scene, camera);
  };
  const loop = (now) => { draw(now); raf = visible && !still ? requestAnimationFrame(loop) : 0; };
  const wake = () => { if (dead) return; if (still) draw(); else if (!raf && visible) { last = 0; raf = requestAnimationFrame(loop); } };

  const resize = new ResizeObserver(() => {
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    onResize?.(camera);
    camera.updateProjectionMatrix();
    draw();
  });
  resize.observe(el);
  const seen = new IntersectionObserver(([x]) => { visible = x.isIntersecting; wake(); });
  seen.observe(el);
  wake();

  return {
    scene, camera, canvas, still, wake,
    dispose() {
      dead = true;
      cancelAnimationFrame(raf); resize.disconnect(); seen.disconnect();
      scene.traverse((o) => { o.geometry?.dispose(); [o.material].flat().forEach((m) => m?.dispose()); });
      env.dispose(); pmrem.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    },
  };
}

// Drag sideways (or use the arrow keys) to turn something. Vertical swipes still scroll the page.
export function turnable(canvas, onTurn, label) {
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", label);
  canvas.style.touchAction = "pan-y";
  let last = null;
  canvas.addEventListener("pointerdown", (e) => { last = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  const up = () => { last = null; };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("pointermove", (e) => {
    if (!last) return;
    onTurn((e.clientX - last[0]) * 0.01, (e.clientY - last[1]) * 0.006);
    last = [e.clientX, e.clientY];
  });
  canvas.addEventListener("keydown", (e) => {
    const k = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, -0.15], ArrowDown: [0, 0.15] }[e.key];
    if (k) { e.preventDefault(); onTurn(...k); }
  });
}
