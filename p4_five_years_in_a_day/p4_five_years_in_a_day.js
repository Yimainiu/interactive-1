import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { materials, dissolve } from "./scenes/lowpoly.js";
import oldGate from "./scenes/old_gate.js";
import idStudio from "./scenes/id_studio.js";
import mainGate from "./scenes/main_gate.js";
import { unlockSound, setAmbience } from "./ambience.js";
import { createAtmosphere } from "./atmosphere.js";
import { POEM } from "./poem.js";
import { addMarkers, pulseMarkers, pick, openScan, closeScan, isOpen, renderViewer } from "./scans.js";

/* ------------------------------------------------------------------
   Five Years in a Day (folder: p4_five_years_in_a_day; copied from 3d_reconstruction_test)
   Low-poly scenes rebuilt from photos. The panel switches between
   the photo, the low-poly model and its wireframe, and hides groups
   of objects.
   Every scene has its own weather and hour (its `mood`), drawn by
   atmosphere.js: rain, dusk falling into night, early morning.
   The panel also picks the style the picture is painted in
   (styles/): on paper, as a watercolour, in oils, under water, or as
   a mosaic of small watercolour dabs.
------------------------------------------------------------------- */

// scene 1, scene 2, ... in button order
const SCENES = { gate: oldGate, studio: idStudio, main: mainGate };

const PHOTO_HOLD = 1600; // ms the photo stays up before the model shows
// keep these two in sync with #photo's transitions in the CSS
const FADE_IN = 500;
const FADE_OUT = 1200;

// ---------- renderer, camera ----------

const canvas = document.querySelector("#scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const atmosphere = createAtmosphere(renderer); // sky, fog and the paper finish

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.maxDistance = 160;

// ---------- page elements ----------

const photo = document.querySelector("#photo");
const photoImg = photo.querySelector("img");
const photoLabel = document.querySelector("#photo-label");
const sceneButtons = document.querySelectorAll("#scenes button");
const modeButtons = document.querySelectorAll("#modes button");
const styleBox = document.querySelector("#styles");
const viewBox = document.querySelector("#views");
const poemBox = document.querySelector("#poem");
document.querySelector("#info h1").textContent = POEM.title; // the poem's name, from poem.js
const layerBox = document.querySelector("#layers");
const hint = document.querySelector("#hint");
const caption = document.querySelector("#caption");
const HINT = hint.textContent; // scenes can swap in their own

const built = {}; // each scene is built the first time it's shown
let active = null; // key of the scene on screen
let current = null; // key of the view the camera sits at
let tween = null;
let intro = null; // the photo-then-model sequence that is running, if any
let mode = "lowpoly"; // what the panel shows as picked: photo, lowpoly or wire
let modelMode = "lowpoly"; // the model look to return to after a photo

// ---------- views ----------

// field of view that fits a photo inside the window (Photo mode lays the real photo over it)
function photoFov(spec) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const fh = Math.min(h, w / spec.aspect) * 0.92;
  photo.style.width = `${fh * spec.aspect}px`;
  photo.style.height = `${fh}px`;
  const half = Math.tan(THREE.MathUtils.degToRad(spec.fov / 2)) * (h / fh);
  return THREE.MathUtils.radToDeg(2 * Math.atan(half));
}

// other views: on tall phone screens, widen so the sides don't get cut off
function viewFov(view) {
  if (view.photo) return photoFov(view.photo);
  const aspect = window.innerWidth / window.innerHeight;
  if (aspect >= 4 / 3) return view.fov;
  const half = (Math.tan(THREE.MathUtils.degToRad(view.fov / 2)) * (4 / 3)) / aspect;
  return Math.min(THREE.MathUtils.radToDeg(2 * Math.atan(half)), 75);
}

