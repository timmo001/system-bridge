package http

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/timmo001/system-bridge/keys"
)

func TestOwnerKeyCannotBeReplaced(t *testing.T) {
	auth := testAuth(t)
	keyPath := filepath.Join(t.TempDir(), "owner-key")
	if err := auth.Store.MakeOwner(keyPath); err != nil {
		t.Fatal(err)
	}
	raw, err := os.ReadFile(keyPath)
	if err != nil {
		t.Fatal(err)
	}
	ownerKey := strings.TrimSpace(string(raw))
	body := `{"client":{"id":"owner","name":"Intruder","kind":"web","platform":"web"},"code":"%s"}`

	t.Run("pair", func(t *testing.T) {
		codes := NewPairCodes()
		code, _, err := codes.Create()
		if err != nil {
			t.Fatal(err)
		}
		request := httptest.NewRequest(http.MethodPost, "/api/pair", strings.NewReader(fmt.Sprintf(body, code)))
		response := httptest.NewRecorder()
		PairHandler(auth, codes, PairedService{ID: "uuid", Name: "desk"})(response, request)
		if response.Code != http.StatusForbidden {
			t.Fatalf("got %d, want %d", response.Code, http.StatusForbidden)
		}
	})

	if !auth.Key(ownerKey) {
		t.Error("the owner key stopped working")
	}
}

func TestKeyExchangeRefused(t *testing.T) {
	request := httptest.NewRequest(http.MethodPost, "/api/keys/exchange", strings.NewReader(`{"client":{}}`))
	request.Header.Set("Authorization", "Bearer "+testKey(t, testAuth(t)))
	response := httptest.NewRecorder()
	KeyExchangeHandler()(response, request)
	if response.Code != http.StatusUnauthorized {
		t.Errorf("got %d, want %d", response.Code, http.StatusUnauthorized)
	}
	var body struct{ Error string }
	if err := json.NewDecoder(response.Body).Decode(&body); err != nil || body.Error == "" {
		t.Errorf("want a JSON error, got %+v err=%v", body, err)
	}
}

func TestOldSharedTokenRefused(t *testing.T) {
	const token = "8b0d4c1e-6f1a-4a39-9d55-2c7a3f0b9e21"
	for _, test := range []struct{ header, value string }{
		{"Authorization", "Bearer " + token},
		{"X-API-Token", token},
		{"token", token},
	} {
		t.Run(test.header, func(t *testing.T) {
			request := httptest.NewRequest(http.MethodGet, "/api/keys", nil)
			request.Header.Set(test.header, test.value)
			response := httptest.NewRecorder()
			KeysHandler(testAuth(t))(response, request)
			if response.Code != http.StatusUnauthorized {
				t.Errorf("got %d, want %d", response.Code, http.StatusUnauthorized)
			}
		})
	}
}

func TestKeysHandlerDelete(t *testing.T) {
	auth := testAuth(t)
	if err := auth.Store.MakeOwner(filepath.Join(t.TempDir(), "owner-key")); err != nil {
		t.Fatal(err)
	}
	if _, err := auth.Store.Create(keys.Client{ID: "phone", Name: "Pixel", Kind: "android"}); err != nil {
		t.Fatal(err)
	}
	key := testKey(t, auth)

	remove := func(id string) int {
		request := httptest.NewRequest(http.MethodDelete, "/api/keys?id="+id, nil)
		request.Header.Set("Authorization", "Bearer "+key)
		response := httptest.NewRecorder()
		KeysHandler(auth)(response, request)
		return response.Code
	}

	if got := remove(keys.OwnerID); got != http.StatusForbidden {
		t.Errorf("removing the owner key: got %d, want %d", got, http.StatusForbidden)
	}
	if hasOwner, err := auth.Store.HasOwner(); err != nil || !hasOwner {
		t.Errorf("the owner key was removed: hasOwner=%v err=%v", hasOwner, err)
	}
	if got := remove("phone"); got != http.StatusNoContent {
		t.Errorf("removing a client key: got %d, want %d", got, http.StatusNoContent)
	}
	if got := remove("phone"); got != http.StatusNotFound {
		t.Errorf("removing it again: got %d, want %d", got, http.StatusNotFound)
	}
}
