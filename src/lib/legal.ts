import type { Locale } from "./i18n";

/**
 * Fill these in before launch (see DEPLOY.md, "Legal pages").
 * The texts below are a starting template written for a small Polish app,
 * not legal advice: have them checked before you go live.
 */
export const LEGAL = {
  controller: "[Your name or company name]",
  address: "[Street and number, postcode, city, Poland]",
  email: "[contact@your-domain.pl]",
  supabaseRegion: "[Frankfurt, Germany]",
  emailProvider: "[Email provider, e.g. Resend]",
  backupDays: "[7]",
  logDays: "[30]",
  updated: "2026-12-20",
};

/** A block is a paragraph, or a bulleted list when it's an array. */
type Block = string | string[];
export type LegalSection = { id: string; h: string; body: Block[] };
export type LegalDoc = { title: string; intro: string; sections: LegalSection[] };

const privacy: Record<Locale, LegalDoc> = {
  en: {
    title: "Privacy policy",
    intro:
      "This policy explains what personal data Crema Club collects, why, who we share it with and what your rights are. Crema Club is a coffee community app: you post coffee photos and videos, rate beans, find cafés and join weekly challenges.",
    sections: [
      {
        id: "controller",
        h: "Who is responsible for your data",
        body: [
          "{controller}, {address}, is the controller of your personal data. You can reach us about anything in this policy at {email}. We answer in Polish or English.",
        ],
      },
      {
        id: "data",
        h: "What we collect",
        body: [
          [
            "Account: your email address and a password, which our database provider stores only as a secure hash. If you sign in with Google, we get the email address and name from your Google account.",
            "Profile: username, display name, bio, profile photo, the coffee topics you picked, your comment setting and whether you run a café account.",
            "What you post: photos, videos, captions, coffee and brew details, bean ratings, places, café reviews, comments and challenge entries.",
            "Activity: likes, saves, follows, blocks, reports and notifications.",
            "Café accounts: the café's name, address, map position, opening hours, description and discount. If you tap the location button, your browser shares your device's position once to fill in the café's map position.",
            "Café verification: the tax ID (NIP) and any website, phone number or note you send, plus the moderator's decision. We use them only to check the business in public registers (the VAT White List and REGON). They aren't shown publicly; only the verified badge is.",
            "Phone notifications, if you turn them on: the address your browser's push service gives your device, the kinds of notifications you want, your reminder hour, and your device's time zone and language, so messages arrive in your language and at your hour.",
            "Technical data: your IP address, browser type and request logs, which our hosting providers keep for a short time to run and protect the service.",
          ],
          "The camera, the spirit level and the photo filters run on your device. We only receive the photo or video you choose to post. We don't use your location for anything else, and we don't use advertising or analytics trackers.",
        ],
      },
      {
        id: "public",
        h: "What other people can see",
        body: [
          "Your username, display name, bio, profile photo, coffee topics, posts, comments, reviews, follower counts and café page are public, also to people who aren't signed in. Your email address, saves, blocks and reports are private.",
        ],
      },
      {
        id: "why",
        h: "Why we use your data, and on what legal basis",
        body: [
          [
            "To run your account and show your content in the app. This is needed to provide the service you signed up for (GDPR art. 6(1)(b)).",
            "To keep Crema Club safe with spam limits, blocking, reports, automatic photo checks and moderation. This is our legitimate interest in a safe community (art. 6(1)(f)).",
            "To answer legal requests and meet our duties under EU law, such as the Digital Services Act (art. 6(1)(c)).",
            "To send emails you need, such as confirming your address or resetting your password (art. 6(1)(b)).",
            "To send the phone notifications you turned on, including café discounts only if you chose them (your consent, art. 6(1)(a)). You can turn any of them off in Settings at any time.",
          ],
          "We don't sell your data and we don't use it for advertising. Two things happen automatically, and a moderator reviews both. Content is hidden when three different people report it. And when you post, a computer check of the picture (Google Cloud Vision) hides the post if it likely shows nudity or violence, or passes it to the moderators if it may be racy or doesn't seem to be about coffee. No other decisions about you are made automatically.",
        ],
      },
      {
        id: "recipients",
        h: "Who we share it with",
        body: [
          "These providers run parts of Crema Club for us and may use the data only on our instructions:",
          [
            "Supabase: database, sign-in and photo storage. Our project runs in the EU, in {supabaseRegion}.",
            "Vercel: hosts the website and may process your IP address while serving pages.",
            "Google: the Map tab loads Google Maps, so Google receives your IP address and how you use the map. If you choose Continue with Google, Google confirms your identity to us. Google Cloud Vision checks the picture of each new post (a small copy of the photo, or a video's first frame); Google processes it in memory and doesn't keep it or use it to train its models.",
            "{emailProvider}: sends account emails, such as the sign-up confirmation.",
            "Your browser's push service, if you turn on notifications: Google for Chrome and Android, Apple for Safari, iPhone and iPad, Mozilla for Firefox, Microsoft for Edge. It delivers notifications to your device. They're encrypted, so it can't read them; it sees only when one is sent and to which device.",
          ],
          "Vercel and Google are US companies. Transfers to them are covered by the EU–US Data Privacy Framework or the European Commission's standard contractual clauses. We may also share data with authorities when the law requires it.",
        ],
      },
      {
        id: "retention",
        h: "How long we keep it",
        body: [
          "We keep your data while you have an account. When you delete your account in Settings, we immediately delete your profile, posts, photos, comments, reviews, likes, follows and café. Copies in our database provider's backups are overwritten within {backupDays} days. Server logs are kept for up to {logDays} days.",
        ],
      },
      {
        id: "rights",
        h: "Your rights",
        body: [
          "You can:",
          [
            "see and download your data in Settings, under Your data;",
            "correct it with Edit profile;",
            "delete it with Delete account in Settings;",
            "ask us to restrict how we use it, or object to uses based on our legitimate interest;",
            "take it to another service, because the download is a JSON file.",
          ],
          "For anything else, write to {email}. We reply within one month. You can also complain to the Polish data protection authority, the President of the Personal Data Protection Office (Prezes UODO, uodo.gov.pl), or to the authority in the country where you live.",
        ],
      },
      {
        id: "age",
        h: "Age",
        body: ["Crema Club is for people aged 16 and over. If you believe a younger child has an account, tell us at {email} and we'll delete it."],
      },
      {
        id: "device",
        h: "Data stored on your device",
        body: [
          "The app keeps your sign-in session, your language, whether notifications are on for this device and, if you use it without an account, your saved posts in your browser's local storage. The app needs these to work, so we don't ask for consent. We don't use advertising or tracking cookies.",
        ],
      },
      {
        id: "changes",
        h: "Changes to this policy",
        body: ["If we change this policy in a way that matters, we'll tell you in the app before the change takes effect."],
      },
    ],
  },
  pl: {
    title: "Polityka prywatności",
    intro:
      "Ta polityka wyjaśnia, jakie dane osobowe zbiera Crema Club, w jakim celu, komu je przekazujemy i jakie masz prawa. Crema Club to aplikacja dla miłośników kawy: publikujesz zdjęcia i filmy kawy, oceniasz ziarno, znajdujesz kawiarnie i bierzesz udział w wyzwaniach tygodnia.",
    sections: [
      {
        id: "controller",
        h: "Kto odpowiada za Twoje dane",
        body: [
          "Administratorem Twoich danych osobowych jest {controller}, {address}. We wszystkich sprawach dotyczących tej polityki napisz do nas na {email}. Odpowiadamy po polsku lub po angielsku.",
        ],
      },
      {
        id: "data",
        h: "Jakie dane zbieramy",
        body: [
          [
            "Konto: adres e-mail i hasło, które nasz dostawca bazy danych przechowuje wyłącznie w postaci bezpiecznego skrótu. Jeśli logujesz się przez Google, otrzymujemy adres e-mail i imię z Twojego konta Google.",
            "Profil: nazwa użytkownika, wyświetlana nazwa, bio, zdjęcie profilowe, wybrane tematy kawowe, ustawienie komentarzy oraz informacja, czy prowadzisz konto kawiarni.",
            "Twoje publikacje: zdjęcia, filmy, opisy, dane o kawie i parzeniu, oceny ziarna, miejsca, recenzje kawiarni, komentarze i zgłoszenia do wyzwań.",
            "Aktywność: polubienia, zapisy, obserwowania, blokady, zgłoszenia i powiadomienia.",
            "Konta kawiarni: nazwa, adres, położenie na mapie, godziny otwarcia, opis i zniżka. Jeśli dotkniesz przycisku lokalizacji, przeglądarka jednorazowo przekaże położenie urządzenia, aby uzupełnić położenie kawiarni na mapie.",
            "Weryfikacja kawiarni: NIP oraz podane strona, telefon lub uwagi, a także decyzja moderatora. Używamy ich tylko do sprawdzenia firmy w publicznych rejestrach (Biała lista VAT i REGON). Nie są publiczne; widoczna jest tylko odznaka weryfikacji.",
            "Powiadomienia na telefon, jeśli je włączysz: adres, który usługa push Twojej przeglądarki nadaje urządzeniu, wybrane rodzaje powiadomień, godzina przypomnienia oraz strefa czasowa i język urządzenia, aby wiadomości przychodziły w Twoim języku i o Twojej godzinie.",
            "Dane techniczne: adres IP, typ przeglądarki i logi zapytań, które nasi dostawcy hostingu przechowują przez krótki czas, aby utrzymać i chronić serwis.",
          ],
          "Aparat, poziomica i filtry działają na Twoim urządzeniu. Otrzymujemy tylko zdjęcie lub film, który zdecydujesz się opublikować. Nie używamy Twojej lokalizacji w innych celach i nie stosujemy narzędzi reklamowych ani analitycznych.",
        ],
      },
      {
        id: "public",
        h: "Co widzą inni",
        body: [
          "Twoja nazwa użytkownika, wyświetlana nazwa, bio, zdjęcie profilowe, tematy kawowe, posty, komentarze, recenzje, liczba obserwujących i strona kawiarni są publiczne, także dla osób niezalogowanych. Twój adres e-mail, zapisy, blokady i zgłoszenia są prywatne.",
        ],
      },
      {
        id: "why",
        h: "Cele i podstawy prawne",
        body: [
          [
            "Prowadzenie konta i wyświetlanie Twoich treści w aplikacji. To niezbędne do świadczenia usługi, z której korzystasz (art. 6 ust. 1 lit. b RODO).",
            "Bezpieczeństwo Crema Club: limity antyspamowe, blokowanie, zgłoszenia, automatyczna kontrola zdjęć i moderacja. To nasz prawnie uzasadniony interes w bezpiecznej społeczności (art. 6 ust. 1 lit. f RODO).",
            "Odpowiadanie na żądania organów i wypełnianie obowiązków wynikających z prawa UE, np. aktu o usługach cyfrowych (art. 6 ust. 1 lit. c RODO).",
            "Wysyłanie niezbędnych e-maili, np. potwierdzenia adresu lub resetu hasła (art. 6 ust. 1 lit. b RODO).",
            "Wysyłanie powiadomień na telefon, które włączysz, w tym zniżek kawiarni tylko wtedy, gdy je wybierzesz (Twoja zgoda, art. 6 ust. 1 lit. a RODO). Każde z nich wyłączysz w dowolnej chwili w Ustawieniach.",
          ],
          "Nie sprzedajemy Twoich danych i nie używamy ich do reklam. Dwie rzeczy dzieją się automatycznie i obie sprawdza moderator. Treść zgłoszona przez trzy różne osoby zostaje ukryta. A gdy publikujesz post, komputer sprawdza jego zdjęcie (Google Cloud Vision): jeśli zdjęcie prawdopodobnie pokazuje nagość lub przemoc, post zostaje ukryty; jeśli może być wyzywające lub nie wygląda na związane z kawą, post trafia do moderatorów. Żadne inne decyzje dotyczące Ciebie nie są podejmowane automatycznie.",
        ],
      },
      {
        id: "recipients",
        h: "Komu przekazujemy dane",
        body: [
          "Ci dostawcy obsługują części Crema Club w naszym imieniu i mogą przetwarzać dane wyłącznie na nasze polecenie:",
          [
            "Supabase: baza danych, logowanie i przechowywanie zdjęć. Nasz projekt działa w UE, w lokalizacji {supabaseRegion}.",
            "Vercel: hosting strony. Może przetwarzać Twój adres IP podczas wyświetlania stron.",
            "Google: zakładka Mapa wczytuje Mapy Google, więc Google otrzymuje Twój adres IP i informacje o korzystaniu z mapy. Jeśli wybierzesz Kontynuuj z Google, Google potwierdza nam Twoją tożsamość. Google Cloud Vision sprawdza zdjęcie każdego nowego posta (małą kopię zdjęcia albo pierwszą klatkę filmu); Google przetwarza je w pamięci, nie przechowuje go i nie używa do trenowania swoich modeli.",
            "{emailProvider}: wysyła e-maile dotyczące konta, np. potwierdzenie rejestracji.",
            "Usługa push Twojej przeglądarki, jeśli włączysz powiadomienia: Google dla Chrome i Androida, Apple dla Safari, iPhone'a i iPada, Mozilla dla Firefoksa, Microsoft dla Edge. Dostarcza powiadomienia na Twoje urządzenie. Są zaszyfrowane, więc nie może ich odczytać; widzi tylko, kiedy i do którego urządzenia zostały wysłane.",
          ],
          "Vercel i Google to firmy z USA. Przekazywanie im danych odbywa się na podstawie programu EU–US Data Privacy Framework lub standardowych klauzul umownych Komisji Europejskiej. Możemy też udostępnić dane organom, gdy wymaga tego prawo.",
        ],
      },
      {
        id: "retention",
        h: "Jak długo przechowujemy dane",
        body: [
          "Przechowujemy dane, dopóki masz konto. Gdy usuniesz konto w Ustawieniach, od razu usuwamy Twój profil, posty, zdjęcia, komentarze, recenzje, polubienia, obserwowania i kawiarnię. Kopie w kopiach zapasowych dostawcy bazy danych są nadpisywane w ciągu {backupDays} dni. Logi serwera przechowujemy do {logDays} dni.",
        ],
      },
      {
        id: "rights",
        h: "Twoje prawa",
        body: [
          "Możesz:",
          [
            "zobaczyć i pobrać swoje dane w Ustawieniach, w sekcji Twoje dane;",
            "poprawić je w Edytuj profil;",
            "usunąć je opcją Usuń konto w Ustawieniach;",
            "żądać ograniczenia przetwarzania lub wnieść sprzeciw wobec przetwarzania opartego na naszym prawnie uzasadnionym interesie;",
            "przenieść je do innej usługi, bo pobierany plik jest w formacie JSON.",
          ],
          "W innych sprawach napisz na {email}. Odpowiemy w ciągu miesiąca. Możesz też złożyć skargę do Prezesa Urzędu Ochrony Danych Osobowych (uodo.gov.pl) lub do organu nadzorczego w kraju, w którym mieszkasz.",
        ],
      },
      {
        id: "age",
        h: "Wiek",
        body: ["Crema Club jest dla osób, które ukończyły 16 lat. Jeśli uważasz, że konto ma młodsze dziecko, napisz na {email}, a usuniemy je."],
      },
      {
        id: "device",
        h: "Dane zapisywane na Twoim urządzeniu",
        body: [
          "Aplikacja zapisuje w pamięci przeglądarki (local storage) sesję logowania, wybrany język, informację, czy powiadomienia są włączone na tym urządzeniu, oraz, jeśli korzystasz bez konta, zapisane posty. Są niezbędne do działania aplikacji, dlatego nie prosimy o zgodę. Nie używamy reklamowych ani śledzących plików cookie.",
        ],
      },
      {
        id: "changes",
        h: "Zmiany polityki",
        body: ["Jeśli istotnie zmienimy tę politykę, poinformujemy Cię w aplikacji, zanim zmiana zacznie obowiązywać."],
      },
    ],
  },
};

