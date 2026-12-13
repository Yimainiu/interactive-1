import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/* ------------------------------------------------------------------
   3D scans: any object in a scene with userData.scan = { src, title,
   note, turn } gets a pulsing marker and can be clicked. A click opens a
   pop-up that loads the scan and spins it slowly; it can still be
   dragged to look around and scrolled to zoom. The scan is a mesh
   (.glb) or a Gaussian splat (.ply, .spz, .splat, .ksplat, .sog,
   drawn by Spark, which is only loaded when a splat is first opened);
   `turn` is an optional quaternion [x, y, z, w] that sets it upright;
   `trim` and `zoom` (optional) set how many stray splats its box leaves
   out and how much closer than its round bounds the camera comes. The
   3D view is a ScanView, which the sketchbook's scan pages use too.
   A splat comes in every time it is opened, over a dark ground, as in
   the splat video it was modelled on: first a thin haze of glinting
   points, all over at once; then from the middle outward it fills in,
   blurred at first, with a fringe of coral glints at its edge;
   then the detail comes, the middle first. The camera eases in, face
   on; then it starts turning (see reveal() and SWEEP).
   Objects with userData.marker = true (things a scene handles itself,
   through userData.action) get the same marker; the scene can hide it
   with obj.userData.dot.visible. The marker sits above the object, or at
   obj.userData.dotAt ([x, y, z] in the scene) when that is set.
   A scan's `onClose()` is called when its pop-up closes.
------------------------------------------------------------------- */

const viewer = document.querySelector("#viewer");
const viewerBox = document.querySelector(".viewer-box");
const viewerCanvas = document.querySelector("#viewer-canvas");
const viewerTitle = document.querySelector("#viewer-title");
const viewerNote = document.querySelector("#viewer-note");
const viewerStatus = document.querySelector("#viewer-status");

const loader = new GLTFLoader();

// ---------- a little 3D view of scans: the pop-up has one, and so does a page of the sketchbook ----------

const SPLAT = /\.(ply|spz|splat|ksplat|sog)$/i;
export const isSplat = (src) => SPLAT.test(src);

// a Gaussian splat coming in: `points` seconds of a glinting haze, then `fill` seconds for it to fill
// in from the middle outward, blurred (`blur` times its splats' size); each part then takes `sharpen`
// seconds to come into focus. The camera eases in from `push` times its distance meanwhile;
// `dot` is a point's size (m), `fringe` the colour of the glints at the filling edge
const SWEEP = { points: 1.0, fill: 1.6, sharpen: 0.8, blur: 2.5, push: 1.35, dot: 0.00035, fringe: [0.878, 0.541, 0.416] }; // the fringe: coral, like the dots
SWEEP.secs = SWEEP.points + SWEEP.fill + SWEEP.sharpen + 0.2; // all there by then
const glsl = (n) => (Number.isInteger(n) ? n.toFixed(1) : String(n));

