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

const base: Post[] = [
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
    place: "Ziarno, Kraków",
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
  {
    id: "p4",
    author: "marta.espresso",
    place: "Mleczna Droga, Kraków",
    drink: "Cappuccino",
    kind: "photo",
    title: { en: "Tulip, seven layers", pl: "Tulipan, siedem warstw" },
    bg: "#4a2515",
    ring: "#d8c6a8",
    likes: 388,
    comments: [{ author: "ola.brews", text: "Workshop when?" }],
  },
  {
    id: "p5",
    author: "tomek.aeropress",
    place: "Kafo, Kraków",
    drink: "AeroPress",
    kind: "video",
    duration: "0:31",
    title: { en: "Inverted AeroPress in 90 seconds", pl: "Odwrócony AeroPress w 90 sekund" },
    bg: "#6a3a22",
    ring: "#ecdcc0",
    likes: 764,
    comments: [],
  },
];

// The feed repeats these posts without end (see FeedPage) until real data exists.
export const posts: Post[] = base;

export type Cafe = {
  id: string;
  name: string;
  area: string;
  distanceM?: number;
  rating: number;
  reviewCount: number;
  closesAt: string | null; // null = closed now
  discount: number | null;
  specialty: boolean;
  verified?: boolean;
  latLng: { lat: number; lng: number };
  reviews: { author: string; rating: number; text: string }[];
  ownerId?: string | null;
  city?: string | null;
  description?: string | null;
  discountNote?: string | null;
  discountUntil?: string | null;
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
    verified: true,
    specialty: true,
    latLng: { lat: 50.0516, lng: 19.9449 },
    reviews: [
      { author: "ola.brews", rating: 5, text: "Best flat white in town. They rotate roasters every month." },
      { author: "kuba_v60", rating: 4, text: "Great filter menu. Busy on weekends." },
    ],
  },
  {
    id: "c2",
    name: "Ziarno",
    area: "Stare Miasto",
    distanceM: 620,
    rating: 4.5,
    reviewCount: 130,
    closesAt: "20:00",
    discount: null,
    specialty: false,
    latLng: { lat: 50.0614, lng: 19.9372 },
    reviews: [{ author: "marta.espresso", rating: 5, text: "Baristas pour latte art for every cup." }],
  },
  {
    id: "c3",
    name: "Mleczna Droga",
    area: "Podgórze",
    distanceM: 1400,
    rating: 4.2,
    reviewCount: 77,
    closesAt: null,
    discount: 10,
    verified: true,
    specialty: true,
    latLng: { lat: 50.0417, lng: 19.9573 },
    reviews: [{ author: "kuba_v60", rating: 4, text: "Tiny place, huge flavour. Try the Kenyan on AeroPress." }],
  },
];
