import "./style.css";
import type { State } from "./types";
import { apiBase, applySyncedLyrics, authHeadersForState, render, syncPhoneAudio, wireControls } from "./app";

const pollMs = 800;

async function refresh(): Promise<void> {
  let state: State;
  try {
    const res = await fetch(`${apiBase()}/api/v1/state`, {
      headers: authHeadersForState(),
    });
    if (res.status === 401) {
      render(null, "Unauthorized — check your token.");
      return;
    }
    if (!res.ok) {
      render(null, `Error ${res.status}`);
      return;
    }
    state = (await res.json()) as State;
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    render(null, `Cannot reach the hub at ${apiBase()}/api/v1/state (${detail}).`);
    return;
  }
  try {
    render(state, null);
    syncPhoneAudio(state);
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    render(null, `Bad state from hub: ${detail}`);
  }
}

wireControls(refresh);
refresh();
setInterval(refresh, pollMs);

function lyricsFrame(): void {
  applySyncedLyrics();
  requestAnimationFrame(lyricsFrame);
}
requestAnimationFrame(lyricsFrame);