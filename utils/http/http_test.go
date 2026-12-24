package http

import (
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestGetRefused(t *testing.T) {
	tests := []struct {
		name     string
		ttl      time.Duration
		statuses []int
		// want is each request's body, empty for an error
		want []string
	}{
		{"forbidden isn't cached", time.Hour, []int{403, 200}, []string{"", "OK"}},
		{"server error isn't cached", time.Hour, []int{500, 200}, []string{"", "OK"}},
		{"keeps the last answer", 0, []int{200, 403, 500}, []string{"OK", "OK", "OK"}},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			requests := 0
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				status := tt.statuses[requests]
				requests++
				w.WriteHeader(status)
				_, _ = io.WriteString(w, http.StatusText(status))
			}))
			defer server.Close()

			client := NewClient(&ClientConfig{DefaultTTL: tt.ttl})

			for i, want := range tt.want {
				body, err := client.Get(server.URL)
				got := string(body)
				if got != want || (err != nil) != (want == "") {
					t.Fatalf("request %d: got %q, %v; want %q", i+1, got, err, want)
				}
			}
		})
	}
}
