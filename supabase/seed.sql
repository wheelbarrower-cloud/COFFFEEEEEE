-- Sample cafés for local development (fictional). Not run on your hosted project unless you paste it in.
insert into public.cafes (owner_id, name, area, city, lat, lng, closes_at, discount_pct, specialty, verified_at) values
  (null, 'Kafo', 'Kazimierz', 'Kraków', 50.0516, 19.9449, '18:00', 10, true, now()),
  (null, 'Ziarno', 'Stare Miasto', 'Kraków', 50.0614, 19.9372, '20:00', null, false, now()),
  (null, 'Mleczna Droga', 'Podgórze', 'Kraków', 50.0417, 19.9573, '17:00', 10, true, now());

-- A weekly challenge that is running now (local development only)
insert into public.challenges (title_en, title_pl, body_en, body_pl, starts_at, ends_at, created_by) values
  ('Rosetta week', 'Tydzień rozety',
   'Pour your best rosetta and post it with the circle guide. The most liked cups win.',
   'Wylej swoją najlepszą rozetę i wrzuć ją z okręgiem. Wygrywają najczęściej lajkowane filiżanki.',
   now() - interval '1 day', now() + interval '6 days', null);
