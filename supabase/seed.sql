-- Sample cafés for local development (fictional). Not run on your hosted project unless you paste it in.
insert into public.cafes (owner_id, name, area, city, lat, lng, closes_at, discount_pct, specialty) values
  (null, 'Kafo', 'Kazimierz', 'Kraków', 50.0516, 19.9449, '18:00', 10, true),
  (null, 'Ziarno', 'Stare Miasto', 'Kraków', 50.0614, 19.9372, '20:00', null, false),
  (null, 'Mleczna Droga', 'Podgórze', 'Kraków', 50.0417, 19.9573, '17:00', 10, true);
