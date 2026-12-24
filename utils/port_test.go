package utils

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestGetPort(t *testing.T) {
	t.Run("Get default port when environment variable not set", func(t *testing.T) {
		t.Setenv("SYSTEM_BRIDGE_PORT", "")

		port := GetPort()
		assert.Equal(t, 9170, port)
	})

	t.Run("Get port from environment variable", func(t *testing.T) {
		t.Setenv("SYSTEM_BRIDGE_PORT", "8080")

		port := GetPort()
		assert.Equal(t, 8080, port)
	})

	t.Run("Get default port when environment variable is invalid", func(t *testing.T) {
		t.Setenv("SYSTEM_BRIDGE_PORT", "invalid")

		port := GetPort()
		assert.Equal(t, 9170, port)
	})

	t.Run("Get default port when environment variable is out of range - too low", func(t *testing.T) {
		t.Setenv("SYSTEM_BRIDGE_PORT", "0")

		port := GetPort()
		assert.Equal(t, 9170, port)
	})

	t.Run("Get default port when environment variable is out of range - too high", func(t *testing.T) {
		t.Setenv("SYSTEM_BRIDGE_PORT", "65536")

		port := GetPort()
		assert.Equal(t, 9170, port)
	})

	t.Run("Get valid port from environment variable - edge cases", func(t *testing.T) {
		// Test minimum valid port
		t.Setenv("SYSTEM_BRIDGE_PORT", "1")
		port := GetPort()
		assert.Equal(t, 1, port)

		// Test maximum valid port
		t.Setenv("SYSTEM_BRIDGE_PORT", "65535")
		port = GetPort()
		assert.Equal(t, 65535, port)
	})
}
