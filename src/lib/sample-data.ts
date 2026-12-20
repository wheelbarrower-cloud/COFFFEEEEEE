// Placeholder content until there is a backend. Swap for real data later.

type L = { en: string; pl: string };

export type Post = {
  id: string;
  author: string;
  place: string;
  drink: string;
  kind: "photo" | "video";
  duration?: string;
  title: L;
  bg: string; // background colour standing in for the photo or video
  ring: string; // colour of the cup shape drawn on it
  likes: number;
  comments: { author: string; text: string }[];
};

export const posts: Post[] = [
  {
    id: "p1",
    author: "nico.brews",
    place: "Kafo, Kraków",
    drink: "Espresso",
    kind: "video",
    duration: "0:24",
    title: { en: "How to pour a rosetta", pl: "Jak wylać rozetę" },
    bg: "#5a2e1a",
    ring: "#e2d1b3",
    likes: 240,
    comments: [
      { author: "kuba_v60", text: "Clean lines! Which milk?" },
      { author: "nico.brews", text: "Oat, barista edition." },
    ],
  },
  {
    id: "p2",
    author: "ola.brews",
    place: "Relaks, Kraków",
    drink: "Flat white",
    kind: "photo",
    title: { en: "First rosetta that looks like a rosetta", pl: "Pierwsza rozeta, która wygląda jak rozeta" },
    bg: "#7a4a2a",
    ring: "#f1e3cc",
    likes: 512,
    comments: [{ author: "marta.espresso", text: "Seven layers? Teach me." }],
  },
  {
    id: "p3",
    author: "kuba_v60",
    place: "Home bar",
    drink: "V60",
    kind: "video",
    duration: "0:15",
    title: { en: "V60 bloom, slow motion", pl: "Bloom w V60 w zwolnionym tempie" },
    bg: "#3b1d10",
    ring: "#c9ab82",
    likes: 1032,
    comments: [],
  },
];

export type Cafe = {
  id: string;
  name: string;
  area: string;
  distanceM: number;
  rating: number;
  reviewCount: number;
  closesAt: string | null; // null = closed now
  discount: number | null;
  specialty: boolean;
  pos: { x: number; y: number }; // percent position on the placeholder map
  reviews: { author: string; rating: number; text: string }[];
};

export const cafes: Cafe[] = [
  {
    id: "c1",
    name: "Kafo",
    area: "Kazimierz",
    distanceM: 350,
    rating: 4.8,
    reviewCount: 212,
    closesAt: "18:00",
    discount: 10,
    specialty: true,
    pos: { x: 28, y: 33 },
    reviews: [
      { author: "ola.brews", rating: 5, text: "Best flat white in town. They rotate roasters every month." },
      { author: "kuba_v60", rating: 4, text: "Great filter menu. Busy on weekends." },
    ],
  },
  {
    id: "c2",
    name: "Relaks",
    area: "Stare Miasto",
    distanceM: 620,
    rating: 4.5,
    reviewCount: 130,
    closesAt: "20:00",
    discount: null,
    specialty: false,
    pos: { x: 62, y: 18 },
    reviews: [{ author: "marta.espresso", rating: 5, text: "Baristas pour latte art for every cup." }],
  },
  {
    id: "c3",
    name: "Kurasu Corner",
    area: "Podgórze",
    distanceM: 1400,
    rating: 4.2,
    reviewCount: 77,
    closesAt: null,
    discount: 10,
    specialty: true,
    pos: { x: 18, y: 66 },
    reviews: [{ author: "kuba_v60", rating: 4, text: "Tiny place, huge flavour. Try the Kenyan on AeroPress." }],
  },
];
