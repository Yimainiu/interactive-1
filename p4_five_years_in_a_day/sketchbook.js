// Piles of real pages laid out on the screen in the ID Studio: the sketches from the
// sketchbook, the photos of the whiteboards, the sketches pinned up on the wall, and the ceramics corner. Click the top sheet to slip it under the pile.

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
      { src: "photos/pinup_pens.jpg", title: "Pens, from a word for water", date: "Pin-up" },
      { src: "photos/pinup_espresso.jpg", title: "Espresso machines", date: "Pin-up" },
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
    const img = document.createElement("img");
    img.alt = page.title;
    img.decoding = "async";
    img.src = page.src;
    sheet.append(img);
    sheet.dataset.index = i;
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
}

export function hideSketches() {
  if (book.hidden) return;
  book.hidden = true;
  book.classList.remove("open");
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
    turning = false;
  }, TURN);
}

pile.addEventListener("click", next);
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
