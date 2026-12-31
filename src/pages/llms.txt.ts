import { festivals, firstMaterialYear } from '../lib/catalog';
import { DEFAULT_LOCALE, LOCALES, LOCALE_INFO, t } from '../lib/i18n';
import { rootUrl, url } from '../lib/paths';
import { absUrl } from '../lib/seo';
import { BARCOS, naves } from '../lib/barcos';
import { articulos } from '../lib/articulos-data';
import { numeros } from '../lib/catalog';
import { leible, personas } from '../lib/cartas';
import { prensaAbierta } from '../lib/prensa';
import { cuantosNumeros } from '../lib/prensa-rotulos';
import { festivalSummary, type EditionRow } from '../lib/festival';
import type { Contribution } from '../lib/contrib';
import approvedRaw from '../../data/approved/contributions.json';
import editionsStatic from '../../data/approved/editions.json';
import { DOCUMENTOS, MODELO_RECONSTRUCCION, SITIO, VIDEOS } from '../lib/creditos';

/** A plain-text guide to the site for language models and other bots (llms.txt). */
export async function GET(): Promise<Response> {
  const fests = festivals().map((f) => {
    const since = firstMaterialYear(f.slug);
    const s = festivalSummary(approvedRaw as Contribution[], editionsStatic as EditionRow[], f.slug);
    const known = s.first !== null ? `; ${s.held} ediciones confirmadas desde ${s.first}` : '';
    return `- [${f.name}](${absUrl(url(`${f.slug}/`, 'es'))})${since ? `: material desde ${since}` : ''}${known}`;
  });
  const versions = LOCALES.filter((l) => l !== DEFAULT_LOCALE)
    .map((l) => `${LOCALE_INFO[l].name} (${LOCALE_INFO[l].tag}): ${absUrl(rootUrl(l))}`)
    .join('; ');
  // Only once some article is published.
  const arts = (await articulos()).length
    ? `\n- [Artículos](${absUrl(url('articulos/', 'es'))}): textos escritos hoy sobre la historia, cada uno con su versión .md.\n`
    : '';
  // Only once a press collection is open.
  const prensa = prensaAbierta().map((c) => `- [${t(`festivales.${c.id}`)}](${absUrl(url(`${c.id}/`, 'es'))}): ${cuantosNumeros(c.cabecera_por_numero, numeros(c.id).length)}; ${c.cabecera_por_numero ? 'cada recorte tiene su imagen, cuando la hay,' : 'cada número tiene sus páginas,'} el texto de cada artículo transcripto desde la imagen (\`transcrito\` o \`revisado\`; mientras tanto se lee en sus imágenes) y una versión .md, por ejemplo ${absUrl(url(`${c.id}/${numeros(c.id)[0].numero}.md`, 'es'))}`);
  const cartas = personas().flatMap((p) => p.lista);
  const cartasText = `- [${t('cartas.titulo')}](${absUrl(url('prensa/cartas/', 'es'))}): ${cartas.length} cartas de colonos y visitantes galeses que imprimieron los diarios, por persona y por año; ${cartas.filter(leible).length} se pueden leer, en galés y en castellano.\n- [${t('colonia1882.titulo')}](${absUrl(url('prensa/colonia-1882/', 'es'))}): el informe oficial de 1882, como lo publicó Y Drych: población, edades, casas, animales, escuelas y oficios.`;
  const prensaText = prensa.length ? `\n## Prensa\n\nPeriódicos de la colonia galesa, número por número (${absUrl(url('prensa/', 'es'))}).\n\n${prensa.join('\n')}\n${cartasText}\n` : '';
  const text = `# Amgueddfa

> Museo digital de la historia de la colonia galesa en la Patagonia (Argentina), con cuatro secciones: el archivo del Eisteddfod (${absUrl(url('/', 'es'))}), con programas, bases, resultados, fotos y datos de cada edición, aportados y revisados por la comunidad; la prensa de la colonia (${absUrl(url('prensa/', 'es'))}); los lugares (${absUrl(url('lugares/', 'es'))}): capillas, cementerios y sitios en un mapa; y los barcos (${absUrl(url('barcos/', 'es'))}) en que cruzaron. Todo el contenido es abierto y se puede leer y reutilizar.

El sitio está en castellano (con títulos en galés), y cada página también está traducida en ${versions}. Los documentos, las transcripciones y los aportes se muestran siempre en su idioma original. Cada edición tiene una página por año, por ejemplo ${absUrl(url('chubut/1937/', 'es'))}, con sus documentos, los datos aprobados (fecha, lugar, ganadores de la silla y la corona, competencias) con su fuente, y recuerdos.
${arts}
## Eisteddfodau

${fests.join('\n')}
${prensaText}
## Lugares

- [Lugares](${absUrl(url('lugares/', 'es'))}): las capillas galesas, los cementerios y los sitios del circuito galés del Chubut, en un mapa y una lista; cada uno con una vista en 3D para recorrer.

## Historia

- [El plebiscito de 1902](${absUrl(url('plebiscito-1902/', 'es'))}): cómo se trazó el límite entre la Argentina y Chile en la colonia 16 de Octubre (Cwm Hyfryd, hoy Trevelin): qué pasó el 30 de abril de 1902 según cada testigo, un mapa en seis pasos, el laudo, la prensa y lo que falta encontrar, con sus fuentes. Los datos del mapa tienen licencia ODbL.

## Barcos

- [Los barcos](${absUrl(url('barcos/', 'es'))}): ${BARCOS.indice.descripcion} De otros sabemos poco: ${BARCOS.barcos.filter((b) => !b.viaje).map((b) => `${b.nombre} (${b.anio})`).join(', ')}.
${naves(BARCOS).map((b) => `- [${b.nombre}, ${b.anio}](${absUrl(url(`barcos/${b.id}/`, 'es'))}): ${b.descripcion}`).join('\n')}
- [Quiénes vinieron en el Mimosa](${absUrl(url('barcos/pasajeros/', 'es'))}): los nombres de los pasajeros de 1865, por familia, con edad, lugar de salida y qué fue de ellos; compara las listas de 1894, 1914 y 1999.
- [Quiénes vinieron en 1874 y 1875](${absUrl(url('barcos/pasajeros-1874-1875/', 'es'))}): 97 nombres de dos listas publicadas en los diarios de la época.

## Datos abiertos

- [Ediciones](${absUrl(url('datos/ediciones.json', 'es'))}): todas las ediciones con estado del archivo, tapa y datos aprobados (con fuente y quién los aportó). Dos campos distintos: \`realizada\` dice si la edición se hizo (\`true\`, \`false\`, o \`null\` cuando no se sabe: no es lo mismo que «no se hizo»); \`estado\` dice cuánto material se conserva en el archivo (\`full\` programa completo confirmado, \`some\` algo de material, \`none\` nada todavía). Que falte material no significa que la edición no se haya hecho. \`tiene_transcripcion\` indica si algún documento de la edición está transcrito.
- [Documentos](${absUrl(url('datos/documentos.json', 'es'))}): todos los documentos públicos con título, eisteddfod, año, categoría, miniatura e imágenes de cada página. \`derechos\` es siempre explícito: las imágenes y escaneos siguen siendo de sus titulares; las transcripciones y los datos del sitio son CC BY-SA 4.0 (\`licencia_transcripcion\`).
- Cada página de año y de documento tiene una versión en Markdown con los mismos datos (y la transcripción, si la hay): ${absUrl(url('chubut/1937.md', 'es'))}, ${absUrl(url('item/', 'es'))}<id>.md. La página la anuncia con \`<link rel="alternate" type="text/markdown">\`.
- [Buscar](${absUrl(url('buscar/', 'es'))}): búsqueda en títulos, transcripciones, datos y texto automático (también \`?q=…\`, p. ej. ${absUrl(url('buscar/?q=Cadair', 'es'))}).
- [Mapa del sitio](${absUrl('sitemap.xml')})

## Herramientas para agentes (WebMCP)

Cada página registra herramientas WebMCP (\`document.modelContext\`) en los navegadores que lo soportan: \`get_page_info\`, \`search_documents\`, \`list_editions\`, \`get_edition\`, \`open_page\`, \`set_language\` y \`set_reading_settings\`. Ninguna escribe en el archivo. Los formularios para aportar un dato o un recuerdo (${absUrl(url('contribuir', 'es'))}) son herramientas declarativas (\`toolname\` \`add_edition_fact\` y \`share_memory\`): el agente los completa y la persona los envía.

## De dónde salen los textos

- Videos de Chubut y Trevelin: texto reconstruido a partir de los subtítulos de YouTube, Whisper (castellano) y el modelo de galés de la Universidad de Bangor (${VIDEOS[0].href}), más la letra de lo que se canta cuando la tenemos. Cada línea sale de lo que se escuchó en alguna fuente; ${MODELO_RECONSTRUCCION} (Anthropic) elige y corrige, y reglas propias comprueban cada respuesta. Cada archivo de texto indica la fuente de cada línea (\`fuentes\`) y, donde la fuente no basta para saberlo (castellano que oyó el modelo de galés), el idioma de cada línea (\`idiomas\`).
- Documentos: transcripciones hechas por personas; aparte, texto automático sin revisar, solo para buscar (${DOCUMENTOS.map((x) => x.nombre).join(', ')}).
- Herramientas, recursos y licencias: ${absUrl('creditos/')} (${[...VIDEOS, ...SITIO].map((x) => x.nombre).join(', ')}).

## Accesibilidad

Objetivo: WCAG 2.2 nivel AA. Declaración, estado y ajustes de lectura: ${absUrl('accesibilidad/')}

## Notas

- Los documentos restringidos por pedido de las asociaciones no se publican ni se listan.
- Las páginas de cada año llevan datos estructurados schema.org: Event solo cuando la edición está confirmada y tiene fecha y lugar aprobados; si no, CollectionPage. Las de cada documento, ArchiveComponent; todas con BreadcrumbList.
`;
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
