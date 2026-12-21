package event_handler

import (
	"testing"

	"github.com/stretchr/testify/require"
	"github.com/timmo001/system-bridge/event"
)

func TestExitAllowedFrom(t *testing.T) {
	for _, test := range []struct {
		connection string
		allowed    bool
	}{
		{"127.0.0.1:50000", true},
		{"[::1]:50000", true},
		{"http:127.0.0.1:50000", true},
		{"http:[::1]:50000", true},
		{"192.0.2.10:50000", false},
		{"http:192.0.2.10:50000", false},
		{"[2001:db8::1]:50000", false},
		{"mcp", false},
		{"", false},
	} {
		require.Equal(t, test.allowed, exitAllowedFrom(test.connection), test.connection)
	}
}

func TestExitApplicationRefusesRemoteConnection(t *testing.T) {
	router := event.NewMessageRouter()
	RegisterExitApplicationHandler(router)
	response := router.HandleMessage("192.0.2.10:50000", event.Message{ID: "exit", Event: event.EventExitApplication})
	require.Equal(t, event.ResponseTypeError, response.Type)
	require.Equal(t, event.ResponseSubtypeBadRequest, response.Subtype)
}
