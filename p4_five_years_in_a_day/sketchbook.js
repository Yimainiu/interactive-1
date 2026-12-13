// Piles of real pages laid out on the screen in the ID Studio: the sketches from the
// sketchbook, the photos of the whiteboards, the sketches pinned up on the wall, and the ceramics corner. Click the top sheet to slip it under the pile.
// A page can be a 3D scan instead of a photo ({ model, turn }, a Gaussian splat as in scans.js): a dark
// sheet where it comes in each time it comes to the top, then turns slowly; it can be dragged round.

import { ScanView } from "./scans.js";

// each set: its pages, and the shape of a page (width / height)
const SETS = {
  sketches: {
    aspect: 1600 / 1035,
    pages: [
      { src: "sketches/folding_studies.jpg", title: "Folding studies", date: "Sep 17, 2026" },
      { src: "sketches/flat_glasses.jpg", title: "Flat glasses", date: "Sep 17, 2026" },
      { src: "sketches/pockets.jpg", title: "Pockets", date: "Sep 24, 2026" },
      { src: "sketches/pop_up.jpg", title: "Pop up", date: "Sep 24, 2026" },
      { src: "sketches/sd_card.jpg", title: "A card for SD cards", date: "Sep 24, 2026" },
    ],
  },
  whiteboards: {
    aspect: 4 / 3,
    pages: [
      { src: "photos/whiteboard_ring.jpg", title: "How do we make regenerative agriculture the norm?", date: "Whiteboard" },
      { src: "photos/whiteboard_print.jpg", title: "Finishing a 3D print", date: "Whiteboard" },
    ],
  },
  pinups: {
    aspect: 4 / 3,
    pages: [
      // a scan's page: { model, title, date } and, as in scans.js, `turn` (a quaternion [x, y, z, w]
      // that sets it the way it faces the camera), `trim` (how many stray splats its box leaves out)
      // and `zoom` (how much closer the camera comes than its round bounds would say)
      { model: "models/pen.spz", zoom: 0.8, title: "Pen", date: "3D scan" },
      { src: "photos/pinup_pens.jpg", title: "Pens, from a word for water", date: "Pin-up" },
      { model: "models/coffee_machine.spz", turn: [0, -0.3827, 0, 0.9239], zoom: 0.85, title: "Coffee machine", date: "3D scan" }, // turned 45°: the front and a side
      { src: "photos/pinup_espresso.jpg", title: "Espresso machines", date: "Pin-up" },
      { model: "models/desk.spz", trim: 0.005, zoom: 0.8, title: "Desk", date: "3D scan" },
    ],
  },
  ceramics: {
    aspect: 4 / 3,
    pages: [
      { src: "photos/ceramics_glazes.jpg", title: "Glaze tests", date: "Ceramics" },
      { src: "photos/ceramics_wall.jpg", title: "References and sketches", date: "Ceramics" },
    ],
  },
};
const TURN = 450; // ms a sheet takes to slide off the top, per the CSS

const book = document.querySelector("#sketchbook");
const pile = book.querySelector(".sketch-pile");
const title = book.querySelector(".sketch-title");
const date = book.querySelector(".sketch-date");
const count = book.querySelector(".sketch-count");
const hint = book.querySelector(".sketch-hint");
const HINT = { photo: "Click the page for the next one", scan: "Drag to turn · click for the next one" };

// the scans: one canvas and one little 3D view, on whichever scan's sheet is on top
const canvas = document.createElement("canvas");
canvas.className = "sketch-canvas";
const status = document.createElement("span");
status.className = "sketch-status";
const view = new ScanView(canvas);
let onTop = null; // the scan page whose sheet has the canvas