function goTo(name, instant = false, dur) {
  const view = SCENES[active].views[name];
  current = name;
  viewBox.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.view === name));

  // drop any leftover spin from the last drag so it can't push the camera off
  controls.enableDamping = false;
  controls.update();
  controls.enableDamping = true;

  const to = {
    pos: new THREE.Vector3(...view.pos),
    target: new THREE.Vector3(...view.target),
    fov: viewFov(view),
  };
  if (instant) {
    tween = null;
    camera.position.copy(to.pos);
    controls.target.copy(to.target);
    camera.fov = to.fov;
    camera.updateProjectionMatrix();
    return;
  }
  tween = {
    start: performance.now(),
    dur,
    from: { pos: camera.position.clone(), target: controls.target.clone(), fov: camera.fov },
    to,
  };
}

function updateTween(now) {
  if (!tween) return;
  const t = Math.min((now - tween.start) / (tween.dur || 1200), 1);
  const e = tween.turn ? (1 - Math.cos(Math.PI * t)) / 2 : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  if (tween.turn) turnStep(tween, e, t === 1);
  else {
    camera.position.lerpVectors(tween.from.pos, tween.to.pos, e);
    controls.target.lerpVectors(tween.from.target, tween.to.target, e);
  }
  camera.fov = THREE.MathUtils.lerp(tween.from.fov, tween.to.fov, e);
  camera.updateProjectionMatrix();
  if (t === 1) tween = null;
}

// A camera move that turns right round (a fly with `turn`): sliding the point it looks at across
// from one target to the other would whip the camera round as that point passed close by, so
// it turns instead, at an even pace, from the way it faced to the way it is to face (yaw by
// `turn.spin`'s way round, +1 or -1, else the short way; pitch and distance blended), on a
// soft sine ease, while it rises `turn.lift` m through the middle of the move, like a crane
const facing = (pos, target) => {
  const d = target.clone().sub(pos);
  return { yaw: Math.atan2(d.x, d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)), dist: d.length() };
};
function turnPlan(from, to, { lift = 0, spin = 0 } = {}) {
  const a = facing(from.pos, from.target);
  const b = facing(to.pos, to.target);
  let yaw = b.yaw - a.yaw;
  yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); // the short way round
  if (spin && Math.sign(yaw) !== Math.sign(spin)) yaw += 2 * Math.PI * Math.sign(spin);
  return { a, b, yaw, lift };
}
function turnStep({ from, to, turn }, e, done) {
  const { a, b } = turn;
  camera.position.lerpVectors(from.pos, to.pos, e);
  camera.position.y += turn.lift * Math.sin(Math.PI * e);
  const yaw = a.yaw + turn.yaw * e;
  const pitch = THREE.MathUtils.lerp(a.pitch, b.pitch, e);
  const dist = THREE.MathUtils.lerp(a.dist, b.dist, e);
  const flat = Math.cos(pitch) * dist;
  controls.target.set(camera.position.x + Math.sin(yaw) * flat, camera.position.y + Math.sin(pitch) * dist, camera.position.z + Math.cos(yaw) * flat);
  if (done) controls.target.copy(to.target); // lands exactly
}

// ---------- display: photo, low-poly or wireframe ----------

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

function setModeButtons(name) {
  mode = name;
  modeButtons.forEach((b) => b.classList.toggle("active", b.dataset.mode === name));
}

// fades the real photo in over the model; resolves once it's loaded
async function showPhoto(spec) {
  photoImg.src = spec.src;
  photoLabel.textContent = `Photo · ${spec.name}`;
  try {
    await photoImg.decode();
  } catch {
    // photo failed to load: the model stays visible
  }
  photoFov(spec);
  photo.hidden = false;
  photo.getBoundingClientRect(); // start the fade from opacity 0
  photo.classList.add("show");
}

function hidePhoto() {
  photo.classList.remove("show");
  setTimeout(() => {
    if (!photo.classList.contains("show")) photo.hidden = true;
  }, FADE_OUT);
}

function setModel(name) {
  modelMode = name;
  materials.forEach((m) => (m.wireframe = name === "wire"));
  setModeButtons(name);
  hidePhoto();
}

