// Made-up people, posts and cafés for demo mode, so every screen has something real to show
// without a database. The photos are real (see photos.ts for who took them); everything else is
// invented, and no person or café here exists.
import type { CoffeeFields, Localized } from "../types";
import { AVATAR_PHOTOS, CAFE_PHOTOS } from "./photos";

export type SeedPerson = {
  id: string;
  username: string;
  name: string;
  bio: Localized;
  avatar?: string;
  kind: "person" | "cafe";
  interests: string[];
  followers: number;
  following: number;
};

/** When a post was made: minutes ago, or a day back at a local time (so streaks follow the calendar). */
export type When = { min: number } | { days: number; at: string };

export type SeedComment = { by: string; text: Localized; when: When };

export type SeedPost = {
  id: string;
  by: string;
  photo: number;
  title: Localized;
  drink: string;
  place?: string;
  cafe?: string;
  coffee?: Partial<CoffeeFields>;
  likes: number;
  when: When;
  challenge?: string;
  comments: SeedComment[];
};

export const PEOPLE: SeedPerson[] = [
  {
    id: "u-ola",
    username: "ola.brews",
    name: "Ola Kowalczyk",
    bio: { en: "Home espresso, oat milk, too many cups. Rosetta practice every morning.", pl: "Domowe espresso, mleko owsiane, za dużo filiżanek. Rozeta każdego ranka." },
    avatar: AVATAR_PHOTOS[6].src,
    kind: "person",
    interests: ["latte_art", "espresso", "home_barista"],
    followers: 1840,
    following: 212,
  },
  {
    id: "u-nico",
    username: "nico.brews",
    name: "Nico Brzeziński",
    bio: { en: "Barista at Kafo. Tulips before nine.", pl: "Barista w Kafo. Tulipany przed dziewiątą." },
    avatar: AVATAR_PHOTOS[1].src,
    kind: "person",
    interests: ["latte_art", "espresso", "cafes"],
    followers: 2410,
    following: 318,
  },
  {
    id: "u-marta",
    username: "marta.espresso",
    name: "Marta Zielińska",
    bio: { en: "Latte art teacher. Saturday workshops at Mleczna Droga.", pl: "Uczę latte art. Sobotnie warsztaty w Mlecznej Drodze." },
    avatar: AVATAR_PHOTOS[5].src,
    kind: "person",
    interests: ["latte_art", "cafes", "home_barista"],
    followers: 5120,
    following: 402,
  },
  {
    id: "u-kuba",
    username: "kuba_v60",
    name: "Kuba Mazur",
    bio: { en: "Filter nerd. V60, French press and a notebook full of recipes.", pl: "Przelewowy maniak. V60, French press i zeszyt pełen przepisów." },
    kind: "person",
    interests: ["filter", "beans", "gear"],
    followers: 980,
    following: 145,
  },
  {
    id: "u-tomek",
    username: "tomek.aeropress",
    name: "Tomek Lis",
    bio: { en: "AeroPress recipes, upright and inverted.", pl: "Przepisy na AeroPress, normalnie i do góry nogami." },
    kind: "person",
    interests: ["filter", "gear", "cold_brew"],
    followers: 640,
    following: 120,
  },
  {
    id: "u-zosia",
    username: "zosia.latte",
    name: "Zosia Wójcik",
    bio: { en: "Learning to pour. One cup a day until the rosetta works.", pl: "Uczę się wlewać. Jedna kawa dziennie, aż wyjdzie rozeta." },
    avatar: AVATAR_PHOTOS[2].src,
    kind: "person",
    interests: ["latte_art", "home_barista"],
    followers: 1290,
    following: 380,
  },
  {
    id: "u-igor",
    username: "igor.roasts",
    name: "Igor Pawlak",
    bio: { en: "Roasting small batches in Nowa Huta.", pl: "Palę małe partie w Nowej Hucie." },
    kind: "person",
    interests: ["beans", "espresso", "gear"],
    followers: 870,
    following: 96,
  },
  {
    id: "u-hania",
    username: "hania.filter",
    name: "Hania Krawczyk",
    bio: { en: "I make cups, then fill them.", pl: "Robię filiżanki, a potem je napełniam." },
    kind: "person",
    interests: ["filter", "cafes"],
    followers: 1530,
    following: 260,
  },
  {
    id: "u-kafo",
    username: "kafo.krakow",
    name: "Kafo",
    bio: { en: "Espresso bar in Kazimierz. A guest roaster every month.", pl: "Bar espresso na Kazimierzu. Co miesiąc gościnna palarnia." },
    avatar: CAFE_PHOTOS[1].thumb,
    kind: "cafe",
    interests: ["espresso", "cafes"],
    followers: 3300,
    following: 58,
  },
  {
    id: "u-filtr",
    username: "filtr.cafe",
    name: "Filtr",
    bio: { en: "Filter coffee from five roasters, brewed by the cup.", pl: "Kawa przelewowa z pięciu palarni, parzona na filiżanki." },
    avatar: CAFE_PHOTOS[5].thumb,
    kind: "cafe",
    interests: ["filter", "cafes"],
    followers: 1920,
    following: 41,
  },
];