// each set's sheets, made the first time it is shown; the last child of the pile is the one on top
const made = {};
function sheetsOf(name) {
  if (made[name]) return made[name];
  const { pages } = SETS[name];
  made[name] = pages.map((page, i) => {
    const sheet = document.createElement("figure");
    sheet.className = "sketch";
    sheet.style.setProperty("--r", `${[-2.4, 1.8, -1.1, 2.6, -0.4][i % 5]}deg`);
    sheet.style.setProperty("--d", `${(pages.length - 1 - i) * 90}ms`);
    sheet.dataset.index = i;
    if (page.model) {
      // the scan is drawn on the one canvas, which moves to this sheet when it is on top (see placeModel)
      sheet.classList.add("scan");
      sheet.setAttribute("aria-label", page.title);
      return sheet;
    }
    const img = document.createElement("img");
    img.alt = page.title;
    img.decoding = "async";
    img.src = page.src;
    sheet.append(img);
    return sheet;
  });
  return made[name];
}

let current = "sketches"; // the set on screen
let onClosed = null; // called once when it is put down
let turning = false;

function top() {
  return pile.lastElementChild;
}

function label() {
  const pages = SETS[current].pages;
  const i = Number(top().dataset.index);
  title.textContent = pages[i].title;
  date.textContent = pages[i].date;
  count.textContent = `${i + 1} / ${pages.length}`;
  hint.textContent = pages[i].model ? HINT.scan : HINT.photo;
}

const scanOf = ({ model, turn, trim, zoom }) => ({ src: model, turn, trim, zoom });

// the canvas goes to the top sheet if it is a scan, and the scan comes in there
function placeModel() {
  const page = SETS[current].pages[Number(top().dataset.index)];
  if (!page.model || book.hidden) {
    onTop = null;
    view.clear();
    return;
  }
  if (onTop === page) return;
  onTop = page;
  top().append(canvas, status);
  view.size();
  view.clear();
  view.render(performance.now()); // nothing left over from the scan before
  status.textContent = "Loading…";
  view.show(scanOf(page)).then(
    (there) => there && (status.textContent = ""),
    () => onTop === page && (status.textContent = "Couldn't load this scan."),
  );
}

// a set's scans load one after another as soon as it is laid out, the first one first
function preload(name) {
  let chain = Promise.resolve();
  for (const page of SETS[name].pages) {
    if (page.model) chain = chain.then(() => view.load(scanOf(page)).catch(() => {}));
  }
}

// the scan on top is drawn only while it is on screen
function frame(now) {
  if (book.hidden) return;
  view.render(now, onTop !== null);
  requestAnimationFrame(frame);
}

// lay a set out, its first page on top; `then` runs once it is put down
export function showPages(name, then = null) {
  current = name;
  onClosed = then;
  pile.style.setProperty("--aspect", SETS[name].aspect);
  pile.replaceChildren(...[...sheetsOf(name)].reverse());
  label();
  book.hidden = false;
  book.classList.remove("open");
  book.getBoundingClientRect();
  book.classList.add("open");
  onTop = null;
  preload(name);
  placeModel();
  requestAnimationFrame(frame);
}

export function hideSketches() {
  if (book.hidden) return;
  book.hidden = true;
  book.classList.remove("open");
  placeModel(); // puts the scan away
  const then = onClosed;
  onClosed = null;
  then?.();
}

export const sketchesOpen = () => !book.hidden;

// the top sheet slides away and goes to the bottom of the pile
function next() {
  if (turning) return;
  turning = true;
  const sheet = top();
  sheet.classList.add("leaving");
  setTimeout(() => {
    sheet.classList.remove("leaving");
    pile.prepend(sheet);
    label();
    placeModel();
    turning = false;
  }, TURN);
}

// a click turns the page; a drag on a scan only turns the scan
let downAt = null;
pile.addEventListener("pointerdown", (e) => (downAt = [e.clientX, e.clientY]));
pile.addEventListener("click", (e) => {
  if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
  next();
});
window.addEventListener("resize", () => onTop && view.size());
book.querySelector(".sketch-close").addEventListener("click", hideSketches);
// clicking the dim backdrop puts them down too
book.addEventListener("click", (e) => {
  if (e.target === book) hideSketches();
});
window.addEventListener("keydown", (e) => {
  if (!sketchesOpen()) return;
  if (e.key === "Escape") hideSketches();
  else if (e.key === "ArrowRight" || e.key === " " || e.key === "Enter") {
    e.preventDefault();
    next();
  }
});