// the splat's own shader step: it keeps only the splats in its box (`half` its half-size, `mid` its
// middle, `right`, `up`, `fwd` its axes, all in the splat's own coordinates), and comes in: `t` is the
// seconds since it began (large = all there); `reach` is how far from the middle the splats go
// across the face it shows the camera
function sweepModifier(dyno, t, { mid, right, up, fwd, half, reach }) {
  const S = SWEEP;
  const vec3 = (v) => `vec3(${v.map(glsl).join(", ")})`;
  return dyno.dynoBlock({ gsplat: dyno.Gsplat }, { gsplat: dyno.Gsplat }, ({ gsplat }) => {
    const step = new dyno.Dyno({
      inTypes: { gsplat: dyno.Gsplat, t: "float" },
      outTypes: { gsplat: dyno.Gsplat },
      globals: () => [dyno.defineGsplat],
      statements: ({ inputs, outputs }) => {
        const [g, o] = [inputs.gsplat, outputs.gsplat];
        return `
          ${o} = ${g};
          float tt = ${inputs.t};
          vec3 rel = ${o}.center - ${vec3(mid)};
          vec2 flat2 = vec2(dot(rel, ${vec3(right)}), dot(rel, ${vec3(up)}));
          bool kept = all(lessThanEqual(abs(vec3(flat2, dot(rel, ${vec3(fwd)}))), ${vec3(half)}));
          if (tt < ${glsl(S.secs)} && isGsplatActive(${o}.flags)) {
            float id = float(${o}.index);
            float rnd = fract(sin(id * 12.9898) * 43758.5453);
            float rnd2 = fract(sin(id * 78.233) * 24634.6345);
            // how far out from the middle, 0 to 1, a little ragged
            float r = clamp(length(flat2) / ${glsl(reach)}, 0.0, 1.0);
            r = clamp(r + (rnd2 - 0.5) * 0.14, 0.0, 1.0);
            // the haze: every point fades in at a moment of its own, all over at once
            float shown = clamp((tt / ${glsl(S.points)} - rnd * 0.75) / 0.25, 0.0, 1.0);
            // the filling reaches this splat at tf; age is how long since
            float age = tt - (${glsl(S.points)} + r * ${glsl(S.fill)});
            float filled = smoothstep(0.0, 0.15, age);
            float sharp = smoothstep(0.15, ${glsl(0.15 + S.sharpen)}, age);
            float fringe = smoothstep(-0.25, -0.05, age) * (1.0 - filled);
            vec3 base = ${o}.rgba.rgb;
            float a0 = ${o}.rgba.a;
            vec3 glint = mix(base, vec3(1.0), 0.45) * (0.7 + 0.5 * sin(tt * 9.0 + rnd * 40.0));
            glint = mix(glint, ${vec3(S.fringe)} * 1.5, fringe);
            ${o}.rgba.rgb = mix(glint, base, filled);
            float hazeA = min(1.0, a0 * 1.4 + 0.2) * max(shown, fringe);
            ${o}.rgba.a = mix(hazeA, mix(a0 * 0.6, a0, sharp), filled);
            vec3 point = min(${o}.scales, vec3(${glsl(S.dot)}));
            ${o}.scales = mix(point, mix(${o}.scales * ${glsl(S.blur)}, ${o}.scales, sharp), filled);
          }
          if (!kept) ${o}.rgba.a = 0.0; // a stray splat floating away from it
        `.split("\n");
      },
    });
    return { gsplat: step.apply({ gsplat, t }).gsplat };
  });
}

// a splat's box leaves out the odd stray splat floating away from it: the last `trim` of them along each
// axis (TRIM unless the scan says), and those farther out than KEEP times the box are not drawn
const TRIM = 0.002;
const KEEP = 1.15;

