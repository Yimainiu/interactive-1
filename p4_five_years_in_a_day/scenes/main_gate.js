import * as THREE from "three";
import {
  reseed,
  rand,
  mat,
  addMesh,
  box,
  cyl,
  taperedBox,
  bar,
  place,
  batch,
  facetedGround,
  makeLayers,
  dissolvable,
  shatterable,
} from "./lowpoly.js";
import { POEM } from "../poem.js";

/* ------------------------------------------------------------------
   Scene 3: Main Gate & Courtyard
   Rebuilt from measurements. The three drone orbits (1.mp4, 2.mp4,
   3.mp4 in 3d_reconstruction_test/Space Media/Main Gate and Courtyard, 172 frames) were
   solved together with structure-from-motion. The solve was levelled
   on the courtyard paving and the buildings' vertical lines, squared
   to their walls, and scaled with the facade doors (7 ft) and a person
   on the paving. The two phone photos were placed with hand-matched
   landmarks.

   Units are metres. The courtyard floor is y = 0. x runs across the
   courtyard (+x from the CCA facade toward the raised plaza), z runs
   along it (-z toward the main gate and the street, +z toward the
   bleachers and the bridge).
------------------------------------------------------------------- */

const C = {
  paving: "#b4b6b5",
  plaza: "#d3d4d0",
  darkPaving: "#74787d",
  base: "#4f4a43",
  white: "#eeeeea",
  roof: "#a9a79f",
  trim: "#b13f37",
  glass: "#6c8794",
  teal: "#2aa7a3",
  black: "#26272a",
  concrete: "#c9c6bf",
  wood: "#c99a62",
  bleacher: "#6b5644",
  slat: "#a9673d",
  timberGlass: "#3b4a50",
  siding: "#6e6560",
  darkGlass: "#2d3640",
  asphalt: "#4b4c4f",
  trunk: "#5b4a3c",
  grassA: "#5f7a45",
  grassB: "#7a8f4e",
  grassC: "#4f6a3f",
  grassD: "#8d9a5a",
  lawn: "#7d9550",
  leaf: "#7f9a4c",
  hedge: "#405a35",
  sign: "#e0604a",
  carGlass: "#2b333b",
  tyre: "#1f1f21",
};

// ---------- measured layout (m) ----------
const COURT = { x0: -11.2, x1: 12.3, z0: -26, z1: 34.9 }; // facade, plaza wall, fence, bridge
const CCA = { x: -11.2, back: -40, z0: -25, z1: 34.9, ridgeZ: 2, ridge: 10.3, end0: 8.4, end1: 8.0 };
const PLAZA = { x0: 12.3, x1: 40, z0: -11.6, z1: 34.9, y: 4.6 };
const TIMBER = { x0: 9.5, x1: 30, z0: -30, z1: -11.6, floors: [0, 4.6, 8.0, 11.4, 14.8, 18.3] };
const BRIDGE = { z0: 34.9, z1: 43, y: 4.6 };
const BLEACH = { z0: 22.6, z1: 34.9, tiers: 10, stair: 1.5 };
// the bleachers' courtyard edge runs on a diagonal, through (2.0, 24.5) and (5.8, 34)
const bleachWest = (z) => 2.0 + ((z - 24.5) * 3.8) / 9.5;
const WALK = { x1: -5.6, z0: -3, top: 0.5 }; // raised walk along the CCA facade, with 3 steps
const BED = { x0: -1.48, x1: 4.6, z0: -2.29, z1: 8.07 };
const SITE = { x0: -42, x1: 42, z0: -64, z1: 66 };
const GATE = { x0: 2.5, x1: 5.3 }; // the walk-through gate in the fence, between two posts

let scene;
let layers; // groups the panel can show or hide
let trees = [];
let grasses = []; // { mesh, top }: the tufts of a planted bed, and the height they grow from

// top of the CCA facade at z: it peaks over the entrance and falls to both ends
function ccaTop(z) {
  return z < CCA.ridgeZ
    ? CCA.end0 + ((CCA.ridge - CCA.end0) * (z - CCA.z0)) / (CCA.ridgeZ - CCA.z0)
    : CCA.ridge + ((CCA.end1 - CCA.ridge) * (z - CCA.ridgeZ)) / (CCA.z1 - CCA.ridgeZ);
}

/* ==================================================================
   GROUND
================================================================== */

function buildGround() {
  const w = SITE.x1 - SITE.x0;
  box(scene, w, 0.4, SITE.z1 - SITE.z0, C.base, (SITE.x0 + SITE.x1) / 2, -0.41, (SITE.z0 + SITE.z1) / 2);

  // courtyard paving, from the gate to the bridge
  const cw = COURT.x1 - COURT.x0;
  facetedGround(scene, cw, COURT.z1 - COURT.z0, C.paving, (COURT.x0 + COURT.x1) / 2, (COURT.z0 + COURT.z1) / 2, 2, 0.08);

  // beyond the gate: sidewalk, street, far sidewalk
  box(scene, w, 0.12, 3, C.concrete, (SITE.x0 + SITE.x1) / 2, 0, COURT.z0 - 1.5);
  box(scene, w, 0.02, 12, C.asphalt, (SITE.x0 + SITE.x1) / 2, 0, COURT.z0 - 9);
  box(scene, w, 0.12, 3, C.concrete, (SITE.x0 + SITE.x1) / 2, 0, COURT.z0 - 16.5);
  // past the bridge and the plaza's edge: sidewalk, then the street where the drone saw parked cars
  box(scene, w, 0.12, 3, C.concrete, (SITE.x0 + SITE.x1) / 2, 0, BRIDGE.z1 + 1.5);
  box(scene, w, 0.02, 12, C.asphalt, (SITE.x0 + SITE.x1) / 2, 0, BRIDGE.z1 + 9);

  // the raised walk along the CCA facade and its three steps down to the courtyard
  const wz = COURT.z1 - WALK.z0;
  const mid = (WALK.z0 + COURT.z1) / 2;
  box(scene, WALK.x1 - COURT.x0, WALK.top, wz, C.darkPaving, (COURT.x0 + WALK.x1) / 2, 0, mid);
  for (let i = 0; i < 3; i++) {
    box(scene, 0.5, WALK.top * (1 - (i + 1) / 4), wz, C.darkPaving, WALK.x1 + 0.25 + i * 0.5, 0, mid);
  }
}

/* ==================================================================
   BUILDINGS
================================================================== */

