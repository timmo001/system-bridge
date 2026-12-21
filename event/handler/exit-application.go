package event_handler

import (
	"log/slog"
	"os"
	"strings"

	"github.com/timmo001/system-bridge/event"
	"github.com/timmo001/system-bridge/utils"
)

// exitAllowedFrom reports whether a connection may stop the backend: only the
// computer itself, as with /api/quit. The WebSocket gives "IP:port" and
// /api/event gives "http:IP:port". MCP gives "mcp", with no address, and it is
// served to remote clients too, so it is refused.
func exitAllowedFrom(connection string) bool {
	return utils.IsLoopbackAddr(strings.TrimPrefix(connection, "http:"))
}

func RegisterExitApplicationHandler(router *event.MessageRouter) {
	router.RegisterSimpleHandler(event.EventExitApplication, func(connection string, message event.Message) event.MessageResponse {
		slog.Info("Received exit event", "message", message)

		if !exitAllowedFrom(connection) {
			slog.Warn("Refused exit event from a remote connection", "connection", connection)
			return event.MessageResponse{
				ID:      message.ID,
				Type:    event.ResponseTypeError,
				Subtype: event.ResponseSubtypeBadRequest,
				Message: "EXIT_APPLICATION is only accepted from the computer itself",
			}
		}

		slog.Info("Exiting backend...")
		defer os.Exit(0)

		return event.MessageResponse{
			ID:      message.ID,
			Type:    event.ResponseTypeApplicationExiting,
			Subtype: event.ResponseSubtypeNone,
			Data:    message.Data,
			Message: "Application is exiting",
		}
	})
}