/** The ready-made account behind "Try the demo account". */
export const DEMO_ACCOUNT = "u-ola";
/** Who the demo account follows, likes and saves at the start. */
export const DEMO_FOLLOWS = ["u-nico", "u-marta", "u-kuba", "u-zosia", "u-kafo"];
export const DEMO_LIKES = ["n1", "m1", "z1", "k2"];
export const DEMO_SAVES = ["m1", "k1", "n2"];

const L = (en: string, pl: string): Localized => ({ en, pl });

export const POSTS: SeedPost[] = [
  {
    id: "n1",
    by: "u-nico",
    photo: 1,
    title: L("Eight-layer tulip on the morning shift", "Ośmiowarstwowy tulipan na porannej zmianie"),
    drink: "Cappuccino",
    cafe: "c1",
    coffee: { beans: "Colombia Huila", roaster: "Kopiec Roasters", origin: "Colombia", roast: "medium", method: "espresso", dose_g: 18, yield_g: 36, brew_time_s: 27, temp_c: 93, bean_rating: 5 },
    likes: 1284,
    when: { min: 48 },
    comments: [
      { by: "u-marta", text: L("Eight layers and every one of them even. Show-off.", "Osiem warstw i wszystkie równe. Popisujesz się."), when: { min: 40 } },
      { by: "u-zosia", text: L("How do you keep the layers from sliding into each other?", "Jak sprawiasz, że warstwy się nie zlewają?"), when: { min: 31 } },
      { by: "u-nico", text: L("Pour close to the surface and push each layer forward a little.", "Lej blisko powierzchni i każdą warstwę lekko pchnij do przodu."), when: { min: 22 } },
    ],
  },
  {
    id: "z1",
    by: "u-zosia",
    photo: 13,
    title: L("Tried a rosetta, got a footprint. Day 44.", "Miała być rozeta, wyszedł ślad stopy. Dzień 44."),
    drink: "Latte",
    place: "Home",
    likes: 734,
    when: { min: 125 },
    challenge: "ch-rosetta",
    comments: [
      { by: "u-ola", text: L("A very confident footprint though.", "Za to bardzo pewny ślad stopy."), when: { min: 110 } },
      { by: "u-marta", text: L("Wiggle smaller and start lower. Saturday?", "Mniejsze ruchy i zacznij niżej. Sobota?"), when: { min: 90 } },
    ],
  },
  {
    id: "m1",
    by: "u-marta",
    photo: 6,
    title: L("3D foam cat. Workshop on Saturday, three seats left.", "Kot z pianki 3D. Warsztaty w sobotę, zostały trzy miejsca."),
    drink: "Cappuccino",
    cafe: "c3",
    likes: 2210,
    when: { min: 190 },
    comments: [
      { by: "u-hania", text: L("I'd never drink it.", "Nie dałabym rady go wypić."), when: { min: 170 } },
      { by: "u-tomek", text: L("How long does the foam hold the shape?", "Jak długo pianka trzyma kształt?"), when: { min: 160 } },
      { by: "u-marta", text: L("About five minutes if the milk is fresh.", "Jakieś pięć minut, jeśli mleko jest świeże."), when: { min: 150 } },
    ],
  },
  {
    id: "f1",
    by: "u-filtr",
    photo: 24,
    title: L("Steamed milk, poured slowly. Flat whites all day today.", "Spienione mleko, wlewane powoli. Dziś flat white przez cały dzień."),
    drink: "Flat white",
    cafe: "c5",
    likes: 290,
    when: { min: 245 },
    comments: [{ by: "u-kuba", text: L("Coming by after work.", "Wpadnę po pracy."), when: { min: 230 } }],
  },
  {
    id: "k1",
    by: "u-kuba",
    photo: 21,
    title: L("French press, four minutes, no stirring. Cleaner than I expected.", "French press, cztery minuty, bez mieszania. Czyściej, niż się spodziewałem."),
    drink: "French press",
    place: "Home",
    coffee: { beans: "Rwanda Huye", roaster: "Hutnik Roasters", origin: "Rwanda", roast: "light", method: "french_press", dose_g: 30, yield_g: 500, brew_time_s: 240, temp_c: 95, bean_rating: 4 },
    likes: 340,
    when: { min: 310 },
    comments: [
      { by: "u-tomek", text: L("Try a coarser grind and five minutes.", "Spróbuj grubszego mielenia i pięciu minut."), when: { min: 280 } },
      { by: "u-igor", text: L("Glad you like the Rwanda!", "Cieszę się, że Rwanda smakuje!"), when: { min: 260 } },
    ],
  },
  {
    id: "t1",
    by: "u-tomek",
    photo: 16,
    title: L("AeroPress \"espresso\" in a glass. Not quite, still tasty.", "„Espresso” z AeroPressa w szklance. Prawie, a nadal smaczne."),
    drink: "AeroPress",
    place: "Home",
    coffee: { beans: "Brazil Cerrado", roaster: "Palarnia Wisła", origin: "Brazil", roast: "medium", method: "aeropress", dose_g: 18, yield_g: 80, brew_time_s: 90, temp_c: 90, bean_rating: 3 },
    likes: 188,
    when: { min: 430 },
    comments: [{ by: "u-kuba", text: L("Respect for the crema attempt.", "Szacunek za próbę cremy."), when: { min: 400 } }],
  },
  {
    id: "i1",
    by: "u-igor",
    photo: 18,
    title: L("First shot of the new Brazil roast. Chocolate, hazelnut, low acidity.", "Pierwszy shot nowego wypału Brazylii. Czekolada, orzech laskowy, niska kwasowość."),
    drink: "Espresso",
    place: "Nowa Huta",
    coffee: { beans: "Brazil Cerrado", roaster: "Hutnik Roasters", origin: "Brazil", roast: "medium", method: "espresso", dose_g: 18, yield_g: 40, brew_time_s: 30, temp_c: 92, bean_rating: 4 },
    likes: 512,
    when: { min: 545 },
    comments: [
      { by: "u-nico", text: L("Send a bag to Kafo, we'll put it on the guest grinder.", "Podeślij paczkę do Kafo, damy na gościnny młynek."), when: { min: 500 } },
    ],
  },
  {
    id: "h1",
    by: "u-hania",
    photo: 27,
    title: L("My new cups came out of the kiln. First test: cappuccino.", "Nowe filiżanki wyszły z pieca. Pierwszy test: cappuccino."),
    drink: "Cappuccino",
    place: "Studio",
    likes: 865,
    when: { min: 660 },
    comments: [
      { by: "u-marta", text: L("Are these for sale? I need six.", "Są na sprzedaż? Potrzebuję sześciu."), when: { min: 600 } },
      { by: "u-hania", text: L("Next batch in two weeks!", "Kolejna partia za dwa tygodnie!"), when: { min: 590 } },
    ],
  },
  {
    id: "o1",
    by: "u-ola",
    photo: 3,
    title: L("Rosetta number 41. The left side finally behaves.", "Rozeta numer 41. Lewa strona w końcu słucha."),
    drink: "Flat white",
    place: "Home",
    coffee: { beans: "Ethiopia Guji", roaster: "Kopiec Roasters", origin: "Ethiopia", roast: "light", method: "espresso", dose_g: 18, yield_g: 38, brew_time_s: 28, temp_c: 93, bean_rating: 5 },
    likes: 412,
    when: { days: 1, at: "08:40" },
    challenge: "ch-rosetta",
    comments: [
      { by: "u-nico", text: L("The left side looks great. Finish the pour a touch faster.", "Lewa strona super. Końcówkę wlej odrobinę szybciej."), when: { days: 1, at: "09:12" } },
      { by: "u-zosia", text: L("Goals.", "Cel na ten rok."), when: { days: 1, at: "10:05" } },
    ],
  },
  {
    id: "n2",
    by: "u-nico",
    photo: 19,
    title: L("Dialing in the new Colombian: 18 g in, 36 g out, 27 seconds.", "Ustawiam nową Kolumbię: 18 g na wejściu, 36 g na wyjściu, 27 sekund."),
    drink: "Espresso",
    cafe: "c1",
    coffee: { beans: "Colombia Huila", roaster: "Kopiec Roasters", origin: "Colombia", roast: "medium", method: "espresso", dose_g: 18, yield_g: 36, brew_time_s: 27, temp_c: 93, bean_rating: 4 },
    likes: 530,
    when: { days: 1, at: "07:55" },
    comments: [{ by: "u-kuba", text: L("Bookmarking this for the weekend.", "Zapisuję na weekend."), when: { days: 1, at: "08:30" } }],
  },
  {
    id: "m2",
    by: "u-marta",
    photo: 7,
    title: L("Bear in a blue cup, etched with a toothpick", "Miś w niebieskiej filiżance, rysowany wykałaczką"),
    drink: "Latte",
    cafe: "c3",
    likes: 1420,
    when: { days: 1, at: "15:20" },
    comments: [{ by: "u-zosia", text: L("Teach me the eyes!", "Naucz mnie oczu!"), when: { days: 1, at: "16:01" } }],
  },
  {
    id: "c1p",
    by: "u-kafo",
    photo: 10,
    title: L("Two cortados, one table, Sunday light", "Dwa cortado, jeden stolik, niedzielne światło"),
    drink: "Cortado",
    cafe: "c1",
    likes: 640,
    when: { days: 1, at: "11:30" },
    challenge: "ch-rosetta",
    comments: [{ by: "u-hania", text: L("That window seat is the best in Kazimierz.", "To miejsce przy oknie jest najlepsze na Kazimierzu."), when: { days: 1, at: "12:10" } }],
  },
  {
    id: "z2",
    by: "u-zosia",
    photo: 4,
    title: L("My best rosetta so far, in my favourite orange cup", "Moja najlepsza rozeta, w ulubionej pomarańczowej filiżance"),
    drink: "Flat white",
    place: "Home",
    likes: 980,
    when: { days: 1, at: "09:30" },
    challenge: "ch-rosetta",
    comments: [
      { by: "u-marta", text: L("See? The Saturday workshop paid off.", "Widzisz? Sobotnie warsztaty zrobiły swoje."), when: { days: 1, at: "10:00" } },
      { by: "u-ola", text: L("So symmetrical!", "Ale symetrycznie!"), when: { days: 1, at: "10:20" } },
    ],
  },
  {
    id: "o2",
    by: "u-ola",
    photo: 9,
    title: L("Two oat lattes for a slow Saturday", "Dwa owsiane latte na leniwą sobotę"),
    drink: "Latte",
    place: "Home",
    coffee: { beans: "Brazil Cerrado", roaster: "Palarnia Wisła", origin: "Brazil", roast: "medium", method: "espresso", dose_g: 18, yield_g: 36, brew_time_s: 29, temp_c: 92, bean_rating: 4 },
    likes: 288,
    when: { days: 2, at: "10:15" },
    comments: [{ by: "u-tomek", text: L("Who's the second one for?", "Dla kogo druga?"), when: { days: 2, at: "11:00" } }],
  },
  {
    id: "k2",
    by: "u-kuba",
    photo: 20,
    title: L("New bag from Nowa Huta: Rwanda, washed. Red apple and black tea.", "Nowa paczka z Nowej Huty: Rwanda, myta. Czerwone jabłko i czarna herbata."),
    drink: "Beans",
    place: "Hutnik Roasters",
    coffee: { beans: "Rwanda Huye", roaster: "Hutnik Roasters", origin: "Rwanda", roast: "light", method: "v60", dose_g: 15, yield_g: 250, brew_time_s: 180, temp_c: 94, bean_rating: 5 },
    likes: 610,
    when: { days: 2, at: "18:40" },
    comments: [{ by: "u-igor", text: L("Roasted on Monday, best after a week of rest.", "Palona w poniedziałek, najlepsza po tygodniu odpoczynku."), when: { days: 2, at: "19:15" } }],
  },
  {
    id: "n3",
    by: "u-nico",
    photo: 11,
    title: L("Rosetta for the regular who always sits by the window", "Rozeta dla stałego gościa spod okna"),
    drink: "Flat white",
    cafe: "c1",
    likes: 876,
    when: { days: 2, at: "08:05" },
    challenge: "ch-rosetta",
    comments: [{ by: "u-kafo", text: L("He says hi.", "Pozdrawia."), when: { days: 2, at: "09:00" } }],
  },
  {
    id: "z3",
    by: "u-zosia",
    photo: 12,
    title: L("A smiling flower at Pora Kawy", "Uśmiechnięty kwiatek w Porze Kawy"),
    drink: "Flat white",
    cafe: "c4",
    likes: 391,
    when: { days: 3, at: "13:10" },
    comments: [],
  },
  {
    id: "o3",
    by: "u-ola",
    photo: 14,
    title: L("Morning flat white at Kafo before work", "Poranny flat white w Kafo przed pracą"),
    drink: "Flat white",
    cafe: "c1",
    likes: 196,
    when: { days: 3, at: "07:50" },
    comments: [{ by: "u-nico", text: L("See you tomorrow, same time?", "Do jutra, o tej samej porze?"), when: { days: 3, at: "08:20" } }],
  },
  {
    id: "m3",
    by: "u-marta",
    photo: 2,
    title: L("Back to basics: one clean heart", "Powrót do podstaw: jedno czyste serce"),
    drink: "Flat white",
    cafe: "c3",
    likes: 980,
    when: { days: 3, at: "16:45" },
    comments: [{ by: "u-ola", text: L("The hardest one to get right.", "Najtrudniejsze do zrobienia."), when: { days: 3, at: "17:30" } }],
  },
  {
    id: "t2",
    by: "u-tomek",
    photo: 22,
    title: L("Layered macchiatos for the office", "Warstwowe macchiato dla biura"),
    drink: "Latte macchiato",
    place: "Office",
    likes: 455,
    when: { days: 3, at: "11:05" },
    comments: [],
  },
  {
    id: "o4",
    by: "u-ola",
    photo: 28,
    title: L("Practising slow pours. Still a blob, but a round one.", "Ćwiczę powolne wlewanie. Nadal kleks, ale okrągły."),
    drink: "Latte",
    place: "Home",
    likes: 143,
    when: { days: 4, at: "09:05" },
    comments: [{ by: "u-marta", text: L("Round is the first step.", "Okrągły to pierwszy krok."), when: { days: 4, at: "10:00" } }],
  },
  {
    id: "k3",
    by: "u-kuba",
    photo: 17,
    title: L("Espresso at Filtr: bright, short and a bit wild", "Espresso w Filtrze: jasne, krótkie i trochę dzikie"),
    drink: "Espresso",
    cafe: "c5",
    coffee: { beans: "Kenya Nyeri", roaster: "Kopiec Roasters", origin: "Kenya", roast: "light", method: "espresso", dose_g: 18, yield_g: 34, brew_time_s: 26, temp_c: 94, bean_rating: 4 },
    likes: 275,
    when: { days: 4, at: "14:40" },
    comments: [],
  },
  {
    id: "n4",
    by: "u-nico",
    photo: 5,
    title: L("A heart, up close. Milk at about 60 °C, poured low.", "Serce z bliska. Mleko około 60 °C, wlewane nisko."),
    drink: "Latte",
    cafe: "c1",
    likes: 950,
    when: { days: 4, at: "10:10" },
    comments: [{ by: "u-zosia", text: L("Saving this.", "Zapisuję."), when: { days: 4, at: "11:00" } }],
  },
  {
    id: "h2",
    by: "u-hania",
    photo: 23,
    title: L("Latte macchiato with a moustache", "Latte macchiato z wąsem"),
    drink: "Latte macchiato",
    cafe: "c2",
    likes: 302,
    when: { days: 5, at: "12:00" },
    comments: [],
  },
  {
    id: "c2p",
    by: "u-kafo",
    photo: 15,
    title: L("This month's guest roaster: Kopiec Roasters. Colombia on espresso, Kenya on filter.", "Gościnna palarnia w tym miesiącu: Kopiec Roasters. Kolumbia na espresso, Kenia na przelew."),
    drink: "Latte",
    cafe: "c1",
    likes: 520,
    when: { days: 5, at: "09:00" },
    comments: [],
  },
  {
    id: "o5",
    by: "u-ola",
    photo: 8,
    title: L("Grandma's cup, Kenyan filter", "Filiżanka po babci, kenijski przelew"),
    drink: "V60",
    place: "Home",
    coffee: { beans: "Kenya Nyeri", roaster: "Kopiec Roasters", origin: "Kenya", roast: "light", method: "v60", dose_g: 15, yield_g: 250, brew_time_s: 180, temp_c: 94, bean_rating: 4 },
    likes: 98,
    when: { days: 6, at: "17:30" },
    comments: [{ by: "u-kuba", text: L("Which grinder for the Kenyan?", "Jaki młynek do Kenii?"), when: { days: 6, at: "18:10" } }],
  },
  {
    id: "t3",
    by: "u-tomek",
    photo: 25,
    title: L("Quick latte between meetings", "Szybkie latte między spotkaniami"),
    drink: "Latte",
    cafe: "c6",
    likes: 160,
    when: { days: 6, at: "13:30" },
    comments: [],
  },
  {
    id: "o6",
    by: "u-ola",
    photo: 26,
    title: L("Mocha with a little cocoa on top", "Mocha z odrobiną kakao"),
    drink: "Mocha",
    cafe: "c4",
    likes: 167,
    when: { days: 9, at: "16:00" },
    comments: [],
  },
];

