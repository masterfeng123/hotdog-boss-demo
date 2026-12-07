// The homepage and rewards share the same model and limb pivots.
import * as T from './vendor/three/three.module.min.js';
import { GLTFLoader } from './vendor/three/loaders/GLTFLoader.js';

const impactDelay = { coffee: .22, slap: .22, keyboard: .28, paper: .13, binder: .33, ult: .24 };
const loading = new GLTFLoader().loadAsync('./models/boss.glb');

// Mesh names from the FBX conversion identify the parts that move independently.
function classify(model) {
  const parts = { arms: { '-1': [], '1': [] }, legs: { '-1': [], '1': [] }, eyes: [] };
  for (const mesh of model.children) {
    if (mesh.name.startsWith('arm-left-')) parts.arms[-1].push(mesh);
    else if (mesh.name.startsWith('arm-right-')) parts.arms[1].push(mesh);
    else if (mesh.name.startsWith('leg-left-')) parts.legs[-1].push(mesh);
    else if (mesh.name.startsWith('leg-right-')) parts.legs[1].push(mesh);
    else if (mesh.name.startsWith('eye-')) {
      const mid = new T.Box3().setFromObject(mesh).getCenter(new T.Vector3());
      parts.eyes.push({ mesh, mid });
    }
  }
  return parts;
}

// 以 (x, y) 為轉軸包一層群組，之後轉動群組就是揮手、踢腿
function pivot(model, meshes, x, y) {
  const g = new T.Group();
  g.position.set(x, y, 0);
  model.add(g);
  model.updateMatrixWorld(true);
  meshes.forEach(m => g.attach(m));
  return g;
}

function build(host, gltf) {
  const home = host.id === 'diner-character';
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, .1, 100);
  camera.position.set(0, 2.0, home ? 7.15 : 7.6);
  camera.lookAt(0, 1.85, 0);
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  scene.add(new T.HemisphereLight(0xffffff, 0x9a8a82, 2.1));
  const key = new T.DirectionalLight(0xfff2e4, 1.6);
  key.position.set(-3, 5, 5);
  scene.add(key);

  const model = gltf.scene.clone(true);
  const parts = classify(model);
  const arms = [-1, 1].map(s => ({ s, g: pivot(model, parts.arms[s], s * .47, 1.8) }));
  const legs = [-1, 1].map(s => ({ s, g: pivot(model, parts.legs[s], s * .22, .62) }));
  const eyes = parts.eyes.map(({ mesh, mid }) => {       // 眨眼：以眼睛中心上下壓扁
    const g = new T.Group();
    g.position.copy(mid);
    model.add(g);
    model.updateMatrixWorld(true);
    g.attach(mesh);
    return g;
  });
  const root = new T.Group();
  root.add(model);
  scene.add(root);
  const shadow = new T.Mesh(new T.CircleGeometry(.75, 40), new T.MeshBasicMaterial({ color: 0x6b5347, transparent: true, opacity: .14 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -.02;
  if (!home) scene.add(shadow);

  let action = 'idle', start = 0, side = 1;
  host.react = reaction => { action = reaction; start = performance.now(); side *= -1; };
  if (home) host.playAnimation = name => host.react(name === 'Greet' ? 'wave' : 'happy');
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (home) camera.fov = Math.max(32, T.MathUtils.radToDeg(2 * Math.atan(Math.tan(T.MathUtils.degToRad(16)) * .65 / camera.aspect)));
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.domElement.addEventListener('webglcontextlost', () => {
    observer.disconnect();
    renderer.domElement.remove();
  }, { once: true });
  host.append(renderer.domElement);
  resize();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function frame(now) {
    if (!renderer.domElement.isConnected) return;
    requestAnimationFrame(frame);
    if (document.hidden || !host.clientWidth || !host.getClientRects().length) return;       // 看不到時不算圖
    const t = now / 1000, u = (now - start) / 1000, calm = reduced.matches;
    const hitTime = u - (impactDelay[action] ?? 0);
    const hit = Object.hasOwn(impactDelay, action) && hitTime >= 0 && hitTime < .9;
    const wave = (action === 'wave' && u < 2.25) || (!home && !calm && t % 11 > 8.5);
    const happy = action === 'happy' && u < .9;
    const jump = happy ? Math.sin(Math.PI * u / .9) * .27 : 0;
    const p = hit ? Math.exp(-hitTime * 5) * Math.sin(hitTime * 20) * (action === 'ult' ? 1.5 : 1) : 0;
    root.position.y = calm ? 0 : .035 * Math.sin(t * 2) + Math.abs(p) * .12 + jump;
    root.rotation.z = calm ? 0 : .02 * Math.sin(t * 1.6) + p * .3 * side;
    root.rotation.y = calm ? 0 : .12 * Math.sin(t * .8) + p * .4;
    const impulse = calm ? 0 : p;
    model.scale.set(1 - impulse * .06, 1 + impulse * .07, 1 - impulse * .06);
    for (const a of arms) {
      const waving = !calm && a.s === 1 && wave && !hit;
      const target = waving ? 1.75 + .3 * Math.sin(t * 9) : a.s * (calm ? 0 : .05 * Math.sin(t * 2 + a.s)) + a.s * (Math.abs(impulse) * 1.4 + (calm ? 0 : jump * 1.8));
      a.g.rotation.z += (target - a.g.rotation.z) * (hit ? 1 : .18);
    }
    legs.forEach(l => { l.g.rotation.x = impulse * l.s * .5; });
    const closed = !calm && (hit || t % 4.3 > 4.15);
    eyes.forEach(e => { e.scale.y = closed ? .15 : 1; });
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}

const hosts = [...document.querySelectorAll('.boss3d')];
hosts.filter(host => host.id !== 'target' && host.id !== 'diner-character').forEach(host => host.addEventListener('click', () => host.react?.('wave')));
loading.then(gltf => hosts.forEach(host => {
  try { build(host, gltf); }
  catch (e) { console.error(e); }            // 保留靜態圖
})).catch(e => console.error('熱狗主管模型載入失敗', e));
