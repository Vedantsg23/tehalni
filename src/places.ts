/** What the page says about each fort, and where you stand to look at it: metres behind it and above it, and the way you face at first. */
export type Place = { text: string; back: number; above: number; heading: number };

export const PLACES: Record<string, Place> = {
  rajgad: {
    text: "The king of forts. Shivaji ruled from up here for almost 26 years, until he moved to Raigad.",
    back: 900,
    above: 190,
    heading: 300,
  },
  torna: {
    text: "The first fort Shivaji took, in 1646, when he was sixteen. No hill fort in Pune district stands higher.",
    back: 800,
    above: 170,
    heading: 118,
  },
  sinhagad: {
    text: "The lion’s fort. Tanaji Malusare took it on a February night in 1670 and died there. They say a burning hut carried the news to Shivaji.",
    back: 900,
    above: 200,
    heading: 215,
  },
  purandar: {
    text: "Shivaji’s son Sambhaji was born here in 1657. Eight years later the Treaty of Purandar gave 23 forts to the Mughals.",
    back: 900,
    above: 190,
    heading: 262,
  },
  raigad: {
    text: "Shivaji was crowned here in 1674 and made it his capital. The rock falls away on every side.",
    back: 1500,
    above: 310,
    heading: 205,
  },
  lingana: {
    text: "A needle of rock with a prison cut into it. There is no path to the top. You climb it on a rope.",
    back: 760,
    above: 80,
    heading: 60,
  },
  lohagad: {
    text: "The iron fort. A long thin spur runs out to the north-west. People call it the scorpion’s tail.",
    back: 800,
    above: 190,
    heading: 160,
  },
  visapur: {
    text: "Higher and wider than Lohagad next door. In 1818 the British took it first, and fired on Lohagad from here.",
    back: 1000,
    above: 220,
    heading: 236,
  },
  tikona: {
    text: "Tikona means triangle. From the lake below, that is just what the hill looks like.",
    back: 640,
    above: 130,
    heading: 322,
  },
  tung: {
    text: "Its other name, Kathingad, means difficult fort. Since the dam was built, there is water on three sides of it.",
    back: 620,
    above: 120,
    heading: 118,
  },
  korigad: {
    text: "The wall still stands, all of it. You can walk along the top right round the fort, about two kilometres.",
    back: 820,
    above: 170,
    heading: 60,
  },
  rohida: {
    text: "One of the 23 forts given away in 1665. Shivaji took it back five years later. It has seven bastions.",
    back: 700,
    above: 150,
    heading: 335,
  },
};
