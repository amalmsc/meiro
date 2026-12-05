import type { State } from "./types";

const TOKEN_KEY = "meiro-remote-token";

export function apiBase(): string {
  return import.meta.env.VITE_API_BASE ?? "";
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

async function command(body: Record<string, unknown>): Promise<void> {
  const t = token();
  if (!t) return;
  await fetch(`${apiBase()}/api/v1/command`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${t}`,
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

export function syncPhoneAudio(state: State): void {
  const el = document.getElementById("phone-audio") as HTMLAudioElement | null;
  if (!el) return;
  const t = token();
  const streamId = state.audio?.streamId;
  const path = state.audio?.url;
  if (!t || !streamId || !path) {
    el.removeAttribute("src");
    lastStreamId = "";
    return;
  }
  const base = apiBase() || location.origin;
  const url = `${base}${path}?token=${encodeURIComponent(t)}&streamId=${encodeURIComponent(streamId)}`;
  if (lastStreamId !== streamId) {
    el.src = url;
    lastStreamId = streamId;
  }
  el.volume = Math.min(1, Math.max(0, state.playback.volume / 100));
  const targetSec = state.playback.positionMs / 1000;
  if (Math.abs(el.currentTime - targetSec) > 2.5) {
    el.currentTime = targetSec;
  }
  if (state.playback.playing && !state.playback.loading) {
    void el.play().catch(() => {});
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
      </main>`;
    document.getElementById("token-save")?.addEventListener("click", () => {
      const el = document.getElementById("token-in") as HTMLInputElement | null;
      if (el?.value) setToken(el.value);
      location.reload();
    });
    return;
  }
  if (!state) return;
  lastState = state;
  const p = state.playback;
  const dur = p.durationMs || 1;
  const pos = Math.min(p.positionMs, dur);
  const queue = state.queue.items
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
      <label class="block text-sm text-[#cac4d0]">Volume
        <input id="vol" type="range" min="0" max="100" value="${Math.round(p.volume)}" class="w-full accent-[#d0bcff]" />
      </label>
      <section class="space-y-1">
        <h2 class="text-sm font-medium text-[#cac4d0]">Queue${state.queue.source ? ` · ${escapeHtml(state.queue.source)}` : ""}</h2>
        <div class="max-h-64 space-y-1 overflow-y-auto">${queue || "<p class=\"text-sm text-[#cac4d0]\">Empty</p>"}</div>
      </section>
    </main>`;

  const scrub = document.getElementById("scrub") as HTMLInputElement | null;
  scrub?.addEventListener("change", async () => {
    await command({ cmd: "seek", positionMs: Number(scrub.value) });
    await refreshSoon();
  });

  const vol = document.getElementById("vol") as HTMLInputElement | null;
  vol?.addEventListener("change", async () => {
    await command({ cmd: "setVolume", volume: Number(vol.value) });
  });
}

let refreshSoon: () => Promise<void> = async () => {};

export function wireControls(refresh: () => Promise<void>): void {
  refreshSoon = refresh;
  document.getElementById("app")?.addEventListener("click", async (e) => {
    const t = e.target as HTMLElement;
    const btn = t.closest("[data-cmd]") as HTMLElement | null;
    if (btn) {
      const cmd = btn.dataset.cmd;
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
      return;
    }
    const qi = t.closest("[data-qi]") as HTMLElement | null;
    if (qi) {
      await command({ cmd: "queuePlay", index: Number(qi.dataset.qi) });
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