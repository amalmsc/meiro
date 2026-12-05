package remote

import "sync"

// Store holds the last snapshot for HTTP handlers to read without blocking
// the main thread.
type Store struct {
	mu    sync.RWMutex
	state State
	audio playbackAudio
}

// playbackAudio is the source the phone may stream.
type playbackAudio struct {
	StreamID string
	Source   string
}

// Set replaces the snapshot.
func (s *Store) Set(state State) {
	s.mu.Lock()
	s.state = state
	s.mu.Unlock()
}

// Get returns the snapshot.
func (s *Store) Get() State {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.state
}

// SetAudio remembers what the phone should stream for streamID.
func (s *Store) SetAudio(streamID, source string) {
	s.mu.Lock()
	s.audio = playbackAudio{StreamID: streamID, Source: source}
	s.mu.Unlock()
}

// OpenAudio returns the source when streamID matches.
func (s *Store) OpenAudio(streamID string) (source string, ok bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	if streamID == "" || s.audio.StreamID != streamID || s.audio.Source == "" {
		return "", false
	}
	return s.audio.Source, true
}

// CurrentAudio reports the stream the phone should open, when any.
func (s *Store) CurrentAudio() (streamID string, ok bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	if s.audio.StreamID == "" || s.audio.Source == "" {
		return "", false
	}
	return s.audio.StreamID, true
}

// ClearAudio forgets the proxied stream.
func (s *Store) ClearAudio() {
	s.mu.Lock()
	s.audio = playbackAudio{}
	s.mu.Unlock()
}