export type SeedCafe = {
  id: string;
  name: string;
  area: string;
  photo: number;
  rating: number;
  reviewCount: number;
  opensAt: string;
  closesAt: string;
  discount: number | null;
  discountNote?: Localized;
  verified: boolean;
  specialty: boolean;
  lat: number;
  lng: number;
  ownerId?: string;
  description: Localized;
  reviews: { by: string; rating: number; text: Localized; days: number }[];
};

export const CAFES: SeedCafe[] = [
  {
    id: "c1",
    name: "Kafo",
    area: "Kazimierz",
    photo: 1,
    rating: 4.8,
    reviewCount: 212,
    opensAt: "07:30",
    closesAt: "18:00",
    discount: 10,
    discountNote: L("On every drink before 10:00", "Na każdy napój przed 10:00"),
    verified: true,
    specialty: true,
    lat: 50.0516,
    lng: 19.9449,
    ownerId: "u-kafo",
    description: L("Espresso bar with a guest roaster every month and a short filter menu.", "Bar espresso z gościnną palarnią co miesiąc i krótkim menu przelewów."),
    reviews: [
      { by: "u-ola", rating: 5, text: L("Best flat white in town, and they remember your order.", "Najlepszy flat white w mieście, a do tego pamiętają zamówienie."), days: 2 },
      { by: "u-kuba", rating: 4, text: L("Great filter menu. Busy on weekends.", "Świetne przelewy. W weekendy tłoczno."), days: 6 },
      { by: "u-hania", rating: 5, text: L("Sit by the window in the morning.", "Rano siadajcie przy oknie."), days: 12 },
    ],
  },
  {
    id: "c2",
    name: "Ziarno",
    area: "Stare Miasto",
    photo: 2,
    rating: 4.5,
    reviewCount: 130,
    opensAt: "09:00",
    closesAt: "20:00",
    discount: null,
    verified: false,
    specialty: false,
    lat: 50.0626,
    lng: 19.9364,
    description: L("Old-town café under a stained-glass ceiling. Cakes from the bakery next door.", "Kawiarnia na Starym Mieście pod witrażowym sufitem. Ciasta z piekarni obok."),
    reviews: [
      { by: "u-marta", rating: 5, text: L("The ceiling alone is worth the visit.", "Dla samego sufitu warto przyjść."), days: 3 },
      { by: "u-tomek", rating: 4, text: L("Good cappuccino, slow service at lunch.", "Dobre cappuccino, w porze lunchu długo się czeka."), days: 9 },
    ],
  },
  {
    id: "c3",
    name: "Mleczna Droga",
    area: "Podgórze",
    photo: 3,
    rating: 4.6,
    reviewCount: 77,
    opensAt: "08:00",
    closesAt: "17:00",
    discount: 10,
    discountNote: L("On latte art workshop days", "W dni warsztatów latte art"),
    verified: true,
    specialty: true,
    lat: 50.0441,
    lng: 19.9531,
    description: L("Wooden tables and latte art workshops every Saturday.", "Drewniane stoły i warsztaty latte art w każdą sobotę."),
    reviews: [
      { by: "u-zosia", rating: 5, text: L("Marta's workshop finally fixed my rosetta.", "Warsztaty u Marty w końcu naprawiły moją rozetę."), days: 1 },
      { by: "u-kuba", rating: 4, text: L("Tiny place, huge flavour. Try the Kenyan on AeroPress.", "Mały lokal, duży smak. Spróbujcie Kenii z AeroPressa."), days: 8 },
    ],
  },
  {
    id: "c4",
    name: "Pora Kawy",
    area: "Kleparz",
    photo: 4,
    rating: 4.4,
    reviewCount: 98,
    opensAt: "08:00",
    closesAt: "21:00",
    discount: null,
    verified: false,
    specialty: false,
    lat: 50.0679,
    lng: 19.9412,
    description: L("Red armchairs, records on weekends and a reliable cappuccino.", "Czerwone fotele, winyle w weekendy i pewne cappuccino."),
    reviews: [{ by: "u-zosia", rating: 4, text: L("Cosy, and they let you stay for hours.", "Przytulnie i można siedzieć godzinami."), days: 4 }],
  },
  {
    id: "c5",
    name: "Filtr",
    area: "Grzegórzki",
    photo: 5,
    rating: 4.7,
    reviewCount: 156,
    opensAt: "08:00",
    closesAt: "19:00",
    discount: 15,
    discountNote: L("On filter coffee all day", "Na kawę przelewową przez cały dzień"),
    verified: true,
    specialty: true,
    lat: 50.0583,
    lng: 19.9588,
    ownerId: "u-filtr",
    description: L("Filter coffee from five roasters, brewed by the cup.", "Kawa przelewowa z pięciu palarni, parzona na filiżanki."),
    reviews: [
      { by: "u-kuba", rating: 5, text: L("The only place in town with five filters on the menu.", "Jedyne miejsce w mieście z pięcioma przelewami w karcie."), days: 2 },
      { by: "u-tomek", rating: 4, text: L("They'll brew AeroPress if you ask nicely.", "Zrobią AeroPress, jeśli ładnie poprosić."), days: 10 },
    ],
  },
  {
    id: "c6",
    name: "Ogród",
    area: "Zwierzyniec",
    photo: 6,
    rating: 4.2,
    reviewCount: 64,
    opensAt: "10:00",
    closesAt: "22:00",
    discount: null,
    verified: false,
    specialty: false,
    lat: 50.0551,
    lng: 19.9166,
    description: L("A garden terrace near the river path. Cold brew all year round.", "Ogródek blisko bulwarów. Cold brew przez cały rok."),
    reviews: [{ by: "u-hania", rating: 4, text: L("Lovely in the evening, bring a jumper.", "Pięknie wieczorem, weźcie sweter."), days: 5 }],
  },
];