// "CCA" and "California College of the Arts" on the glass, drawn on a canvas
// that covers the facade from z = -20 (left of the canvas) to z = 15
function graphicsTexture() {
  const cv = document.createElement("canvas");
  cv.width = 4096;
  cv.height = 740;
  const g = cv.getContext("2d");
  const px = (z) => ((15 - z) / 35) * cv.width; // facade z -> canvas x (viewed from the courtyard)
  g.fillStyle = C.teal;
  g.font = "bold 700px Arial, Helvetica, sans-serif";
  g.textBaseline = "alphabetic";
  g.fillText("CCA", px(14.1), 690);
  g.fillStyle = "#ffffff";
  g.font = "bold 165px Arial, Helvetica, sans-serif";
  g.fillText("California College of the Arts", px(0.6), 270);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// the CCA building: a long gabled block whose courtyard facade is red-framed glass
function buildCCA() {
  // the building's section in the z-y plane, extruded along x
  const profile = new THREE.Shape([
    new THREE.Vector2(CCA.z0, 0),
    new THREE.Vector2(CCA.z1, 0),
    new THREE.Vector2(CCA.z1, CCA.end1),
    new THREE.Vector2(CCA.ridgeZ, CCA.ridge),
    new THREE.Vector2(CCA.z0, CCA.end0),
  ]);
  const geo = new THREE.ExtrudeGeometry(profile, { depth: CCA.x - CCA.back, bevelEnabled: false });
  // shape x -> world z, shape y -> world y, extrusion -> world -x from the facade
  // (a proper rotation, so the faces keep pointing outward)
  geo.applyMatrix4(new THREE.Matrix4().set(0, 0, -1, CCA.x, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1));
  addMesh(scene, geo, mat(C.white), 0, 0, 0);

  // grey roof membrane on the two slopes
  for (const [za, ya, zb, yb] of [[CCA.z0, CCA.end0, CCA.ridgeZ, CCA.ridge], [CCA.ridgeZ, CCA.ridge, CCA.z1, CCA.end1]]) {
    const L = Math.hypot(zb - za, yb - ya);
    const slope = box(scene, CCA.x - CCA.back, 0.06, L, C.roof, (CCA.x + CCA.back) / 2, 0, 0);
    slope.position.set((CCA.x + CCA.back) / 2, (ya + yb) / 2 + 0.02, (za + zb) / 2);
    slope.rotation.x = -Math.asin((yb - ya) / L);
  }
  // roof clutter: skylight rows, HVAC units (on the sloped roof)
  const roof = batch();
  for (let i = 0; i < 3; i++) {
    const x = -16 - i * 7;
    for (let z = CCA.z0 + 4; z < CCA.z1 - 4; z += 9) roof.box(1.6, 0.6, 4.0, "#c3c9ca", x, ccaTop(z) - 0.2, z);
  }
  for (let i = 0; i < 14; i++) {
    const z = CCA.z0 + 2 + rand() * (CCA.z1 - CCA.z0 - 4);
    roof.box(1.6 + rand(), 1.1, 1.2 + rand(), "#b9bcbd", -13 - rand() * 24, ccaTop(z) - 0.1, z);
  }
  roof.addTo(scene, true);

  // the building carries on beside the bridge to the street: plain white wall,
  // with a door onto the bridge deck
  const ez = (CCA.z1 + BRIDGE.z1) / 2;
  box(scene, CCA.x - CCA.back, CCA.end1, BRIDGE.z1 - CCA.z1, C.white, (CCA.x + CCA.back) / 2, 0, ez);
  box(scene, CCA.x - CCA.back, 0.06, BRIDGE.z1 - CCA.z1, C.roof, (CCA.x + CCA.back) / 2, CCA.end1, ez);
  box(scene, 0.06, 2.2, 1.1, "#3a4048", CCA.x + 0.03, BRIDGE.y, BRIDGE.z1 - 2.6);

  // facade: lower windows 0.65-3.0 m, upper glass band 3.6-7.8 m, red mullions
  const fx = CCA.x;
  const len = CCA.z1 - CCA.z0;
  const zc = (CCA.z0 + CCA.z1) / 2;
  addMesh(scene, new THREE.BoxGeometry(0.06, 4.2, len - 0.6), mat(C.glass, { roughness: 0.3 }), fx + 0.03, 5.7, zc);
  const parts = batch();
  for (let z = CCA.z0 + 0.3; z <= CCA.z1 - 0.3; z += 2.2) {
    parts.box(0.1, 4.2, 0.1, C.trim, fx + 0.08, 3.6, z);
    if (z < -11.6 || z > -2) parts.box(0.1, 2.35, 0.1, C.trim, fx + 0.08, 0.65, z);
  }
  for (const y of [3.6, 5.0, 6.4, 7.75]) parts.box(0.1, 0.1, len - 0.6, C.trim, fx + 0.08, y, zc);
  // lower windows, interrupted by the entrance doors between z -11.6 and -2
  for (const [a, b] of [[CCA.z0 + 0.3, -11.6], [-2, CCA.z1 - 0.3]]) {
    parts.box(0.05, 2.35, b - a, C.glass, fx + 0.03, 0.65, (a + b) / 2);
    for (const y of [0.65, 1.8, 2.95]) parts.box(0.1, 0.08, b - a, C.trim, fx + 0.08, y, (a + b) / 2);
  }
  // entrance: aluminium-framed glass doors, 2.13 m high
  parts.box(0.05, 2.6, 9.6, C.glass, fx + 0.03, 0, -6.8);
  for (let z = -11.6; z <= -2; z += 1.2) parts.box(0.1, 2.6, 0.06, "#c3c7c9", fx + 0.08, 0, z);
  parts.box(0.1, 0.08, 9.6, "#c3c7c9", fx + 0.08, 2.13, -6.8);
  parts.addTo(scene);

  // lettering and logo on a transparent sheet just in front of the glass; near the end it fades away (see NAME)
  const sheet = new THREE.Mesh(
    new THREE.PlaneGeometry(35, 6.3),
    new THREE.MeshBasicMaterial({ map: graphicsTexture(), transparent: true }),
  );
  sheet.rotation.y = Math.PI / 2;
  sheet.position.set(fx + 0.15, 1.5 + 6.3 / 2, -2.5);
  scene.add(sheet);
  nameSheet = sheet;
}
let nameSheet = null; // "CCA" and "California College of the Arts" on the glass

// mass-timber building: wood floors, glass, black steel X-bracing, its corner on the courtyard
function buildTimber() {
  const { x0, x1, z0, z1, floors } = TIMBER;
  const top = floors[floors.length - 1];
  // all of it in one group, so it can rise out of the ground (see stepTimber)
  const T = new THREE.Group();
  scene.add(T);
  rising = { group: T, depth: top + 0.5, level: 0, wait: RISE.wait };
  const parts = batch();
  parts.box(x1 - x0 - 1.4, top - 0.4, z1 - z0 - 1.4, C.timberGlass, (x0 + x1) / 2, 0, (z0 + z1) / 2);
  for (const y of floors.slice(1)) {
    parts.box(x1 - x0, 0.3, z1 - z0, C.concrete, (x0 + x1) / 2, y - 0.3, (z0 + z1) / 2);
    parts.box(x1 - x0 - 0.3, 0.25, z1 - z0 - 0.3, C.wood, (x0 + x1) / 2, y - 0.55, (z0 + z1) / 2);
  }
  // columns on the two faces that meet at the courtyard corner (x0, z1)
  for (let x = x0; x <= x1 + 0.01; x += 4.1) parts.box(0.35, top, 0.35, C.black, x, 0, z1);
  for (let z = z1; z >= z0 - 0.01; z -= 4.6) parts.box(0.35, top, 0.35, C.black, x0, 0, z);
  parts.addTo(T, true);

  // X-braces in every other bay, from the plaza level up
  for (let f = 1; f < floors.length - 1; f++) {
    const y0 = floors[f];
    const y1 = floors[f + 1] - 0.3;
    for (let x = x0; x < x1 - 1; x += 8.2) {
      bar(T, [x, y0, z1 + 0.2], [x + 4.1, y1, z1 + 0.2], 0.18, C.black);
      bar(T, [x + 4.1, y0, z1 + 0.2], [x, y1, z1 + 0.2], 0.18, C.black);
    }
    for (let z = z1; z > z0 + 1; z -= 9.2) {
      bar(T, [x0 - 0.2, y0, z], [x0 - 0.2, y1, z - 4.6], 0.18, C.black);
      bar(T, [x0 - 0.2, y0, z - 4.6], [x0 - 0.2, y1, z], 0.18, C.black);
    }
  }
  // balcony rail at the plaza level, along the courtyard face
  box(T, 0.06, 1.0, z1 - z0, C.black, x0 - 0.3, floors[1], (z0 + z1) / 2);
}

// the timber building waits under the ground until the walker reaches the glowing dot
// in front of its corner (see THE POEM'S LAST STANZA), then rises into place
let rising = null;
let lastRise = 0;
// seconds: the pause once the walker is there, the rise itself, and when (from the start of the rise)
// the next dot, under the school's name, comes up, so you can walk on while it is still rising
const RISE = { wait: 0.8, secs: 9, offer: 3 };
function sinkTimber() {
  rising.level = 0;
  rising.on = false;
  rising.wanted = false;
  rising.wait = RISE.wait;
  rising.group.position.y = -rising.depth;
  rising.group.visible = false;
}
function stepTimber(dt) {
  if (!rising.on && rising.wanted) {
    rising.wait -= dt;
    if (rising.wait > 0) return;
    rising.on = true;
    rising.group.visible = true;
  }
  if (!rising.on || rising.level >= 1) return;
  rising.level = Math.min(1, rising.level + dt / RISE.secs);
  const t = rising.level;
  const ease = t * t * (3 - 2 * t); // slowly out of the ground, steady, and settling gently at the top
  rising.group.position.y = -rising.depth * (1 - ease);
}

// the raised plaza east of the courtyard: concrete wall, railing, lawn, patterned paving
function buildPlaza() {
  const { x0, x1, z0, z1, y } = PLAZA;
  box(scene, x1 - x0, y, z1 - z0, C.concrete, (x0 + x1) / 2, 0, (z0 + z1) / 2);
  // the building under the plaza fronts the courtyard: board-formed concrete, dark windows, doors
  const front = batch();
  // (they stop short of the bleachers, which stand against the wall's last stretch)
  for (let z = z0 + 3; z < BLEACH.z0 - 6; z += 7) {
    front.box(0.05, 2.4, 3.6, C.darkGlass, x0 - 0.03, 0.4, z + 1.8);
    front.box(0.06, 0.12, 3.8, "#8f9396", x0 - 0.04, 2.8, z + 1.8);
  }
  front.box(0.05, 2.4, 2.4, C.darkGlass, x0 - 0.03, 0.4, 20.4);
  front.box(0.06, 0.12, 2.6, "#8f9396", x0 - 0.04, 2.8, 20.4);
  for (const z of [-4.2, 9.8, 17.6]) front.box(0.05, 2.5, 1.8, "#3a4048", x0 - 0.035, 0, z);
  front.addTo(scene);
  facetedGround(scene, x1 - x0, z1 - z0, C.plaza, (x0 + x1) / 2, (z0 + z1) / 2, 3, 0.05).position.y = y + 0.005;
  // triangle pattern in the paving
  const lines = batch();
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  for (let a = 0; a < 3; a++) {
    const ang = (a * Math.PI) / 3;
    const dx = Math.cos(ang);
    const dz = -Math.sin(ang);
    for (let k = -14; k <= 14; k++) {
      // a line through this offset point, clipped to the plaza (Liang-Barsky)
      const ox = cx - dz * k * 3.5;
      const oz = cz + dx * k * 3.5;
      let t0 = -100;
      let t1 = 100;
      for (const [d, lo, hi, o] of [[dx, x0, x1, ox], [dz, z0, z1, oz]]) {
        if (Math.abs(d) < 1e-9) {
          if (o < lo || o > hi) t0 = t1;
          continue;
        }
        const a0 = (lo - o) / d;
        const a1 = (hi - o) / d;
        t0 = Math.max(t0, Math.min(a0, a1));
        t1 = Math.min(t1, Math.max(a0, a1));
      }
      if (t1 - t0 < 0.5) continue;
      const geo = new THREE.BoxGeometry(t1 - t0, 0.01, 0.08);
      geo.rotateY(ang);
      const tm = (t0 + t1) / 2;
      geo.translate(ox + dx * tm, y + 0.012, oz + dz * tm);
      lines.add(geo, "#a9aaa6");
    }
  }
  lines.addTo(scene);
  // the planted lawn, half a metre up
  box(layers.plants, 13.5, 0.5, 21.5, C.lawn, 22.25, y, 24);

  // railing along the courtyard edge: steel panels between concrete blocks,
  // then a solid concrete parapet above the bleachers
  const rail = batch();
  let railEnd = z0 + 0.5;
  for (; railEnd < BLEACH.z0 - 2; railEnd += 2.0) {
    rail.box(0.05, 1.0, 0.05, "#9aa0a3", x0 + 0.15, y, railEnd);
    rail.box(0.04, 0.04, 2.0, "#9aa0a3", x0 + 0.15, y + 1.0, railEnd + 1.0);
  }
  for (let z = z0 + 4; z < railEnd; z += 9) rail.box(0.5, 1.0, 1.4, C.concrete, x0 + 0.25, y, z);
  rail.box(0.3, 1.0, z1 - railEnd, C.concrete, x0 + 0.15, y, (railEnd + z1) / 2);
  rail.addTo(scene, true);

}

// the bridge across the +z end, deck level with the plaza, a passage underneath
function buildBridge() {
  const { z0, z1, y } = BRIDGE;
  const x0 = COURT.x0;
  const x1 = COURT.x1;
  box(scene, x1 - x0, 0.6, z1 - z0, C.concrete, (x0 + x1) / 2, y - 0.6, (z0 + z1) / 2);
  facetedGround(scene, x1 - x0, z1 - z0, C.plaza, (x0 + x1) / 2, (z0 + z1) / 2, 3, 0.05).position.y = y + 0.005;
  for (let x = x0 + 3; x < x1; x += 6) box(scene, 0.5, y - 0.6, 0.5, C.concrete, x, 0, z0 + 0.6);
  // parapet on the courtyard side, up to where the bleachers' stair arrives
  const stairTop = bleachWest(BLEACH.z1);
  box(scene, stairTop - x0, 1.0, 0.25, C.concrete, (x0 + stairTop) / 2, y, z0 + 0.15);
  box(scene, 2.6, 0.9, 0.05, C.trim, 1.5, y - 1.5, z0 - 0.03); // red sign on the fascia
  // dark back wall of the passage; across the street, a low building
  box(scene, x1 - x0, y - 0.6, 0.3, "#3d3f43", (x0 + x1) / 2, 0, z1 - 1);
  box(layers.neighbours, 50, 6.5, 7.5, "#3f4145", -4, 0, z1 + 19.25);
  box(layers.neighbours, 50, 0.4, 7.7, C.trim, -4, 5.0, z1 + 19.25);
}

// black lamp post
function lamp(x, y, z) {
  cyl(scene, 0.05, 0.07, 4.4, 5, C.black, x, y, z);
  box(scene, 0.16, 0.34, 0.16, C.black, x + 0.18, y + 3.9, z);
}

// the plaza carries on beside the bridge to the street: a walk past the lawn,
// a planted strip, and concrete slabs standing along the edge above the sidewalk.
// (Built last: its paving and grass use rand(), and nothing after it should change.)
function buildStreetEdge() {
  const { x0, x1, y } = PLAZA;
  const { z0, z1 } = BRIDGE;
  box(scene, x1 - x0, y, z1 - z0, C.concrete, (x0 + x1) / 2, 0, (z0 + z1) / 2);
  facetedGround(scene, x1 - x0, z1 - z0, C.plaza, (x0 + x1) / 2, (z0 + z1) / 2, 3, 0.05).position.y = y + 0.005;
  plantedBed(x0 + 1.2, x1 - 2, z1 - 2.8, z1 - 0.6, 240, y);
  const slabs = batch();
  for (let x = COURT.x0 + 0.2; x < x1 - 2.4; x += 2.8) slabs.box(2.4, 1.3, 0.3, C.concrete, x + 1.2, y, z1 - 0.15);
  slabs.addTo(scene, true);
  for (const [x, z] of [[x0 + 1.2, 25.5], [x0 + 1.2, 33.8], [24, z1 - 3.2]]) lamp(x, y, z);
}

// a flat-topped block standing on the floor, from its outline on the ground: [[x, z], ...]
function prism(points, h) {
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: h, bevelEnabled: false });
  return geo.rotateX(-Math.PI / 2);
}

