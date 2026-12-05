package main

import (
	"errors"
	"fmt"
	"log"
	"sync/atomic"
	"time"

	"github.com/elianiva/meiro/internal/remote"
)

// remoteClientIdle is how long after the last phone poll before PC speakers return.
const remoteClientIdle = 45 * time.Second

type remoteHost struct {
	server     *remote.Server
	store      *remote.Store
	gen        atomic.Uint64
	lastClient time.Time
	boundToken string
}

func (a *app) remotePort() int {
	if a.settings.RemotePort > 0 {
		return a.settings.RemotePort
	}
	return remote.DefaultPort
}

func (a *app) ensureRemoteToken() {
	if a.settings.RemoteToken != "" {
		return
	}
	token, err := remote.NewToken()
	if err != nil {
		log.Printf("remote: token: %v", err)
		return
	}
	a.settings.RemoteToken = token
	a.saveSettings()
}

func (a *app) syncRemoteServer() {
	enabled := a.settings.RemoteEnabled
	if !enabled {
		a.stopRemoteServer()
		return
	}
	addr := remote.AddrPort(a.remotePort())
	if a.remote != nil && a.remote.server != nil {
		if a.remote.boundToken != a.settings.RemoteToken {
			a.stopRemoteServer()
		} else {
			a.publishRemoteState()
			return
		}
	}
	store := &remote.Store{}
	host := &remoteHost{store: store}
	a.remote = host
	handler := remote.Handler{
		Token: a.settings.RemoteToken,
		Store: store,
		OnCommand: func(cmd remote.Command) error {
			var err error
			a.update(func() { err = a.applyRemoteCommand(cmd) })
			return err
		},
		OnActivity: func() {
			a.update(func() { a.noteRemoteClient() })
		},
	}
	srv := &remote.Server{Handler: handler}
	if err := srv.Listen(addr); err != nil {
		log.Printf("remote: listen %s: %v", addr, err)
		a.remote = nil
		return
	}
	host.boundToken = a.settings.RemoteToken
	host.server = srv
	a.publishRemoteState()
}

func (a *app) stopRemoteServer() {
	if a.remote == nil || a.remote.server == nil {
		return
	}
	if err := a.remote.server.Close(); err != nil {
		log.Printf("remote: close: %v", err)
	}
	a.remote = nil
	a.applyRemoteSink()
}

func (a *app) publishRemoteState() {
	if a.remote == nil || a.remote.store == nil {
		return
	}
	a.remote.store.Set(a.buildRemoteState())
}

func (a *app) buildRemoteState() remote.State {
	version := a.remote.gen.Add(1)
	item := a.current
	pos := a.playbackPosition()
	return remote.State{
		Version: version,
		Playback: remote.Playback{
			VideoID:    item.VideoID,
			Title:      item.Title,
			Artist:     item.Artist,
			Subtitle:   item.Subtitle,
			Thumbnail:  item.Thumbnail,
			DurationMs: a.total.Milliseconds(),
			PositionMs: pos.Milliseconds(),
			Playing:    a.player.Playing() && !a.loading(),
			Loading:    a.loading(),
			Shuffle:    a.shuffle,
			Repeat:     repeatString(a.repeat),
			Volume: a.volume,
			OutputVolume: remoteOutputVolume(
				a.volume, a.loudness, a.loudnessOK && a.settings.NormalizeLoudness, a.settings.LogVolume,
			),
			Error: a.playErr,
		},
		Queue: a.buildRemoteQueue(),
		Audio:  a.buildRemoteAudio(),
		Lyrics: a.buildRemoteLyrics(),
	}
}

func (a *app) buildRemoteLyrics() remote.LyricsInfo {
	l := a.nowPlaying.lyrics
	if a.current.VideoID == "" || l.videoID != a.current.VideoID {
		return remote.LyricsInfo{}
	}
	if l.err != "" {
		return remote.LyricsInfo{Error: l.err}
	}
	if len(l.synced) > 0 {
		lines := make([]remote.LyricsLine, len(l.synced))
		for i, line := range l.synced {
			row := remote.LyricsLine{AtMs: line.At.Milliseconds(), Text: line.Text}
			if len(line.Words) > 0 {
				row.Words = make([]remote.LyricsWord, len(line.Words))
				for j, w := range line.Words {
					row.Words[j] = remote.LyricsWord{AtMs: w.At.Milliseconds(), Text: w.Text}
				}
			}
			lines[i] = row
		}
		return remote.LyricsInfo{Lines: lines, Source: l.footer}
	}
	if l.text != "" {
		return remote.LyricsInfo{Text: l.text, Source: l.footer}
	}
	return remote.LyricsInfo{}
}