// photo mode: stand where a photo was taken and show it
function photoMode() {
  const views = SCENES[active].views;
  if (!current || !views[current].photo) {
    current = Object.keys(views).find((name) => views[name].photo);
  }
  goTo(current, true);
  setModeButtons("photo");
  showPhoto(views[current].photo);
}

modeButtons.forEach((b) =>
  b.addEventListener("click", () => {
    stopIntro();
    if (b.dataset.mode === "photo") photoMode();
    else setModel(b.dataset.mode);
  }),
);

// ---------- folding the panel away ----------

const controlsPanel = document.querySelector("#controls");
const controlsToggle = document.querySelector("#controls-toggle");
function foldControls(folded) {
  controlsPanel.classList.toggle("folded", folded);
  controlsToggle.textContent = folded ? "Show controls" : "Hide";
  controlsToggle.setAttribute("aria-expanded", String(!folded));
  try {
    localStorage.setItem("controls-open", folded ? "" : "1");
  } catch {
    // no storage: the panel just starts folded next time
  }
}
controlsToggle.addEventListener("click", () => foldControls(!controlsPanel.classList.contains("folded")));
// folded unless this viewer opened it last time
try {
  if (localStorage.getItem("controls-open")) foldControls(false);
} catch {
  // no storage: stay folded
}

// ---------- style: how the picture is painted ----------

function setStyle(key) {
  atmosphere.setStyle(key);
  styleBox.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.style === key));
}

styleBox.replaceChildren(
  ...atmosphere.styles.map(({ key, label }) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.dataset.style = key;
    b.addEventListener("click", () => {
      // a style repaints the model, so a photo that is up makes way for it
      stopIntro();
      if (mode === "photo") setModel(modelMode);
      setStyle(key);
    });
    return b;
  }),
);
setStyle(atmosphere.styles[0].key);

// ---------- scenes ----------

function showScene(key) {
  const def = SCENES[key];
  if (!built[key]) {
    built[key] = def.build();
    atmosphere.attach(built[key], def.mood);
    addMarkers(built[key]);
    materials.forEach((m) => (m.wireframe = modelMode === "wire"));
  }
  active = key;
  sceneButtons.forEach((b) => b.classList.toggle("active", b.dataset.scene === key));
  hint.textContent = def.hint || HINT;
  hideCaption();
  verseQueue.length = 0; // lines still waiting from the scene before are dropped
  stanzaOf(key); // the stanza's heading
  if (POEM[key].open) addVerse(key, "open", "", POEM[key].open); // and the line on its card, if it has one
  def.enter?.(); // the scene starts over (the studio goes back to dusk)

  viewBox.replaceChildren(
    ...Object.entries(def.views).map(([name, view]) => {
      const b = document.createElement("button");
      b.textContent = view.label;
      b.dataset.view = name;
      b.addEventListener("click", () => {
        stopIntro();
        if (!SCENES[active].views[name]) return;
        // in photo mode, photo views show their photo; other views go back to the model
        if (mode === "photo" && view.photo) {
          goTo(name, true);
          showPhoto(view.photo);
        } else {
          if (mode === "photo") setModel(modelMode);
          goTo(name);
        }
      });
      return b;
    }),
  );

  // one checkbox per group of objects the scene can hide
  const groups = built[key].userData.layers;
  layerBox.replaceChildren(
    ...def.layers.map(({ key: name, label }) => {
      const row = document.createElement("label");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = groups[name].visible;
      box.addEventListener("change", () => (groups[name].visible = box.checked));
      row.append(box, ` ${label}`);
      return row;
    }),
  );
}

