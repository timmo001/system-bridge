package client

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"
	"time"

	"github.com/gorilla/websocket"
	"github.com/stretchr/testify/require"
	"github.com/timmo001/system-bridge/event"
	"github.com/timmo001/system-bridge/types"
)

const testKey = "secret-test-key"

type watchServer struct {
	url      string
	requests <-chan websocketRequest
}

func newWatchServer(t *testing.T, handler func(*websocket.Conn, websocketRequest)) watchServer {
	t.Helper()

	requests := make(chan websocketRequest, 1)
	upgrader := websocket.Upgrader{CheckOrigin: func(_ *http.Request) bool { return true }}
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		conn, err := upgrader.Upgrade(w, r, nil)
		if err != nil {
			t.Errorf("upgrade websocket: %v", err)
			return
		}
		defer func() { _ = conn.Close() }()

		// The first message signs the connection in with the key
		var auth socketAuth
		if err := conn.ReadJSON(&auth); err != nil {
			return
		}
		if auth.Type != "auth" || auth.Key != testKey {
			t.Errorf("first message %+v, want an auth message with the key", auth)
			return
		}

		var register websocketRequest
		if err := conn.ReadJSON(&register); err != nil {
			return
		}
		requests <- register
		handler(conn, register)
	}))
	t.Cleanup(server.Close)

	return watchServer{
		url:      server.URL,
		requests: requests,
	}
}

func watchOptions(server watchServer, writer io.Writer, modules ...types.ModuleName) WatchOptions {
	return WatchOptions{
		Modules: modules,
		Writer:  writer,
		backend: func(context.Context) (Backend, error) {
			address, err := url.Parse(server.url)
			if err != nil {
				return Backend{}, err
			}
			return Backend{URL: *address, Key: testKey}, nil
		},
	}
}

func acknowledgeRegistration(t *testing.T, conn *websocket.Conn, register websocketRequest) {
	t.Helper()
	require.NoError(t, conn.WriteJSON(event.MessageResponse{
		ID:      register.ID,
		Type:    event.ResponseTypeDataListenerRegistered,
		Subtype: event.ResponseSubtypeNone,
	}))
}

func TestWatchRegistersBeforeRequestingDataAndStreamsOnlyUpdates(t *testing.T) {
	var output bytes.Buffer
	server := newWatchServer(t, func(conn *websocket.Conn, register websocketRequest) {
		acknowledgeRegistration(t, conn, register)

		var getData websocketRequest
		require.NoError(t, conn.ReadJSON(&getData))
		require.Equal(t, event.EventGetData, getData.Event)
		require.Equal(t, []types.ModuleName{types.ModuleCPU, types.ModuleMemory}, getData.Data.Modules)

		require.NoError(t, conn.WriteJSON(event.MessageResponse{
			ID:      getData.ID,
			Type:    event.ResponseTypeDataGet,
			Subtype: event.ResponseSubtypeNone,
		}))
		require.NoError(t, conn.WriteJSON(event.MessageResponse{
			ID:      "system",
			Type:    event.ResponseTypeDataUpdate,
			Subtype: event.ResponseSubtypeNone,
			Module:  types.ModuleSystem,
			Data:    map[string]any{"hostname": "unrequested"},
		}))
		require.NoError(t, conn.WriteJSON(event.MessageResponse{
			ID:      "system",
			Type:    event.ResponseTypeDataUpdate,
			Subtype: event.ResponseSubtypeNone,
			Module:  types.ModuleCPU,
			Data:    map[string]any{"usage": 12.5},
		}))
		require.NoError(t, conn.WriteControl(
			websocket.CloseMessage,
			websocket.FormatCloseMessage(websocket.CloseNormalClosure, "finished"),
			time.Now().Add(time.Second),
		))
	})

	err := Watch(context.Background(), watchOptions(server, &output, types.ModuleCPU, types.ModuleMemory))
	require.ErrorContains(t, err, "read data websocket")
	require.NotContains(t, output.String(), testKey)

	var update event.MessageResponse
	require.NoError(t, json.Unmarshal(bytes.TrimSpace(output.Bytes()), &update))
	require.Equal(t, event.ResponseTypeDataUpdate, update.Type)
	require.Equal(t, types.ModuleCPU, update.Module)
	require.Equal(t, 1, bytes.Count(output.Bytes(), []byte("\n")))

	register := <-server.requests
	require.Equal(t, event.EventRegisterDataListener, register.Event)
	require.Equal(t, []types.ModuleName{types.ModuleCPU, types.ModuleMemory}, register.Data.Modules)
}

