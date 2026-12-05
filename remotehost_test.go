package main

import (
	"testing"
	"time"

	"github.com/elianiva/meiro/internal/remote"
	"github.com/elianiva/meiro/youtube"
)

func TestRemoteCommandPlayPause(t *testing.T) {
	a := newTestApp(t)
	store := &remote.Store{}
	a.remote = &remoteHost{store: store}
	a.current = youtube.MusicItem{VideoID: "v1", Title: "Song", Duration: "3:00"}
	a.total = 3 * time.Minute
	if err := a.applyRemoteCommand(remote.Command{Cmd: "playPause"}); err != nil {
		t.Fatal(err)
	}
	if store.Get().Version == 0 {
		t.Fatal("expected state published")
	}
}