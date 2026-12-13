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
   `turn` is an optional quaternion [x, y, z, w] that sets it upright.
   Objects with userData.marker = true (things a scene handles itself,
   through userData.action) get the same marker; the scene can hide it
   with obj.userData.dot.visible. The marker sits above the object, or at
   obj.userData.dotAt ([x, y, z] in the scene) when that is set.
   A scan's `onClose()` is called when its pop-up closes.
------------------------------------------------------------------- */

const viewer = document.querySelector("#viewer");
const viewerCanvas = document.querySelector("#viewer-canvas");
const viewerTitle = document.querySelector("#viewer-title");
const viewerNote = document.querySelector("#viewer-note");
const viewerStatus = document.querySelector("#viewer-status");

const loader = new GLTFLoader();
const cache = new Map(); // src -> promise of the loaded scene

// ---------- the pop-up's own little 3D view ----------

const renderer = new THREE.WebGLRenderer({ canvas: viewerCanvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
const stage = new THREE.Scene();
stage.add(new THREE.HemisphereLight("#ffffff", "#8d8a82", 2.4));
const key = new THREE.DirectionalLight("#ffffff", 1.6);
key.position.set(2, 3, 4);
stage.add(key);
const camera = new THREE.PerspectiveCamera(35, 1, 0.001, 100);
const controls = new OrbitControls(camera, viewerCanvas);
controls.enableDamping = true;
controls.enablePan = false;
controls.autoRotate = true;
controls.autoRotateSpeed = 3; // one turn every 20 s, whatever the frame rate
let shown = null; // the model on the stage

function sizeViewer() {
  const { width, height } = viewerCanvas.getBoundingClientRect();
  renderer.setSize(width, height, false);
  camera.aspect = width / height || 1;
  camera.updateProjectionMatrix();
}

// centre the model on the origin and back the camera off until it fits
function frameModel(model) {
  // a splat has no geometry three.js can measure: it brings its own box (see loadSplat)
  const box = model.userData.box ? model.userData.box.clone().translate(model.position) : new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  model.position.sub(centre);
  const radius = size.length() / 2;
  const dist = radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.1;
  camera.position.set(0, radius * 0.35, dist);
  camera.near = dist / 100;
  camera.far = dist * 10;
  camera.updateProjectionMatrix();
  controls.target.set(0, 0, 0);
  controls.minDistance = radius * 1.2;
  controls.maxDistance = dist * 3;
  controls.update();
}

const SPLAT = /\.(ply|spz|splat|ksplat|sog)$/i;

function load(scan) {
  const { src } = scan;
  if (!cache.has(src)) {
    cache.set(
      src,
      SPLAT.test(src)
        ? loadSplat(scan)
        : new Promise((done, fail) =>
            loader.load(src, (gltf) => done(gltf.scene), (e) => {
              if (e.total) viewerStatus.textContent = `Loading ${Math.round((100 * e.loaded) / e.total)}%`;
            }, fail),
          ),
    );
  }
  return cache.get(src);
}

// a Gaussian splat: turned upright and centred in a group of its own, which carries its box
let spark = null; // Spark's renderer on the pop-up's stage, once a splat has been opened
async function loadSplat({ src, turn }) {
  const { SparkRenderer, SplatMesh } = await import("@sparkjsdev/spark");
  if (!spark) {
    spark = new SparkRenderer({ renderer });
    stage.add(spark);
  }
  const splat = new SplatMesh({ url: src });
  await splat.initialized;
  if (turn) splat.quaternion.set(...turn);
  // its box once turned, from the centres of the splats that can be seen (not the faint haze around it)
  const box = new THREE.Box3();
  const p = new THREE.Vector3();
  splat.forEachSplat((i, centre, scales, q, opacity) => {
    if (opacity > 0.2) box.expandByPoint(p.copy(centre).applyQuaternion(splat.quaternion));
  });
  const centre = box.getCenter(new THREE.Vector3());
  splat.position.sub(centre);
  const g = new THREE.Group();
  g.add(splat);
  g.userData.box = box.translate(centre.negate());
  return g;
}

let opening = null;
let openScanData = null; // the scan in the pop-up, for its onClose

export async function openScan(scan) {
  const run = {};
  opening = run;
  openScanData = scan;
  viewerTitle.textContent = scan.title;
  viewerNote.textContent = scan.note || "";
  viewerStatus.textContent = "Loading…";
  viewer.hidden = false;
  sizeViewer();
  if (shown) stage.remove(shown);
  shown = null;
  try {
    const model = await load(scan);
    if (opening !== run) return;
    shown = model;
    shown.position.set(0, 0, 0);
    stage.add(shown);
    frameModel(shown);
    viewerStatus.textContent = "";
  } catch {
    if (opening === run) viewerStatus.textContent = "Couldn't load this scan.";
  }
}

export function closeScan() {
  const was = isOpen() ? openScanData : null;
  opening = null;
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
window.addEventListener("resize", () => isOpen() && sizeViewer());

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

let last = 0;
export function renderViewer(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (!isOpen()) return;
  controls.update(dt);
  renderer.render(stage, camera);
}
