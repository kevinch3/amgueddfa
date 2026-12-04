-- A fifth collection: the Eisteddfod of Dolavon (src/data/colecciones.json; a test keeps both in step).
-- Its winners lists stay private and its videos get no text, as for the Juventud and Mimosa.
insert into public.colecciones (id, grupo, ganadores_publicos, texto_de_videos) values
  ('dolavon', 'eisteddfod', false, false);
insert into public.badges (slug, coleccion, sort) values
  ('archivista-dolavon', 'dolavon', 24);