// photo first, then the model: the photo fades in over whatever is on
// screen, the new scene is swapped in behind it, and the photo fades away
async function switchScene(key) {
  const def = SCENES[key];
  // a scene with no card fades through white, like a door into it
  if (!def.intro && !def.card) {
    intro = null;
    return crossTo(key);
  }
  // a scene with no intro photo just comes up on its starting view
  if (!def.intro) {
    intro = null;
    showScene(key);
    goTo(def.start, true);
    setModel(modelMode);
    return;
  }
  const run = { key };
  intro = run;

  const spec = def.views[def.intro].photo;
  setModeButtons("photo");
  await showPhoto(spec);
  if (intro !== run) return;
  await wait(FADE_IN);
  if (intro !== run) return;

  showScene(key);
  goTo(def.intro, true);
  await wait(PHOTO_HOLD);
  if (intro !== run) return;

  stopIntro();
}

// ends the sequence early (a click or a drag); the new scene still shows
function stopIntro() {
  if (!intro) return;
  const def = SCENES[intro.key];
  if (active !== intro.key) {
    showScene(intro.key);
    goTo(def.start || def.intro, true);
  } else if (def.start) {
    goTo(def.start); // from the photo's view, glide over to where the scene opens
  }
  intro = null;
  setModel(modelMode);
}

sceneButtons.forEach((b) => b.addEventListener("click", () => switchScene(b.dataset.scene)));

// once you drag, you're no longer standing where the photo was taken
controls.addEventListener("start", () => {
  stopIntro();
  if (mode === "photo") setModel(modelMode);
  tween = null;
  viewBox.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
  current = null;
});

// ---------- doors: a title card, then the next scene ----------

const slate = document.querySelector("#slate");
const SLATE_IN = 700; // keep in sync with #slate's transition in the CSS
const SLATE_HOLD = 2200;
const BLANK_HOLD = 400; // a plain white screen between scenes (a scene with no card)
const SLATE_OUT = 1100;
let crossing = false;

// the white card with a scene's number, name and line, over its photo; resolves when
// the card has faded in and held
// A scene with no card gets a plain white screen instead, held only briefly
async function showCard(key) {
  const def = SCENES[key];
  const card = def.card || {};
  slate.querySelector(".slate-number").textContent = card.number || "";
  slate.querySelector(".slate-title").textContent = card.title || "";
  slate.querySelector(".slate-line").textContent = card.line || "";
  const bg = slate.querySelector(".slate-photo");
  bg.style.backgroundImage = "";
  slate.classList.remove("instant");
  slate.classList.toggle("blank", !def.card); // a plain white screen: no rules, no words
  slate.hidden = false;
  // the scene's opening photo, washed out behind the type; wait for it so it fades in with the card
  const src = def.card && def.views[def.intro]?.photo?.src;
  if (src) {
    const img = new Image();
    img.src = src;
    try {
      await img.decode();
      bg.style.backgroundImage = `url("${src}")`;
    } catch {
      // no photo: plain white card
    }
  }
  slate.getBoundingClientRect(); // start the transitions from their hidden state
  slate.classList.add("show");
  await wait(SLATE_IN + (def.card ? SLATE_HOLD : BLANK_HOLD));
}

// open on the scene behind the card and fade the card away
async function hideCard(key) {
  showScene(key);
  goTo(SCENES[key].start || SCENES[key].intro, true);
  setModel(modelMode);
  slate.classList.remove("instant", "show");
  await wait(SLATE_OUT);
  slate.hidden = true;
  slate.classList.remove("blank");
}

// cut to the next scene's card, then open on that scene
async function crossTo(key) {
  if (crossing) return;
  crossing = true;
  await showCard(key);
  await hideCard(key);
  crossing = false;
}

// move toward a point (a door) while the next scene's card fades in
function goInto(key, point) {
  if (crossing) return;
  const dir = point.clone().sub(camera.position);
  tween = {
    start: performance.now(),
    from: { pos: camera.position.clone(), target: controls.target.clone(), fov: camera.fov },
    to: { pos: camera.position.clone().addScaledVector(dir, 0.6), target: point.clone(), fov: camera.fov },
  };
  crossTo(key);
}

// ---------- what a scene can ask for while it plays ----------

