package http

import (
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

	t.Run("exchange", func(t *testing.T) {
		request := httptest.NewRequest(http.MethodPost, "/api/keys/exchange", strings.NewReader(fmt.Sprintf(body, "")))
		request.Header.Set("Authorization", "Bearer secret")
		response := httptest.NewRecorder()
		KeyExchangeHandler(auth)(response, request)
		if response.Code != http.StatusForbidden {
			t.Fatalf("got %d, want %d", response.Code, http.StatusForbidden)
		}
	})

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

func TestKeysHandlerDelete(t *testing.T) {
	auth := testAuth(t)
	if err := auth.Store.MakeOwner(filepath.Join(t.TempDir(), "owner-key")); err != nil {
		t.Fatal(err)
	}
	if _, err := auth.Store.Create(keys.Client{ID: "phone", Name: "Pixel", Kind: "android"}); err != nil {
		t.Fatal(err)
	}

	remove := func(id string) int {
		request := httptest.NewRequest(http.MethodDelete, "/api/keys?id="+id, nil)
		request.Header.Set("X-API-Token", "secret")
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