func TestWatchReturnsServerError(t *testing.T) {
	tests := []struct {
		name       string
		writeError func(*testing.T, *websocket.Conn, websocketRequest)
		want       string
	}{
		{
			name: "registration error",
			writeError: func(t *testing.T, conn *websocket.Conn, register websocketRequest) {
				require.NoError(t, conn.WriteJSON(event.MessageResponse{
					ID:      register.ID,
					Type:    event.ResponseTypeError,
					Subtype: event.ResponseSubtypeBadRequest,
					Message: "Invalid data",
				}))
			},
			want: "server error \"BAD_REQUEST\": Invalid data",
		},
		{
			name: "stream error",
			writeError: func(t *testing.T, conn *websocket.Conn, register websocketRequest) {
				acknowledgeRegistration(t, conn, register)
				var getData websocketRequest
				require.NoError(t, conn.ReadJSON(&getData))
				require.NoError(t, conn.WriteJSON(event.MessageResponse{
					ID:      getData.ID,
					Type:    event.ResponseTypeError,
					Subtype: event.ResponseSubtypeBadRequest,
					Message: "Bad modules",
				}))
			},
			want: "server error \"BAD_REQUEST\": Bad modules",
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			server := newWatchServer(t, func(conn *websocket.Conn, register websocketRequest) {
				test.writeError(t, conn, register)
			})

			err := Watch(context.Background(), watchOptions(server, io.Discard, types.ModuleCPU))
			require.EqualError(t, err, test.want)
		})
	}
}

func TestWatchRejectsMalformedMessages(t *testing.T) {
	tests := []struct {
		name    string
		message string
	}{
		{name: "invalid JSON", message: "not-json"},
		{name: "missing required fields", message: `{}`},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			server := newWatchServer(t, func(conn *websocket.Conn, _ websocketRequest) {
				require.NoError(t, conn.WriteMessage(websocket.TextMessage, []byte(test.message)))
			})

			err := Watch(context.Background(), watchOptions(server, io.Discard, types.ModuleCPU))
			require.ErrorContains(t, err, "await data listener acknowledgement")
		})
	}
}

func TestWatchRejectsMalformedStreamMessage(t *testing.T) {
	server := newWatchServer(t, func(conn *websocket.Conn, register websocketRequest) {
		acknowledgeRegistration(t, conn, register)
		var getData websocketRequest
		require.NoError(t, conn.ReadJSON(&getData))
		require.NoError(t, conn.WriteMessage(websocket.TextMessage, []byte("not-json")))
	})

	err := Watch(context.Background(), watchOptions(server, io.Discard, types.ModuleCPU))
	require.ErrorContains(t, err, "read data websocket")
}

func TestWatchRejectsInvalidModulesBeforeLoadingKey(t *testing.T) {
	keyLoaded := false
	err := Watch(context.Background(), WatchOptions{
		Modules: []types.ModuleName{"unknown"},
		Writer:  io.Discard,
		backend: func(context.Context) (Backend, error) {
			keyLoaded = true
			return Backend{Key: testKey}, nil
		},
	})

	require.EqualError(t, err, `unknown module "unknown"`)
	require.False(t, keyLoaded)
}

func TestWatchCancellationSendsNormalCloseAndUnblocksRead(t *testing.T) {
	closeCode := make(chan int, 1)
	ready := make(chan struct{})
	server := newWatchServer(t, func(conn *websocket.Conn, register websocketRequest) {
		acknowledgeRegistration(t, conn, register)

		var getData websocketRequest
		require.NoError(t, conn.ReadJSON(&getData))
		close(ready)
		_, _, err := conn.ReadMessage()
		var closeErr *websocket.CloseError
		if errors.As(err, &closeErr) {
			closeCode <- closeErr.Code
			return
		}
		closeCode <- 0
	})

	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan error, 1)
	go func() {
		done <- Watch(ctx, watchOptions(server, io.Discard, types.ModuleCPU))
	}()

	select {
	case <-ready:
	case <-time.After(time.Second):
		t.Fatal("watch did not request initial data")
	}
	cancel()

	select {
	case err := <-done:
		require.ErrorIs(t, err, context.Canceled)
	case <-time.After(time.Second):
		t.Fatal("watch did not return promptly after cancellation")
	}
	require.Equal(t, websocket.CloseNormalClosure, <-closeCode)
}

func TestWatchReturnsOutputError(t *testing.T) {
	wantErr := errors.New("output failed")
	server := newWatchServer(t, func(conn *websocket.Conn, register websocketRequest) {
		acknowledgeRegistration(t, conn, register)
		var getData websocketRequest
		require.NoError(t, conn.ReadJSON(&getData))
		require.NoError(t, conn.WriteJSON(event.MessageResponse{
			ID:      "system",
			Type:    event.ResponseTypeDataUpdate,
			Subtype: event.ResponseSubtypeNone,
			Module:  types.ModuleCPU,
			Data:    map[string]any{"usage": 12.5},
		}))
	})

	err := Watch(context.Background(), watchOptions(server, errorWriter{err: wantErr}, types.ModuleCPU))
	require.ErrorIs(t, err, wantErr)
	require.ErrorContains(t, err, "write data update")
}

type errorWriter struct {
	err error
}

func (w errorWriter) Write(_ []byte) (int, error) {
	return 0, w.err
}