export class ScanView {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.stage = new THREE.Scene();
    this.stage.add(new THREE.HemisphereLight("#ffffff", "#8d8a82", 2.4));
    const key = new THREE.DirectionalLight("#ffffff", 1.6);
    key.position.set(2, 3, 4);
    this.stage.add(key);
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.001, 100);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 3; // one turn every 20 s, whatever the frame rate
    // a drag or a zoom takes over the camera from the splat coming in
    this.controls.addEventListener("start", () => this.coming && (this.coming.push = false));
    this.cache = new Map(); // src -> promise of the loaded model
    this.spark = null; // Spark's renderer on the stage, once a splat has been loaded
    this.shown = null; // the model on the stage
    this.coming = null; // the splat coming in (see reveal())
    this.run = null; // the latest show(), so an older one that loads late is dropped
    this.last = 0;
  }

  size() {
    // its layout size: a sheet of the sketchbook lies a little askew, which a bounding box would count
    const { clientWidth: width, clientHeight: height } = this.canvas;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height || 1;
    this.camera.updateProjectionMatrix();
  }

  // centre the model on the origin and back the camera off until it fits, and then some: `zoom` brings
  // it closer (a scan that is wide and flat fits from nearer than its round bounds would say)
  frame(model, zoom = 1) {
    const { camera, controls } = this;
    // a splat has no geometry three.js can measure: it brings its own box (see loadSplat)
    const box = model.userData.box ? model.userData.box.clone().translate(model.position) : new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const centre = box.getCenter(new THREE.Vector3());
    model.position.sub(centre);
    const radius = size.length() / 2;
    const dist = (radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.1 * zoom;
    camera.position.set(0, radius * 0.35, dist);
    camera.near = dist / 100;
    camera.far = dist * 10;
    camera.updateProjectionMatrix();
    controls.target.set(0, 0, 0);
    controls.minDistance = Math.min(radius * 1.2, dist * 0.6);
    controls.maxDistance = dist * 3;
    controls.update();
  }

  // the model of a scan, loaded once; `progress(percent)` hears how a mesh is getting on
  load(scan, progress) {
    const { src } = scan;
    if (!this.cache.has(src)) {
      this.cache.set(
        src,
        isSplat(src)
          ? this.loadSplat(scan)
          : new Promise((done, fail) =>
              loader.load(src, (gltf) => done(gltf.scene), (e) => e.total && progress?.(Math.round((100 * e.loaded) / e.total)), fail),
            ),
      );
    }
    return this.cache.get(src);
  }

  // a Gaussian splat: turned upright and centred in a group of its own, which carries its box
  async loadSplat({ src, turn, trim = TRIM }) {
    const { SparkRenderer, SplatMesh, dyno } = await import("@sparkjsdev/spark");
    if (!this.spark) {
      this.spark = new SparkRenderer({ renderer: this.renderer });
      this.stage.add(this.spark);
    }
    const splat = new SplatMesh({ url: src });
    await splat.initialized;
    if (turn) splat.quaternion.set(...turn);
    // where the splats that can be seen are once it is turned (not the faint haze around it)
    const seen = [];
    splat.forEachSplat((i, centre, scales, q, opacity) => {
      if (opacity > 0.2) seen.push(centre.clone().applyQuaternion(splat.quaternion));
    });
    const box = new THREE.Box3();
    for (const k of [0, 1, 2]) {
      const v = seen.map((c) => c.getComponent(k)).sort((a, b) => a - b);
      const n = Math.floor(v.length * trim);
      box.min.setComponent(k, v[n]);
      box.max.setComponent(k, v[v.length - 1 - n]);
    }
    // its middle, and how far the splats go from it across the face it shows the camera (x and y,
    // once turned); the shader wants them in the splat's own coordinates
    const mid = box.getCenter(new THREE.Vector3());
    let reach = 1e-6;
    for (const c of seen) if (box.containsPoint(c)) reach = Math.max(reach, Math.hypot(c.x - mid.x, c.y - mid.y));
    const back = splat.quaternion.clone().invert();
    const own = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(back).toArray();
    const half = box.getSize(new THREE.Vector3()).multiplyScalar(KEEP / 2).toArray();
    const t = dyno.dynoFloat(99);
    const at = { mid: mid.clone().applyQuaternion(back).toArray(), right: own(1, 0, 0), up: own(0, 1, 0), fwd: own(0, 0, 1), half, reach };
    splat.objectModifier = sweepModifier(dyno, t, at);
    splat.updateGenerator();
    splat.position.sub(mid);
    const g = new THREE.Group();
    g.add(splat);
    g.userData.box = box.translate(mid.negate());
    g.userData.sweep = { splat, t };
    return g;
  }

  // put a scan on the stage (and take off what was there); resolves true once it is there, or false
  // if another show() or a clear() came first. A splat comes in (see reveal())
  async show(scan, progress) {
    const run = {};
    this.clear();
    this.run = run;
    const model = await this.load(scan, progress);
    if (this.run !== run) return false;
    this.shown = model;
    model.position.set(0, 0, 0);
    this.stage.add(model);
    this.frame(model, scan.zoom);
    if (model.userData.sweep) this.reveal(model);
    return true;
  }

  clear() {
    this.run = null;
    this.coming = null;
    this.controls.autoRotate = true;
    if (this.shown) this.stage.remove(this.shown);
    this.shown = null;
  }

  // the splat coming in (see SWEEP): when it began, and how far the camera is to end up
  reveal(model) {
    const { camera, controls } = this;
    this.coming = { ...model.userData.sweep, start: performance.now(), dist: camera.position.distanceTo(controls.target), push: true };
    this.coming.t.value = 0;
    this.coming.splat.updateVersion();
    controls.autoRotate = false; // face on while it comes in; it starts turning once it is all there
  }

  stepReveal(now) {
    const { coming, camera, controls } = this;
    if (!coming) return;
    const s = (now - coming.start) / 1000;
    const end = SWEEP.secs;
    coming.t.value = s < end ? s : 99;
    coming.splat.updateVersion();
    if (coming.push) {
      const k = Math.min(s / end, 1);
      const ease = 1 - (1 - k) ** 3;
      const off = camera.position.clone().sub(controls.target);
      off.setLength(coming.dist * (SWEEP.push + (1 - SWEEP.push) * ease));
      camera.position.copy(controls.target).add(off);
    }
    if (coming.t.value === 99) {
      this.coming = null;
      controls.autoRotate = true;
    }
  }

  // one frame; `on` false just keeps the clock
  render(now, on = true) {
    const dt = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    if (!on) return;
    this.stepReveal(now);
    this.controls.update(dt);
    this.renderer.render(this.stage, this.camera);
  }
}