func (a *app) buildRemoteAudio() remote.AudioInfo {
	if a.remote == nil || a.remote.store == nil || a.current.VideoID == "" {
		return remote.AudioInfo{}
	}
	id, ok := a.remote.store.CurrentAudio()
	if !ok {
		return remote.AudioInfo{}
	}
	return remote.AudioInfo{StreamID: id, URL: "/api/v1/audio/current"}
}

func (a *app) clearRemoteAudio() {
	if a.remote != nil && a.remote.store != nil {
		a.remote.store.ClearAudio()
		a.publishRemoteState()
	}
}

func (a *app) noteRemoteAudio(source string) {
	if a.remote == nil || a.remote.store == nil || !a.settings.RemoteEnabled || source == "" || a.current.VideoID == "" {
		return
	}
	id := fmt.Sprintf("%s-%d", a.current.VideoID, a.remote.gen.Add(1))
	a.remote.store.SetAudio(id, source)
}

func (a *app) noteRemoteClient() {
	if a.remote == nil {
		return
	}
	a.remote.lastClient = time.Now()
	a.applyRemoteSink()
}

func (a *app) remoteClientActive() bool {
	if a.remote == nil || !a.settings.RemoteEnabled {
		return false
	}
	return !a.remote.lastClient.IsZero() && time.Since(a.remote.lastClient) < remoteClientIdle
}

// applyRemoteSink mutes the PC speakers while the phone is actively polling.
func (a *app) applyRemoteSink() {
	if a.remoteClientActive() {
		a.player.SetVolume(0)
		return
	}
	a.player.SetVolume(playbackVolume(a.volume, a.loudness, a.loudnessOK && a.settings.NormalizeLoudness, a.settings.LogVolume))
}

func remoteOutputVolume(volume, loudness float64, normalize, logarithmic bool) float64 {
	return playbackVolume(volume, loudness, normalize, logarithmic) * 100
}

func (a *app) buildRemoteQueue() remote.Queue {
	q := remote.Queue{
		Source:   a.queue.source,
		Index:    a.queue.index,
		RecStart: a.queue.recStart,
		Items:    []remote.QueueItem{},
	}
	for i, item := range a.queue.items {
		_, generated := a.queue.generated[item.VideoID]
		q.Items = append(q.Items, remote.QueueItem{
			Index:     i,
			VideoID:   item.VideoID,
			Title:     item.Title,
			Artist:    item.Artist,
			Thumbnail: item.Thumbnail,
			Duration:  item.Duration,
			Generated: generated,
		})
	}
	return q
}

func repeatString(mode repeatMode) string {
	switch mode {
	case repeatQueue:
		return "queue"
	case repeatTrack:
		return "track"
	default:
		return "off"
	}
}

func parseRepeat(s string) (repeatMode, error) {
	switch s {
	case "off", "":
		return repeatOff, nil
	case "queue":
		return repeatQueue, nil
	case "track":
		return repeatTrack, nil
	default:
		return repeatOff, fmt.Errorf("unknown repeat mode %q", s)
	}
}

func (a *app) applyRemoteCommand(cmd remote.Command) error {
	switch cmd.Cmd {
	case "playPause":
		a.togglePlay()
	case "next":
		a.advance()
	case "previous":
		a.previous()
	case "seek":
		if cmd.PositionMs < 0 {
			return errors.New("position must be non-negative")
		}
		a.seek(time.Duration(cmd.PositionMs) * time.Millisecond)
	case "setVolume":
		a.setVolume(cmd.Volume)
	case "setShuffle":
		if cmd.Shuffle == nil {
			return errors.New("shuffle required")
		}
		a.setShuffle(*cmd.Shuffle)
	case "setRepeat":
		mode, err := parseRepeat(cmd.Repeat)
		if err != nil {
			return err
		}
		a.setRepeat(mode)
	case "queuePlay":
		if cmd.Index < 0 || cmd.Index >= a.queue.len() {
			return errors.New("queue index out of range")
		}
		a.start(a.queue.moveTo(cmd.Index))
	case "queueRemove":
		a.removeFromQueue(cmd.Index)
	default:
		return fmt.Errorf("unknown command %q", cmd.Cmd)
	}
	a.publishRemoteState()
	return nil
}

// setRepeat sets how the queue repeats.
func (a *app) setRepeat(mode repeatMode) {
	a.repeat = mode
	a.syncPreload()
	a.syncSystemMedia()
}
