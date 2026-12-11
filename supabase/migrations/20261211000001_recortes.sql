-- The second press collection: «Recortes», clippings from many papers, one entry per clipping
-- (src/data/colecciones.json; a test keeps both in step). No winners lists and no video text.
-- Its badge exists so that award_badges never fails on a contribution filed under it; nothing offers one yet.
insert into public.colecciones (id, grupo, ganadores_publicos, texto_de_videos) values
  ('recortes', 'prensa', false, false);
insert into public.badges (slug, coleccion, sort) values
  ('archivista-recortes', 'recortes', 31);