const view = new ScanView(viewerCanvas); // the pop-up's

let openScanData = null; // the scan in the pop-up, for its onClose

export async function openScan(scan) {
  openScanData = scan;
  viewerTitle.textContent = scan.title;
  viewerNote.textContent = scan.note || "";
  viewerStatus.textContent = "Loading…";
  viewerBox.classList.toggle("night", isSplat(scan.src)); // splats come in over a dark ground
  viewer.hidden = false;
  view.size();
  try {
    if (await view.show(scan, (pct) => (viewerStatus.textContent = `Loading ${pct}%`))) viewerStatus.textContent = "";
  } catch {
    if (openScanData === scan) viewerStatus.textContent = "Couldn't load this scan.";
  }
}

export function closeScan() {
  const was = isOpen() ? openScanData : null;
  view.run = null; // one still loading is not put on the stage
  openScanData = null;
  viewer.hidden = true;
  was?.onClose?.(); // the scene can follow up once the pop-up is gone
}

export const isOpen = () => !viewer.hidden;

document.querySelector("#viewer-close").addEventListener("click", closeScan);
// clicking the dark backdrop (not the box) closes it too
viewer.addEventListener("click", (e) => {
  if (e.target === viewer) closeScan();
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && isOpen()) closeScan();
});
window.addEventListener("resize", () => isOpen() && view.size());

// ---------- markers and picking in the main scene ----------

