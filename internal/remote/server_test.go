package remote

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestStateOpenWithoutToken(t *testing.T) {
	store := &Store{}
	store.Set(State{Version: 1, Playback: Playback{Title: "Open"}})
	srv := &Server{Handler: Handler{Store: store}}
	mux := http.NewServeMux()
	h := &srv.Handler
	mux.HandleFunc("GET /api/v1/state", h.handleState)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/v1/state", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("status=%d want 200", rec.Code)
	}
}

func TestStateRequiresToken(t *testing.T) {
	store := &Store{}
	token, err := NewToken()
	if err != nil {
		t.Fatal(err)
	}
	srv := &Server{Handler: Handler{Token: token, Store: store}}
	mux := http.NewServeMux()
	h := &srv.Handler
	mux.HandleFunc("GET /api/v1/state", h.handleState)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/v1/state", nil))
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("status=%d want 401", rec.Code)
	}
	store.Set(State{Version: 3, Playback: Playback{Title: "Hi"}})
	rec = httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodGet, "/api/v1/state", nil)
	req.Header.Set("Authorization", "Bearer "+token)
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("status=%d body=%s", rec.Code, rec.Body.String())
	}
	var st State
	if err := json.Unmarshal(rec.Body.Bytes(), &st); err != nil {
		t.Fatal(err)
	}
	if st.Version != 3 || st.Playback.Title != "Hi" {
		t.Fatalf("state=%+v", st)
	}
}

func TestCommand(t *testing.T) {
	token, err := NewToken()
	if err != nil {
		t.Fatal(err)
	}
	var got Command
	store := &Store{}
	srv := &Server{Handler: Handler{
		Token: token,
		Store: store,
		OnCommand: func(cmd Command) error {
			got = cmd
			return nil
		},
	}}
	mux := http.NewServeMux()
	h := &srv.Handler
	mux.HandleFunc("POST /api/v1/command", h.handleCommand)

	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodPost, "/api/v1/command", strings.NewReader(`{"cmd":"playPause"}`))
	req.Header.Set("Authorization", "Bearer "+token)
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("status=%d", rec.Code)
	}
	if got.Cmd != "playPause" {
		t.Fatalf("cmd=%q", got.Cmd)
	}
}

func TestUIEmbedded(t *testing.T) {
	token, err := NewToken()
	if err != nil {
		t.Fatal(err)
	}
	srv := &Server{Handler: Handler{Token: token, Store: &Store{}}}
	mux := http.NewServeMux()
	h := &srv.Handler
	mux.HandleFunc("GET /remote/", h.handleUI)
	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodGet, "/remote/", nil)
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("status=%d", rec.Code)
	}
	body, _ := io.ReadAll(rec.Body)
	if !strings.Contains(string(body), "Meiro Remote") {
		t.Fatalf("missing title in %q", body)
	}
}