// the bleachers in the corner between the plaza wall and the bridge: wooden tiers
// against the wall, and on their courtyard side a stair with a landing halfway,
// closed in below by a face of wooden slats
function buildBleachers() {
  const { z0, z1, tiers, stair } = BLEACH;
  const wall = COURT.x1;
  const top = BRIDGE.y;
  const parts = batch();
  for (let k = 0; k < tiers; k++) {
    const zf = z0 + (k * (z1 - z0)) / tiers;
    parts.add(prism([[bleachWest(zf) + stair, zf], [wall, zf], [wall, z1], [bleachWest(z1) + stair, z1]], (top * (k + 1)) / tiers), C.bleacher);
  }
  // the stair: two flights of ten risers with a landing between them
  const n = 20;
  const landing = 1.5;
  const tread = (z1 - z0 - landing) / n;
  const start = (i) => z0 + i * tread + (i > n / 2 ? landing : 0); // where step i begins (i = n: the top)
  for (let i = 0; i < n; i++) {
    const a = start(i);
    const b = start(i + 1);
    parts.add(prism([[bleachWest(a), a], [bleachWest(a) + stair, a], [bleachWest(b) + stair, b], [bleachWest(b), b]], (top * (i + 1)) / n), C.darkPaving);
  }
  // slats standing along the stair's outer face
  const turn = Math.atan2(3.8, 9.5);
  for (let i = 1; i < n; i++) {
    const h = (top * (i + 1)) / n - 0.06;
    for (let z = start(i) + 0.13; z < start(i + 1); z += 0.27) {
      const slat = new THREE.BoxGeometry(0.04, h, 0.19).rotateY(turn);
      parts.add(slat.translate(bleachWest(z) - 0.03, h / 2, z), C.slat);
    }
  }
  parts.addTo(scene, true);
  // a handrail each side: up the first flight, along the landing, up the second
  const mid = start(n / 2);
  const run = [[z0, top * 0.05], [mid, top * 0.55], [mid + landing + tread, top * 0.55], [z1, top]].map(([z, y]) => [z, y + 1.0]);
  for (const dx of [0.05, stair - 0.05]) {
    const pts = run.map(([z, y]) => [bleachWest(z) + dx, y, z]);
    for (let i = 0; i < 3; i++) bar(scene, pts[i], pts[i + 1], 0.05, C.black);
    for (const [x, y, z] of pts) bar(scene, [x, y - 1.0, z], [x, y, z], 0.05, C.black);
  }
}

