package audio

import (
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
)

// ServePlayback streams a resolved track to an HTTP client. location is a
// local file path or a signed stream URL the app already plays.
func ServePlayback(w http.ResponseWriter, r *http.Request, location string) error {
	location = strings.TrimSpace(location)
	if location == "" {
		http.Error(w, "no audio", http.StatusNotFound)
		return nil
	}
	if strings.HasPrefix(location, "http://") || strings.HasPrefix(location, "https://") {
		return proxyStreamURL(w, r, location)
	}
	info, err := os.Stat(location)
	if err != nil {
		http.Error(w, "audio unavailable", http.StatusNotFound)
		return nil
	}
	file, err := os.Open(location)
	if err != nil {
		http.Error(w, "audio unavailable", http.StatusNotFound)
		return nil
	}
	defer file.Close()
	if ct := contentTypeForPath(location); ct != "" {
		w.Header().Set("Content-Type", ct)
	}
	http.ServeContent(w, r, filepath.Base(location), info.ModTime(), file)
	return nil
}

func proxyStreamURL(w http.ResponseWriter, r *http.Request, streamURL string) error {
	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, streamURL, nil)
	if err != nil {
		return err
	}
	req.Header.Set("User-Agent", userAgent)
	if rng := r.Header.Get("Range"); rng != "" {
		req.Header.Set("Range", rng)
	}
	response, err := http.DefaultClient.Do(req)
	if err != nil {
		http.Error(w, "upstream failed", http.StatusBadGateway)
		return nil
	}
	defer func() { _ = response.Body.Close() }()
	if response.StatusCode != http.StatusOK && response.StatusCode != http.StatusPartialContent {
		http.Error(w, fmt.Sprintf("upstream %s", response.Status), http.StatusBadGateway)
		return nil
	}
	for _, key := range []string{"Content-Type", "Content-Length", "Content-Range", "Accept-Ranges"} {
		if v := response.Header.Get(key); v != "" {
			w.Header().Set(key, v)
		}
	}
	w.WriteHeader(response.StatusCode)
	_, err = io.Copy(w, response.Body)
	return err
}

func contentTypeForPath(path string) string {
	switch strings.ToLower(filepath.Ext(path)) {
	case ".webm":
		return "audio/webm"
	case ".m4a", ".mp4":
		return "audio/mp4"
	case ".ogg", ".opus":
		return "audio/ogg"
	case ".mp3":
		return "audio/mpeg"
	case ".aac":
		return "audio/aac"
	default:
		return ""
	}
}