package http

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/timmo001/system-bridge/keys"
)

func makePairCode(t *testing.T, auth *keys.Auth, codes *PairCodes, key string) *httptest.ResponseRecorder {
	t.Helper()
	request := httptest.NewRequest(http.MethodPost, "/api/pair/code", nil)
	request.Host = "192.0.2.10:9170"
	request.Header.Set("Authorization", "Bearer "+key)
	response := httptest.NewRecorder()
	PairCodeHandler(auth, codes)(response, request)
	return response
}

func testAuth(t *testing.T) *keys.Auth {
	t.Helper()
	return &keys.Auth{Store: keys.Open(filepath.Join(t.TempDir(), "keys.json"))}
}

// testKey makes a client key that auth accepts
func testKey(t *testing.T, auth *keys.Auth) string {
	t.Helper()
	key, err := auth.Store.Create(keys.Client{ID: "test", Name: "Test", Kind: "key"})
	if err != nil {
		t.Fatal(err)
	}
	return key
}

func pairWith(auth *keys.Auth, codes *PairCodes, code string) *httptest.ResponseRecorder {
	body := `{"code":"` + code + `","client":{"id":"phone","name":"Pixel","platform":"android"}}`
	request := httptest.NewRequest(http.MethodPost, "/api/pair", strings.NewReader(body))
	response := httptest.NewRecorder()
	PairHandler(auth, codes, PairedService{ID: "uuid", Name: "desk"})(response, request)
	return response
}

func TestPairing(t *testing.T) {
	codes := NewPairCodes()
	auth := testAuth(t)
	key := testKey(t, auth)

	created := makePairCode(t, auth, codes, key)
	if created.Code != http.StatusOK {
		t.Fatalf("making a code: got %d", created.Code)
	}
	var made struct{ Code, Link string }
	if err := json.NewDecoder(created.Body).Decode(&made); err != nil {
		t.Fatal(err)
	}
	if want := "http://" + localName() + ":9170/?ip=192.0.2.10&pair=" + made.Code; made.Link != want {
		t.Errorf("link: got %q, want %q", made.Link, want)
	}

	first := pairWith(auth, codes, made.Code)
	if first.Code != http.StatusOK {
		t.Fatalf("pairing: got %d", first.Code)
	}
	var paired struct {
		Token   string
		Service PairedService
	}
	if err := json.NewDecoder(first.Body).Decode(&paired); err != nil {
		t.Fatal(err)
	}
	if paired.Token == key || !auth.Key(paired.Token) || paired.Service.ID != "uuid" {
		t.Errorf("pairing answered %+v", paired)
	}

	if again := pairWith(auth, codes, made.Code); again.Code != http.StatusUnauthorized {
		t.Errorf("a code works once: got %d the second time", again.Code)
	}
}

func TestPairLink(t *testing.T) {
	for _, test := range []struct{ name, host, want string }{
		{"a name is kept", "desk.lan:9170", "http://desk.lan:9170/?pair=CODE"},
		{"an address becomes the mDNS name", "192.0.2.10:9170", "http://desk.local:9170/?ip=192.0.2.10&pair=CODE"},
		{"an IPv6 address too", "[2001:db8::1]:9170", "http://desk.local:9170/?ip=2001%3Adb8%3A%3A1&pair=CODE"},
	} {
		t.Run(test.name, func(t *testing.T) {
			if got := pairLink("http", test.host, "CODE", "desk.local"); got != test.want {
				t.Errorf("got %q, want %q", got, test.want)
			}
		})
	}
}

// A code typed in by hand as the pairing page groups it still works
func TestPairingTypedCode(t *testing.T) {
	codes := NewPairCodes()
	code, _, err := codes.Create()
	if err != nil {
		t.Fatal(err)
	}
	typed := strings.ToLower(code[:4] + "-" + code[4:8] + " " + code[8:])
	if response := pairWith(testAuth(t), codes, typed); response.Code != http.StatusOK {
		t.Errorf("got %d", response.Code)
	}
}

func TestPairingRefused(t *testing.T) {
	t.Run("making a code without a key", func(t *testing.T) {
		if response := makePairCode(t, testAuth(t), NewPairCodes(), "wrong"); response.Code != http.StatusUnauthorized {
			t.Errorf("got %d", response.Code)
		}
	})

	t.Run("a wrong code", func(t *testing.T) {
		codes := NewPairCodes()
		auth := testAuth(t)
		makePairCode(t, auth, codes, testKey(t, auth))
		if response := pairWith(auth, codes, "NOTACODE"); response.Code != http.StatusUnauthorized {
			t.Errorf("got %d", response.Code)
		}
	})

	t.Run("an expired code", func(t *testing.T) {
		codes := NewPairCodes()
		code, _, err := codes.Create()
		if err != nil {
			t.Fatal(err)
		}
		codes.now = func() time.Time { return time.Now().Add(pairCodeLifetime + time.Second) }
		if response := pairWith(testAuth(t), codes, code); response.Code != http.StatusUnauthorized {
			t.Errorf("got %d", response.Code)
		}
	})
}