// a plain block with bands of windows, for the neighbours
function block(parent, x0, x1, z0, z1, floors, floorH, wall, glass) {
  const parts = batch();
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  parts.box(x1 - x0, floors * floorH, z1 - z0, wall, cx, 0, cz);
  parts.box(x1 - x0 + 0.2, floorH * 0.8, z1 - z0 + 0.2, glass, cx, 0, cz);
  for (let f = 1; f < floors; f++) parts.box(x1 - x0 + 0.1, floorH * 0.45, z1 - z0 + 0.1, glass, cx, f * floorH + floorH * 0.3, cz);
  parts.addTo(parent, true);
}

// buildings across the street past the gate (seen in the phone photos, not measured)
function buildNeighbours() {
  const N = layers.neighbours;
  block(N, -6, 22, -60, -46, 5, 3.9, C.siding, C.darkGlass);
  box(N, 28.2, 1.4, 14.2, "#d8d8d4", 8, 19.5, -53);
  box(N, 3.4, 22, 4.5, C.darkGlass, -8, 0, -47); // glass stair tower
  block(N, -30, -9.5, -62, -46, 4, 3.6, "#dcdcd6", "#5d6870");
}

/* ==================================================================
   COURTYARD: bed, trees, hedge, fence, signs
================================================================== */

// a raised bed packed with grass tufts, standing on the floor or (y) on the plaza
function plantedBed(x0, x1, z0, z1, tufts, y = 0) {
  box(layers.plants, x1 - x0, 0.4, z1 - z0, "#4a5a3a", (x0 + x1) / 2, y, (z0 + z1) / 2);
  const grass = batch();
  const colors = [C.grassA, C.grassB, C.grassC, C.grassD];
  for (let i = 0; i < tufts; i++) {
    const x = x0 + 0.2 + rand() * (x1 - x0 - 0.4);
    const z = z0 + 0.2 + rand() * (z1 - z0 - 0.4);
    const h = 0.35 + rand() * 0.45;
    const tuft = new THREE.ConeGeometry(0.25 + rand() * 0.15, h, 5);
    tuft.rotateY(rand() * Math.PI);
    tuft.translate(x, y + 0.4 + h / 2, z);
    grass.add(tuft, colors[Math.floor(rand() * colors.length)]);
  }
  for (const mesh of grass.addTo(layers.plants)) grasses.push({ mesh, top: y + 0.4 });
}

// young tree: thin trunk, a few leafy blobs; s scales it (s = 1 is about 4 m tall)
function tree(x, z, s = 1, y = 0) {
  const g = place(layers.plants, x, z, rand() * 360, y);
  trees.push(g);
  cyl(g, 0.05 * s, 0.08 * s, 2.4 * s, 5, C.trunk, 0, 0, 0);
  for (const [bx, by, bz, r] of [[0, 2.9, 0, 0.85], [0.55, 2.5, 0.2, 0.55], [-0.45, 2.6, -0.3, 0.6], [0.1, 3.5, 0.1, 0.55]]) {
    const blob = addMesh(g, new THREE.IcosahedronGeometry(r * s, 0), mat(rand() < 0.5 ? C.leaf : "#6d8a42"), bx * s, by * s, bz * s);
    blob.rotation.set(rand() * 3, rand() * 3, 0);
  }
}

function buildCourtyard() {
  // the planted bed in the middle and its tree (top measured at 4.95 m)
  plantedBed(BED.x0, BED.x1, BED.z0, BED.z1, 420);
  tree(1.0, 2.9, 1.3, 0.4);
  blocked(BED.x0, BED.x1, BED.z0, BED.z1);

  // low shrub planters at the foot of the CCA facade
  for (const [z0, z1] of [[13, 21], [-14, -6]]) box(layers.plants, 2.0, 0.8, z1 - z0, C.hedge, CCA.x + 1.4, WALK.top, (z0 + z1) / 2);
  box(layers.plants, 2.0, 0.8, 8, C.hedge, CCA.x + 1.4, 0, -17);
  blocked(CCA.x + 0.4, CCA.x + 2.4, -21, -13);

  // hedge planter at the end of the courtyard, then a row of young trees before the fence
  box(layers.plants, 4.9, 1.1, 1.8, C.hedge, 2.3, 0, -13);
  blocked(2.3 - 2.45, 2.3 + 2.45, -13.9, -12.1);
  for (const x of [-7.5, -3, 1.5, 5.8, 9.0]) {
    tree(x, -21.5, 1.0);
    blocked(x - 0.15, x + 0.15, -21.65, -21.35);
  }

  // the main gate: black picket fence across the courtyard end, taller posts,
  // and a gap for the walk-through gate (built in buildGate)
  const fence = batch();
  const fx0 = COURT.x0;
  const fx1 = TIMBER.x0;
  for (let x = fx0; x <= fx1; x += 0.2) {
    if (x > GATE.x0 - 0.1 && x < GATE.x1 + 0.1) continue;
    fence.box(0.03, 2.4, 0.03, C.black, x, 0, COURT.z0);
  }
  for (const y of [0.1, 2.3]) {
    for (const [a, b] of [[fx0, GATE.x0], [GATE.x1, fx1]]) fence.box(b - a, 0.06, 0.06, C.black, (a + b) / 2, y, COURT.z0);
  }
  for (const x of [fx0, -3.5, fx1]) fence.box(0.2, 3.0, 0.2, C.black, x, 0, COURT.z0);
  fence.addTo(scene, true);
  buildGate();

  // red A-frame sign on the paving
  const sign = place(scene, 3.4, 12.3, 0);
  blocked(3.05, 3.75, 12.0, 12.6);
  // two leaves leaning together: they meet along the top and stand apart on the ground, like an A
  for (const s of [-1, 1]) {
    const leaf = box(sign, 0.62, 0.95, 0.03, C.sign, 0, 0, s * 0.086);
    leaf.rotation.x = -s * 0.18;
  }
}

/* ==================================================================
   THE GATE AND THE WALKER
   A small caped figure stands in the courtyard. Click the paving and
   it walks there, around the planters; click the gate (or the street
   beyond it) and it walks out, which ends the visit.
================================================================== */

let gateLeaves = []; // { pivot, side }: hinged on the posts, swinging out toward the street
let gateAngle = 0;

function buildGate() {
  const z = COURT.z0;
  const mid = (GATE.x0 + GATE.x1) / 2;
  const g = new THREE.Group();
  g.userData.action = "leave"; // clicking any part of it walks out
  scene.add(g);

  // two square posts with pyramid caps, and a bar across the top
  for (const x of [GATE.x0, GATE.x1]) {
    box(g, 0.26, 3.2, 0.26, C.black, x, 0, z);
    box(g, 0.36, 0.08, 0.36, C.black, x, 3.2, z);
    const cap = addMesh(g, new THREE.ConeGeometry(0.22, 0.32, 4), mat(C.black), x, 3.44, z);
    cap.rotation.y = Math.PI / 4;
  }
  box(g, GATE.x1 - GATE.x0, 0.08, 0.08, C.black, mid, 2.95, z);

  // two leaves of pickets; their tops rise to an arch where they meet
  const hinge0 = GATE.x0 + 0.15;
  const hinge1 = GATE.x1 - 0.15;
  const w = (hinge1 - hinge0) / 2 - 0.02;
  gateLeaves = [];
  for (const side of [1, -1]) {
    const pivot = place(g, side > 0 ? hinge0 : hinge1, z, 0);
    const leaf = batch();
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const u = 0.04 + (i / n) * (w - 0.08);
      const h = 2.15 + 0.35 * Math.sin((Math.PI / 2) * (u / w));
      leaf.box(0.035, h, 0.035, C.black, side * u, 0.05, 0);
    }
    for (const y of [0.1, 1.1, 2.05]) leaf.box(w, 0.06, 0.06, C.black, (side * w) / 2, y, 0);
    leaf.addTo(pivot, true);
    gateLeaves.push({ pivot, side });
  }

  // invisible click target filling the opening
  const target = new THREE.Mesh(
    new THREE.BoxGeometry(GATE.x1 - GATE.x0, 2.8, 0.6),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
  );
  target.position.set(mid, 1.4, z);
  g.add(target);
}

// ---------- where the walker can go ----------