const terms: Record<Locale, LegalDoc> = {
  en: {
    title: "Terms of use",
    intro: "These terms are the agreement between you and {controller} for using Crema Club. By creating an account, you accept them.",
    sections: [
      {
        id: "service",
        h: "The service",
        body: [
          "Crema Club is a free app for coffee lovers. You can post coffee photos and videos, add coffee and brew details, rate beans, comment, follow people, find cafés on a map, use café discounts and join weekly challenges. You can browse without an account; posting and interacting need one.",
          "You need a current browser (Chrome, Safari, Firefox or Edge) with JavaScript turned on, an internet connection and an email address. The camera needs your permission to use your device's camera.",
        ],
      },
      {
        id: "account",
        h: "Your account",
        body: [
          [
            "You must be 16 or older.",
            "Use accurate details, keep your password safe and don't share your account.",
            "A café account must belong to a real café that you're allowed to represent.",
            "You can delete your account at any time in Settings.",
          ],
        ],
      },
      {
        id: "content",
        h: "What you post",
        body: [
          "You keep the rights to your photos, videos and texts. You give us a free, non-exclusive licence to store, resize and show them in Crema Club while they're on the service. The licence ends when you delete the content or your account.",
          "Only post content you made or have the right to share. Ask people before posting photos in which they can be recognised.",
        ],
      },
      {
        id: "rules",
        h: "Community rules",
        body: [
          "Don't post:",
          [
            "anything illegal, including content that infringes someone's copyright;",
            "harassment, hate speech or threats;",
            "nudity or sexual content;",
            "violence or anything that puts people in danger;",
            "spam, scams or advertising (cafés can offer discounts on their café page);",
            "fake reviews, or posts pretending to be someone else;",
            "content that has nothing to do with coffee.",
          ],
        ],
      },
      {
        id: "moderation",
        h: "Reports, moderation and appeals",
        body: [
          "Anyone signed in can report a post, comment, review or profile with the Report option. When three different people report the same content, it's hidden automatically until a moderator reviews it. Moderators are people on our team, and they decide whether to hide the content or keep it up.",
          "We also check the picture of every new post automatically. If it likely shows nudity or violence, the post is hidden at once until a moderator looks at it. If it may be racy or doesn't seem to be about coffee, it stays up while a moderator looks at it. When the automatic check hides your post, your notification says so.",
          "When we hide something you posted, we tell you why in your notifications. When we decide on something you reported, we tell you what we decided.",
          "If you think we got it wrong, write to {email} within 6 months with a link to the content and why you disagree. A person will review it and answer, usually within 14 days. If you keep breaking the rules, we may suspend or close your account. When content suggests a threat to someone's life or safety, we inform the authorities.",
        ],
      },
      {
        id: "illegal",
        h: "Reporting illegal content",
        body: [
          "You can also report illegal content by email to {email}, even without an account. Include why you think it's illegal, a link to it, your name and email address, and a statement that your report is accurate and complete to the best of your knowledge. We'll confirm that we received it and tell you what we decided.",
          "This address is also our point of contact for users and for authorities under the EU Digital Services Act. We answer in Polish or English.",
        ],
      },
      {
        id: "cafes",
        h: "Cafés, discounts and reviews",
        body: [
          "Cafés set their own discounts and are responsible for honouring them. Reviews must describe your own visit. Cafés must not pay for reviews or review themselves.",
          "A café shows its discount after we verify it: the owner sends the café's tax ID (NIP) and a moderator checks it in public registers. Verified cafés get a badge. Renaming a café removes the badge until it's checked again, and we can remove the badge if a café breaks these terms.",
        ],
      },
      {
        id: "challenge",
        h: "Weekly challenge",
        body: ["Challenge entries are ordinary posts and follow these rules. The ranking is based on likes. There are no prizes unless the challenge says so."],
      },
      {
        id: "complaints",
        h: "Complaints about the service",
        body: ["If something in Crema Club doesn't work as it should, write to {email} with a description of the problem and your username. We reply within 14 days."],
      },
      {
        id: "liability",
        h: "Availability and liability",
        body: [
          "We work to keep Crema Club running, but it's a free service that may sometimes be unavailable or change. We're not responsible for content posted by other people or for cafés' offers. Nothing in these terms limits your rights as a consumer.",
        ],
      },
      {
        id: "end",
        h: "Ending the agreement",
        body: [
          "You can end the agreement at any time by deleting your account. We may end it or suspend your account if you seriously or repeatedly break these terms. We'll tell you why, unless the law prevents it.",
        ],
      },
      {
        id: "changes",
        h: "Changes",
        body: [
          "We may update these terms, for example when we add features or the law changes. We'll tell you in the app at least 14 days before the changes take effect. If you don't agree, you can delete your account.",
        ],
      },
      {
        id: "law",
        h: "Law and disputes",
        body: [
          "Polish law applies. If you're a consumer, you keep the protection of the laws of the country where you live and can go to court there. You can also use out-of-court consumer dispute resolution, for example with the help of a municipal or district consumer ombudsman (rzecznik konsumentów) in Poland.",
        ],
      },
    ],
  },
  pl: {
    title: "Regulamin",
    intro: "Ten regulamin to umowa między Tobą a {controller} dotycząca korzystania z Crema Club. Zakładając konto, akceptujesz go.",
    sections: [
      {
        id: "service",
        h: "Usługa",
        body: [
          "Crema Club to bezpłatna aplikacja dla miłośników kawy. Możesz publikować zdjęcia i filmy kawy, dodawać dane o kawie i parzeniu, oceniać ziarno, komentować, obserwować innych, znajdować kawiarnie na mapie, korzystać ze zniżek kawiarni i brać udział w wyzwaniach tygodnia. Przeglądać możesz bez konta; publikowanie i interakcje wymagają konta.",
          "Potrzebujesz aktualnej przeglądarki (Chrome, Safari, Firefox lub Edge) z włączonym JavaScriptem, połączenia z internetem i adresu e-mail. Aparat wymaga Twojej zgody na dostęp do kamery urządzenia.",
        ],
      },
      {
        id: "account",
        h: "Twoje konto",
        body: [
          [
            "Musisz mieć co najmniej 16 lat.",
            "Podawaj prawdziwe dane, chroń hasło i nie udostępniaj konta innym.",
            "Konto kawiarni musi należeć do prawdziwej kawiarni, którą masz prawo reprezentować.",
            "Możesz w każdej chwili usunąć konto w Ustawieniach.",
          ],
        ],
      },
      {
        id: "content",
        h: "Twoje treści",
        body: [
          "Zachowujesz prawa do swoich zdjęć, filmów i tekstów. Udzielasz nam bezpłatnej, niewyłącznej licencji na ich przechowywanie, zmianę rozmiaru i wyświetlanie w Crema Club, dopóki są w serwisie. Licencja wygasa, gdy usuniesz treść lub konto.",
          "Publikuj tylko własne treści albo takie, które masz prawo udostępniać. Zanim opublikujesz zdjęcie, na którym widać rozpoznawalne osoby, zapytaj je o zgodę.",
        ],
      },
      {
        id: "rules",
        h: "Zasady społeczności",
        body: [
          "Nie publikuj:",
          [
            "treści niezgodnych z prawem, w tym naruszających prawa autorskie;",
            "nękania, mowy nienawiści ani gróźb;",
            "nagości ani treści seksualnych;",
            "przemocy ani treści zagrażających innym;",
            "spamu, oszustw ani reklam (kawiarnie mogą oferować zniżki na swojej stronie kawiarni);",
            "fałszywych recenzji ani treści, w których podszywasz się pod kogoś innego;",
            "treści niezwiązanych z kawą.",
          ],
        ],
      },
      {
        id: "moderation",
        h: "Zgłoszenia, moderacja i odwołania",
        body: [
          "Każda zalogowana osoba może zgłosić post, komentarz, recenzję lub profil opcją Zgłoś. Gdy tę samą treść zgłoszą trzy różne osoby, zostaje automatycznie ukryta do czasu sprawdzenia przez moderatora. Moderatorzy to osoby z naszego zespołu. Decydują, czy treść ukryć, czy ją pozostawić.",
          "Zdjęcie każdego nowego posta sprawdzamy też automatycznie. Jeśli prawdopodobnie pokazuje nagość lub przemoc, post zostaje od razu ukryty do czasu sprawdzenia przez moderatora. Jeśli może być wyzywające lub nie wygląda na związane z kawą, post pozostaje widoczny, a sprawdza go moderator. Gdy automatyczna kontrola ukryje Twój post, powiadomienie Ci o tym powie.",
          "Gdy ukryjemy Twoją treść, w powiadomieniach wyjaśnimy dlaczego. Gdy rozpatrzymy Twoje zgłoszenie, poinformujemy Cię o decyzji.",
          "Jeśli uważasz, że się pomyliliśmy, napisz na {email} w ciągu 6 miesięcy. Podaj link do treści i powód. Sprawę sprawdzi człowiek, a odpowiedź otrzymasz zwykle w ciągu 14 dni. Za powtarzające się naruszenia możemy zawiesić lub zamknąć konto. Jeśli treść wskazuje na zagrożenie czyjegoś życia lub bezpieczeństwa, informujemy odpowiednie organy.",
        ],
      },
      {
        id: "illegal",
        h: "Zgłaszanie treści nielegalnych",
        body: [
          "Treści nielegalne możesz też zgłosić e-mailem na {email}, również bez konta. Napisz, dlaczego uważasz treść za nielegalną, dodaj link do niej, swoje imię i nazwisko oraz adres e-mail, a także oświadczenie, że zgłoszenie jest według Twojej wiedzy prawdziwe i kompletne. Potwierdzimy otrzymanie zgłoszenia i poinformujemy Cię o decyzji.",
          "Ten adres jest też naszym punktem kontaktowym dla użytkowników i organów w rozumieniu aktu o usługach cyfrowych (DSA). Odpowiadamy po polsku lub po angielsku.",
        ],
      },
      {
        id: "cafes",
        h: "Kawiarnie, zniżki i recenzje",
        body: [
          "Kawiarnie same ustalają zniżki i odpowiadają za ich honorowanie. Recenzja musi opisywać Twoją własną wizytę. Kawiarnie nie mogą płacić za recenzje ani recenzować samych siebie.",
          "Kawiarnia pokazuje zniżkę po weryfikacji: właściciel podaje NIP, a moderator sprawdza go w publicznych rejestrach. Zweryfikowane kawiarnie dostają odznakę. Zmiana nazwy kawiarni zdejmuje odznakę do czasu ponownego sprawdzenia, a jeśli kawiarnia łamie regulamin, możemy odznakę odebrać.",
        ],
      },
      {
        id: "challenge",
        h: "Wyzwanie tygodnia",
        body: ["Zgłoszenia do wyzwania są zwykłymi postami i podlegają tym zasadom. Ranking opiera się na polubieniach. Nagrody przyznajemy tylko wtedy, gdy przewiduje je opis wyzwania."],
      },
      {
        id: "complaints",
        h: "Reklamacje",
        body: ["Jeśli coś w Crema Club nie działa tak, jak powinno, napisz na {email}, opisz problem i podaj nazwę użytkownika. Odpowiemy w ciągu 14 dni."],
      },
      {
        id: "liability",
        h: "Dostępność i odpowiedzialność",
        body: [
          "Dbamy o działanie Crema Club, ale to bezpłatna usługa, która czasem może być niedostępna lub się zmieniać. Nie odpowiadamy za treści publikowane przez inne osoby ani za oferty kawiarni. Nic w tym regulaminie nie ogranicza praw, które przysługują Ci jako konsumentowi.",
        ],
      },
      {
        id: "end",
        h: "Zakończenie umowy",
        body: [
          "Możesz zakończyć umowę w każdej chwili, usuwając konto. Możemy rozwiązać umowę lub zawiesić konto, jeśli poważnie lub wielokrotnie naruszasz regulamin. Podamy powód, chyba że zabrania tego prawo.",
        ],
      },
      {
        id: "changes",
        h: "Zmiany regulaminu",
        body: [
          "Możemy zmieniać regulamin, np. gdy dodajemy funkcje lub zmienia się prawo. Poinformujemy Cię w aplikacji co najmniej 14 dni przed wejściem zmian w życie. Jeśli się nie zgadzasz, możesz usunąć konto.",
        ],
      },
      {
        id: "law",
        h: "Prawo i spory",
        body: [
          "Obowiązuje prawo polskie. Jeśli jesteś konsumentem, zachowujesz ochronę przepisów kraju, w którym mieszkasz, i możesz dochodzić roszczeń przed tamtejszym sądem. Możesz też skorzystać z pozasądowych sposobów rozwiązywania sporów, np. z pomocy miejskiego lub powiatowego rzecznika konsumentów.",
        ],
      },
    ],
  },
};

const fill = (s: string) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in LEGAL ? LEGAL[k as keyof typeof LEGAL] : m));

export function legalDoc(doc: "privacy" | "terms", locale: Locale): LegalDoc {
  const d = (doc === "privacy" ? privacy : terms)[locale];
  return {
    title: d.title,
    intro: fill(d.intro),
    sections: d.sections.map((s) => ({ ...s, body: s.body.map((b) => (Array.isArray(b) ? b.map(fill) : fill(b))) })),
  };
}
