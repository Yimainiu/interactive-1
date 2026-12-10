/* ------------------------------------------------------------------
   The poem: the whole text of the piece, in one place.

   Each scene is a stanza: its hour and stage (the small line on its
   title card), its place (the card's title), an opening line (on the
   card; a stanza may leave it out), then lines that come as you do
   things in the scene. A scene asks for one of those with
   { verse: "<key>" } from its update(); the
   page shows it at the foot of the screen with its time, and adds it
   to the poem in the panel at the top left, so the poem fills in as
   you go. A scene can pass its own time ({ verse, time }) when the
   hour depends on the order you do things in.
------------------------------------------------------------------- */

export const POEM = {
  title: "Five Years in A Day",

  gate: {
    number: "I.",
    stage: "Afternoon – Arrival & First Day",
    place: "Old Entrance",
    // no line on this card: the stanza starts at the door
    lines: {
      first: { time: "1:40 pm", text: "The first time, I came in through this door." }, // the door's dot, the first time
      hello: { time: "1:42 pm", text: "“Hello, CCA.”" }, // the ID card's pop-up closes
      door: { time: "1:45 pm", text: "I did not know yet how long the afternoon would be." }, // the door again: then in
    },
  },

  studio: {
    number: "II.",
    stage: "Night – The Middle Years",
    place: "ID Studio",
    // no opening line on entering: the stanza starts at the whiteboard
    lines: {
      ravens: { time: "6:30 pm", text: "In the cold, silent studio, we were ravens deep in the night." }, // the whiteboard photos put down
      sketches: { time: "6:50 pm", text: "We drew one more sketch. Then another." },
      printer: { time: "9:15 pm", text: "The printer hummed through a long job. We waited." },
      monitor: { time: "11:40 pm", text: "We rebuilt the model, again." },
      lamp: { time: "2:10 am", text: "We were the last light on the floor." },
    },
  },

  main: {
    number: "III.",
    stage: "Morning – Leave & Graduation",
    place: "Main Gate",
    // no opening line on entering: the stanza starts at the walker's glowing dot
    lines: {
      dove: {
        time: "6:05 am",
        text: "Morning came. The ravens had scattered into the light; soon I would follow — no longer a raven of midnight, but a dove in the first white of dawn.",
      }, // the walker's glowing dot
      letgo: { time: "6:10 am", text: "I let it go. The scars would heal." }, // the first dot on the paving
      rising: { time: "6:15 am", text: "Behind us, something new was already rising." }, // the timber building comes up
      marks: { time: "6:25 am", text: "The marks we left would fade, a little more each year." }, // the school's name fades away
      leave: { time: "6:30 am", text: "Before the sun rose, it was time to leave." }, // at the gate
    },
    goodbye: "Goodbye, CCA.", // the last card, and the poem's last line
  },
};
