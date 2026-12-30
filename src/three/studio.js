// Shared scene setup: photographed studio lighting (HDRI), ACES tone mapping, glTF models and
// soft contact shadows. Pauses when off screen and respects reduced motion.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { HorizontalBlurShader } from "three/addons/shaders/HorizontalBlurShader.js";
import { VerticalBlurShader } from "three/addons/shaders/VerticalBlurShader.js";

export function makeRenderer(options = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, ...options });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Asking for shader logs waits for each compile to finish and freezes the page while it does.
  renderer.debug.checkShaderErrors = false;
  return renderer;
}

// The HDRI file is read once and turned into an environment map for each renderer.
let hdr;
export async function lightScene(renderer, scene) {
  hdr ??= new HDRLoader().loadAsync("/env/studio.hdr");
  const texture = await hdr.catch((e) => { hdr = null; throw e; });
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(texture);
  pmrem.dispose();
  scene.environment = env.texture;
  return () => env.dispose();
}

export const loader = new THREE.TextureLoader();
export function texture(url, { repeat = [1, 1], color = false } = {}) {
  const t = loader.load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// How each model is shown: its larger side in scene units, and a turn so the front faces the camera.
export const MODELS = {
  watch: { size: 2.6, turn: 0 }, sunglasses: { size: 2.9, turn: 0 }, sneaker: { size: 3, turn: -0.75 }, chair: { size: 2.7, turn: 0.4 },
  barnlamp: { size: 2.6, turn: 0.7 }, camera: { size: 2.7, turn: -0.4 },
  clock: { size: 2.3, turn: 0 }, ukulele: { size: 3.1, turn: 0 }, desklamp: { size: 3, turn: 0.3 }, vase: { size: 2.6, turn: 0 },
  binoculars: { size: 2.4, turn: 0.6 }, chess: { size: 3.1, turn: 0.5 },
  speaker: { size: 3.1, turn: 0 },
  plant: { size: 2.9, turn: 0 }, loungechair: { size: 2.8, turn: 0.5 }, kettle: { size: 2.6, turn: 0.6 },
};
export const hasModel = (name) => Object.hasOwn(MODELS, name);

// Returns a group standing on y = 0 and centred, plus the model's own material variants if it has any.
export async function loadModel(name) {
  const gltf = await new GLTFLoader().loadAsync(`/models/${name}.glb`);
  const spec = MODELS[name];
  const root = gltf.scene;
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    // True light transmission draws the whole scene twice and builds a second set of shaders,
    // which stalls the page. Glass is drawn as a clear glossy surface instead.
    for (const m of [o.material].flat()) if (m.transmission > 0) Object.assign(m, { transmission: 0, transmissionMap: null, transparent: true, opacity: 0.22, depthWrite: false, roughness: Math.min(m.roughness, 0.08) });
  });
  const inner = new THREE.Group();
  inner.add(root);
  inner.rotation.y = spec.turn;
  inner.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(inner);
  const size = box.getSize(new THREE.Vector3());
  inner.scale.setScalar(spec.size / Math.max(size.x, size.y, size.z));
  inner.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(inner);
  const c = box.getCenter(new THREE.Vector3());
  inner.position.set(-c.x, -box.min.y, -c.z);
  const group = new THREE.Group();
  group.add(inner);
  group.userData.height = box.max.y - box.min.y;

  const variants = gltf.userData.gltfExtensions?.KHR_materials_variants?.variants?.map((v) => v.name) || [];
  group.userData.variants = variants;
  group.userData.setVariant = async (index) => {
    const jobs = [];
    root.traverse((o) => {
      const mappings = o.isMesh && o.userData.gltfExtensions?.KHR_materials_variants?.mappings;
      if (!mappings) return;
      o.userData.base ??= o.material;
      const found = mappings.find((m) => m.variants.includes(index));
      if (!found) { o.material = o.userData.base; return; }
      jobs.push(gltf.parser.getDependency("material", found.material).then((m) => { o.material = m; gltf.parser.assignFinalMaterial(o); }));
    });
    await Promise.all(jobs);
  };
  return group;
}