const R = 0.4; // how close the walker's centre comes to anything
const blocks = []; // rectangles on the floor [x0, x1, z0, z1], grown by R
function blocked(x0, x1, z0, z1, snap = true) {
  blocks.push({ r: [x0 - R, x1 + R, z0 - R, z1 + R], snap });
}
// the open paving: from the CCA's low planters to the plaza wall, the fence to the bleachers
const BOUNDS = [COURT.x0 + R, COURT.x1 - R, COURT.z0 + R, BLEACH.z0 - R];
// the raised walk and its steps, and the timber building, are walls: a click there is ignored
function blockWalls() {
  blocked(COURT.x0, WALK.x1 + 1.5, WALK.z0, COURT.z1, false);
  blocked(TIMBER.x0, TIMBER.x1, TIMBER.z0, TIMBER.z1, false);
}

const inside = (x, z, [x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1;
const inBounds = (x, z) => x >= BOUNDS[0] && x <= BOUNDS[1] && z >= BOUNDS[2] && z <= BOUNDS[3];

// does the segment a-b pass through the inside of rectangle r? (Liang-Barsky)
function crosses(ax, az, bx, bz, [x0, x1, z0, z1]) {
  let t0 = 0;
  let t1 = 1;
  const dx = bx - ax;
  const dz = bz - az;
  for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dz, az - z0], [dz, z1 - az]]) {
    if (p === 0) {
      if (q <= 0) return false;
      continue;
    }
    const t = q / p;
    if (p < 0) {
      if (t > t1) return false;
      t0 = Math.max(t0, t);
    } else {
      if (t < t0) return false;
      t1 = Math.min(t1, t);
    }
  }
  return t1 - t0 > 1e-6;
}

// shortest way from a to b around the blocks: a visibility graph over the blocks' corners
function findPath(a, b) {
  const E = 0.03;
  const nodes = [a, b];
  for (const { r } of blocks) {
    for (const x of [r[0] - E, r[1] + E]) {
      for (const z of [r[2] - E, r[3] + E]) {
        if (inBounds(x, z) && !blocks.some((o) => inside(x, z, o.r))) nodes.push({ x, z });
      }
    }
  }
  // a block the walker already stands in can't stop it walking out of it
  const live = blocks.filter((o) => !inside(a.x, a.z, o.r));
  const clear = (p, q) => !live.some((o) => crosses(p.x, p.z, q.x, q.z, o.r));
  const dist = nodes.map(() => Infinity);
  const prev = nodes.map(() => -1);
  const done = nodes.map(() => false);
  dist[0] = 0;
  for (;;) {
    let i = -1;
    for (let j = 0; j < nodes.length; j++) if (!done[j] && dist[j] < Infinity && (i < 0 || dist[j] < dist[i])) i = j;
    if (i < 0) return null;
    if (i === 1) break;
    done[i] = true;
    for (let j = 0; j < nodes.length; j++) {
      if (done[j]) continue;
      const d = dist[i] + Math.hypot(nodes[j].x - nodes[i].x, nodes[j].z - nodes[i].z);
      if (d < dist[j] && clear(nodes[i], nodes[j])) {
        dist[j] = d;
        prev[j] = i;
      }
    }
  }
  const path = [];
  for (let i = 1; i !== 0; i = prev[i]) path.unshift({ x: nodes[i].x, z: nodes[i].z });
  return path;
}

// a click inside a small block (the bed, a planter) walks to its nearest edge instead
function walkable(x, z) {
  for (const { r, snap } of blocks) {
    if (!inside(x, z, r)) continue;
    if (!snap) return null;
    const out = [[r[0] - 0.05, z, x - r[0]], [r[1] + 0.05, z, r[1] - x], [x, r[2] - 0.05, z - r[2]], [x, r[3] + 0.05, r[3] - z]];
    out.sort((p, q) => p[2] - q[2]);
    [x, z] = out.find(([px, pz]) => inBounds(px, pz) && !blocks.some((o) => inside(px, pz, o.r))) || [];
    if (x === undefined) return null;
  }
  return inBounds(x, z) ? { x, z } : null;
}

// ---------- the figure: a white cape over a navy robe ----------

const W = { start: { x: 6.5, z: 9.5 }, speed: 2.6, turn: 10 };
const FLOOR = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let walker = null;

// the figure gets its own materials, so the wireframe toggle leaves it solid
function solid(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.8, ...extra });
}

function buildWalker() {
  const g = new THREE.Group();
  g.userData.action = "walker";
  g.userData.marker = true; // a glowing dot rides over its head until you click it (see stepWalker)
  const body = new THREE.Group(); // bobs while walking
  g.add(body);
  const navy = solid("#2b3557");
  const sleeve = solid("#3c5286");
  const white = solid("#eef0f2", { side: THREE.DoubleSide });

  const feet = [-1, 1].map((s) => addMesh(body, new THREE.BoxGeometry(0.1, 0.08, 0.2), solid("#1b2036"), s * 0.08, 0.04, 0.02));
  // robe: a six-sided skirt, wider at the hem
  addMesh(body, new THREE.CylinderGeometry(0.13, 0.25, 0.72, 6), navy, 0, 0.42, 0);
  // sleeves poking out under the cape
  for (const s of [-1, 1]) {
    const arm = addMesh(body, new THREE.CylinderGeometry(0.05, 0.085, 0.42, 5), sleeve, s * 0.26, 0.82, 0.02);
    arm.rotation.z = s * 0.45;
  }

  // cape: an open cone hung from the shoulders, its hem cut into points
  const capeGeo = new THREE.CylinderGeometry(0.1, 0.46, 0.62, 9, 1, true);
  const pos = capeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) < 0) pos.setY(i, pos.getY(i) + (i % 2 ? 0.07 : -0.03));
  }
  capeGeo.translate(0, -0.31, 0); // pivot at the shoulders, so it can sway
  const cape = addMesh(body, capeGeo, white, 0, 1.26, 0);
  addMesh(body, new THREE.CylinderGeometry(0.09, 0.12, 0.1, 6), navy, 0, 1.24, 0); // collar
  addMesh(body, new THREE.OctahedronGeometry(0.035, 0), solid("#e2bd45"), 0, 1.13, 0.17); // gold clasp

  // dark head
  addMesh(body, new THREE.IcosahedronGeometry(0.13, 0), solid("#141519"), 0, 1.38, 0.02);

  scene.add(g);
  // outside: back in after the goodbye, it stands on the sidewalk and comes in through the gate (walkTo)
  walker = { g, body, feet, cape, x: 0, z: 0, heading: 0, face: null, path: [], phase: 0, last: 0, leaving: false, gone: false, outside: false };
  resetWalker();
}

function resetWalker() {
  Object.assign(walker, { x: W.start.x, z: W.start.z, heading: Math.PI, face: null, path: [], leaving: false, gone: false, outside: false });
  gateAngle = 0;
}

// a coral ring on the paving where you clicked
let ring = null;
function showRing(x, z) {
  ring ??= new THREE.Mesh(
    new THREE.RingGeometry(0.22, 0.34, 20).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: "#e08a6a", transparent: true, depthWrite: false }),
  );
  scene.add(ring);
  ring.position.set(x, 0.03, z);
  ring.userData.start = performance.now();
}

// a faint ring on the paving under the pointer, where a click would send the walker (see hover)
let aimRing = null;
function showAim(goal) {
  if (!goal) {
    if (aimRing) aimRing.visible = false;
    return;
  }
  aimRing ??= new THREE.Mesh(
    new THREE.RingGeometry(0.26, 0.32, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }),
  );
  scene.add(aimRing);
  aimRing.visible = true;
  aimRing.position.set(goal.x, 0.025, goal.z);
  // pale on the dark paving before dawn, ink once it is light
  aimRing.material.color.set(mood.dark ? "#f6eee9" : "#24120c");
  aimRing.material.opacity = mood.dark ? 0.85 : 0.55;
}

// where a click on `hit` (the first thing under the pointer, or null) along `ray` would send the
// walker: { gate: true } out through the gate, { x, z } a spot on the paving, or null (a wall, a roof)
function aimAt(hit, ray) {
  let through = false; // trees, cars and the walker: the paving behind them
  for (let o = hit?.object; o; o = o.parent) {
    if (o.userData.action === "leave") return { gate: true };
    if (o.userData.action === "walker" || [layers.plants, layers.cars].includes(o)) through = true;
  }
  let p = null;
  if (hit && !through) {
    if (hit.point.y > 0.7) return null; // a wall or a roof
    p = hit.point;
  } else {
    p = ray.intersectPlane(FLOOR, new THREE.Vector3());
  }
  if (!p) return null;
  // the sidewalk or street past the fence: out through the gate
  if (p.z < COURT.z0 && p.x > COURT.x0 && p.x < TIMBER.x0) return { gate: true };
  return { x: p.x, z: p.z };
}

