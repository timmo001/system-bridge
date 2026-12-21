package utils

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestIsLoopbackAddr(t *testing.T) {
	for _, test := range []struct {
		addr string
		want bool
	}{
		{"127.0.0.1:50000", true},
		{"127.1.2.3:50000", true},
		{"[::1]:50000", true},
		{"[::ffff:127.0.0.1]:50000", true},
		{"127.0.0.1", false},
		{"::1", false},
		{"192.0.2.10:50000", false},
		{"[2001:db8::1]:50000", false},
		{"[::ffff:192.0.2.10]:50000", false},
		{"localhost:50000", false},
		{"mcp", false},
		{"", false},
	} {
		assert.Equal(t, test.want, IsLoopbackAddr(test.addr), test.addr)
	}
}
