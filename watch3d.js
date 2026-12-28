// A wrist watch built from primitives, showing the current time. Drag to turn it.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

export function mount(el) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 11);

  // a small studio of light panels so the steel has something to reflect
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x777570);
  for (const [x, y, z, s] of [[-6, 4, 4, 5], [6, 1, 3, 3], [0, 7, -2, 6], [0, -5, 6, 2]]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    panel.position.set(x, y, z); panel.lookAt(0, 0, 0); studio.add(panel);
  }
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(studio, 0.04).texture;
  const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(-3, 5, 6); scene.add(sun);

  const steel = new THREE.MeshStandardMaterial({ color: 0xc9cbce, metalness: 1, roughness: 0.22 });
  const dial = new THREE.MeshStandardMaterial({ color: 0x14372b, metalness: 0.4, roughness: 0.45 });
  const leather = new THREE.MeshStandardMaterial({ color: 0x4a2a18, roughness: 0.75 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.4 });
  const red = new THREE.MeshStandardMaterial({ color: 0xc4502a, roughness: 0.4 });
  const watch = new THREE.Group(); scene.add(watch);
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = watch) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

  const profile = [[0, -0.28], [1.45, -0.28], [1.62, -0.16], [1.66, 0.12], [1.55, 0.3], [1.38, 0.34], [1.34, 0.2], [0, 0.2]].map(p => new THREE.Vector2(...p));
  add(new THREE.LatheGeometry(profile, 96), steel).rotation.x = Math.PI / 2;
  add(new THREE.CircleGeometry(1.34, 96), dial, 0, 0, 0.21);
  for (let i = 0; i < 60; i++) {
    const big = i % 5 === 0, a = -i / 60 * Math.PI * 2, r = big ? 1.12 : 1.22;
    add(new THREE.BoxGeometry(big ? 0.055 : 0.014, big ? 0.22 : 0.07, 0.03), big ? steel : white, Math.sin(-a) * r, Math.cos(a) * r, 0.23).rotation.z = a;
  }
  for (const [x, y] of [[-0.55, 0], [0.55, 0], [0, -0.55]]) add(new THREE.TorusGeometry(0.28, 0.018, 8, 48), steel, x, y, 0.23);
  const hand = (len, w, mat, z) => { const pivot = new THREE.Group(); pivot.position.z = z; watch.add(pivot); add(new THREE.BoxGeometry(w, len, 0.03), mat, 0, len / 2 - 0.12, 0, pivot); return pivot; };
  const hour = hand(0.82, 0.1, white, 0.27), minute = hand(1.18, 0.065, white, 0.31), second = hand(1.35, 0.022, red, 0.35);
  add(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 32), steel, 0, 0, 0.37).rotation.x = Math.PI / 2;
  add(new THREE.SphereGeometry(1.36, 64, 16, 0, Math.PI * 2, 0, 0.42), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, roughness: 0, clearcoat: 1 }), 0, 0, -0.77).rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.2, 0.2, 0.32, 24), steel, 1.82, 0, 0).rotation.z = Math.PI / 2;
  for (const y of [0.55, -0.55]) add(new THREE.CylinderGeometry(0.1, 0.1, 0.3, 24), steel, 1.68, y, 0).rotation.z = Math.PI / 2 - (y > 0 ? -0.32 : 0.32);

  // straps curve back as they leave the case
  for (const side of [1, -1]) {
    for (const x of [-0.82, 0.82]) add(new THREE.BoxGeometry(0.2, 0.62, 0.3), steel, x, side * 1.62, -0.06);
    const curve = new THREE.CatmullRomCurve3([[0, 1.55, -0.05], [0, 2.5, -0.3], [0, 3.15, -1.1], [0, 3.0, -2.2]].map(([x, y, z]) => new THREE.Vector3(x, y * side, z)));
    for (let i = 0; i < 28; i++) {
      const t = (i + 0.5) / 28, p = curve.getPoint(t), tan = curve.getTangent(t);
      const link = add(new THREE.BoxGeometry(1.42 - t * 0.2, curve.getLength() / 28 * 1.12, 0.14), leather, p.x, p.y, p.z);
      link.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
    }
  }
  add(new THREE.TorusGeometry(0.56, 0.07, 12, 4), steel, 0, -3.0, -2.2).rotation.z = Math.PI / 4;

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let yaw = -0.45, pitch = -0.2, drag = null, visible = true, raf = 0;
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', '3D model of a wrist watch showing the current time. Drag or use the arrow keys to turn it.');
  el.querySelector('img')?.remove();
  el.prepend(canvas);
  el.insertAdjacentHTML('beforeend', '<div class="views"><button class="pill" data-v="0,0">Face</button><button class="pill" data-v="-1.35,0">Crown</button><button class="pill" data-v="3.14,0">Back</button><span>3D model showing your local time. Drag to turn.</span></div>');
  const draw = () => {
    const now = new Date(), s = now.getSeconds() + (still ? 0 : now.getMilliseconds() / 1000), m = now.getMinutes() + s / 60, h = now.getHours() % 12 + m / 60;
    second.rotation.z = -s / 60 * Math.PI * 2; minute.rotation.z = -m / 60 * Math.PI * 2; hour.rotation.z = -h / 12 * Math.PI * 2;
    watch.rotation.set(pitch, yaw, 0.08);
    renderer.render(scene, camera);
  };
  const loop = () => { draw(); raf = visible && !still ? requestAnimationFrame(loop) : 0; };
  const wake = () => { if (still) draw(); else if (!raf && visible) loop(); };
  new ResizeObserver(() => {
    const w = el.clientWidth, h = canvas.clientHeight || el.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.position.z = w / h < 0.9 ? 15.5 : 13.5; camera.updateProjectionMatrix(); draw();
  }).observe(el);
  new IntersectionObserver(([x]) => { visible = x.isIntersecting; wake(); }).observe(el);
  if (still) setInterval(() => visible && draw(), 1000);
  canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointerup', () => drag = null);
  canvas.addEventListener('pointercancel', () => drag = null);
  canvas.addEventListener('pointermove', e => { if (!drag) return; yaw += (e.clientX - drag[0]) * 0.01; pitch = Math.max(-1, Math.min(1, pitch + (e.clientY - drag[1]) * 0.006)); drag = [e.clientX, e.clientY]; draw(); });
  canvas.addEventListener('keydown', e => { const k = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, -0.15], ArrowDown: [0, 0.15] }[e.key]; if (!k) return; e.preventDefault(); yaw += k[0]; pitch += k[1]; draw(); });
  el.addEventListener('click', e => { const v = e.target.dataset.v; if (!v) return; [yaw, pitch] = v.split(',').map(Number); draw(); });
  wake();
}
