-- The first press collection: Y Drafod (src/data/colecciones.json; a test keeps both in step).
-- No winners lists and no video text. Its badge exists so that award_badges never fails on a
-- contribution filed under it; nothing offers one yet.
insert into public.colecciones (id, grupo, ganadores_publicos, texto_de_videos) values
  ('y-drafod', 'prensa', false, false);
insert into public.badges (slug, coleccion, sort) values
  ('archivista-y-drafod', 'y-drafod', 30);
