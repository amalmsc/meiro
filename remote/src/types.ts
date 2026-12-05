export type State = {
  version: number;
  playback: Playback;
  queue: Queue;
  audio?: { streamId?: string; url?: string };
};

export type Playback = {
  videoId: string;
  title: string;
  artist: string;
  subtitle?: string;
  thumbnail?: string;
  durationMs: number;
  positionMs: number;
  playing: boolean;
  loading: boolean;
  shuffle: boolean;
  repeat: "off" | "queue" | "track";
  volume: number;
  error?: string;
};

export type Queue = {
  source?: string;
  index: number;
  recStart: number;
  items: QueueItem[];
};

export type QueueItem = {
  index: number;
  videoId: string;
  title: string;
  artist?: string;
  thumbnail?: string;
  duration?: string;
  generated: boolean;
};