// a line of the poem at the foot of the screen: an hour, and a few words
let captionTimer = 0;
function showCaption({ time = "", line = "", hold = 5200 }) {
  caption.querySelector(".caption-time").textContent = time;
  caption.querySelector(".caption-line").textContent = line;
  caption.classList.add("show");
  clearTimeout(captionTimer);
  captionTimer = setTimeout(hideCaption, hold);
}
function hideCaption() {
  clearTimeout(captionTimer);
  caption.classList.remove("show");
}

// ---------- the poem: a line at the foot of the screen, and kept in the panel ----------

// The panel at the top left holds the poem as far as you have come: a stanza for each scene,
// in the poem's order, its lines in the order they came. A line comes once into the panel,
// however many times its scene says it.
const ORDER = Object.keys(SCENES);
function stanzaOf(key) {
  let stanza = poemBox.querySelector(`.stanza[data-scene="${key}"]`);
  if (stanza) return stanza;
  const s = POEM[key];
  stanza = document.createElement("section");
  stanza.className = "stanza";
  stanza.dataset.scene = key;
  const head = document.createElement("h2");
  head.className = "stanza-head";
  head.textContent = `${s.number} ${s.place}`;
  const stage = document.createElement("p");
  stage.className = "stanza-stage";
  stage.textContent = s.stage;
  stanza.append(head, stage);
  // in its place among the others
  const later = [...poemBox.children].find((el) => ORDER.indexOf(el.dataset.scene) > ORDER.indexOf(key));
  poemBox.insertBefore(stanza, later || null);
  return stanza;
}
function addVerse(key, id, time, text, closing = false) {
  const stanza = stanzaOf(key);
  if (stanza.querySelector(`[data-verse="${id}"]`)) return;
  const line = document.createElement("div");
  line.className = `verse fresh${closing ? " closing" : ""}`;
  line.dataset.verse = id;
  if (time) {
    const t = document.createElement("span");
    t.className = "verse-time";
    t.textContent = time;
    line.append(t);
  }
  line.append(text);
  stanza.append(line);
  setTimeout(() => line.classList.remove("fresh"), 50); // fades in
  poemBox.scrollTo({ top: poemBox.scrollHeight, behavior: "smooth" }); // the newest line in sight
}

// The whole poem on one page, opened from the controls ("Read the whole poem"): every stanza
// and line from poem.js with its time, and the goodbye, however far you have come
const wholePoem = document.querySelector("#whole-poem");
const wholeBody = wholePoem.querySelector(".whole-poem-body");
function fillWholePoem() {
  if (wholeBody.childElementCount) return;
  wholePoem.querySelector("#whole-poem-title").textContent = POEM.title;
  const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text });
  for (const key of ORDER) {
    const s = POEM[key];
    const stanza = el("section", "whole-stanza", "");
    stanza.append(el("h3", "whole-stanza-head", `${s.number} ${s.place}`), el("p", "whole-stanza-stage", s.stage));
    for (const v of Object.values(s.lines)) {
      const line = el("p", "whole-verse", "");
      line.append(el("span", "whole-verse-time", v.time), v.text);
      stanza.append(line);
    }
    wholeBody.append(stanza);
  }
  wholeBody.append(el("p", "whole-verse whole-closing", POEM.main.goodbye));
}
function showWholePoem(on) {
  if (on) fillWholePoem();
  wholePoem.hidden = !on;
  if (on) wholePoem.querySelector(".whole-poem-page").scrollTop = 0;
}
document.querySelector("#poem-open").addEventListener("click", () => showWholePoem(true));
wholePoem.querySelector(".whole-poem-close").addEventListener("click", () => showWholePoem(false));
wholePoem.addEventListener("click", (e) => e.target === wholePoem && showWholePoem(false)); // the dim backdrop
window.addEventListener("keydown", (e) => e.key === "Escape" && !wholePoem.hidden && showWholePoem(false));