// returns true if the walker is on its way. Outside the gate, it first comes in through it
function walkTo(x, z) {
  const goal = walkable(x, z);
  if (!goal) return false;
  const mid = (GATE.x0 + GATE.x1) / 2;
  const door = walker.outside ? [{ x: mid, z: COURT.z0 - 1.0 }, { x: mid, z: BOUNDS[2] + 0.05 }].filter((p) => p.z > walker.z + 0.01) : [];
  const from = door.length ? door[door.length - 1] : { x: walker.x, z: walker.z };
  const path = findPath(from, goal);
  if (!path) return false;
  walker.path = [...door, ...path];
  walker.face = null;
  showRing(goal.x, goal.z);
  return true;
}

// to the gate, through it, and a step onto the sidewalk; then turn back to face the school
function leave() {
  const mid = (GATE.x0 + GATE.x1) / 2;
  const path = findPath({ x: walker.x, z: walker.z }, { x: mid, z: BOUNDS[2] + 0.05 });
  if (!path) return;
  walker.path = [...path, { x: mid, z: COURT.z0 - 1.0 }, { x: mid, z: COURT.z0 - 1.7 }];
  walker.face = 0;
  walker.leaving = true;
  showRing(mid, COURT.z0 - 1.7);
}

// each frame: walk along the path, swing the gate, animate the figure.
// Returns "leave" on the frame the walker steps out through the gate
function stepWalker(now) {
  const w = walker;
  const dt = Math.min((now - (w.last || now)) / 1000, 0.05);
  w.last = now;
  let moving = false;
  let want = w.heading;
  if (w.path.length) {
    const p = w.path[0];
    const dx = p.x - w.x;
    const dz = p.z - w.z;
    const d = Math.hypot(dx, dz);
    const step = W.speed * dt;
    if (d <= step) {
      w.x = p.x;
      w.z = p.z;
      w.path.shift();
    } else {
      w.x += (dx / d) * step;
      w.z += (dz / d) * step;
    }
    if (d > 1e-4) want = Math.atan2(dx, dz);
    moving = true;
  } else if (w.face !== null) {
    want = w.face;
  }
  // turn the short way round
  let da = want - w.heading;
  da = Math.atan2(Math.sin(da), Math.cos(da));
  w.heading += da * Math.min(1, dt * W.turn);

  // walk cycle: bob, feet, cape trailing behind
  w.phase = moving ? w.phase + dt * W.speed * 4.4 : w.phase * Math.max(0, 1 - dt * 6);
  const swing = Math.sin(w.phase);
  const idle = Math.sin(now / 700) * 0.008;
  w.body.position.y = moving ? Math.abs(swing) * 0.05 : idle;
  w.feet.forEach((f, i) => (f.position.z = 0.02 + (i ? swing : -swing) * 0.12));
  w.cape.rotation.x += ((moving ? -0.28 + Math.sin(w.phase * 2) * 0.05 : 0) - w.cape.rotation.x) * Math.min(1, dt * 6);
  w.cape.rotation.z = moving ? swing * 0.04 : 0;
  w.g.position.set(w.x, w.z < COURT.z0 ? 0.12 : 0, w.z);
  w.g.rotation.y = w.heading;
  // its glowing dot goes where it goes, until it has been clicked (the white dove) or it is leaving
  const dot = w.g.userData.dot;
  if (dot) {
    dot.position.set(w.x, w.g.position.y + 1.8, w.z);
    dot.visible = !said.has("dove") && !w.leaving;
  }

  // the gate swings open as the walker comes near it
  const mid = (GATE.x0 + GATE.x1) / 2;
  if (w.outside && w.z > BOUNDS[2]) w.outside = false; // in through the gate
  const near = w.leaving || w.outside || Math.hypot(w.x - mid, w.z - COURT.z0) < 3.2;
  gateAngle += ((near ? 1.35 : 0) - gateAngle) * Math.min(1, dt * 2.5);
  for (const { pivot, side } of gateLeaves) pivot.rotation.y = side * gateAngle;

  if (ring) {
    const t = (now - ring.userData.start) / 900;
    ring.visible = t < 1;
    ring.material.opacity = 1 - t;
    ring.scale.setScalar(1 + t * 0.6);
  }

  if (w.leaving && !w.gone && w.z < COURT.z0 - 0.3) {
    w.gone = true;
    return "leave";
  }
  return null;
}

/* ==================================================================
   STREETS: cars past the gate and past the bridge
================================================================== */

function car(x, z, turn, color, len = 4.6) {
  const g = place(layers.cars, x, z, turn);
  const wid = 1.8;
  box(g, len, 0.62, wid, color, 0, 0.3, 0);
  taperedBox(g, len * 0.55, 0.5, wid - 0.1, len * 0.33, wid - 0.35, C.carGlass, -0.2, 0.92, 0, -0.15);
  box(g, len * 0.31, 0.05, wid - 0.4, color, -0.35, 1.42, 0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const wheel = addMesh(g, new THREE.CylinderGeometry(0.33, 0.33, 0.24, 8), mat(C.tyre), sx * (len / 2 - 0.85), 0.33, sz * (wid / 2 - 0.08));
      wheel.rotation.x = Math.PI / 2;
    }
  }
}

function motorbike(x, z, color) {
  const g = place(layers.cars, x, z, 0);
  box(g, 1.6, 0.35, 0.25, color, 0, 0.45, 0);
  box(g, 0.5, 0.15, 0.3, C.black, -0.3, 0.8, 0);
  for (const sx of [-0.6, 0.6]) {
    const w = addMesh(g, new THREE.CylinderGeometry(0.3, 0.3, 0.1, 8), mat(C.tyre), sx, 0.3, 0);
    w.rotation.x = Math.PI / 2;
  }
}

function buildStreets() {
  const colors = ["#b3232b", "#e9ebeb", "#a4a8ad", "#1f2328", "#283255", "#c3c6ca"];
  // just past the gate, as in the phone photos: red car, white pickup, red car, motorbikes
  car(-6.5, COURT.z0 - 5.5, 0, "#b3232b");
  car(-0.5, COURT.z0 - 5.5, 0, "#eceeee", 5.2);
  car(5.5, COURT.z0 - 5.5, 0, "#b3232b");
  motorbike(-3.2, COURT.z0 - 3.6, "#c62f3a");
  motorbike(-1.6, COURT.z0 - 3.6, C.black);
  for (let x = -36; x < 36; x += 5.4) {
    if (rand() < 0.3) continue;
    car(x, COURT.z0 - 12.5, 0, colors[Math.floor(rand() * colors.length)]);
  }
  // past the bridge: the cars the drone saw, parked along the street
  for (const [x, color] of [[-3.4, "#e9ebeb"], [-8.6, "#e9ebeb"], [-13.1, "#f2f2f0"], [-18.8, "#e9ebeb"], [-26, "#c3c6ca"], [4, "#a4a8ad"], [10, "#1f2328"]]) {
    car(x, BRIDGE.z1 + 4.6, 0, color, x === -13.1 ? 5.9 : 4.6);
  }
}