// The soft patch of shade where an object meets the surface: its footprint seen from below, blurred.
export function contactShadow(renderer, scene, { width = 7, height = 3.5, opacity = 0.55, blur = 1.7 } = {}) {
  const group = new THREE.Group();
  const make = () => new THREE.WebGLRenderTarget(512, 512);
  const target = make(), pass = make();
  target.texture.generateMipmaps = pass.texture.generateMipmaps = false;
  const geo = new THREE.PlaneGeometry(width, width).rotateX(Math.PI / 2);
  const plane = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: target.texture, opacity, transparent: true, depthWrite: false }));
  plane.scale.y = -1;
  plane.renderOrder = 1;
  const camera = new THREE.OrthographicCamera(-width / 2, width / 2, width / 2, -width / 2, 0, height);
  camera.rotation.x = Math.PI / 2;
  const depth = new THREE.MeshDepthMaterial();
  depth.userData.darkness = { value: 1.25 };
  depth.onBeforeCompile = (s) => {
    s.uniforms.darkness = depth.userData.darkness;
    s.fragmentShader = `uniform float darkness;\n${s.fragmentShader.replace("gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );", "gl_FragColor = vec4( vec3( 0.0 ), ( 1.0 - fragCoordZ ) * darkness );")}`;
  };
  depth.depthTest = depth.depthWrite = false;
  const blurMesh = new THREE.Mesh(geo);
  blurMesh.visible = false;
  const hBlur = new THREE.ShaderMaterial(HorizontalBlurShader), vBlur = new THREE.ShaderMaterial(VerticalBlurShader);
  hBlur.depthTest = vBlur.depthTest = false;
  group.add(plane, camera, blurMesh);
  scene.add(group);

  const smear = (amount) => {
    blurMesh.visible = true;
    blurMesh.material = hBlur; hBlur.uniforms.tDiffuse.value = target.texture; hBlur.uniforms.h.value = amount / 256;
    renderer.setRenderTarget(pass); renderer.render(blurMesh, camera);
    blurMesh.material = vBlur; vBlur.uniforms.tDiffuse.value = pass.texture; vBlur.uniforms.v.value = amount / 256;
    renderer.setRenderTarget(target); renderer.render(blurMesh, camera);
    blurMesh.visible = false;
  };
  return {
    group,
    update(hide = []) {
      const bg = scene.background, clear = renderer.getClearAlpha(), shadows = renderer.shadowMap.autoUpdate;
      scene.background = null; renderer.shadowMap.autoUpdate = false; renderer.setClearAlpha(0);
      plane.visible = false;
      const shown = hide.map((o) => o.visible);
      hide.forEach((o) => { o.visible = false; });
      scene.overrideMaterial = depth;
      renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera);
      scene.overrideMaterial = null;
      smear(blur); smear(blur * 0.65); smear(blur * 0.35);
      renderer.setRenderTarget(null);
      hide.forEach((o, i) => { o.visible = shown[i]; });
      plane.visible = true;
      scene.background = bg; renderer.setClearAlpha(clear); renderer.shadowMap.autoUpdate = shadows;
    },
    dispose() { target.dispose(); pass.dispose(); geo.dispose(); depth.dispose(); hBlur.dispose(); vBlur.dispose(); plane.material.dispose(); },
  };
}

// A faint shade on the page under the display table, so it rests on something.
export function softShadow(scene, size, y) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  g.shadowColor = "rgba(58,42,32,.34)"; g.shadowBlur = 46; g.shadowOffsetX = 512;
  g.beginPath(); g.arc(128 - 512, 128, 82, 0, Math.PI * 2); g.fill();
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }));
  plane.position.set(0.25, y, 0);
  scene.add(plane);
  return plane;
}

export function disposeTree(root) {
  root.traverse((o) => {
    o.geometry?.dispose();
    [o.material].flat().forEach((m) => {
      if (!m) return;
      for (const value of Object.values(m)) if (value?.isTexture) value.dispose();
      m.dispose();
    });
  });
}

// A renderer bound to an element, animating only while it is on screen.
export function createStage(el, { fov = 26, onFrame, onResize }) {
  const renderer = makeRenderer();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = renderer.domElement;
  el.append(canvas);
  let raf = 0, visible = true, last = 0, time = 0, dead = false, ready = false, freeEnv;

  const draw = (now = performance.now()) => {
    if (!ready || dead) return;
    const dt = still ? 1 : Math.min(0.05, (now - (last || now)) / 1000);
    last = now; time += dt;
    onFrame?.({ dt, time, still });
    renderer.render(scene, camera);
  };
  const loop = (now) => { draw(now); raf = visible && !still ? requestAnimationFrame(loop) : 0; };
  const wake = () => { if (dead || !ready) return; if (still) draw(); else if (!raf && visible) { last = 0; raf = requestAnimationFrame(loop); } };

  const fit = () => {
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    onResize?.(camera);
    camera.updateProjectionMatrix();
    draw();
  };
  const resize = new ResizeObserver(fit);
  resize.observe(el);
  const seen = new IntersectionObserver(([x]) => { visible = x.isIntersecting; wake(); });
  seen.observe(el);
  const lit = lightScene(renderer, scene).then((free) => { if (dead) free(); else freeEnv = free; });

  return {
    renderer, scene, camera, canvas, still, wake, lit, gone: () => dead, onScreen: () => visible,
    // Call once the models are in place.
    start() { ready = true; canvas.classList.add("ready"); fit(); wake(); },
    dispose() {
      dead = true;
      cancelAnimationFrame(raf); resize.disconnect(); seen.disconnect();
      disposeTree(scene);
      freeEnv?.(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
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
  // Stops a drag that turns the model from also selecting the text around it.
  canvas.addEventListener("mousedown", (e) => { e.preventDefault(); canvas.focus({ preventScroll: true }); });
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
