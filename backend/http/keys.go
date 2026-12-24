package http

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"strings"

	"github.com/google/uuid"

	"github.com/timmo001/system-bridge/keys"
)

// newKey is a key as it is handed out: the key itself, shown once, and the
// client it is for
type newKey struct {
	Key    string      `json:"key"`
	Client keys.Client `json:"client"`
}

// KeyExchangeHandler refuses every request. It's kept only because Home
// Assistant 2026.12 calls it when its stored token isn't a client key: a 401
// with a JSON body makes it ask to sign in again, where a 404 would leave it
// retrying forever. It can go once Home Assistant Core stops calling it.
func KeyExchangeHandler() http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		writeError(w, http.StatusUnauthorized, "Invalid key")
	}
}

// KeysHandler lists the clients with a key (GET), makes a key by hand (POST
// with a name) and removes one (DELETE with an id). They need a key.
func KeysHandler(auth *keys.Auth) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !auth.Valid(r) {
			writeError(w, http.StatusUnauthorized, "Invalid key")
			return
		}
		switch r.Method {
		case http.MethodGet:
			infos, err := auth.Store.List()
			if err != nil {
				writeError(w, http.StatusInternalServerError, "Failed to read the keys")
				return
			}
			writeJSON(w, http.StatusOK, map[string]any{"clients": infos})
		case http.MethodPost:
			var body struct {
				Name string `json:"name"`
			}
			if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBodyBytes)).Decode(&body); err != nil || strings.TrimSpace(body.Name) == "" {
				writeError(w, http.StatusBadRequest, "A key needs a name")
				return
			}
			client := keys.Client{ID: uuid.NewString(), Name: strings.TrimSpace(body.Name), Kind: "key"}
			key, err := auth.Store.Create(client)
			if err != nil {
				slog.Error("Failed to make a client key", "error", err)
				writeError(w, http.StatusInternalServerError, "Failed to make a key")
				return
			}
			writeJSON(w, http.StatusOK, newKey{Key: key, Client: client})
		case http.MethodDelete:
			id := r.URL.Query().Get("id")
			if id == "" {
				writeError(w, http.StatusBadRequest, "A key to remove needs an id")
				return
			}
			if id == keys.OwnerID {
				writeError(w, http.StatusForbidden, "The owner key can't be removed over the API")
				return
			}
			if err := auth.Store.Remove(id); err != nil {
				status := http.StatusInternalServerError
				if err == keys.ErrNotFound {
					status = http.StatusNotFound
				}
				writeError(w, status, "Failed to remove the key")
				return
			}
			w.WriteHeader(http.StatusNoContent)
		default:
			w.Header().Set("Allow", "GET, POST, DELETE")
			writeError(w, http.StatusMethodNotAllowed, "Method not allowed")
		}
	}
}
