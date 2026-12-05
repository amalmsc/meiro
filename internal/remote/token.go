package remote

import (
	"crypto/rand"
	"encoding/base64"
	"fmt"
)

// NewToken is a bearer secret for the solo-user remote.
func NewToken() (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", fmt.Errorf("remote: token: %w", err)
	}
	return base64.RawURLEncoding.EncodeToString(b), nil
}