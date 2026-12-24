package websocket

import (
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"

	gorillawebsocket "github.com/gorilla/websocket"
	"github.com/stretchr/testify/require"
	"github.com/timmo001/system-bridge/event"
	"github.com/timmo001/system-bridge/keys"
	"github.com/timmo001/system-bridge/types"
)

const testAuthTimeout = 100 * time.Millisecond

func newTestWebsocketServer(t *testing.T) (*WebsocketServer, string) {
	t.Helper()

	ws := &WebsocketServer{
		auth:          &keys.Auth{Store: keys.Open(filepath.Join(t.TempDir(), "keys.json"))},
		authTimeout:   testAuthTimeout,
		connections:   make(map[string]*connectionInfo),
		dataListeners: make(map[string][]types.ModuleName),
		EventRouter:   event.NewMessageRouter(),
		upgrader: gorillawebsocket.Upgrader{
			CheckOrigin: func(_ *http.Request) bool { return true },
		},
	}
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if _, err := ws.HandleConnection(w, r); err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
		}
	}))
	t.Cleanup(server.Close)

	return ws, "ws" + strings.TrimPrefix(server.URL, "http")
}

func dialTestWebsocket(t *testing.T, url string) *gorillawebsocket.Conn {
	t.Helper()

	conn, response, err := gorillawebsocket.DefaultDialer.Dial(url, nil)
	if response != nil {
		t.Cleanup(func() {
			require.NoError(t, response.Body.Close())
		})
	}
	require.NoError(t, err)
	t.Cleanup(func() {
		require.NoError(t, conn.Close())
	})
	return conn
}

func signIn(t *testing.T, ws *WebsocketServer, conn *gorillawebsocket.Conn) {
	t.Helper()

	key, err := ws.auth.Store.Create(keys.Client{ID: "test", Name: "Test", Kind: "key"})
	require.NoError(t, err)
	require.NoError(t, conn.WriteJSON(map[string]string{"type": "auth", "key": key}))
}

func requireNoConnections(t *testing.T, ws *WebsocketServer) {
	t.Helper()

	require.Eventually(t, func() bool {
		ws.mutex.RLock()
		defer ws.mutex.RUnlock()
		return len(ws.connections) == 0
	}, time.Second, 10*time.Millisecond)
}

func TestIdleConnectionClosesAfterAuthenticationTimeout(t *testing.T) {
	ws, url := newTestWebsocketServer(t)
	conn := dialTestWebsocket(t, url)

	_, _, err := conn.ReadMessage()
	require.Error(t, err)
	requireNoConnections(t, ws)
}

func TestAuthenticatedConnectionOutlivesAuthenticationTimeout(t *testing.T) {
	ws, url := newTestWebsocketServer(t)
	conn := dialTestWebsocket(t, url)
	request := []byte(`{"id":"test","event":"UNKNOWN"}`)

	signIn(t, ws, conn)
	require.NoError(t, conn.WriteMessage(gorillawebsocket.TextMessage, request))
	_, _, err := conn.ReadMessage()
	require.NoError(t, err)
	time.Sleep(2 * testAuthTimeout)
	require.NoError(t, conn.WriteMessage(gorillawebsocket.TextMessage, request))
	_, _, err = conn.ReadMessage()
	require.NoError(t, err)
}

func TestEventBeforeSignInClosesConnection(t *testing.T) {
	ws, url := newTestWebsocketServer(t)
	conn := dialTestWebsocket(t, url)

	require.NoError(t, conn.WriteMessage(gorillawebsocket.TextMessage, []byte(`{"id":"test","event":"UNKNOWN"}`)))
	var response event.MessageResponse
	require.NoError(t, conn.ReadJSON(&response))
	require.Equal(t, event.ResponseSubtypeBadKey, response.Subtype)
	_, _, err := conn.ReadMessage()
	require.Error(t, err)
	requireNoConnections(t, ws)
}

func TestBroadcastSkipsUnauthenticatedConnections(t *testing.T) {
	ws, url := newTestWebsocketServer(t)
	// Longer than the reads below, so an idle socket stays open for the check
	ws.authTimeout = time.Second
	pending := dialTestWebsocket(t, url)
	authed := dialTestWebsocket(t, url)

	require.Eventually(t, func() bool {
		ws.mutex.RLock()
		defer ws.mutex.RUnlock()
		return len(ws.connections) == 2
	}, time.Second, 10*time.Millisecond)

	signIn(t, ws, authed)
	require.NoError(t, authed.WriteMessage(gorillawebsocket.TextMessage, []byte(`{"id":"test","event":"UNKNOWN"}`)))
	require.NoError(t, authed.SetReadDeadline(time.Now().Add(time.Second)))
	_, _, err := authed.ReadMessage()
	require.NoError(t, err)

	ws.BroadcastMessage(event.MessageResponse{
		ID:      "system",
		Type:    event.ResponseTypeNotificationSent,
		Message: "secret notification",
	})

	require.NoError(t, pending.SetReadDeadline(time.Now().Add(200*time.Millisecond)))
	_, leaked, err := pending.ReadMessage()
	if err == nil {
		t.Fatalf("unauthenticated connection received %s", leaked)
	}

	_, payload, err := authed.ReadMessage()
	require.NoError(t, err)
	require.Contains(t, string(payload), "secret notification")
}

func TestConnectionClosesWhenMessageExceedsLimit(t *testing.T) {
	ws, url := newTestWebsocketServer(t)
	conn := dialTestWebsocket(t, url)

	require.NoError(t, conn.WriteMessage(gorillawebsocket.TextMessage, make([]byte, maxMessageBytes+1)))
	_, _, err := conn.ReadMessage()
	require.Error(t, err)
	requireNoConnections(t, ws)
}
