package http

import (
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestGetRefused(t *testing.T) {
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
			status, requests := 0, 0
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				requests++
				w.WriteHeader(status)
				_, _ = io.WriteString(w, http.StatusText(status))
			}))
			defer server.Close()

			client := NewClient(&ClientConfig{DefaultTTL: tt.ttl})
			now := time.Now()
			client.now = func() time.Time { return now }

			for i, g := range tt.gets {
				now = now.Add(g.after)
				status = g.status
				body, err := client.Get(server.URL)
				got := string(body)
				if got != g.want || (err != nil) != (g.want == "") {
					t.Fatalf("get %d: got %q, %v; want %q", i+1, got, err, g.want)
				}
				counted := client.rateLimits[server.URL].RequestCount
				if requests != g.requests || counted != g.requests {
					t.Fatalf("get %d: %d requests, %d counted; want %d", i+1, requests, counted, g.requests)
				}
			}
		})
	}
}
