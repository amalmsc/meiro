import type { LyricsLine, State } from "./types";
import { indexAt, indexWordAt, lyricLook, unsungWordOpacity } from "./syncedLyrics";

const TOKEN_KEY = "meiro-remote-token";

export function apiBase(): string {
  const fromEnv = import.meta.env.VITE_API_BASE ?? "";
  if (fromEnv) {
    return fromEnv.replace(/\/$/, "");
  }
  return location.origin;
}

export function token(): string | null {
  const fromUrl = new URLSearchParams(location.search).get("token");
  if (fromUrl) {
    localStorage.setItem(TOKEN_KEY, fromUrl);
    history.replaceState({}, "", location.pathname);
    return fromUrl;
  }
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(value: string): void {
  const v = value.trim();
  if (v) localStorage.setItem(TOKEN_KEY, v);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export function authHeadersForState(): HeadersInit {
  const t = token();
  const h: Record<string, string> = {};
  if (t) {
    h.Authorization = `Bearer ${t}`;
  }
  return h;
}

function authHeaders(): HeadersInit {
  return authHeadersForState();
}

async function command(body: Record<string, unknown>): Promise<void> {
  await fetch(`${apiBase()}/api/v1/command`, {
    method: "POST",
    headers: {
      ...authHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

let lastState: State | null = null;
let lastStreamId = "";
let phoneAudioHint: string | null = null;
let lastQueueScrollTop = 0;
let lastFollowedQueueIndex = -1;
let lastLyricsScrollTop = 0;
let lastLyricsVideoId = "";
let lastFollowedLyricLine = -1;
let positionAnchorMs = 0;
let positionAnchorAt = 0;

/** Playback clock for synced lyrics: phone audio when available, like desktop player.Position(). */
export function playbackPositionMs(): number {
  const dur = lastState?.playback.durationMs ?? 0;
  const el = phoneAudioEl();
  if (el?.src && el.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
    return Math.min(Math.max(0, el.currentTime * 1000), dur || el.currentTime * 1000);
  }
  const p = lastState?.playback;
  if (p?.playing && !p.loading) {
    const elapsed = performance.now() - positionAnchorAt;
    return Math.min(Math.max(0, positionAnchorMs + elapsed), dur || positionAnchorMs + elapsed);
  }
  return p?.positionMs ?? 0;
}

function lyricLineHtml(line: LyricsLine, i: number): string {
  const text = line.text || "♪";
  if (line.words && line.words.length > 0) {
    const spans = line.words
      .map(
        (w, wi) =>
          `<span data-lw="${wi}" class="lyric-word">${escapeHtml(w.text)}</span>`,
      )
      .join("");
    return `<button type="button" data-ly="${i}" data-seek-ms="${line.atMs}" class="lyric-line block w-full rounded-xl px-3 py-2 text-center text-base font-extrabold leading-snug">${spans}</button>`;
  }
  return `<button type="button" data-ly="${i}" data-seek-ms="${line.atMs}" class="lyric-line block w-full rounded-xl px-3 py-2 text-center text-base font-extrabold leading-snug">${escapeHtml(text)}</button>`;
}

function renderLyricsBlock(state: State): string {
  const ly = state.lyrics;
  if (!ly) {
    return "";
  }
  if (ly.error) {
    return `<section class="space-y-1"><h2 class="text-sm font-medium text-[#cac4d0]">Lyrics</h2><p class="text-sm text-[#cac4d0]">${escapeHtml(ly.error)}</p></section>`;
  }
  if (ly.lines && ly.lines.length > 0) {
    const body = ly.lines.map(lyricLineHtml).join("");
    const src = ly.source ? `<p class="text-xs text-[#938f99] text-center">${escapeHtml(ly.source)}</p>` : "";
    return `<section class="space-y-2"><h2 class="text-sm font-medium text-[#cac4d0]">Lyrics</h2><div id="lyrics-scroll" class="max-h-48 overflow-y-auto py-8 space-y-0">${body}</div>${src}</section>`;
  }
  if (ly.text) {
    return `<section class="space-y-1"><h2 class="text-sm font-medium text-[#cac4d0]">Lyrics</h2><pre class="max-h-40 overflow-y-auto whitespace-pre-wrap text-sm text-[#cac4d0] font-sans">${escapeHtml(ly.text)}</pre></section>`;
  }
  return `<section class="space-y-1"><h2 class="text-sm font-medium text-[#cac4d0]">Lyrics</h2><p class="text-sm text-[#cac4d0]">Loading…</p></section>`;
}

function phoneAudioEl(): HTMLAudioElement | null {
  return document.getElementById("phone-audio") as HTMLAudioElement | null;
}

function applyPhonePosition(el: HTMLAudioElement, positionMs: number): void {
  if (el.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
    return;
  }
  const targetSec = positionMs / 1000;
  if (Math.abs(el.currentTime - targetSec) > 2.5) {
    el.currentTime = targetSec;
  }
}

async function tryPhonePlay(el: HTMLAudioElement, fromGesture: boolean): Promise<void> {
  el.muted = false;
  if (el.volume !== 1) {
    el.volume = 1;
  }
  try {
    await el.play();
    phoneAudioHint = null;
  } catch {
    if (fromGesture) {
      phoneAudioHint =
        "Playback blocked. If you still hear nothing, try Safari and check the silent switch.";
    } else {
      phoneAudioHint = "Tap play (or any transport control) once to hear audio on this device.";
    }
  }
}

/** Call after a user tap so iOS treats play() as a gesture. */
export async function kickPhoneAudioFromGesture(): Promise<void> {
  if (lastState) {
    syncPhoneAudio(lastState, true);
  }
}

export function syncPhoneAudio(state: State, fromGesture = false): void {
  const el = phoneAudioEl();
  if (!el) return;
  const t = token();
  const streamId = state.audio?.streamId;
  const path = state.audio?.url;
  if (!streamId || !path) {
    el.removeAttribute("src");
    lastStreamId = "";
    return;
  }
  const base = apiBase() || location.origin;
  const q = new URLSearchParams({ streamId });
  if (t) {
    q.set("token", t);
  }
  const url = `${base}${path}?${q}`;
  const shouldPlay = state.playback.playing && !state.playback.loading;
  if (lastStreamId !== streamId) {
    lastStreamId = streamId;
    el.src = url;
    el.onloadeddata = () => {
      applyPhonePosition(el, state.playback.positionMs);
      if (shouldPlay) {
        void tryPhonePlay(el, fromGesture);
      }
    };
    return;
  }
  if (shouldPlay) {
    applyPhonePosition(el, state.playback.positionMs);
    void tryPhonePlay(el, fromGesture);
  } else {
    el.pause();
  }
}

export function render(state: State | null, message: string | null): void {
  const root = document.getElementById("app");
  if (!root) return;
  if (message) {
    root.innerHTML = `
      <main class="mx-auto max-w-md px-4 py-8 space-y-4">
        <h1 class="text-2xl font-semibold">Meiro Remote</h1>
        <p class="text-[#cac4d0]">${escapeHtml(message)}</p>
        <label class="block text-sm text-[#cac4d0]">Token
          <input id="token-in" type="password" class="mt-1 w-full rounded-xl bg-[#2b2930] px-3 py-2" placeholder="Paste bearer token" />
        </label>
        <button id="token-save" type="button" class="rounded-full bg-[#d0bcff] px-5 py-2 text-[#381e72] font-medium">Save token</button>
        <button id="token-clear" type="button" class="block w-full rounded-full border border-[#4a4458] px-5 py-2 text-sm">Try without token</button>
      </main>`;
    document.getElementById("token-save")?.addEventListener("click", () => {
      const el = document.getElementById("token-in") as HTMLInputElement | null;
      if (el?.value) setToken(el.value);
      location.reload();
    });
    document.getElementById("token-clear")?.addEventListener("click", () => {
      clearToken();
      location.reload();
    });
    return;
  }
  if (!state) return;
  const queueScroll = document.getElementById("queue-scroll");
  if (queueScroll) {
    lastQueueScrollTop = queueScroll.scrollTop;
  }
  const lyricsScroll = document.getElementById("lyrics-scroll");
  if (lyricsScroll) {
    lastLyricsScrollTop = lyricsScroll.scrollTop;
  }
  lastState = state;
  positionAnchorMs = state.playback.positionMs;
  positionAnchorAt = performance.now();
  if (state.playback.videoId !== lastLyricsVideoId) {
    lastLyricsVideoId = state.playback.videoId;
    lastLyricsScrollTop = 0;
    lastFollowedLyricLine = -1;
  }
  const p = state.playback;
  const dur = p.durationMs || 1;
  const pos = Math.min(p.positionMs, dur);
  const queue = (state.queue.items ?? [])
    .map((item) => {
      const active = item.index === state.queue.index;
      return `<button type="button" data-qi="${item.index}" class="flex w-full gap-3 rounded-xl px-2 py-2 text-left ${
        active ? "bg-[#4a4458]" : "hover:bg-[#2b2930]"
      }">
        ${item.thumbnail ? `<img src="${escapeAttr(item.thumbnail)}" alt="" class="h-12 w-12 rounded-lg object-cover" />` : ""}
        <span class="min-w-0 flex-1">
          <span class="block truncate font-medium">${escapeHtml(item.title)}</span>
          <span class="block truncate text-sm text-[#cac4d0]">${escapeHtml(item.artist ?? "")}${item.generated ? " · Similar" : ""}</span>
        </span>
      </button>`;
    })
    .join("");

  root.innerHTML = `
    <main class="mx-auto max-w-md px-4 pb-10 pt-6 space-y-6">
      <header class="flex items-center justify-between">
        <h1 class="text-lg font-semibold">Meiro Remote</h1>
        <span class="text-xs text-[#cac4d0]">${p.loading ? "Loading…" : p.playing ? "Playing" : "Paused"}</span>
      </header>
      ${phoneAudioHint ? `<p class="text-center text-sm text-[#ffb4ab]">${escapeHtml(phoneAudioHint)}</p>` : ""}
      <section class="text-center space-y-3">
        ${
          p.thumbnail
            ? `<img src="${escapeAttr(p.thumbnail)}" alt="" class="mx-auto h-56 w-56 rounded-2xl object-cover shadow-lg" />`
            : `<div class="mx-auto h-56 w-56 rounded-2xl bg-[#2b2930]"></div>`
        }
        <div>
          <p class="text-xl font-semibold leading-tight">${escapeHtml(p.title || "Nothing playing")}</p>
          <p class="text-[#cac4d0]">${escapeHtml(p.artist || p.subtitle || "")}</p>
          ${p.error ? `<p class="mt-2 text-sm text-[#ffb4ab]">${escapeHtml(p.error)}</p>` : ""}
        </div>
      </section>
      <section class="space-y-2">
        <input id="scrub" type="range" min="0" max="${dur}" value="${pos}" class="w-full accent-[#d0bcff]" />
        <div class="flex justify-between text-xs text-[#cac4d0] tabular-nums">
          <span>${clock(pos)}</span><span>${clock(dur)}</span>
        </div>
      </section>
      <section class="flex items-center justify-center gap-4">
        <button type="button" data-cmd="previous" class="rounded-full p-3 hover:bg-[#2b2930]" aria-label="Previous">⏮</button>
        <button type="button" data-cmd="playPause" class="rounded-full bg-[#d0bcff] p-4 text-2xl text-[#381e72]" aria-label="Play pause">${p.playing ? "⏸" : "▶"}</button>
        <button type="button" data-cmd="next" class="rounded-full p-3 hover:bg-[#2b2930]" aria-label="Next">⏭</button>
      </section>
      <section class="flex flex-wrap gap-2 justify-center text-sm">
        <button type="button" data-cmd="shuffle" class="rounded-full border border-[#4a4458] px-3 py-1 ${p.shuffle ? "bg-[#4a4458]" : ""}">Shuffle</button>
        <button type="button" data-cmd="repeat" class="rounded-full border border-[#4a4458] px-3 py-1">Repeat: ${p.repeat}</button>
      </section>
      <p class="text-center text-xs text-[#cac4d0]">Use your phone’s volume buttons for loudness.</p>
      ${renderLyricsBlock(state)}
      <section class="space-y-1">
        <h2 class="text-sm font-medium text-[#cac4d0]">Queue${state.queue.source ? ` · ${escapeHtml(state.queue.source)}` : ""}</h2>
        <div id="queue-scroll" class="max-h-64 space-y-1 overflow-y-auto">${queue || "<p class=\"text-sm text-[#cac4d0]\">Empty</p>"}</div>
      </section>
    </main>`;

  const queueEl = document.getElementById("queue-scroll");
  if (queueEl) {
    queueEl.scrollTop = lastQueueScrollTop;
    if (state.queue.index !== lastFollowedQueueIndex) {
      lastFollowedQueueIndex = state.queue.index;
      const activeRow = queueEl.querySelector(`[data-qi="${state.queue.index}"]`);
      activeRow?.scrollIntoView({ block: "nearest" });
    }
  }
  const lyricsEl = document.getElementById("lyrics-scroll");
  if (lyricsEl) {
    lyricsEl.scrollTop = lastLyricsScrollTop;
  }
  applySyncedLyrics();

  const scrub = document.getElementById("scrub") as HTMLInputElement | null;
  scrub?.addEventListener("change", async () => {
    await command({ cmd: "seek", positionMs: Number(scrub.value) });
    await refreshSoon();
  });

}

/** Desktop syncedLyrics tick: IndexAt, word fill, distance fade, glide active line to middle. */
export function applySyncedLyrics(): void {
  const ly = lastState?.lyrics?.lines;
  if (!ly?.length) {
    return;
  }
  const at = playbackPositionMs();
  const now = indexAt(ly, at);
  const scroll = document.getElementById("lyrics-scroll");
  if (now !== lastFollowedLyricLine && scroll) {
    lastFollowedLyricLine = now;
    const row = scroll.querySelector(`[data-ly="${now}"]`);
    if (row) {
      row.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }
  for (let i = 0; i < ly.length; i++) {
    const row = document.querySelector(`[data-ly="${i}"]`) as HTMLElement | null;
    if (!row) {
      continue;
    }
    const distance = Math.abs(i - now);
    const { opacity, size } = lyricLook(distance);
    row.style.opacity = String(opacity);
    row.style.transform = `scale(${size})`;
    row.style.transformOrigin = "center center";
    const active = i === now;
    row.style.color = active ? "#d0bcff" : "#cac4d0";
    const words = ly[i].words;
    if (words && words.length > 0) {
      const sung = indexWordAt(words, at);
      row.querySelectorAll<HTMLElement>("[data-lw]").forEach((span) => {
        const wi = Number(span.dataset.lw);
        span.style.opacity = String(wi <= sung ? 1 : unsungWordOpacity);
      });
    }
  }
}

let refreshSoon: () => Promise<void> = async () => {};

export function wireControls(refresh: () => Promise<void>): void {
  refreshSoon = refresh;
  document.getElementById("app")?.addEventListener("click", async (e) => {
    const t = e.target as HTMLElement;
    const btn = t.closest("[data-cmd]") as HTMLElement | null;
    if (btn) {
      const cmd = btn.dataset.cmd;
      const needsAudio =
        cmd === "playPause" || cmd === "next" || cmd === "previous";
      if (cmd === "playPause") await command({ cmd: "playPause" });
      if (cmd === "next") await command({ cmd: "next" });
      if (cmd === "previous") await command({ cmd: "previous" });
      if (cmd === "shuffle" && lastState) {
        await command({ cmd: "setShuffle", shuffle: !lastState.playback.shuffle });
      }
      if (cmd === "repeat" && lastState) {
        const next = { off: "queue", queue: "track", track: "off" } as const;
        await command({ cmd: "setRepeat", repeat: next[lastState.playback.repeat] });
      }
      await refresh();
      if (needsAudio) {
        await kickPhoneAudioFromGesture();
        await refresh();
      }
      return;
    }
    const lyric = t.closest("[data-seek-ms]") as HTMLElement | null;
    if (lyric?.dataset.seekMs) {
      await command({ cmd: "seek", positionMs: Number(lyric.dataset.seekMs) });
      await refresh();
      await kickPhoneAudioFromGesture();
      await refresh();
      return;
    }
    const qi = t.closest("[data-qi]") as HTMLElement | null;
    if (qi) {
      await command({ cmd: "queuePlay", index: Number(qi.dataset.qi) });
      await refresh();
      await kickPhoneAudioFromGesture();
      await refresh();
    }
  });
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
}

function escapeAttr(s: string): string {
  return escapeHtml(s);
}