/** "You are here" for distances on the map: the Main Square. */
export const HERE = { lat: 50.0617, lng: 19.9373 };

export type SeedChallenge = { id: string; title: Localized; body: Localized; startDays: number; endDays: number; cover: number };

export const CHALLENGES: SeedChallenge[] = [
  {
    id: "ch-rosetta",
    title: L("Rosetta week", "Tydzień rozety"),
    body: L(
      "Pour a rosetta, post it and tick the challenge box. The cup with the most likes on Sunday evening wins.",
      "Wylej rozetę, opublikuj ją i zaznacz udział w wyzwaniu. Wygrywa filiżanka z największą liczbą polubień w niedzielę wieczorem.",
    ),
    startDays: -3,
    endDays: 4,
    cover: 3,
  },
  {
    id: "ch-heart",
    title: L("Heart week", "Tydzień serca"),
    body: L("One clean heart, no tricks.", "Jedno czyste serce, bez sztuczek."),
    startDays: -10,
    endDays: -4,
    cover: 2,
  },
  {
    id: "ch-tulip",
    title: L("Tulip week", "Tydzień tulipana"),
    body: L("Three layers or more.", "Trzy warstwy albo więcej."),
    startDays: -17,
    endDays: -11,
    cover: 1,
  },
];

export type SeedNotification = {
  id: string;
  type: "like" | "comment" | "follow" | "discount";
  by: string;
  post?: string;
  cafe?: string;
  text?: Localized;
  when: When;
  read: boolean;
};

