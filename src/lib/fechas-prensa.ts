// The dates of press issues, read in the page's language. Pure: the browser uses them too
// (scripts/buscar-prensa.ts), so nothing here may import the catalog.

/** An issue's day ("1913-11-28-2" → 1913, 11, 28, second of the day). A clipping whose day or month
 *  is unknown has 0 there ("2016-08-00", "2011-00-00": colecciones.json `fecha_parcial`). */
export function diaDe(numero: string): { year: number; month: number; day: number; nth: number } {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:-(\d))?$/.exec(numero);
  if (!m) throw new Error(`not an issue address: ${numero}`);
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]), nth: Number(m[4] ?? 1) };
}

/** "viernes, 28 de noviembre de 1913" in the page's language; "agosto de 2016" or "2011" when the day or month is unknown. */
export function fechaLarga(numero: string, locales: string[]): string {
  const d = diaDe(numero);
  if (d.month === 0) return String(d.year);
  if (d.day === 0) return new Date(Date.UTC(d.year, d.month - 1, 1)).toLocaleDateString(locales, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return new Date(Date.UTC(d.year, d.month - 1, d.day)).toLocaleDateString(locales, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** "viernes 28 de noviembre": a card on its year's page; "agosto" or "2011" when the day or month is unknown. */
export function fechaCorta(numero: string, locales: string[]): string {
  const d = diaDe(numero);
  if (d.month === 0) return String(d.year);
  if (d.day === 0) return new Date(Date.UTC(d.year, d.month - 1, 1)).toLocaleDateString(locales, { month: 'long', timeZone: 'UTC' });
  return new Date(Date.UTC(d.year, d.month - 1, d.day)).toLocaleDateString(locales, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}

/** A month's name in the page's language, capitalised as a heading ("Noviembre"); `short` for a menu ("nov"). */
export function mesNombre(month: number, locales: string[], short = false): string {
  const s = new Date(Date.UTC(2001, month - 1, 1)).toLocaleDateString(locales, { month: short ? 'short' : 'long', timeZone: 'UTC' }).replace(/\.$/, '');
  return short ? s : s.charAt(0).toLocaleUpperCase(locales) + s.slice(1);
}

/** "12 de abril de 1881": the day a letter was written; "junio de 1883" or "1889" when the day or month is unknown. */
export function fechaCarta(dia: string, locales: string[]): string {
  const d = diaDe(dia);
  if (d.month === 0 || d.day === 0) return fechaLarga(dia, locales);
  return new Date(Date.UTC(d.year, d.month - 1, d.day)).toLocaleDateString(locales, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}
