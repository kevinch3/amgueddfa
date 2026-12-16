import { describe, expect, it } from 'vitest';
import { engineFor, videoEngine } from '../src/scripts/reproductor-motor';

/** A stand-in for <video>: events, the properties the engine reads and writes, play() as a promise. */
function fakeVideo(opts: { refuse?: boolean } = {}) {
  const el: any = new EventTarget();
  Object.assign(el, {
    currentTime: 0, duration: NaN, paused: true, src: '', poster: '', plays: 0, attrs: {} as Record<string, string>, removed: false,
    play() { el.plays++; el.paused = false; return opts.refuse ? Promise.reject(new Error('NotAllowedError')) : Promise.resolve(); },
    pause() { el.paused = true; },
    setAttribute(k: string, v: string) { el.attrs[k] = v; },
    removeAttribute(k: string) { if (k === 'src') el.src = ''; },
    load() {},
    remove() { el.removed = true; },
  });
  return el;
}
const host = () => { const kids: unknown[] = []; return { kids, append: (x: unknown) => kids.push(x), replaceChildren: () => (kids.length = 0) } as any; };
const events = () => { const log: string[] = []; return { log, ev: { onPlaying: () => log.push('playing'), onReady: () => log.push('ready'), onError: () => log.push('error') } }; };

describe('engineFor', () => {
  it('our ids play in <video>, the rest on YouTube', () => {
    expect(engineFor('0123456789ab')).toBe('video');
    expect(engineFor('vlwe6KnhK7g')).toBe('youtube');
  });
});

describe('videoEngine', () => {
  it('loads the MP4 and poster, starts at the asked second once metadata is in, and plays', async () => {
    const v = fakeVideo();
    const h = host();
    const { log, ev } = events();
    const e = videoEngine(h, ev, () => v);
    expect(h.kids).toEqual([v]);
    e.load('0123456789ab', 95);
    expect(v.src).toBe('https://media.amgueddfa.org/video/0123456789ab/video.mp4');
    expect(v.poster).toBe('https://media.amgueddfa.org/video/0123456789ab/poster.webp');
    v.duration = 233.5;
    v.dispatchEvent(new Event('loadedmetadata'));
    expect(v.currentTime).toBe(95);
    expect(v.plays).toBe(1);
    expect(log).toContain('ready');
    expect(e.duration()).toBe(233.5);
  });

  it('stopped before the metadata arrives (dialog closed on a slow link): it does not start playing', () => {
    const v = fakeVideo();
    const e = videoEngine(host(), events().ev, () => v);
    e.load('0123456789ab', 0);
    e.stop();
    v.dispatchEvent(new Event('loadedmetadata'));
    expect(v.plays).toBe(0);
    e.load('0123456789ab', 0); // opened again: plays as usual
    v.dispatchEvent(new Event('loadedmetadata'));
    expect(v.plays).toBe(1);
  });

  it('a destroyed engine reports nothing more', () => {
    const v = fakeVideo();
    const { log, ev } = events();
    const e = videoEngine(host(), ev, () => v);
    e.load('0123456789ab', 0);
    e.destroy();
    v.dispatchEvent(new Event('error'));
    v.dispatchEvent(new Event('loadedmetadata'));
    expect(log).toEqual([]);
  });

  it('a seek before the metadata is kept and applied when it arrives', () => {
    const v = fakeVideo();
    const e = videoEngine(host(), events().ev, () => v);
    e.load('0123456789ab', 0);
    e.seek(40);
    v.dispatchEvent(new Event('loadedmetadata'));
    expect(v.currentTime).toBe(40);
  });

  it('a seek after the metadata moves at once', () => {
    const v = fakeVideo();
    const e = videoEngine(host(), events().ev, () => v);
    e.load('0123456789ab', 0);
    v.dispatchEvent(new Event('loadedmetadata'));
    e.seek(12);
    expect(v.currentTime).toBe(12);
  });

  it('reports errors and playing', () => {
    const v = fakeVideo();
    const { log, ev } = events();
    videoEngine(host(), ev, () => v).load('0123456789ab', 0);
    v.dispatchEvent(new Event('playing'));
    v.dispatchEvent(new Event('error'));
    expect(log).toEqual(['playing', 'error']);
  });

  it('autoplay refused throws nothing', async () => {
    const v = fakeVideo({ refuse: true });
    const e = videoEngine(host(), events().ev, () => v);
    e.load('0123456789ab', 0);
    expect(() => v.dispatchEvent(new Event('loadedmetadata'))).not.toThrow();
    expect(() => e.play()).not.toThrow();
    await new Promise((r) => setTimeout(r, 0)); // no unhandled rejection
  });

  it('time() is 0 while unknown; destroy pauses, clears and removes the element', () => {
    const v = fakeVideo();
    const e = videoEngine(host(), events().ev, () => v);
    e.load('0123456789ab', 0);
    v.currentTime = NaN;
    expect(e.time()).toBe(0);
    expect(e.duration()).toBe(0);
    v.paused = false;
    e.destroy();
    expect(v.paused).toBe(true);
    expect(v.src).toBe('');
    expect(v.removed).toBe(true);
  });
});