/** What the demo account finds in its notifications. */
export const DEMO_NOTIFICATIONS: SeedNotification[] = [
  { id: "dn1", type: "like", by: "u-marta", post: "o1", when: { min: 35 }, read: false },
  { id: "dn2", type: "comment", by: "u-nico", post: "o1", text: L("The left side looks great. Finish the pour a touch faster.", "Lewa strona super. Końcówkę wlej odrobinę szybciej."), when: { min: 62 }, read: false },
  { id: "dn3", type: "follow", by: "u-hania", when: { min: 180 }, read: false },
  { id: "dn4", type: "like", by: "u-zosia", post: "o2", when: { min: 400 }, read: true },
  { id: "dn5", type: "discount", by: "u-kafo", cafe: "c1", when: { days: 1, at: "07:30" }, read: true },
  { id: "dn6", type: "comment", by: "u-kuba", post: "o5", text: L("Which grinder for the Kenyan?", "Jaki młynek do Kenii?"), when: { days: 2, at: "18:10" }, read: true },
  { id: "dn7", type: "follow", by: "u-igor", when: { days: 3, at: "20:00" }, read: true },
  { id: "dn8", type: "like", by: "u-tomek", post: "o4", when: { days: 4, at: "12:30" }, read: true },
];

/** After you post in demo mode, these people react, so the app feels alive. Seconds after posting. */
export const REACTIONS: { by: string; type: "like" | "comment" | "follow"; after: number; text?: Localized }[] = [
  { by: "u-marta", type: "like", after: 20 },
  { by: "u-nico", type: "like", after: 55 },
  { by: "u-zosia", type: "comment", after: 90, text: L("Looks delicious!", "Wygląda pysznie!") },
  { by: "u-kuba", type: "follow", after: 150 },
  { by: "u-hania", type: "like", after: 240 },
];
