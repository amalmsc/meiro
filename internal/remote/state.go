// Package remote is the HTTP hub for the phone remote: API, static UI, and
// proxied audio (later).
package remote

// State is the playback and queue snapshot the remote UI shows.
type State struct {
	Version  uint64    `json:"version"`
	Playback Playback  `json:"playback"`
	Queue    Queue     `json:"queue"`
	Audio    AudioInfo `json:"audio"`
}

// Playback is the track playing now.
type Playback struct {
	VideoID    string  `json:"videoId"`
	Title      string  `json:"title"`
	Artist     string  `json:"artist"`
	Subtitle   string  `json:"subtitle,omitempty"`
	Thumbnail  string  `json:"thumbnail,omitempty"`
	DurationMs int64   `json:"durationMs"`
	PositionMs int64   `json:"positionMs"`
	Playing    bool    `json:"playing"`
	Loading    bool    `json:"loading"`
	Shuffle    bool    `json:"shuffle"`
	Repeat     string  `json:"repeat"`
	Volume     float64 `json:"volume"`
	Error      string  `json:"error,omitempty"`
}

// Queue is the ordered list of tracks.
type Queue struct {
	Source   string      `json:"source,omitempty"`
	Index    int         `json:"index"`
	RecStart int         `json:"recStart"`
	Items    []QueueItem `json:"items"`
}

// QueueItem is one row of the queue.
type QueueItem struct {
	Index     int    `json:"index"`
	VideoID   string `json:"videoId"`
	Title     string `json:"title"`
	Artist    string `json:"artist,omitempty"`
	Thumbnail string `json:"thumbnail,omitempty"`
	Duration  string `json:"duration,omitempty"`
	Generated bool   `json:"generated"`
}

// AudioInfo names the proxied stream for the current track (M2).
type AudioInfo struct {
	StreamID string `json:"streamId,omitempty"`
	URL      string `json:"url,omitempty"`
}

// Command is one remote action.
type Command struct {
	Cmd        string `json:"cmd"`
	PositionMs int64  `json:"positionMs,omitempty"`
	Volume     float64 `json:"volume,omitempty"`
	Shuffle    *bool  `json:"shuffle,omitempty"`
	Repeat     string `json:"repeat,omitempty"`
	Index      int    `json:"index,omitempty"`
}