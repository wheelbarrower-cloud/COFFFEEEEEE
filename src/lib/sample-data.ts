// Placeholder content until there is a backend. Swap for real data later.

export type Post = {
  id: string;
  author: string;
  avatar: string;
  place: string;
  kind: "photo" | "video";
  // CSS background standing in for the photo or video
  art: string;
  caption: { en: string; pl: string };
  likes: number;
  comments: { author: string; text: string }[];
  minutesAgo: number;
};

export const posts: Post[] = [
  {
    id: "p1",
    author: "ola.brews",
    avatar: "🌿",
    place: "Relaks, Kraków",
    kind: "photo",
    art: "radial-gradient(circle at 50% 45%, #f6e7d2 0 18%, #c98b4f 19% 30%, #f3dcc0 31% 36%, #7a4a2a 37% 100%)",
    caption: {
      en: "First rosetta that actually looks like a rosetta ☕️",
      pl: "Pierwsza rozetka, która naprawdę wygląda jak rozetka ☕️",
    },
    likes: 248,
    comments: [
      { author: "kuba_v60", text: "Clean lines! Which milk?" },
      { author: "ola.brews", text: "Oat, barista edition 🙌" },
    ],
    minutesAgo: 12,
  },
  {
    id: "p2",
    author: "kuba_v60",
    avatar: "🫖",
    place: "Home bar",
    kind: "video",
    art: "linear-gradient(160deg, #3b2416 0%, #8c5a33 45%, #e8c39e 100%)",
    caption: {
      en: "V60 bloom in slow motion. Ethiopia Guji, 15 g / 250 g.",
      pl: "Bloom w V60 w zwolnionym tempie. Etiopia Guji, 15 g / 250 g.",
    },
    likes: 1032,
    comments: [{ author: "marta.espresso", text: "Hypnotic 😍" }],
    minutesAgo: 95,
  },
  {
    id: "p3",
    author: "marta.espresso",
    avatar: "☕️",
    place: "Café Kafka, Warszawa",
    kind: "photo",
    art: "radial-gradient(circle at 50% 50%, #fff4e6 0 10%, #d8a774 11% 22%, #fff4e6 23% 27%, #b97a45 28% 40%, #5a3520 41% 100%)",
    caption: {
      en: "Tulip, seven stacks. Saturday mood.",
      pl: "Tulipan, siedem warstw. Sobotni nastrój.",
    },
    likes: 512,
    comments: [
      { author: "ola.brews", text: "Seven?! Teach me" },
      { author: "kuba_v60", text: "🔥" },
      { author: "marta.espresso", text: "Workshop soon 😉" },
    ],
    minutesAgo: 300,
  },
];

export type Cafe = {
  id: string;
  name: string;
  city: string;
  distanceKm: number;
  rating: number;
  reviewCount: number;
  open: boolean;
  tags: string[];
  reviews: { author: string; rating: number; text: string }[];
};

export const cafes: Cafe[] = [
  {
    id: "c1",
    name: "Relaks",
    city: "Kraków",
    distanceKm: 0.4,
    rating: 4.8,
    reviewCount: 312,
    open: true,
    tags: ["specialty", "V60", "oat"],
    reviews: [
      { author: "ola.brews", rating: 5, text: "Best flat white in town, and they rotate roasters every month." },
      { author: "kuba_v60", rating: 4, text: "Great filter menu. Gets busy on weekends." },
    ],
  },
  {
    id: "c2",
    name: "Café Kafka",
    city: "Warszawa",
    distanceKm: 1.2,
    rating: 4.6,
    reviewCount: 189,
    open: true,
    tags: ["espresso", "brunch"],
    reviews: [{ author: "marta.espresso", rating: 5, text: "Baristas who actually pour latte art for every cup." }],
  },
  {
    id: "c3",
    name: "Kurasu Corner",
    city: "Wrocław",
    distanceKm: 2.7,
    rating: 4.4,
    reviewCount: 77,
    open: false,
    tags: ["light roast", "AeroPress"],
    reviews: [{ author: "kuba_v60", rating: 4, text: "Tiny place, huge flavour. Try the Kenyan on AeroPress." }],
  },
];