// early morning, cool and clear: the sun is still low behind the bridge, so the far
// end of the courtyard lies in shadow and everything in the sun throws a long one
// toward the gate; the sky lights the shade blue
// the lights of the clear morning; stepDawn() takes them back to before dawn and up again
let lights = null;
function buildLights() {
  const hemi = new THREE.HemisphereLight("#d3e6f6", "#8b979f", 1.3);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#ffeccb", 4.0);
  sun.position.set(31, 46, 104);
  sun.target.position.set(0, 0, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  for (const side of ["left", "bottom"]) sun.shadow.camera[side] = -70;
  for (const side of ["right", "top"]) sun.shadow.camera[side] = 70;
  sun.shadow.camera.far = 240;
  sun.shadow.bias = -0.0008;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight("#cfe0ff", 0.4);
  fill.position.set(30, 20, -30);
  scene.add(fill);
  lights = { hemi, sun, fill };
}

// the morning air: the young trees sway,
// and the grass leans over in waves that cross the beds
function stir(now) {
  const t = now / 1000;
  trees.forEach((g, i) => {
    g.rotation.z = Math.sin(t * 0.8 + i * 2.1) * 0.012;
    g.rotation.x = Math.sin(t * 0.6 + i * 1.3) * 0.009;
  });
  for (const grass of grasses) {
    const pos = grass.mesh.geometry.attributes.position;
    const rest = (grass.rest ??= pos.array.slice()); // where every point stands in still air
    for (let i = 0; i < rest.length; i += 3) {
      const lift = rest[i + 1] - grass.top; // only the tips move; the foot of a tuft stays put
      if (lift < 0.02) continue;
      const lean = lift * (0.1 * Math.sin(t * 1.7 + rest[i] * 1.3 + rest[i + 2] * 0.7) + 0.04 * Math.sin(t * 3.3 + rest[i + 2] * 2.1));
      pos.array[i] = rest[i] + lean;
      pos.array[i + 2] = rest[i + 2] + lean * 0.5;
    }
    pos.needsUpdate = true;
  }
}

/* ==================================================================
   THE POEM'S LAST STANZA
   One glowing dot at a time leads the walker through it:
   1. over the walker's head: "Morning came…", the raven become a dove
   2. on the paving a few steps ahead: "The scars would heal.", and the walker
      goes there (this is how you learn the paving can be clicked)
   3. in front of where the timber building stands: the walker goes
      there, the building rises out of the ground, "Behind me…"
   4. under the school's name on the CCA glass: the camera turns to it,
      the walker goes there, the name fades away, "The marks I left…"
   5. at the gate: the walker goes out, "The sun was up…", and the
      courtyard falls away (the ending)
   Walking anywhere else on the paving still works, but only the dots
   move the stanza on. The hour goes by the order the lines come in,
   and the last one, at the gate, is always 6:30.
================================================================== */

const events = []; // handed to the page by update(), one a frame
const said = new Set();
const CLOCK = ["6:05 am", "6:10 am", "6:15 am", "6:25 am"];
function say(key) {
  if (said.has(key)) return;
  said.add(key);
  const time = key === "leave" ? undefined : CLOCK[Math.min(said.size - 1, CLOCK.length - 1)];
  events.push({ verse: key, time });
}

// the dots on the ground, in order, and where the walker stands to use each
const SPOTS = {
  letgo: { x: 7, z: 2 }, // a few steps ahead of where the walker starts, east of the planted bed
  rising: { x: 7.5, z: -9 }, // before the timber building's corner
  name: { x: -7, z: -9 }, // under the middle of "California College of the Arts"
};
const GATE_DOT = [(GATE.x0 + GATE.x1) / 2, 1.5, COURT.z0 + 0.3];
// where the camera goes to watch the name fade, and then to see the gate
const SEE = {
  // from the courtyard's south end, along the glass: "CCA" and the whole name, to the right of the poem panel
  // (face on, "CCA" would be at the left, behind the panel); clear of the timber building, risen by then
  name: { pos: [8, 6, -25], target: [-11, 4.6, -0.6] },
  // from the name the camera turns right round to the gate: slowly, its gaze running along the glass
  // where the name was (the other way round it would stare into the plaza's blank wall), rising a little
  // on the way (see turnPlan in the page's script)
  gate: { pos: [-3, 3.6, -4], target: [3.9, 1.2, -26], dur: 5500, turn: { lift: 2, spin: -1 } },
};
const NAME = { fade: 2000, gateAfter: 2600 }; // ms the name takes to fade; ms from its line to the gate's dot

let spots = {}; // the dots' anchors: letgo, rising, name, gate
let heading = null; // the dot the walker is walking to: its key, or null
let nameGone = 0; // when the name began to fade, or 0
let gateAt = 0; // when the gate's dot comes up, or 0
let gateOpen = false; // the gate's dot is up: the gate (or the street) can be clicked (not after the goodbye)
let nameOffered = false; // the dot under the school's name has come up

function buildSpots() {
  spots = {};
  for (const [key, p] of [...Object.entries(SPOTS).map(([k, v]) => [k, [v.x, 0.35, v.z]]), ["gate", GATE_DOT]]) {
    const anchor = new THREE.Object3D(); // nothing to see or hit: only its dot can be clicked
    anchor.userData.marker = true;
    anchor.userData.action = `dot:${key}`;
    anchor.userData.dotAt = p;
    scene.add(anchor);
    spots[key] = anchor;
  }
}

function showDot(key) {
  for (const [k, a] of Object.entries(spots)) if (a.userData.dot) a.userData.dot.visible = k === key;
}

// a ground dot clicked: walk to it (the gate's walks out)
function useDot(key) {
  if (key === "gate") {
    if (!gateOpen) return;
    showDot(null);
    return leave();
  }
  const p = SPOTS[key];
  if (!walkTo(p.x, p.z)) return;
  heading = key;
  showDot(null);
  if (key === "letgo") say("letgo");
  if (key === "name") events.push({ fly: SEE.name });
}

// the walker has reached the dot it was sent to
function arrive(key, now) {
  if (key === "letgo") showDot("rising");
  if (key === "rising") rising.wanted = true; // after a moment up it comes (stepTimber); its line comes with it
  if (key === "name") nameGone = now;
}

function stepVerses(now) {
  // walking to a dot: arrived, or sent somewhere else on the way (then the dot comes back)
  if (heading && !walker.path.length) {
    const p = SPOTS[heading];
    if (Math.hypot(walker.x - p.x, walker.z - p.z) < 0.3) arrive(heading, now);
    else showDot(heading);
    heading = null;
  }
  if (rising.on) say("rising");
  // the building is a third of the way up: on to the school's name, while it goes on rising
  if (rising.on && rising.level * RISE.secs >= RISE.offer && !nameOffered) {
    nameOffered = true;
    showDot("name");
  }
  // the name fades away, and then its line; a little later the gate
  if (nameGone) {
    const t = Math.min((now - nameGone) / NAME.fade, 1);
    nameSheet.material.opacity = 1 - t;
    nameSheet.visible = t < 1;
    if (t >= 1 && !said.has("marks")) {
      say("marks");
      gateAt = now + NAME.gateAfter;
    }
  }
  if (gateAt && now > gateAt) {
    gateAt = 0;
    gateOpen = true;
    showDot("gate");
    events.push({ fly: SEE.gate });
  }
  const mid = (GATE.x0 + GATE.x1) / 2;
  if (walker.leaving && Math.hypot(walker.x - mid, walker.z - COURT.z0) < 3.2) say("leave");
}

function restartVerses() {
  said.clear();
  events.length = 0;
  heading = null;
  nameGone = 0;
  gateAt = 0;
  gateOpen = false;
  nameOffered = false;
  nameSheet.material.opacity = 1;
  nameSheet.visible = true;
  showDot(null); // the walker's own dot is the first (stepWalker shows it)
  startDawn();
}

/* ==================================================================
   DAWN
   The courtyard grows light as the stanza goes on, as the studio
   grew dark: from before dawn to the clear early morning, a step
   with each line (HOURS, blended; see stepDawn).
================================================================== */

const col = (hex) => new THREE.Color(hex);
const HOURS = [
  // A morning, not an evening: it starts in the cold blue before dawn, and warms only to a pale gold
  // with a cool, milky mist (no pink or mauve, the colours of a sunset), then to white daylight.
  // before dawn: the blue hour, a deep blue sky, cool grey-blue at the horizon, almost no sun
  {
    hemiSky: col("#4f6390"), hemiGround: col("#252c3a"), hemi: 0.6, sun: col("#b9c4e6"), sunLight: 0.2, sunY: 4, fill: 0.22,
    skyTop: col("#142443"), skyHorizon: col("#4d6788"), skyGround: col("#2c374d"), fog: col("#4a5b75"),
    tint: col("#d8e4ff"), saturation: 0.7, vignette: 0.5,
  },
  // first light: a clear blue overhead, a thin pale gold at the horizon, a cool morning mist, long faint shadows
  {
    hemiSky: col("#8ea6cc"), hemiGround: col("#4d5868"), hemi: 0.9, sun: col("#ffe0b0"), sunLight: 1.3, sunY: 14, fill: 0.3,
    skyTop: col("#3d6699"), skyHorizon: col("#e9dcc0"), skyGround: col("#9aa9bb"), fog: col("#bccad6"),
    tint: col("#f2f4f6"), saturation: 0.8, vignette: 0.42,
  },
  // day: pale blue, the light whiter, the shadows clear
  {
    hemiSky: col("#c2d7ec"), hemiGround: col("#74818e"), hemi: 1.15, sun: col("#fff0d8"), sunLight: 3.0, sunY: 32, fill: 0.36,
    skyTop: col("#86b2d4"), skyHorizon: col("#eef0ea"), skyGround: col("#c3cfd6"), fog: col("#d4dfe6"),
    tint: col("#f8fafd"), saturation: 0.92, vignette: 0.34,
  },
  // the clear early morning
  {
    hemiSky: col("#d3e6f6"), hemiGround: col("#8b979f"), hemi: 1.3, sun: col("#ffeccb"), sunLight: 4.0, sunY: 46, fill: 0.4,
    skyTop: col("#9cc4de"), skyHorizon: col("#e9f1ee"), skyGround: col("#d3e0e4"), fog: col("#dde8ec"),
    tint: col("#f6faff"), saturation: 0.95, vignette: 0.3,
  },
];
const LINES = 5; // the stanza's lines: each one takes the light a step on
const PER_STEP = 4.5; // seconds one step takes

let light = 0; // 0 before dawn -> 1 the clear morning
let lastDawn = 0;
const mood = {
  sky: { top: col("#000"), horizon: col("#000"), ground: col("#000") },
  fog: { color: col("#000"), near: 45, far: 240, ref: 60 },
  grade: { tint: col("#fff"), saturation: 1, grain: 0.07, vignette: 0.3 },
  dark: true,
};

const blended = new THREE.Color();
function at(pick) {
  const s = Math.min(light * (HOURS.length - 1), HOURS.length - 1.0001);
  const i = Math.floor(s);
  const a = pick(HOURS[i]);
  const b = pick(HOURS[i + 1]);
  return typeof a === "number" ? a + (b - a) * (s - i) : blended.lerpColors(a, b, s - i);
}

function startDawn() {
  light = 0;
  lastDawn = 0;
  paintDawn();
}

function stepDawn(now) {
  const dt = Math.min((now - (lastDawn || now)) / 1000, 0.25);
  lastDawn = now;
  const goal = said.size / LINES;
  if (light < goal) {
    light = Math.min(goal, light + dt / (PER_STEP * LINES));
    paintDawn();
  }
}

function paintDawn() {
  const L = lights;
  L.hemi.color.copy(at((h) => h.hemiSky));
  L.hemi.groundColor.copy(at((h) => h.hemiGround));
  L.hemi.intensity = at((h) => h.hemi);
  L.sun.color.copy(at((h) => h.sun));
  L.sun.intensity = at((h) => h.sunLight);
  L.sun.position.y = at((h) => h.sunY); // the sun climbs, and the shadows shorten
  L.fill.intensity = at((h) => h.fill);
  mood.sky.top.copy(at((h) => h.skyTop));
  mood.sky.horizon.copy(at((h) => h.skyHorizon));
  mood.sky.ground.copy(at((h) => h.skyGround));
  mood.fog.color.copy(at((h) => h.fog));
  mood.grade.tint.copy(at((h) => h.tint));
  mood.grade.saturation = at((h) => h.saturation);
  mood.grade.vignette = at((h) => h.vignette);
  mood.dark = light < 0.2; // pale text over the dark before dawn
}

export default {
  title: POEM.main.place,
  // no title card and no intro photo: the way in is a plain white fade, onto this view
  start: "walk",
  ambience: { sound: "morning" }, // birds, and a little air
  // before dawn to the clear early morning, with a thin mist over the far end: stepDawn() keeps it up to date
  mood,
  hint: "Click the glowing dots · click the paving to walk · drag to orbit",
  // walking out through the gate: the camera rises behind the walker, the scene turns
  // to wireframe, then the camera pulls back over the courtyard while everything shatters
  // and scatters, from the middle of the courtyard outward; then the goodbye card
  ending: {
    view: { pos: [-2, 10, -6], target: [3.9, 1.2, -26], fov: 45 },
    wide: { pos: [-4, 21, 26], target: [3, 0, -18], fov: 45 },
    from: [(BED.x0 + BED.x1) / 2, 0, (BED.z0 + BED.z1) / 2],
    title: POEM.main.goodbye,
    back: "gate", // the view to come back to
    hint: "Click the paving to walk · drag to orbit", // and the hint then: the poem is over, but the walker can still walk
  },
  layers: [
    { key: "cars", label: "Cars" },
    { key: "plants", label: "Trees & plants" },
    { key: "neighbours", label: "Neighbours" },
  ],
  views: {
    // iPhone 16 Pro at 2x (47 mm) and 3x (66 mm), from the top of the bleachers;
    // placed by fitting the sign, the bed's tree and the bed's corners
    gate: {
      label: "Courtyard",
      pos: [6.71, 4.27, 31.08],
      target: [4.76, 4.37, 21.27],
      photo: { fov: 30.88, aspect: 4 / 3, name: "IMG_4593", src: "photos/main_gate.jpg" },
    },
    garden: {
      label: "Garden",
      pos: [6.71, 4.27, 31.08],
      target: [3.64, 3.61, 21.59],
      photo: { fov: 22.25, aspect: 4 / 3, name: "IMG_4592", src: "photos/main_gate_garden.jpg" },
    },
    // where the scene opens: down in the courtyard, the CCA glass on the left, the gate ahead, and the
    // walker well inside the picture on the right (at 4:3 too, where the picture is narrowest)
    walk: { label: "Walk", pos: [4.8, 2.6, 22.5], target: [-1.5, -0.5, -8], fov: 55 },
    overview: { label: "Overview", pos: [55, 50, 55], target: [2, 0, 2], fov: 45 },
    plan: { label: "Plan", pos: [2, 120, 4.01], target: [2, 0, 4], fov: 45 },
  },

  build() {
    reseed(5);
    scene = new THREE.Scene();
    layers = makeLayers(scene, this.layers);
    trees = [];
    grasses = [];
    buildLights();
    buildGround();
    buildCCA();
    buildTimber();
    buildPlaza();
    buildBridge();
    buildBleachers();
    buildNeighbours();
    buildCourtyard();
    buildStreets();
    blockWalls();
    buildWalker();
    buildSpots();
    buildStreetEdge();
    // every surface can shatter for the ending
    scene.traverse((obj) => {
      if (!obj.isMesh) return;
      shatterable(obj);
      dissolvable(obj.material);
    });
    return scene;
  },

  // a click that didn't hit a scan or a door: `hit` is the first thing under the
  // pointer (or null), `ray` the pointer's ray
  click(hit, ray, picked) {
    if (walker.leaving) return;
    // the first click on the walker (or its dot): the raven has become a white dove; the first dot on the ground comes up
    if (picked?.action === "walker" && !said.has("dove")) {
      say("dove");
      return showDot("letgo");
    }
    if (picked?.action?.startsWith("dot:")) return useDot(picked.action.slice(4));
    const aim = aimAt(hit, ray);
    if (!aim) return;
    if (aim.gate) return gateOpen ? useDot("gate") : undefined; // not before its dot is up
    walkTo(aim.x, aim.z);
  },

  // the pointer has moved (or the camera has): a faint ring on the paving where a click would
  // send the walker. `hit` and `ray` as for click(); `lit` is true over a lit dot (no ring then).
  // Called with nothing when the pointer is off the scene, or dragging it
  hover(hit, ray, lit) {
    const aim = ray && !lit && !walker.leaving ? aimAt(hit, ray) : null;
    showAim(aim && !aim.gate ? walkable(aim.x, aim.z) : null);
  },

  // called every frame; returns "leave" when the walker has stepped out of the gate
  update(camera, now) {
    stir(now);
    const leave = stepWalker(now);
    stepTimber(Math.min((now - (lastRise || now)) / 1000, 0.05));
    lastRise = now;
    stepVerses(now);
    stepDawn(now);
    return leave || events.shift();
  },

  // each time the scene comes on screen it starts over: the walker back at its start, the timber building
  // under the ground, the poem from its first dot, and the dark before dawn
  enter() {
    resetWalker(); // back where it starts (after the goodbye, "Walk back in" leaves it outside the gate)
    sinkTimber();
    restartVerses();
    if (ring) ring.visible = false;
    showAim(null);
  },

  // back in after the goodbye: everything stays as it was when the walker went out (the building up,
  // the name gone, the morning light, the walker outside the open gate); only the poem has ended,
  // so there are no dots and the gate and the street do nothing. A click on the paving brings the
  // walker back in through the gate (walkTo). A full restart comes with enter()
  reset() {
    Object.assign(walker, { leaving: false, gone: false, outside: true, path: [] });
    gateOpen = false;
    showDot(null);
    if (ring) ring.visible = false;
    showAim(null);
  },
};
