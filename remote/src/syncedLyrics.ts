import type { LyricsLine, LyricsWord } from "./types";

/** Same rule as internal/lyrics.IndexAt: last line that has started. */
export function indexAt(lines: LyricsLine[], positionMs: number): number {
  let lo = 0;
  let hi = lines.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].atMs > positionMs) {
      hi = mid;
    } else {
      lo = mid + 1;
    }
  }
  return lo - 1;
}

export function indexWordAt(words: LyricsWord[], positionMs: number): number {
  let lo = 0;
  let hi = words.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (words[mid].atMs > positionMs) {
      hi = mid;
    } else {
      lo = mid + 1;
    }
  }
  return lo - 1;
}

/** Mirrors lyricLook in lyrics.go. */
export function lyricLook(distance: number): { opacity: number; size: number } {
  if (distance === 0) {
    return { opacity: 1, size: 1 };
  }
  const k = distance - 1;
  return {
    opacity: Math.max(0.4 - 0.12 * k, 0.14),
    size: Math.max(0.8 - 0.04 * k, 0.6),
  };
}

/** Mirrors unsungWord in lyrics.go. */
export const unsungWordOpacity = 0.35;