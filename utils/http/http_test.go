package http

import (
	"errors"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"sync/atomic"
	"testing"
	"time"
)

func TestGetRefused(t *testing.T) {
	// dropped is a status for a server that takes the request and hangs up
	const dropped = 0
	type get struct {
		// after is how far the clock moves before asking
		after time.Duration
		// status is what the server would answer, if asked
		status int
		// want is the body, empty for an error
		want string
		// requests is how many have reached the server by now
		requests int
	}
	refusedThenAnswered := func(status int, wait time.Duration) []get {
		return []get{
			{0, status, "", 1},
			{wait - time.Second, 200, "", 1},
			{time.Second, 200, "OK", 2},
		}
	}

	tests := []struct {
		name string
		ttl  time.Duration
		gets []get
	}{
		{"forbidden isn't cached", time.Hour, refusedThenAnswered(403, 5*time.Minute)},
		{"server error isn't cached", time.Hour, refusedThenAnswered(500, 5*time.Minute)},
		{"a dropped connection waits too", time.Hour, refusedThenAnswered(dropped, 5*time.Minute)},
		{"a shorter TTL shortens the wait", time.Minute, refusedThenAnswered(403, time.Minute)},
		{"keeps the last answer", 10 * time.Minute, []get{
			{0, 200, "OK", 1},
			{10 * time.Minute, 403, "OK", 2},
			{4 * time.Minute, 200, "OK", 2},
			{time.Minute, 500, "OK", 3},
			{4 * time.Minute, 200, "OK", 3},
			{time.Minute, 200, "OK", 4},
		}},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			// Atomic, as the server's handler runs in its own goroutine
			var status, requests atomic.Int64
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				requests.Add(1)
				answer := int(status.Load())
				if answer == dropped {
					panic(http.ErrAbortHandler)
				}
				w.WriteHeader(answer)
				_, _ = io.WriteString(w, http.StatusText(answer))
			}))
			defer server.Close()

			client := NewClient(&ClientConfig{DefaultTTL: tt.ttl})
			now := time.Now()
			client.now = func() time.Time { return now }

			for i, g := range tt.gets {
				now = now.Add(g.after)
				status.Store(int64(g.status))
				body, err := client.Get(server.URL)
				got := string(body)
				if got != g.want || (err != nil) != (g.want == "") {
					t.Fatalf("get %d: got %q, %v; want %q", i+1, got, err, g.want)
				}
				counted := client.rateLimits[server.URL].RequestCount
				if asked := int(requests.Load()); asked != g.requests || counted != g.requests {
					t.Fatalf("get %d: %d requests, %d counted; want %d", i+1, asked, counted, g.requests)
				}
			}
		})
	}
}

func TestGetProxyDialFailureNotRefused(t *testing.T) {
	const target = "https://127.0.0.1:1"

	t.Run("unreachable proxy does not set refusal", func(t *testing.T) {
		ln, err := net.Listen("tcp", "127.0.0.1:0")
		if err != nil {
			t.Fatalf("listen: %v", err)
		}
		proxyAddr := ln.Addr().String()
		if err := ln.Close(); err != nil {
			t.Fatalf("close listener: %v", err)
		}

		client := NewClient(&ClientConfig{DefaultTTL: time.Hour})
		transport, ok := client.client.Transport.(*http.Transport)
		if !ok {
			t.Fatalf("unexpected transport type %T", client.client.Transport)
		}
		transport.Proxy = http.ProxyURL(&url.URL{Scheme: "http", Host: proxyAddr})

		_, err = client.Get(target)
		if err == nil {
			t.Fatal("expected error when proxy is unreachable")
		}
		var opErr *net.OpError
		if !errors.As(err, &opErr) || opErr.Op != "proxyconnect" {
			t.Fatalf("expected outer proxyconnect *net.OpError, got %v", err)
		}
		if refusalErr := client.getRefusal(target); refusalErr != nil {
			t.Fatalf("expected no refusal after proxy dial failure, got %v", refusalErr)
		}

		if _, err = client.Get(target); err == nil {
			t.Fatal("expected error on retry while proxy is still unreachable")
		}
		if counted := client.rateLimits[target].RequestCount; counted != 2 {
			t.Fatalf("expected retry to attempt a second request, got %d counted", counted)
		}
	})

	t.Run("proxy connect error sets refusal", func(t *testing.T) {
		var requests atomic.Int64
		proxy := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			requests.Add(1)
			w.WriteHeader(http.StatusBadGateway)
		}))
		defer proxy.Close()

		proxyURL, err := url.Parse(proxy.URL)
		if err != nil {
			t.Fatalf("parse proxy URL: %v", err)
		}

		client := NewClient(&ClientConfig{DefaultTTL: time.Hour})
		transport, ok := client.client.Transport.(*http.Transport)
		if !ok {
			t.Fatalf("unexpected transport type %T", client.client.Transport)
		}
		transport.Proxy = http.ProxyURL(proxyURL)

		if _, err := client.Get(target); err == nil {
			t.Fatal("expected error when proxy rejects CONNECT")
		}
		if client.getRefusal(target) == nil {
			t.Fatal("expected refusal after proxy CONNECT failure")
		}

		if _, err := client.Get(target); err == nil {
			t.Fatal("expected remembered refusal on immediate retry")
		}
		if asked := requests.Load(); asked != 1 {
			t.Fatalf("expected refusal to block immediate retry, proxy saw %d requests", asked)
		}
	})
}
