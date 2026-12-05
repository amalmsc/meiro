import "./style.css";
import type { State } from "./types";
import { apiBase, token, render, syncPhoneAudio, wireControls } from "./app";

const pollMs = 800;

async function refresh(): Promise<void> {
  const t = token();
  if (!t) {
    render(null, "Add ?token=… to the URL or paste your token below.");
    return;
  }
  try {
    const res = await fetch(`${apiBase()}/api/v1/state`, {
      headers: { Authorization: `Bearer ${t}` },
    });
    if (res.status === 401) {
      render(null, "Unauthorized — check your token.");
      return;
    }
    if (!res.ok) {
      render(null, `Error ${res.status}`);
      return;
    }
    const state = (await res.json()) as State;
    render(state, null);
    syncPhoneAudio(state);
  } catch {
    render(null, "Cannot reach Meiro. Is the hub running and Tailscale up?");
  }
}

wireControls(refresh);
refresh();
setInterval(refresh, pollMs);