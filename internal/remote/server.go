package remote

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"strings"
	"time"
)

// Handler runs remote commands on the app main thread and builds snapshots there.
type Handler struct {
	Token string
	Store *Store
	// OnCommand runs one command; it must be scheduled on the main thread.
	OnCommand func(cmd Command) error
	// Web is the embedded remote UI.
	Web fs.FS
}

// Server listens for the remote API and UI.
type Server struct {
	Handler Handler
	http    *http.Server
}

// Listen starts the hub on addr (for example ":8765").
func (s *Server) Listen(addr string) error {
	if s.Handler.Store == nil {
		s.Handler.Store = &Store{}
	}
	mux := http.NewServeMux()
	h := &s.Handler
	mux.HandleFunc("GET /api/v1/state", h.handleState)
	mux.HandleFunc("POST /api/v1/command", h.handleCommand)
	mux.HandleFunc("GET /remote/", h.handleUI)
	mux.HandleFunc("GET /remote", func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, "/remote/", http.StatusFound)
	})
	s.http = &http.Server{
		Addr:              addr,
		Handler:           mux,
		ReadHeaderTimeout: 10 * time.Second,
	}
	ln, err := net.Listen("tcp", addr)
	if err != nil {
		return err
	}
	log.Printf("remote: listening on http://%s (UI at /remote/)", ln.Addr())
	go func() {
		if err := s.http.Serve(ln); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Printf("remote: %v", err)
		}
	}()
	return nil
}

// Close stops the hub.
func (s *Server) Close() error {
	if s.http == nil {
		return nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	return s.http.Shutdown(ctx)
}

func (h *Handler) authorized(r *http.Request) bool {
	if h.Token == "" {
		return false
	}
	auth := r.Header.Get("Authorization")
	if after, ok := strings.CutPrefix(auth, "Bearer "); ok && after == h.Token {
		return true
	}
	if r.URL.Query().Get("token") == h.Token {
		return true
	}
	return false
}

func (h *Handler) handleState(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	if !h.authorized(r) {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	writeJSON(w, h.Store.Get())
}

func (h *Handler) handleCommand(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	if !h.authorized(r) {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	if h.OnCommand == nil {
		http.Error(w, "unavailable", http.StatusServiceUnavailable)
		return
	}
	body, err := io.ReadAll(io.LimitReader(r.Body, 1<<16))
	if err != nil {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	var cmd Command
	if err := json.Unmarshal(body, &cmd); err != nil {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	if err := h.OnCommand(cmd); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	writeJSON(w, map[string]any{
		"version": h.Store.Get().Version,
	})
}

func (h *Handler) handleUI(w http.ResponseWriter, r *http.Request) {
	if h.Token != "" && !h.authorized(r) {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	sub, err := h.uiFiles()
	if err != nil {
		http.Error(w, "ui unavailable", http.StatusInternalServerError)
		return
	}
	name := strings.TrimPrefix(r.URL.Path, "/remote/")
	if name == "" || !strings.Contains(name, ".") {
		name = "index.html"
		w.Header().Set("Cache-Control", "no-cache")
	}
	http.ServeFileFS(w, r, sub, name)
}

func (h *Handler) uiFiles() (fs.FS, error) {
	root := h.Web
	if root == nil {
		root = uiFS
	}
	return fs.Sub(root, "embed")
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	enc := json.NewEncoder(w)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(v); err != nil {
		log.Printf("remote: write json: %v", err)
	}
}

// AddrPort formats a listen address for the given port.
func AddrPort(port int) string {
	if port <= 0 {
		port = DefaultPort
	}
	return fmt.Sprintf(":%d", port)
}

// DefaultPort is the remote hub port when settings leave it unset.
const DefaultPort = 8765