// a soft coral dot that pulses, so people know the object can be clicked
function markerTexture() {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const g = cv.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 10, 64, 64, 62);
  grad.addColorStop(0, "rgba(224, 138, 106, 1)");
  grad.addColorStop(0.45, "rgba(224, 138, 106, 0.9)");
  grad.addColorStop(1, "rgba(224, 138, 106, 0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = "#fff";
  g.beginPath();
  g.arc(64, 64, 14, 0, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
let markerMat = null;

// call once per built scene: finds its scan objects and puts a marker beside each
export function addMarkers(scene) {
  markerMat ??= new THREE.SpriteMaterial({ map: markerTexture(), depthTest: false, transparent: true });
  const found = [];
  scene.traverse((obj) => (obj.userData.scan || obj.userData.marker) && found.push(obj));
  scene.userData.markers = found.map((obj) => {
    const box = new THREE.Box3().setFromObject(obj);
    const sprite = new THREE.Sprite(markerMat);
    // above the object, unless it names its own spot (userData.dotAt, in world units)
    if (obj.userData.dotAt) sprite.position.set(...obj.userData.dotAt);
    else sprite.position.set((box.min.x + box.max.x) / 2, box.max.y + 0.25, box.max.z + 0.1);
    sprite.userData.markerOf = obj;
    sprite.renderOrder = 10;
    obj.userData.dot = sprite;
    scene.add(sprite);
    return sprite;
  });
}

// how big a dot is: 0.34 m across, but never smaller on screen than DOT.minPx (far away it would
// shrink to a few pixels and be hard to hit); a click or the pointer within DOT.snapPx of a lit dot
// counts as on it (see nearestDot)
const DOT = { size: 0.34, minPx: 30, snapPx: 28 };
const toDot = new THREE.Vector3();
const facing = new THREE.Vector3();

export function pulseMarkers(scene, now, cam, canvas) {
  const pulse = 1 + 0.18 * Math.sin(now / 280);
  // metres per screen pixel at one metre in front of the camera
  const perPx = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)) / cam.zoom / Math.max(1, canvas.clientHeight);
  cam.getWorldDirection(facing);
  for (const m of scene.userData.markers || []) {
    const depth = Math.max(toDot.subVectors(m.position, cam.position).dot(facing), 0.01);
    const s = Math.max(DOT.size, DOT.minPx * perPx * depth) * pulse;
    m.scale.set(s, s, s);
  }
}

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

// what a clicked object (or a dot's object) does: { scan } or { action }, with the object; or null
function clickable(obj) {
  for (let o = obj; o; o = o.parent) {
    if (o.userData.scan) return { scan: o.userData.scan, obj: o };
    if (o.userData.action) return { action: o.userData.action, obj: o };
  }
  return null;
}

// what can be clicked under a screen point: { scan } or { action }, or null. What the pointer is
// right on comes first; failing that, a lit dot close by on screen (the dots far away are small)
export function pick(scene, cam, clientX, clientY, canvas) {
  const r = canvas.getBoundingClientRect();
  pointer.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(pointer, cam);
  for (const hit of raycaster.intersectObjects(scene.children, true)) {
    if (!hit.object.visible) continue;
    const found = clickable(hit.object.userData.markerOf || hit.object);
    // something whose own dot is out (the main gate's walker, once clicked) gives way to a lit dot beside it
    if (found && found.obj.userData.dot?.visible === false) return nearestDot(scene, cam, clientX - r.left, clientY - r.top, r) || found;
    if (found) return found;
    // the first visible thing hit is not clickable: something is in front of it
    if (!hit.object.isSprite) break;
  }
  return nearestDot(scene, cam, clientX - r.left, clientY - r.top, r);
}

// the lit dot nearest to a point on screen, if it is within DOT.snapPx (the dots are drawn over
// everything, so one behind something still counts)
const visible = (o) => !o || (o.visible && visible(o.parent));
const onScreen = new THREE.Vector3();
function nearestDot(scene, cam, x, y, r) {
  let best = null;
  let bestD = DOT.snapPx;
  for (const m of scene.userData.markers || []) {
    if (!m.visible || !visible(m.userData.markerOf)) continue;
    onScreen.copy(m.position).project(cam);
    if (onScreen.z < -1 || onScreen.z > 1) continue; // behind the camera
    const d = Math.hypot(((onScreen.x + 1) / 2) * r.width - x, ((1 - onScreen.y) / 2) * r.height - y);
    if (d <= bestD) {
      bestD = d;
      best = m;
    }
  }
  return best ? clickable(best.userData.markerOf) : null;
}

export function renderViewer(now) {
  view.render(now, isOpen());
}