// lines wait their turn, so each stays up long enough to be read before the next one replaces it
const VERSE_GAP = 3800; // ms
const verseQueue = [];
let verseAt = -Infinity;
function stepVerses(now) {
  if (!verseQueue.length || now - verseAt < VERSE_GAP) return;
  const { key, verse, time, hold, then } = verseQueue.shift();
  const v = POEM[key].lines[verse];
  const at = time || v.time;
  showCaption({ time: at, line: v.text, hold });
  addVerse(key, verse, at, v.text);
  verseAt = now;
  then?.(now); // the scene may wait for the line to be up (Old Entrance goes in through the door after it)
}

// a scene's update() can return one of these: { verse }, { caption }, { hint }, { look }, { view }, { fly }, { to, toward }
function sceneEvent(e) {
  if (e.verse) verseQueue.push({ key: active, verse: e.verse, time: e.time, hold: e.hold, then: e.then });
  if (e.caption) showCaption(e.caption);
  if (e.hint) hint.textContent = e.hint;
  // turn to look at a point, unless it is already well inside the picture
  if (e.look) {
    const p = new THREE.Vector3(...e.look).project(camera);
    if (Math.abs(p.x) > 0.7 || Math.abs(p.y) > 0.7 || p.z > 1) {
      current = null;
      viewBox.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
      tween = {
        start: performance.now(),
        dur: 2400,
        from: { pos: camera.position.clone(), target: controls.target.clone(), fov: camera.fov },
        to: { pos: camera.position.clone(), target: new THREE.Vector3(...e.look), fov: camera.fov },
      };
    }
  }
  // glide to one of the scene's views (Old Entrance moves up to the door)
  if (e.view && SCENES[active].views[e.view]) {
    stopIntro();
    if (mode === "photo") setModel(modelMode);
    goTo(e.view, false, 2400);
  }
  // glide to a camera pose of the scene's own: { fly: { pos, target } } (the studio moves from one thing to the
  // next); it can say how long (`dur`, ms) and turn right round rather than glide (`turn`, see turnPlan)
  if (e.fly) {
    stopIntro();
    if (mode === "photo") setModel(modelMode);
    current = null;
    viewBox.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
    controls.enableDamping = false; // drop any leftover spin from a drag
    controls.update();
    controls.enableDamping = true;
    tween = {
      start: performance.now(),
      dur: e.fly.dur || 2400,
      from: { pos: camera.position.clone(), target: controls.target.clone(), fov: camera.fov },
      to: { pos: new THREE.Vector3(...e.fly.pos), target: new THREE.Vector3(...e.fly.target), fov: camera.fov },
    };
    if (e.fly.turn) tween.turn = turnPlan(tween.from, tween.to, e.fly.turn);
  }
  // on to another scene, by way of its title card (moving in toward a point first, if it names one)
  if (e.to && e.toward) goInto(e.to, new THREE.Vector3(...e.toward));
  else if (e.to) crossTo(e.to);
}

// ---------- leaving: wireframe, the scene falls away, a goodbye card ----------

const again = slate.querySelector(".slate-again");
let ending = false;

// runs fn(t) every frame for ms, t going 0 -> 1
function animate(ms, fn) {
  return new Promise((done) => {
    const t0 = performance.now();
    const tick = (now) => {
      const t = Math.min((now - t0) / ms, 1);
      fn(t);
      if (t < 1) requestAnimationFrame(tick);
      else done();
    };
    requestAnimationFrame(tick);
  });
}

