// The player's two engines (scripts/reproductor.ts): YouTube's iframe for YouTube videos, and the browser's own
// <video> for the ones we host on R2 (src/lib/videos.ts isOwnVideo). Everything above this interface (transcript,
// chapters, links, the editor) is the same for both.
import { isOwnVideo, videoThumb, videoUrl } from '../lib/videos';

export type Engine = {
  /** Open video `id` at second `start` and try to play it. */
  load(id: string, start: number): void;
  seek(s: number): void;
  play(): void;
  stop(): void;
  /** Seconds played; 0 while unknown. */
  time(): number;
  /** Length in seconds; 0 while unknown. */
  duration(): number;
  /** Stop and take the engine out of the page (switching to the other engine). */
  destroy(): void;
};

export type EngineEvents = { onPlaying(): void; onReady(): void; onError(): void };

export const engineFor = (id: string): 'video' | 'youtube' => (isOwnVideo(id) ? 'video' : 'youtube');

const num = (x: number): number => (Number.isFinite(x) ? x : 0);

/** A self-hosted MP4 in a <video controls>. Seeks asked before the metadata arrives are applied when it does. */
export function videoEngine(host: HTMLElement, ev: EngineEvents, make: () => HTMLVideoElement = () => document.createElement('video')): Engine {
  const v = make();
  v.setAttribute('controls', '');
  v.setAttribute('playsinline', '');
  v.setAttribute('preload', 'metadata');
  host.append(v);
  let ready = false;
  let wanted: number | null = null;
  let stopped = false; // stop() before the metadata arrived (dialog closed on a slow link): don't start playing then
  let gone = false; // destroyed: the element may still fire events while it unloads
  const play = () => {
    try {
      // Autoplay may be refused (Safari, phones): the visitor then presses play.
      void Promise.resolve(v.play()).catch(() => {});
    } catch {
      /* ignore */
    }
  };
  v.addEventListener('loadedmetadata', () => {
    if (gone) return;
    ready = true;
    if (wanted !== null && wanted > 0) v.currentTime = wanted;
    wanted = null;
    ev.onReady();
    if (!stopped) play();
  });
  v.addEventListener('playing', () => { if (!gone) ev.onPlaying(); });
  v.addEventListener('error', () => { if (!gone) ev.onError(); });
  return {
    load(id, start) {
      ready = false;
      stopped = false;
      wanted = start;
      v.poster = videoThumb(id);
      v.src = videoUrl(id);
      v.load?.();
    },
    seek(s) {
      if (ready) v.currentTime = s;
      else wanted = s;
    },
    play() {
      stopped = false;
      play();
    },
    stop() {
      stopped = true;
      v.pause();
    },
    time: () => num(v.currentTime),
    duration: () => num(v.duration),
    destroy() {
      gone = true;
      v.pause();
      v.removeAttribute('src');
      v.load?.();
      v.remove();
    },
  };
}

type YTPlayer = {
  loadVideoById(o: { videoId: string; startSeconds: number }): void;
  seekTo(s: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  stopVideo(): void;
  getCurrentTime(): number;
  getDuration(): number;
  destroy(): void;
};
declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let api: Promise<void> | null = null;
/** YouTube's IFrame API, loaded once, on the first open. */
function loadApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  api ??= new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    document.head.append(s);
  });
  return api;
}

/** YouTube's no-cookie player, created on the first load. Calls before it exists do nothing (time 0). */
export function youtubeEngine(host: HTMLElement, ev: EngineEvents): Engine {
  let player: YTPlayer | null = null;
  let gone = false;
  const slot = document.createElement('div');
  host.append(slot);
  const safe = <T>(f: (p: YTPlayer) => T, dflt: T): T => {
    try {
      return player ? f(player) : dflt;
    } catch {
      return dflt; // not ready yet
    }
  };
  return {
    load(id, start) {
      void loadApi().then(() => {
        if (gone) return;
        if (player) return player.loadVideoById({ videoId: id, startSeconds: start });
        player = new window.YT!.Player(slot, {
          host: 'https://www.youtube-nocookie.com',
          videoId: id,
          width: '100%',
          height: '100%',
          playerVars: { playsinline: 1, rel: 0, autoplay: 1, start: Math.floor(start) },
          events: {
            onReady: () => ev.onReady(),
            // 1: playing.
            onStateChange: (e: { data: number }) => {
              if (e.data === 1) ev.onPlaying();
            },
            // 2, 5, 100, 101, 150: bad id, HTML5 error, removed, embedding not allowed.
            onError: () => ev.onError(),
          },
        });
      });
    },
    seek: (s) => safe((p) => p.seekTo(s, true), undefined),
    play: () => safe((p) => p.playVideo(), undefined),
    stop: () => safe((p) => p.stopVideo(), undefined),
    time: () => num(safe((p) => p.getCurrentTime(), 0)),
    duration: () => num(safe((p) => p.getDuration(), 0)),
    destroy() {
      gone = true;
      safe((p) => p.destroy(), undefined);
      player = null;
      host.replaceChildren();
    },
  };
}
