-- A member of «Otros eisteddfodau»: the Minieisteddfod de Gaiman (src/data/colecciones.json; a test keeps both in step).
-- Winners lists private and no video text, as for Dolavon.
insert into public.colecciones (id, grupo, ganadores_publicos, texto_de_videos) values
  ('gaiman', 'eisteddfod', false, false);
insert into public.badges (slug, coleccion, sort) values
  ('archivista-gaiman', 'gaiman', 25);