async function goodbye() {
  const key = active;
  const def = SCENES[key];
  ending = crossing = true; // no clicks or doors while it plays
  closeScan();
  document.body.classList.add("ending"); // the panels fade out
  current = null;
  viewBox.querySelectorAll("button").forEach((b) => b.classList.remove("active"));

  // the camera rises behind the walker to watch it go
  const fly = (v, dur) => {
    tween = {
      start: performance.now(),
      dur,
      from: { pos: camera.position.clone(), target: controls.target.clone(), fov: camera.fov },
      to: { pos: new THREE.Vector3(...v.pos), target: new THREE.Vector3(...v.target), fov: v.fov },
    };
  };
  fly(def.ending.view, 3000);
  await wait(900);
  setModel("wire");
  // shadows would linger after the shapes are gone
  built[key].traverse((obj) => {
    if (!obj.isMesh) return;
    obj.userData.castShadow ??= obj.castShadow;
    obj.castShadow = false;
  });
  await wait(1600);

  // everything shatters and scatters, from the middle of the courtyard outward,
  // while the camera pulls back to take in the whole courtyard
  dissolve.from.value.set(...def.ending.from);
  if (def.ending.wide) fly(def.ending.wide, 6000);
  await animate(7000, (t) => (dissolve.amount.value = t * t * (3 - 2 * t) * 1.02));
  await wait(500);

  addVerse(key, "goodbye", "", def.ending.title, true); // the poem's last line, there when you walk back in
  slate.querySelector(".slate-number").textContent = "";
  slate.querySelector(".slate-title").textContent = def.ending.title;
  slate.querySelector(".slate-line").textContent = "";
  slate.querySelector(".slate-photo").style.backgroundImage = "";
  slate.classList.remove("instant");
  slate.classList.add("farewell");
  again.hidden = false;
  slate.hidden = false;
  slate.getBoundingClientRect();
  slate.classList.add("show");
}

// back into the courtyard, put together again (the scene decides what else comes back: reset())
async function comeBack() {
  const key = active;
  const def = SCENES[key];
  def.reset?.();
  dissolve.amount.value = 0;
  built[key].traverse((obj) => {
    if (obj.isMesh && obj.userData.castShadow !== undefined) obj.castShadow = obj.userData.castShadow;
  });
  setModel("lowpoly");
  goTo(def.ending.back || def.start || def.intro, true);
  if (def.ending.hint) hint.textContent = def.ending.hint; // the poem is over: nothing left to click
  document.body.classList.remove("ending");
  slate.classList.remove("show");
  await wait(SLATE_OUT);
  slate.hidden = true;
  slate.classList.remove("farewell");
  again.hidden = true;
  ending = crossing = false;
}

again.addEventListener("click", comeBack);

// ---------- clicking 3D-scanned objects ----------

// a click is a press and release without dragging the view
let downAt = null;
canvas.addEventListener("pointerdown", (e) => (downAt = [e.clientX, e.clientY]));
canvas.addEventListener("pointerup", (e) => {
  const moved = downAt ? Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) : 99;
  downAt = null;
  if (moved > 5 || !active || intro || crossing || mode === "photo" || isOpen()) return;
  const hit = pick(built[active], camera, e.clientX, e.clientY, canvas);
  if (hit?.scan) openScan(hit.scan);
  // anything else goes to the scene (the main gate's walker, the studio's things)
  else SCENES[active].click?.(hitsAt(e)[0] || null, ray.ray, hit);
});

// what's under the pointer, nearest first, skipping hidden groups and markers
const ray = new THREE.Raycaster();
const shown = (obj) => !obj || (obj.visible && shown(obj.parent));
function hitsAt(e) {
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
  return ray.intersectObjects(built[active].children, true).filter((h) => !h.object.isSprite && shown(h.object));
}

