package remote

import "sync"

// Store holds the last snapshot for HTTP handlers to read without blocking
// the main thread.
type Store struct {
	mu    sync.RWMutex
	state State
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