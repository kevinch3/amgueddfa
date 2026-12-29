// The tools and resources behind the archive's texts and site (page /creditos/, issue #82).
// Names, links and licences are not translated; what each one does is i18n `legal.creditos.<key>`.

export type Credito = { key: string; nombre: string; href: string; licencia?: string; lang?: string };

const REPO = 'https://github.com/kevinch3/amgueddfa-eisteddfod';
/** How a reconstructed video text is made and checked. */
export const COMO_SE_RECONSTRUYE = `${REPO}/blob/main/docs/restauracion-videos.md`;
/** Model id of the reconstruction (scripts/reconstruct/model.py). */
export const MODELO_RECONSTRUCCION = 'claude-sonnet-5-5';

export const VIDEOS: Credito[] = [
  { key: 'gales', nombre: 'techiaith/whisper-large-ft-cy-en', href: 'https://huggingface.co/techiaith/whisper-large-ft-cy-en', licencia: 'Apache-2.0' },
  { key: 'youtube', nombre: 'YouTube', href: 'https://support.google.com/youtube/answer/6373554' },
  { key: 'whisper', nombre: 'OpenAI Whisper (large-v3-turbo)', href: 'https://github.com/openai/whisper', licencia: 'MIT' },
  { key: 'faster_whisper', nombre: 'faster-whisper / CTranslate2', href: 'https://github.com/SYSTRAN/faster-whisper', licencia: 'MIT' },
  { key: 'claude', nombre: `Claude (Anthropic, ${MODELO_RECONSTRUCCION})`, href: 'https://www.anthropic.com/claude' },
];

export const DOCUMENTOS: Credito[] = [
  { key: 'tesseract', nombre: 'Tesseract OCR', href: 'https://github.com/tesseract-ocr/tesseract', licencia: 'Apache-2.0' },
];

export const TTS: Credito[] = [
  { key: 'tts_cy', nombre: 'techiaith/cy_GB-bu_tts', href: 'https://huggingface.co/techiaith/cy_GB-bu_tts', licencia: 'CC0-1.0' },
  { key: 'tts_es', nombre: 'rhasspy/piper-voices (es_AR-daniela-high)', href: 'https://huggingface.co/rhasspy/piper-voices', licencia: 'CC BY-SA 4.0' },
  { key: 'onnxruntime', nombre: 'ONNX Runtime Web', href: 'https://onnxruntime.ai/', licencia: 'MIT' },
  { key: 'piper_wasm', nombre: 'Piper WASM / eSpeak NG', href: 'https://github.com/diffusionstudio/piper-wasm', licencia: 'MIT / GPL-3.0' },
];

export const SITIO: Credito[] = [
  { key: 'astro', nombre: 'Astro', href: 'https://astro.build/', licencia: 'MIT' },
  { key: 'pagefind', nombre: 'Pagefind', href: 'https://pagefind.app/', licencia: 'MIT' },
  { key: 'supabase', nombre: 'Supabase', href: 'https://supabase.com/' },
  { key: 'pages', nombre: 'GitHub Pages', href: 'https://pages.github.com/' },
  { key: 'cloudflare', nombre: 'Cloudflare (R2, Web Analytics)', href: 'https://www.cloudflare.com/' },
  { key: 'ytdlp', nombre: 'yt-dlp', href: 'https://github.com/yt-dlp/yt-dlp', licencia: 'Unlicense' },
  { key: 'ffmpeg', nombre: 'FFmpeg', href: 'https://ffmpeg.org/', licencia: 'LGPL-2.1+' },
];

/** What the drawn maps are made from. The lines of /plebiscito-1902/ are a file of their own under the ODbL (LICENSE-DATA.md). */
export const MAPAS: Credito[] = [
  { key: 'osm', nombre: '© OpenStreetMap contributors', href: 'https://www.openstreetmap.org/copyright', licencia: 'ODbL 1.0' },
  { key: 'naturalearth', nombre: 'Natural Earth', href: 'https://www.naturalearthdata.com/' },
  { key: 'mapa1902', nombre: 'General Map of the Southern Region of the Argentine Republic and Chile (1902)', href: 'https://archive.org/details/argentinechilian00arge' },
];

/**
 * Who contributed to the archive and how much, from the approved contributions: most
 * first, then by name. The thank-you list on /creditos/ writes itself as people help.
 */
export function aportantes(approved: { display_name?: string | null }[]): { nombre: string; n: number }[] {
  const by = new Map<string, number>();
  for (const c of approved) {
    const nombre = (c.display_name ?? '').trim();
    if (nombre) by.set(nombre, (by.get(nombre) ?? 0) + 1);
  }
  return [...by].map(([nombre, n]) => ({ nombre, n })).sort((a, b) => b.n - a.n || a.nombre.localeCompare(b.nombre, 'es'));
}
