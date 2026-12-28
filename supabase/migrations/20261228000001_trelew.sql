-- A member of «Otros eisteddfodau»: the Cwrdd Cystadleuol de Trelew (src/data/colecciones.json; a test keeps both in step).
-- Winners lists public (as Trevelin: the 1959 competitors are adults now, maintainer 2026-12-28); no video text.
insert into public.colecciones (id, grupo, ganadores_publicos, texto_de_videos) values
  ('trelew', 'eisteddfod', true, false);
insert into public.badges (slug, coleccion, sort) values
  ('archivista-trelew', 'trelew', 26);