// ---------- the pointer: a gyroscope that says the world can be turned and looked around ----------
// Over the scene the mouse's own pointer is hidden (CSS) and #cursor follows it: two orbits, across
// and up, an arrow on each. Dragging slides the arrows along them (across for left and right, up for
// up and down); over a lit dot (or anything that opens a scan) they give way to a glowing ring.
// A scene can also show where a click would take you (hover)
const cursor = document.querySelector("#cursor");
const orbits = [
  // the orbit across: its arrow at the right; the orbit up: its arrow at the top. Angles in degrees
  { arrow: cursor.querySelector(".cursor-h .cursor-arrow"), rx: 14, ry: 4.6, at: -25 },
  { arrow: cursor.querySelector(".cursor-v .cursor-arrow"), rx: 4.6, ry: 14, at: -115 },
];
// an arrow at its place on its orbit, pointing along it
function placeArrows() {
  for (const o of orbits) {
    const a = THREE.MathUtils.degToRad(o.at);
    const x = 20 + o.rx * Math.cos(a);
    const y = 20 + o.ry * Math.sin(a);
    const along = THREE.MathUtils.radToDeg(Math.atan2(o.ry * Math.cos(a), -o.rx * Math.sin(a)));
    o.arrow.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${along.toFixed(1)})`);
  }
}
placeArrows();
let aim = null; // the mouse over the scene: { x, y }, or null
let aimed = false; // it has moved since the last look under it
let dragging = false;
let aimFrame = 0;
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse") return;
  cursor.hidden = false;
  cursor.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  if (dragging) {
    orbits[0].at += e.movementX * 1.2;
    orbits[1].at += e.movementY * 1.2;
    placeArrows();
  }
  aim = { clientX: e.clientX, clientY: e.clientY };
  aimed = true;
});
canvas.addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "mouse") return;
  dragging = true;
  cursor.classList.add("drag");
  aimed = true;
});
window.addEventListener("pointerup", () => {
  dragging = false;
  cursor.classList.remove("drag");
  aimed = true;
});
canvas.addEventListener("pointerleave", () => {
  cursor.hidden = true;
  aim = null;
  aimed = true;
});

// once a frame: what is under the pointer (looked at again when it moves, and now and then while the camera glides)
function lookUnder() {
  if (!aimed && ++aimFrame < 8) return;
  aimed = false;
  aimFrame = 0;
  const def = SCENES[active];
  let hot = false;
  if (aim && !dragging && !crossing && !intro && mode !== "photo" && !isOpen()) {
    const p = pick(built[active], camera, aim.clientX, aim.clientY, canvas);
    hot = !!p && (!!p.scan || !!p.obj.userData.dot?.visible); // only what has its dot lit
    def.hover?.(hitsAt(aim)[0] || null, ray.ray, hot);
  } else def.hover?.(null);
  cursor.classList.toggle("hot", hot);
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  atmosphere.resize();
  camera.aspect = w / h;
  if (current && !tween) camera.fov = viewFov(SCENES[active].views[current]);
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
resize();

// sound can only start after a click or key press
for (const type of ["pointerdown", "keydown"]) window.addEventListener(type, unlockSound);

// the page opens straight onto scene 1: the white screen it loads on fades away to the scene.
// A link can pick a scene, e.g. #studio, or go straight to one view of it, e.g. #studio/aisle
const [startScene, startView] = location.hash.slice(1).split("/");
if (SCENES[startScene] && SCENES[startScene].views[startView]) {
  slate.classList.remove("instant");
  slate.hidden = true;
  showScene(startScene);
  goTo(startView, true);
} else {
  openOn(SCENES[startScene] ? startScene : Object.keys(SCENES)[0]);
}
async function openOn(key) {
  crossing = true;
  await hideCard(key);
  crossing = false;
}

renderer.setAnimationLoop((now) => {
  if (!active) return;
  updateTween(now);
  controls.update();
  const event = SCENES[active].update?.(camera, now);
  if (event === "leave") goodbye();
  else if (event && !crossing) sceneEvent(event);
  stepVerses(now);
  pulseMarkers(built[active], now, camera, canvas);
  lookUnder();
  controls.enabled = !isOpen() && !ending;
  // a scene's ambient sound, while it's on screen (and its layer, if it names one, is shown)
  const amb = SCENES[active].ambience;
  const on = amb && !crossing && !document.hidden && (!amb.layer || built[active].userData.layers[amb.layer].visible);
  setAmbience(on ? amb.sound : null);
  const picture = atmosphere.render(built[active], camera, camera.position.distanceTo(controls.target), modelMode === "wire");
  document.body.classList.toggle("dark", picture.dark); // pale text over a dark picture
  renderViewer(now);
});
