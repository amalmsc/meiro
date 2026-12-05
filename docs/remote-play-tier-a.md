# Remote play — Tier A (solo, Tailscale-ready)

Personal extension: **home PC runs Meiro**; **phone browser** is Now Playing + queue +
transport; **audio on the phone**. Reachable on same Wi‑Fi or away from home via
**Tailscale** (no public port, no Meiro cloud relay in v1).

Upstream Meiro lists casting / other devices as a [non-goal](../README.md#non-goals);
this document is a build plan for a fork or future opt-in feature.

## Goals

| | |
|--|--|
| **Engine** | Meiro on the home PC (session, resolve, yt-dlp/ffmpeg, queue, scrobble). |
| **Client** | Phone browser: Now Playing, transport, queue (limited edits). |
| **Audio** | Plays on the **phone**; PC speakers **muted** while remote is active (default). |
| **Reachability** | LAN and/or **Tailscale** on PC + iPhone — one hub URL. |
| **Audience** | **Single user** — one long-lived token, no pairing UI. |

## Non-goals

Search, Home, Library, lyrics, EQ on phone, downloads, settings on phone, built-in WAN
relay, port forwarding, multi-user auth.

## Frontend stack

The remote UI is **not** part of the marketing site (`website/` on Cloudflare). It is
**served by the Go hub** on the PC (`GET /remote/*`) so the phone uses the same origin
as the API (LAN or Tailscale hostname).

| Layer | Choice | Why |
|-------|--------|-----|
| **Framework** | **None** — TypeScript modules, no React/Vue/Svelte | One screen; state is playback + WebSocket events; small bundle, easy `go:embed`. |
| **Build** | **Vite** (`remote/` package) | Fast dev server against a mock or real hub; `vite build` → static `dist/`. |
| **Styling** | **Tailwind CSS v4** (Vite plugin, same as `website/`) | Phone-first layout; reuse brand tokens/colours; not importing Astro. |
| **Runtime** | Native **`<audio>`** + `fetch` / **WebSocket** | Tier A control + proxied audio; no MSE unless a browser forces it. |
| **Ship** | **`go:embed`** of `remote/dist` in `internal/remote` | Release binary includes UI; no Node on the user’s PC at runtime. |

Dev workflow: `cd remote && npm run dev` with `VITE_API_BASE` pointing at the desktop
hub; production: Bazel or `//go:generate` step runs `npm run build` before embed (to be
wired in implementation).

Patterns can mirror `website/src/scripts/player.ts` (shared state + `subscribe()`), but
wired to the real API instead of demo YouTube embeds.

## Architecture

```
[Home PC: Meiro + internal/remote hub]
  YouTube resolve · queue · player (timing) · audio proxy
        ↑ REST + WSS + HTTP audio (Bearer token)
        │  LAN or Tailscale
[iPhone: /remote — Vite-built static UI]
```

- **Single writer:** desktop `app`; the phone sends **commands** only.
- **Main thread:** handlers use `desktop.update(fn)`; call existing playback helpers
  (`togglePlay`, `advance`, `previous`, `seek`, `setVolume`, `setShuffle`, set
  `repeat`, `start(queue.moveTo(i))`, queue remove + desktop follow-ups).
- **Code:** `internal/remote` (server, auth, snapshot, embed); `remote/` (frontend
  sources).

## Reachability

1. **LAN** — `https://192.168.x.x:PORT`
2. **Tailscale** — `https://<machine>.<tailnet>.ts.net:PORT` or Tailscale IP on LTE

Put the **Tailscale MagicDNS** URL in Settings as the bookmarked “Remote URL”. Optional:
bind hub to the Tailscale interface only.

## Security (solo)

- One **long-lived token** when Remote play is enabled.
- **No pairing flow.** Phone stores token (`localStorage` or `Authorization` header).
- **Regenerate token** in Settings invalidates old clients.
- **TLS:** self-signed HTTPS on the hub, or HTTP only over Tailscale (solo tradeoff).
- No port forwarding.

## Output (default)

Remote connected + audio on phone → **mute local output**; player still runs for timing,
preload, scrobble. Disconnect behaviour (resume PC speakers) — specify in output-mode
design (option 3).

## API sketch

- `GET /api/v1/state` — snapshot (`version`, `playback`, `queue`, `audio`).
- `POST /api/v1/command` — intents (or WebSocket commands).
- `GET /api/v1/events` — WebSocket: `state`, `tick` (~4 Hz while playing), `audio`.
- `GET /api/v1/audio/current?streamId=` — byte-range proxy of current track; 409 if
  stale `streamId`.

Auth: `Authorization: Bearer <token>` on all of the above.

## Audio

PC resolves as today; hub proxies **current track** only. Phone seeks via **commands**
only in v0. One listener.

## Desktop settings

Enable, port, editable Remote URL (Tailscale hostname), token show/copy/regenerate,
optional LAN IP hint.

## Milestones

| # | Deliverable |
|---|-------------|
| M0 | Hub + token auth + `GET /state` + embedded `/remote` shell |
| M1 | WS + commands (PC speakers) |
| M2 | Audio proxy + mute local |
| M3 | Queue play / remove on phone |
| M4 | Tailscale + LTE smoke test |
| M5 | Reconnect, errors, polish |

## Deferred

Cloudflare Tunnel recipe, port forward, Meiro relay, WebRTC, Tier B+ browse on phone.

## Personal setup

1. Tailscale on PC and iPhone.
2. Enable Remote; copy Tailscale URL + token.
3. Open `/remote` on the phone; bookmark.
4. Build queue on PC; listen on phone at home or on cellular via Tailscale.